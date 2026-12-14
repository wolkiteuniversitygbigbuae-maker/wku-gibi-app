import { ICONS } from './v5_icons.js';
import { $, $$, esc, stripScripts, cleanBookTitle, loadJson, getStore, setStore, showToast, pushSubpage, replaceSubpage, renderSubpageView, clearSubpages, openSheet, closeSheet } from './v5_core.js';

const ETH_NUMS = ['፩','፪','፫','፬','፭','፮','፯','፰','፱','፲','፲፩','፲፪','፲፫','፲፬','፲፭','፲፮','፲፯','፲፰'];

const LSTATE = {
  loaded: false,
  shelf: 'theology',
  query: '',
  topic: '',
  amdeLang: 'am',
  pageSize: 30,
  theology: [],
  orthopsych: [],
  amde: [],
  teachings: [],
  qna: [],
  shenouda: [],
  quizRaw: [],
  bibleIdx: null,
  onJumpBible: null
};

function buildSmartBookPages(sections, minPageChars = 3400, maxPageChars = 5800) {
  const expanded = [];
  sections.forEach((sec, origIdx) => {
    const paras = (sec.paragraphs || []).map(p => String(p || '').trim()).filter(Boolean);
    const heading = sec.heading || ('ክፍል ' + (origIdx + 1));
    const totalChars = paras.join('').length;
    if (totalChars <= maxPageChars || paras.length <= 2) {
      expanded.push({ origIdx, heading, paragraphs: paras, chars: totalChars + heading.length });
    } else {
      let chunk = [], chunkChars = 0, part = 1;
      for (const p of paras) {
        if (chunk.length > 0 && chunkChars + p.length > maxPageChars) {
          expanded.push({ origIdx, heading: part === 1 ? heading : (heading + ' (ቀጣይ ' + part + ')'), paragraphs: chunk, chars: chunkChars });
          chunk = []; chunkChars = 0; part++;
        }
        chunk.push(p); chunkChars += p.length;
      }
      if (chunk.length) expanded.push({ origIdx, heading: part === 1 ? heading : (heading + ' (ቀጣይ ' + part + ')'), paragraphs: chunk, chars: chunkChars });
    }
  });
  const pages = [];
  let cur = { items: [], chars: 0, startSec: 0, endSec: 0 };
  for (const u of expanded) {
    if (cur.items.length > 0 && (cur.chars >= minPageChars || cur.chars + u.chars > maxPageChars)) {
      pages.push(cur);
      cur = { items: [], chars: 0, startSec: u.origIdx, endSec: u.origIdx };
    }
    if (cur.items.length === 0) cur.startSec = u.origIdx;
    cur.endSec = u.origIdx;
    cur.items.push(u);
    cur.chars += u.chars;
  }
  if (cur.items.length) pages.push(cur);
  return pages;
}

function parseOneQuestion(q, fallbackCat) {
  const text = q.question || q.q || q.prompt || q.title || '';
  const opts = q.options || q.choices || q.answers || [];
  if (!text || !Array.isArray(opts) || opts.length < 2) return null;
  let ansIdx = 0;
  if (typeof q.answer === 'number') ansIdx = q.answer;
  else if (typeof q.correct === 'number') ansIdx = q.correct;
  else if (typeof q.correctIndex === 'number') ansIdx = q.correctIndex;
  else if (typeof q.answerIndex === 'number') ansIdx = q.answerIndex;
  else if (typeof q.answer === 'string' || typeof q.correct === 'string') {
    const val = String(q.answer ?? q.correct).trim();
    const found = opts.findIndex(o => String(o).trim() === val);
    ansIdx = found >= 0 ? found : Math.max(0, ['A','B','C','D','ሀ','ለ','ሐ','መ'].indexOf(val) % opts.length);
  }
  return {
    question: String(text).trim(),
    options: opts.map(o => typeof o === 'string' ? o : String(o?.text || o?.label || '')),
    answerIdx: Math.max(0, Math.min(ansIdx, opts.length - 1)),
    explanation: String(q.explanation || q.note || q.ref || q.reference || '').trim(),
    category: String(q.category || q.catTitle || q.topic || fallbackCat || 'ትምህርተ ሃይማኖት').trim()
  };
}

function normalizeQuizQuestions(raw) {
  const arr = Array.isArray(raw) ? raw : Object.values(raw || {});
  const out = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    if (Array.isArray(item.questions)) {
      const cat = item.title || item.category || 'ትምህርተ ሃይማኖት';
      for (const sub of item.questions) { const n = parseOneQuestion(sub, cat); if (n) out.push(n); }
    } else {
      const n = parseOneQuestion(item, item.category || item.catTitle || item.topic || 'ትምህርተ ሃይማኖት');
      if (n) out.push(n);
    }
  }
  return out;
}

export async function ensureLibraryData(onJumpBible = null) {
  if (onJumpBible) LSTATE.onJumpBible = onJumpBible;
  if (LSTATE.loaded) return LSTATE;
  LSTATE.loaded = true;
  const [th, op, am, te, qa, sh, qz, bi] = await Promise.all([
    loadJson('data/theology/index.json', []),
    loadJson('data/orthopsychology/index.json', []),
    loadJson('data/articles/index.json', []),
    loadJson('data/teachings/index.json', []),
    loadJson('data/qanda/all_qna.json', []),
    loadJson('data/books/index.json', []),
    loadJson('data/qanda/quiz.json', []),
    loadJson('data/bible/index.json', { books: [], orderBooks: [] })
  ]);
  LSTATE.theology = th;
  LSTATE.orthopsych = op;
  LSTATE.amde = am;
  LSTATE.teachings = te;
  LSTATE.qna = qa;
  LSTATE.shenouda = sh;
  LSTATE.quizRaw = normalizeQuizQuestions(qz);
  LSTATE.bibleIdx = bi;
  return LSTATE;
}

export async function initLibraryTab(onJumpBible = null, targetShelf = null) {
  await ensureLibraryData(onJumpBible);
  if (targetShelf) { LSTATE.shelf = targetShelf; LSTATE.topic = ''; LSTATE.query = ''; LSTATE.pageSize = 30; }
  renderLibraryTab();
}

export function renderLibraryTab() {
  const savedCount = Object.keys(getStore('saved_articles', {})).length;
  // Logical Orthodox Study Order — single sleek horizontal row (never 2 messy rows!)
  const shelves = [
    ['theology', 'መጻሕፍት (' + LSTATE.theology.length + ')'],
    ['qna', 'ጋሻና ሰይፍ (' + LSTATE.qna.length + ')'],
    ['teachings', 'ትምህርቶች (' + LSTATE.teachings.length + ')'],
    ['amde', 'ዓምደ ሃይማኖት (' + LSTATE.amde.length + ')'],
    ['orthopsych', 'ኦርቶ-ሳይኮሎጂ (' + LSTATE.orthopsych.length + ')'],
    ['shenouda', 'አቡነ ሺኖዳ (' + LSTATE.shenouda.length + ')'],
    ['quiz', 'ፈተና (' + LSTATE.quizRaw.length + ')']
  ];

  $('#view-library').innerHTML =
    '<div class="shelf-bar">' +
      shelves.map(([k, lb]) => '<button class="pill ' + (LSTATE.shelf === k ? 'active' : '') + '" data-ls="' + k + '">' + lb + '</button>').join('') +
      '<button class="pill ' + (LSTATE.shelf === 'saved' ? 'active' : '') + '" data-ls="saved">' + ICONS.bookmark + ' (' + savedCount + ')</button>' +
    '</div>' +
    '<div id="lib-body"></div>';

  $$('[data-ls]').forEach(btn => btn.addEventListener('click', () => {
    LSTATE.shelf = btn.dataset.ls;
    LSTATE.topic = '';
    LSTATE.query = '';
    LSTATE.pageSize = 30;
    renderLibraryTab();
  }));

  const body = $('#lib-body');
  if (LSTATE.shelf === 'quiz') renderQuizHub(body);
  else if (LSTATE.shelf === 'saved') renderSavedShelf(body);
  else if (LSTATE.shelf === 'qna') renderGashaEnaSeyfShelf(body);
  else renderSearchableShelf(body);
}

// =========================================================================
// DEDICATED CLEAN GASHA ENA SEYF VIEW (ZERO 16-BUTTON WALL!)
// - Default view: Crisp Ordered 16-Topic Directory (፩ – ፲፮)
// - Tap a topic (or search): Shows numbered questions + 1-line clean answer preview
// =========================================================================
function getOrderedQnaCategories() {
  const map = new Map();
  for (const item of LSTATE.qna) {
    const key = item.catTitle || 'ሌሎች ጥያቄዎች';
    if (!map.has(key)) map.set(key, { name: key, order: item.catOrder || 99, count: 0 });
    map.get(key).count++;
  }
  return [...map.values()].sort((a, b) => a.order - b.order);
}

function renderGashaEnaSeyfShelf(wrap) {
  const cats = getOrderedQnaCategories();
  const q = LSTATE.query.trim();
  const showDirectory = !LSTATE.topic && !q;

  let contentHtml = '';
  if (showDirectory) {
    contentHtml =
      '<div class="muted" style="margin:0 4px 8px;font-weight:700">በቅደም ተከተል የተደራጁ ርዕሶች (' + cats.length + ' ምድቦች • ' + LSTATE.qna.length + ' ጥያቄዎች)</div>' +
      cats.map((c, i) =>
        '<div class="list-row" data-qdir="' + esc(c.name) + '">' +
          '<div class="row" style="flex:1;min-width:0;flex-wrap:nowrap">' +
            '<div class="dir-num">' + (ETH_NUMS[i] || (i + 1)) + '</div>' +
            '<div style="min-width:0"><div class="list-title">' + esc(c.name) + '</div><div class="list-sub">' + c.count + ' ጥያቄና መልሶች</div></div>' +
          '</div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('');
  } else {
    const filtered = LSTATE.qna.filter(x =>
      (!LSTATE.topic || x.catTitle === LSTATE.topic) &&
      (!q || x.q.includes(q) || x.a.includes(q))
    );
    const shown = filtered.slice(0, LSTATE.pageSize);

    const activeBar = LSTATE.topic
      ? '<div class="active-filter-bar">' +
          '<div style="min-width:0"><div style="font-size:13px;font-weight:700;color:var(--brand)">' + esc(LSTATE.topic) + '</div><div class="muted">' + filtered.length + ' ጥያቄዎች</div></div>' +
          '<button class="btn btn-sm" id="qna-back-dir">ሁሉም ምድቦች</button>' +
        '</div>'
      : '';

    contentHtml =
      activeBar +
      (shown.length
        ? shown.map((item, idx) => {
            const preview = String(item.a || '').replace(/[☞➢❖▪►•]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 95);
            return '<div class="list-row" data-qai="' + LSTATE.qna.indexOf(item) + '">' +
              '<div style="flex:1;min-width:0">' +
                '<div class="list-title">' + (idx + 1) + '. ' + esc(item.q) + '</div>' +
                '<div class="row-preview">' + esc(LSTATE.topic ? preview : (item.catTitle + ' — ' + preview)) + '</div>' +
              '</div>' +
              ICONS.chevronRight +
            '</div>';
          }).join('')
        : '<div class="card muted">ለዚህ ፍለጋ ምንም ጥያቄ አልተገኘም።</div>') +
      (filtered.length > LSTATE.pageSize
        ? '<button class="btn" id="qna-more" style="width:100%;margin-top:6px">ተጨማሪ አሳይ (' + LSTATE.pageSize + ' / ' + filtered.length + ')</button>'
        : '');
  }

  wrap.innerHTML =
    '<div class="lib-controls">' +
      '<div class="lib-search-wrap"><input class="input" id="lib-search" value="' + esc(LSTATE.query) + '" placeholder="በጋሻና ሰይፍ ውስጥ ፈልግ..."></div>' +
      '<button class="picker-trigger" id="lib-cat-pick" style="padding:8px 11px"><span>' + esc(LSTATE.topic || 'ምድብ ምረጥ') + '</span><span class="tag">' + cats.length + '</span></button>' +
    '</div>' +
    contentHtml;

  const inp = $('#lib-search');
  inp?.addEventListener('input', () => {
    LSTATE.query = inp.value; LSTATE.pageSize = 30;
    renderGashaEnaSeyfShelf(wrap);
    const ni = $('#lib-search'); if (ni) { ni.focus(); ni.setSelectionRange(LSTATE.query.length, LSTATE.query.length); }
  });
  $('#lib-cat-pick')?.addEventListener('click', () => {
    openSheet('ጋሻና ሰይፍ — ምድብ ምረጥ',
      '<div class="list-row" data-qpick="" style="' + (!LSTATE.topic ? 'border-color:var(--brand)' : '') + '"><div class="list-title">ሁሉም ምድቦች (ማውጫ)</div><span class="tag">' + LSTATE.qna.length + '</span></div>' +
      cats.map((c, i) =>
        '<div class="list-row" data-qpick="' + esc(c.name) + '" style="' + (LSTATE.topic === c.name ? 'border-color:var(--brand)' : '') + '">' +
          '<div class="row" style="flex-wrap:nowrap"><span class="dir-num" style="width:28px;height:28px;font-size:11.5px">' + (ETH_NUMS[i] || (i + 1)) + '</span><div class="list-title">' + esc(c.name) + '</div></div>' +
          '<span class="tag">' + c.count + '</span>' +
        '</div>'
      ).join('')
    );
    $$('[data-qpick]').forEach(el => el.addEventListener('click', () => {
      LSTATE.topic = el.dataset.qpick; LSTATE.pageSize = 30; closeSheet(); renderGashaEnaSeyfShelf(wrap);
    }));
  });
  $('#qna-back-dir')?.addEventListener('click', () => { LSTATE.topic = ''; LSTATE.query = ''; renderGashaEnaSeyfShelf(wrap); });
  $('#qna-more')?.addEventListener('click', () => { LSTATE.pageSize += 35; renderGashaEnaSeyfShelf(wrap); });
  wrap.querySelectorAll('[data-qdir]').forEach(el => el.addEventListener('click', () => { LSTATE.topic = el.dataset.qdir; LSTATE.pageSize = 30; renderGashaEnaSeyfShelf(wrap); }));
  wrap.querySelectorAll('[data-qai]').forEach(el => el.addEventListener('click', () => openQnaSubpage(LSTATE.qna[Number(el.dataset.qai)], true)));
}

// =========================================================================
// CLEAN MOBILE-FIRST SHELF VIEW (SINGLE FILTER PICKER -> BOTTOM SHEET)
// =========================================================================
function getShelfFilterOptions() {
  if (LSTATE.shelf === 'orthopsych') {
    const order = ['ጭንቀት','ንስሐ','ሱስና ራስን መግዛት','የግቢ ሕይወት'];
    return order.map(t => ({ key: t, label: t, count: LSTATE.orthopsych.filter(x => x.topic === t).length })).filter(x => x.count > 0);
  }
  if (LSTATE.shelf === 'teachings') {
    const order = ['ትምህርተ ሃይማኖት','መጽሐፍ ቅዱስ','ነገረ ማርያምና ቅዱሳን','ሥርዓተ ቤተክርስቲያን','በዓላትና አጽዋማት','ጸሎትና ጾም','ንስሐና መንፈሳዊ ተጋድሎ','ፍቅር፣ ትሕትናና ሥነ ምግባር','ወጣትነት፣ ቤተሰብና ጋብቻ','አገልግሎትና ኅብረት','ክርስቲያናዊ ሕይወት','ታሪክና ቅርስ'];
    const set = new Set(LSTATE.teachings.map(x => x.topic).filter(Boolean));
    const ordered = [...order.filter(t => set.has(t)), ...[...set].filter(t => !order.includes(t))];
    return ordered.map(t => ({ key: t, label: t, count: LSTATE.teachings.filter(x => x.topic === t).length }));
  }
  if (LSTATE.shelf === 'amde') {
    return [
      { key: 'am', label: 'አማርኛ', count: LSTATE.amde.filter(a => a.language === 'am').length },
      { key: 'om', label: 'Afaan Oromoo', count: LSTATE.amde.filter(a => a.language === 'om').length },
      { key: 'en', label: 'English', count: LSTATE.amde.filter(a => a.language === 'en').length },
      { key: 'all', label: 'ሁሉም ቋንቋ', count: LSTATE.amde.length }
    ];
  }
  return [];
}

function renderSearchableShelf(wrap) {
  const filterOpts = getShelfFilterOptions();
  const hasFilter = filterOpts.length > 0;
  const q = LSTATE.query.trim();
  let rows = '';
  let totalMatches = 0;

  if (LSTATE.shelf === 'theology') {
    const list = LSTATE.theology.filter(b => (!LSTATE.topic || b.topic === LSTATE.topic) && (!q || b.title.includes(q)));
    totalMatches = list.length;
    rows = list.map((b, i) =>
      '<div class="list-row" data-th="' + esc(b.file) + '">' +
        '<div class="row" style="flex:1;min-width:0;flex-wrap:nowrap">' +
          '<div class="dir-num">' + (ETH_NUMS[i] || (i + 1)) + '</div>' +
          '<div style="min-width:0"><div class="list-title">' + esc(cleanBookTitle(b.title)) + '</div><div class="list-sub">' + (b.topic ? esc(b.topic) + ' • ' : '') + b.sectionsCount + ' ርዕሶች</div></div>' +
        '</div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');
  } else if (LSTATE.shelf === 'orthopsych') {
    const list = LSTATE.orthopsych.filter(x => (!LSTATE.topic || x.topic === LSTATE.topic) && (!q || x.title.includes(q)));
    totalMatches = list.length;
    rows = list.slice(0, LSTATE.pageSize).map(x =>
      '<div class="list-row" data-aurl="data/orthopsychology/' + esc(x.file) + '" data-asub="' + esc(x.topic || 'ኦርቶ-ሳይኮሎጂ') + '">' +
        '<div style="min-width:0"><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.topic) + ' • ' + Math.max(2, Math.round((x.paragraphsCount || 10) / 4)) + ' ደቂቃ ንባብ</div></div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');
  } else if (LSTATE.shelf === 'teachings') {
    const list = LSTATE.teachings.filter(x => (!LSTATE.topic || x.topic === LSTATE.topic) && (!q || x.title.includes(q)));
    totalMatches = list.length;
    rows = list.slice(0, LSTATE.pageSize).map(x =>
      '<div class="list-row" data-aurl="data/teachings/' + esc(x.file) + '" data-asub="' + esc(x.topic || 'ትምህርት') + '">' +
        '<div style="min-width:0"><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.topic) + '</div></div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');
  } else if (LSTATE.shelf === 'amde') {
    const list = LSTATE.amde.filter(a => (LSTATE.amdeLang === 'all' || a.language === LSTATE.amdeLang) && (!q || a.title.includes(q) || (a.category || '').includes(q)));
    totalMatches = list.length;
    rows = list.slice(0, LSTATE.pageSize).map(a =>
      '<div class="list-row" data-amde="' + esc(a.id) + '"><div style="min-width:0"><div class="list-title">' + esc(a.title) + '</div><div class="list-sub">' + esc(a.category || 'ዓምደ ሃይማኖት') + '</div></div>' + ICONS.chevronRight + '</div>'
    ).join('');
  } else if (LSTATE.shelf === 'shenouda') {
    const list = LSTATE.shenouda.filter(b => !q || b.title.toLowerCase().includes(q.toLowerCase()));
    totalMatches = list.length;
    rows = list.map((b, i) =>
      '<div class="list-row" data-shf="' + esc(b.file) + '">' +
        '<div class="row" style="flex:1;min-width:0;flex-wrap:nowrap"><div class="dir-num">' + (i + 1) + '</div>' +
        '<div style="min-width:0"><div class="list-title">' + esc(b.title) + '</div><div class="list-sub">' + b.chaptersCount + ' Chapters • English</div></div></div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');
  }

  const filterLabel = LSTATE.shelf === 'amde'
    ? (filterOpts.find(o => o.key === LSTATE.amdeLang)?.label || 'አማርኛ')
    : (LSTATE.topic || 'ሁሉም ርዕሶች');

  const hasMore = totalMatches > LSTATE.pageSize && !['theology','shenouda'].includes(LSTATE.shelf);

  wrap.innerHTML =
    '<div class="lib-controls">' +
      '<div class="lib-search-wrap"><input class="input" id="lib-search" value="' + esc(LSTATE.query) + '" placeholder="በዚህ ክፍል ውስጥ ፈልግ..."></div>' +
      (hasFilter ? '<button class="picker-trigger" id="lib-filter-btn" style="padding:8px 11px"><span>' + esc(filterLabel) + '</span><span class="tag">' + totalMatches + '</span></button>' : '') +
    '</div>' +
    (rows || '<div class="card muted">ለዚህ ፍለጋ ምንም ውጤት አልተገኘም።</div>') +
    (hasMore ? '<button class="btn" id="lib-more" style="width:100%;margin-top:6px">ተጨማሪ አሳይ (' + LSTATE.pageSize + ' / ' + totalMatches + ')</button>' : '');

  const inp = $('#lib-search');
  inp?.addEventListener('input', () => {
    LSTATE.query = inp.value; LSTATE.pageSize = 30;
    renderSearchableShelf(wrap);
    const ni = $('#lib-search'); if (ni) { ni.focus(); ni.setSelectionRange(LSTATE.query.length, LSTATE.query.length); }
  });

  $('#lib-filter-btn')?.addEventListener('click', () => {
    const isAmde = LSTATE.shelf === 'amde';
    openSheet(isAmde ? 'ቋንቋ ምረጥ' : 'ርዕስ ምረጥ',
      (!isAmde ? '<div class="list-row" data-fpk="" style="' + (!LSTATE.topic ? 'border-color:var(--brand)' : '') + '"><div class="list-title">ሁሉም ርዕሶች</div><span class="tag">' + (LSTATE.shelf === 'orthopsych' ? LSTATE.orthopsych.length : LSTATE.teachings.length) + '</span></div>' : '') +
      filterOpts.map((o, i) => {
        const active = isAmde ? LSTATE.amdeLang === o.key : LSTATE.topic === o.key;
        return '<div class="list-row" data-fpk="' + esc(o.key) + '" style="' + (active ? 'border-color:var(--brand)' : '') + '">' +
          '<div class="row" style="flex-wrap:nowrap"><span class="dir-num" style="width:28px;height:28px;font-size:11.5px">' + (ETH_NUMS[i] || (i + 1)) + '</span><div class="list-title">' + esc(o.label) + '</div></div>' +
          '<span class="tag">' + o.count + '</span>' +
        '</div>';
      }).join('')
    );
    $$('[data-fpk]').forEach(el => el.addEventListener('click', () => {
      if (isAmde) LSTATE.amdeLang = el.dataset.fpk;
      else LSTATE.topic = el.dataset.fpk;
      LSTATE.pageSize = 30;
      closeSheet();
      renderSearchableShelf(wrap);
    }));
  });

  $('#lib-more')?.addEventListener('click', () => { LSTATE.pageSize += 35; renderSearchableShelf(wrap); });
  wrap.querySelectorAll('[data-th]').forEach(el => el.addEventListener('click', () => openTheologyBookPage(el.dataset.th, 0, true)));
  wrap.querySelectorAll('[data-aurl]').forEach(el => el.addEventListener('click', () => openArticleSubpage(el.dataset.aurl, el.dataset.asub, true)));
  wrap.querySelectorAll('[data-amde]').forEach(el => el.addEventListener('click', () => openAmdeSubpage(el.dataset.amde, true)));
  wrap.querySelectorAll('[data-shf]').forEach(el => el.addEventListener('click', () => openShenoudaBookPage(el.dataset.shf, 0, true)));
}

function renderSavedShelf(wrap) {
  const saved = Object.values(getStore('saved_articles', {}));
  wrap.innerHTML = saved.length
    ? saved.map((s, i) => '<div class="list-row" data-sv="' + i + '"><div><div class="list-title">' + esc(s.title) + '</div><div class="list-sub">' + esc(s.sub || 'የተቀመጠ') + '</div></div>' + ICONS.chevronRight + '</div>').join('')
    : '<div class="card muted">ገና ምንም ጽሑፍ በዕልባት አላስቀመጥክም። ማንኛውንም ጽሑፍ ስታነብ ከላይ «ዕልባት» አይኮኑን ተጫን።</div>';
  wrap.querySelectorAll('[data-sv]').forEach(el => el.addEventListener('click', () => {
    const it = saved[Number(el.dataset.sv)];
    if (it.kind === 'amde') openAmdeSubpage(it.key, true);
    else if (it.kind === 'qna') openQnaSubpage(it.payload, true);
    else openArticleSubpage(it.key, it.sub, true);
  }));
}

// =========================================================================
// INTERACTIVE QUIZ ENGINE
// =========================================================================
function renderQuizHub(wrap) {
  const qs = LSTATE.quizRaw;
  const best = getStore('quiz_best', { score: 0, total: 0 });
  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="row between"><span class="tag">' + ICONS.award + ' የሃይማኖት ዕውቀት መመዘኛ</span>' +
      (best.total ? '<span class="tag gold">ከፍተኛ ውጤት፦ ' + best.score + ' / ' + best.total + '</span>' : '') + '</div>' +
      '<h3 style="margin:8px 0 4px">ኦርቶዶክሳዊ የዕውቀት ፈተና (' + qs.length + ' ጥያቄዎች)</h3>' +
      '<div class="muted">በትምህርተ ሃይማኖት፣ በመጽሐፍ ቅዱስና በቤተክርስቲያን ሥርዓት ራስህን ፈትሽ፤ ለእያንዳንዱ ጥያቄ ወዲያውኑ ትክክለኛው መልስና ማብራሪያ ይታያል።</div>' +
      '<button class="btn btn-primary mt-12" id="qz-all" style="width:100%">ፈተና ጀምር (' + qs.length + ' ጥያቄ)</button>' +
    '</div>';
  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
  $('#qz-all')?.addEventListener('click', () => startQuizSession(shuffle(qs), 'የዕውቀት ፈተና'));
}

function startQuizSession(questions, label) {
  if (!questions.length) { showToast('የፈተና ጥያቄዎች አልተገኙም'); return; }
  let idx = 0, score = 0, picked = null;
  const letters = ['ሀ', 'ለ', 'ሐ', 'መ', 'ሠ'];
  const renderStep = () => {
    if (idx >= questions.length) {
      const pct = Math.round((score / questions.length) * 100);
      const best = getStore('quiz_best', { score: 0, total: 0 });
      if (score > best.score || (score === best.score && questions.length > best.total)) setStore('quiz_best', { score, total: questions.length });
      renderSubpageView({
        title: 'የፈተና ውጤት', subtitle: label,
        bodyHtml:
          '<div class="reader-sheet" style="text-align:center">' +
            '<div style="width:68px;height:68px;border-radius:50%;margin:0 auto 12px;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center">' + ICONS.award + '</div>' +
            '<div style="font-size:34px;font-weight:700;color:var(--brand)">' + score + ' / ' + questions.length + '</div>' +
            '<div class="tag gold mt-8">' + pct + '% ትክክለኛ መልስ</div>' +
            '<button class="btn btn-primary mt-12" id="qz-retry" style="width:100%">እንደገና ሞክር</button>' +
          '</div>'
      });
      $('#qz-retry')?.addEventListener('click', () => { idx = 0; score = 0; picked = null; renderStep(); });
      if (LSTATE.shelf === 'quiz') renderLibraryTab();
      return;
    }
    const q = questions[idx];
    const pct = Math.round((idx / questions.length) * 100);
    const bodyHtml =
      '<div class="reader-sheet">' +
        '<div class="row between"><span class="tag">' + esc(q.category) + '</span><span class="tag gold">ውጤት፦ ' + score + ' / ' + idx + '</span></div>' +
        '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '<h3 style="margin:14px 0;font-size:16.5px;line-height:1.55">' + (idx + 1) + '. ' + esc(q.question) + '</h3>' +
        q.options.map((opt, oi) => {
          let cls = '';
          if (picked !== null) { if (oi === q.answerIdx) cls = 'correct'; else if (oi === picked) cls = 'wrong'; }
          return '<button class="quiz-opt ' + cls + '" data-qo="' + oi + '"' + (picked !== null ? ' disabled' : '') + '>' +
            '<span class="quiz-letter">' + (letters[oi] || (oi + 1)) + '</span><span>' + esc(opt) + '</span></button>';
        }).join('') +
        (picked !== null
          ? '<div class="card mt-12" style="background:var(--surface-2);border-left:3.5px solid ' + (picked === q.answerIdx ? 'var(--brand)' : 'var(--crimson)') + ';margin-bottom:0">' +
              '<div style="font-weight:700;color:' + (picked === q.answerIdx ? 'var(--brand)' : 'var(--crimson)') + '">' + (picked === q.answerIdx ? 'ትክክል መልሰሃል!' : 'ትክክለኛው መልስ፦ ' + esc(q.options[q.answerIdx])) + '</div>' +
              (q.explanation ? '<div class="muted mt-8" style="font-size:13px">' + esc(q.explanation) + '</div>' : '') +
            '</div>'
          : '') +
      '</div>';
    const footerHtml = picked !== null
      ? '<span class="muted">ጥያቄ ' + (idx + 1) + ' / ' + questions.length + '</span><button class="btn btn-primary" id="qz-next">' + (idx + 1 < questions.length ? 'ቀጣይ ጥያቄ' : 'ውጤቴን አሳይ') + '</button>'
      : '';
    renderSubpageView({ title: label, subtitle: 'ጥያቄ ' + (idx + 1) + ' ከ' + questions.length, bodyHtml, footerHtml });
    $$('[data-qo]').forEach(btn => btn.addEventListener('click', () => { picked = Number(btn.dataset.qo); if (picked === q.answerIdx) score++; renderStep(); }));
    $('#qz-next')?.addEventListener('click', () => { idx++; picked = null; renderStep(); });
  };
  pushSubpage(renderStep);
}

// =========================================================================
// CLEAN .reader-sheet READERS
// =========================================================================
function bookmarkRightHtml(key) {
  const saved = Boolean(getStore('saved_articles', {})[key]);
  return '<button class="icon-btn ' + (saved ? 'active' : '') + '" id="rd-bm" title="ዕልባት">' + (saved ? ICONS.bookmarkFill : ICONS.bookmark) + '</button>';
}
function bindBookmarkBtn(key, meta) {
  $('#rd-bm')?.addEventListener('click', () => {
    const map = getStore('saved_articles', {});
    if (map[key]) delete map[key]; else map[key] = meta;
    setStore('saved_articles', map);
    showToast(map[key] ? 'በዕልባት ተቀምጧል' : 'ከዕልባት ተነሥቷል');
    $('#rd-bm').classList.toggle('active', Boolean(map[key]));
    $('#rd-bm').innerHTML = map[key] ? ICONS.bookmarkFill : ICONS.bookmark;
    if (LSTATE.shelf === 'saved') renderLibraryTab();
  });
}

export function openArticleSubpage(url, sub, isNew = true) {
  const render = async () => {
    const d = await loadJson(url, null);
    if (!d) { showToast('ጽሑፉ አልተገኘም'); return; }
    const paras = (d.paragraphs || []).map(p => String(p || '').trim()).filter(Boolean);
    const mins = Math.max(2, Math.round(paras.join('').length / 900));
    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag">' + esc(d.topic || sub || 'ትምህርት') + '</span><span class="muted">' + esc(d.author || 'ማኅበረ ቅዱሳን') + ' • ' + mins + ' ደቂቃ ንባብ</span></div>' +
        '<h1>' + esc(d.title || '') + '</h1>' +
        (paras.length ? paras.map(p => '<p>' + esc(p) + '</p>').join('') : '<p class="muted">የዚህ ጽሑፍ ይዘት አልተገኘም።</p>') +
      '</div>';
    const footerHtml =
      '<button class="btn btn-sm" id="art-copy">' + ICONS.copy + ' ጽሑፉን ቅዳ</button>' +
      '<a class="btn btn-sm btn-primary" href="https://t.me/WKUGG_19_Bot?start=ask" target="_blank" rel="noopener">' + ICONS.send + ' በቦቱ ጠይቅ</a>';
    renderSubpageView({ title: d.title || 'ጽሑፍ', subtitle: (d.topic || sub || '') + ' • ' + mins + ' ደቂቃ ንባብ', bodyHtml, footerHtml, rightHtml: bookmarkRightHtml(url) });
    bindBookmarkBtn(url, { kind: 'article', key: url, title: d.title, sub: d.topic || sub });
    $('#art-copy')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(d.title + '\n\n' + paras.join('\n\n')); showToast('ጽሑፉ ተቀድቷል'); } catch {}
    });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openAmdeSubpage(id, isNew = true) {
  const render = async () => {
    const d = await loadJson('data/articles/' + id + '.json', null);
    if (!d) { showToast('ድርሳኑ አልተገኘም'); return; }
    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag">' + esc(d.category || 'ዓምደ ሃይማኖት') + '</span><span class="muted">ዓምደ ሃይማኖት</span></div>' +
        '<h1>' + esc(d.title || '') + '</h1>' +
        stripScripts(d.html || '') +
      '</div>';
    renderSubpageView({ title: d.title || 'ዓምደ ሃይማኖት', subtitle: d.category || 'ዓምደ ሃይማኖት', bodyHtml, rightHtml: bookmarkRightHtml('amde:' + id) });
    bindBookmarkBtn('amde:' + id, { kind: 'amde', key: id, title: d.title, sub: d.category || 'ዓምደ ሃይማኖት' });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

function renderInlineBold(str) {
  return esc(str)
    .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\s)\*([^*\s][^*]*?)\*(?=\s|$|[.,።፣፤:])/g, '$1<strong>$2</strong>');
}

function formatQnaAnswerHtml(raw) {
  let s = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?p[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();

  // Split inline bullet symbols into new lines
  s = s.replace(/\s*([☞➢❖▪►•])\s*/g, '\n@@PT@@');

  const lines = s.split(/\n+/).map(x => x.trim()).filter(Boolean);
  return lines.map(line => {
    if (line.startsWith('@@PT@@')) {
      const txt = line.replace(/^@@PT@@/, '').trim();
      return txt ? '<div class="qna-point">' + renderInlineBold(txt) + '</div>' : '';
    }
    // Markdown bullet line (* item or - item)
    if (/^[*-]\s+/.test(line)) {
      const txt = line.replace(/^[*-]\s+/, '').trim();
      return txt ? '<div class="qna-point">' + renderInlineBold(txt) + '</div>' : '';
    }
    return '<p>' + renderInlineBold(line) + '</p>';
  }).join('');
}

export function openQnaSubpage(qObj, isNew = true) {
  if (!qObj) return;
  const key = 'qna:' + qObj.q.slice(0, 48);
  const render = () => {
    const bodyHtml =
      '<div class="qna-question-box">' +
        '<span class="qna-kicker">ጋሻና ሰይፍ • ' + esc(qObj.catTitle || 'ጥያቄና መልስ') + '</span>' +
        '<h1>' + esc(qObj.q) + '</h1>' +
      '</div>' +
      '<div class="reader-sheet manuscript">' + formatQnaAnswerHtml(qObj.a) + '</div>';
    renderSubpageView({ title: 'ጋሻና ሰይፍ', subtitle: qObj.catTitle || 'ጥያቄና መልስ', bodyHtml, rightHtml: bookmarkRightHtml(key) });
    bindBookmarkBtn(key, { kind: 'qna', key, title: qObj.q, sub: qObj.catTitle || 'ጋሻና ሰይፍ', payload: qObj });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openTheologyBookPage(file, pageIdx = 0, isNew = false, targetSecIdx = null) {
  const render = async () => {
    const d = await loadJson('data/theology/' + file, null);
    if (!d?.sections?.length) return;
    const pages = buildSmartBookPages(d.sections, 3400, 5800);
    let pIdx = Math.max(0, Math.min(pageIdx, pages.length - 1));
    if (targetSecIdx !== null) {
      const found = pages.findIndex(p => p.items.some(u => u.origIdx === targetSecIdx));
      if (found >= 0) pIdx = found;
    }
    const page = pages[pIdx];
    const title = cleanBookTitle(d.title);
    const rangeLabel = page.startSec === page.endSec ? ('ርዕስ ' + (page.startSec + 1)) : ('ርዕስ ' + (page.startSec + 1) + '–' + (page.endSec + 1));

    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag">' + esc(title) + '</span><span class="muted">ገጽ ' + (pIdx + 1) + ' ከ' + pages.length + ' • ' + rangeLabel + '</span></div>' +
        page.items.map(u => '<div class="sec-block" id="sec-' + u.origIdx + '"><h2>' + esc(u.heading) + '</h2>' + u.paragraphs.map(p => '<p>' + esc(p) + '</p>').join('') + '</div>').join('') +
      '</div>';

    const footerHtml =
      '<button class="btn btn-sm" id="tb-p"' + (pIdx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
      '<button class="picker-trigger" id="tb-toc" style="flex:1"><span>ገጽ ' + (pIdx + 1) + ' / ' + pages.length + ' (' + rangeLabel + ')</span><span class="tag">ማውጫ</span></button>' +
      '<button class="btn btn-sm btn-primary" id="tb-n"' + (pIdx >= pages.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>';

    renderSubpageView({ title, subtitle: 'ገጽ ' + (pIdx + 1) + ' ከ' + pages.length + ' • ' + d.sections.length + ' ርዕሶች', bodyHtml, footerHtml });
    if (targetSecIdx !== null) setTimeout(() => document.getElementById('sec-' + targetSecIdx)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
    $('#tb-p')?.addEventListener('click', () => pIdx > 0 && openTheologyBookPage(file, pIdx - 1, false));
    $('#tb-n')?.addEventListener('click', () => pIdx < pages.length - 1 && openTheologyBookPage(file, pIdx + 1, false));
    $('#tb-toc')?.addEventListener('click', () => {
      openSheet(title + ' — ማውጫ (' + d.sections.length + ' ርዕሶች)',
        d.sections.map((s, i) => {
          const isHere = page.items.some(u => u.origIdx === i);
          return '<div class="list-row" data-tbi="' + i + '" style="' + (isHere ? 'border-color:var(--brand)' : '') + '"><div class="list-title">' + (i + 1) + '. ' + esc(s.heading || ('ክፍል ' + (i + 1))) + '</div>' + (isHere ? '<span class="tag">በዚህ ገጽ</span>' : ICONS.chevronRight) + '</div>';
        }).join('')
      );
      $$('[data-tbi]').forEach(el => el.addEventListener('click', () => { const si = Number(el.dataset.tbi); closeSheet(); openTheologyBookPage(file, pIdx, false, si); }));
    });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openShenoudaBookPage(file, chIdx = 0, isNew = false) {
  const render = async () => {
    const d = await loadJson('data/books/' + file, null);
    if (!d?.chapters?.length) return;
    let idx = Math.max(0, Math.min(chIdx, d.chapters.length - 1));
    if (isNew && idx === 0 && d.chapters.length > 1 && /title\s*page/i.test(d.chapters[0]?.title || '')) idx = 1;
    const ch = d.chapters[idx];
    const bodyHtml = '<div class="reader-sheet manuscript"><div class="reader-meta-bar"><span class="tag">' + esc(d.author || 'H. H. Pope Shenouda III') + '</span><span class="muted">Chapter ' + (idx + 1) + ' / ' + d.chapters.length + '</span></div>' + stripScripts(ch.html || '') + '</div>';
    const footerHtml =
      '<button class="btn btn-sm" id="sh-p"' + (idx <= 0 ? ' disabled' : '') + '>Prev</button>' +
      '<button class="picker-trigger" id="sh-toc" style="flex:1"><span>' + esc(ch.title) + '</span><span class="tag">' + (idx + 1) + '/' + d.chapters.length + '</span></button>' +
      '<button class="btn btn-sm btn-primary" id="sh-n"' + (idx >= d.chapters.length - 1 ? ' disabled' : '') + '>Next</button>';
    renderSubpageView({ title: d.title, subtitle: d.author || 'H. H. Pope Shenouda III', bodyHtml, footerHtml });
    $('#sh-p')?.addEventListener('click', () => idx > 0 && openShenoudaBookPage(file, idx - 1, false));
    $('#sh-n')?.addEventListener('click', () => idx < d.chapters.length - 1 && openShenoudaBookPage(file, idx + 1, false));
    $('#sh-toc')?.addEventListener('click', () => {
      openSheet(d.title + ' — Chapters', d.chapters.map((c, i) => '<div class="list-row" data-shi="' + i + '" style="' + (i === idx ? 'border-color:var(--brand)' : '') + '"><div class="list-title">' + esc(c.title) + '</div>' + (i === idx ? '<span class="tag">Current</span>' : ICONS.chevronRight) + '</div>').join(''));
      $$('[data-shi]').forEach(el => el.addEventListener('click', () => { closeSheet(); openShenoudaBookPage(file, Number(el.dataset.shi), false); }));
    });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

// =========================================================================
// GLOBAL UNIFIED OFFLINE SEARCH
// =========================================================================
export async function openGlobalSearchPage(initialQuery = '') {
  await ensureLibraryData();
  let curQ = initialQuery;
  const render = () => {
    const q = curQ.trim();
    const toolbarHtml =
      '<input class="input" id="gs-inp" value="' + esc(curQ) + '" placeholder="በመላው ካዝናው ውስጥ ፈልግ (ለምሳሌ፦ ጭንቀት፣ ታቦት፣ ንስሐ፣ ጋብቻ)..." style="flex:1">' +
      '<button class="btn btn-primary btn-sm" id="gs-go">' + ICONS.search + ' ፈልግ</button>';

    let bodyHtml = '';
    if (q.length < 2) {
      const quickTopics = ['ጭንቀት', 'ንስሐ', 'ጋብቻ', 'ታቦት', 'ጾም', 'ጸሎት', 'ሱስ', 'ምሥጢረ ሥላሴ'];
      bodyHtml =
        '<div class="card"><div class="card-title">ፈጣን የፍለጋ ርዕሶች</div>' +
        '<div class="muted mt-8">በአንድ ጊዜ ከመጽሐፍ ቅዱስ፣ ከአባቶች መጻሕፍት፣ ከኦርቶ-ሳይኮሎጂ፣ ከዓምደ ሃይማኖት፣ ከትምህርቶችና ከጋሻና ሰይፍ ይፈልጋል።</div>' +
        '<div class="row mt-12">' + quickTopics.map(t => '<button class="pill" data-gqt="' + t + '">' + t + '</button>').join('') + '</div></div>';
    } else {
      const bBooks = [...(LSTATE.bibleIdx?.books || []), ...(LSTATE.bibleIdx?.orderBooks || [])].filter(b => b.title.includes(q)).slice(0, 6);
      const thHits = LSTATE.theology.filter(b => b.title.includes(q)).slice(0, 6);
      const qHits = LSTATE.qna.filter(x => x.q.includes(q) || x.a.includes(q)).slice(0, 10);
      const opHits = LSTATE.orthopsych.filter(x => x.title.includes(q) || (x.topic || '').includes(q)).slice(0, 10);
      const amHits = LSTATE.amde.filter(x => x.title.includes(q)).slice(0, 8);
      const teHits = LSTATE.teachings.filter(x => x.title.includes(q)).slice(0, 10);

      if (bBooks.length) bodyHtml += '<div class="search-group-label">መጽሐፍ ቅዱስ (' + bBooks.length + ')</div>' + bBooks.map(b => '<div class="list-row" data-gb="' + b.id + '"><div><div class="list-title">' + esc(b.title) + '</div><div class="list-sub">' + b.chaptersCount + ' ምዕራፎች</div></div>' + ICONS.chevronRight + '</div>').join('');
      if (thHits.length) bodyHtml += '<div class="search-group-label">የአባቶች መጻሕፍት (' + thHits.length + ')</div>' + thHits.map(b => '<div class="list-row" data-gth="' + esc(b.file) + '"><div><div class="list-title">' + esc(cleanBookTitle(b.title)) + '</div><div class="list-sub">' + b.sectionsCount + ' ርዕሶች</div></div>' + ICONS.chevronRight + '</div>').join('');
      if (qHits.length) bodyHtml += '<div class="search-group-label">ጋሻና ሰይፍ (' + qHits.length + ')</div>' + qHits.map(x => '<div class="list-row" data-gq="' + LSTATE.qna.indexOf(x) + '"><div><div class="list-title">' + esc(x.q) + '</div><div class="list-sub">' + esc(x.catTitle) + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      if (opHits.length) bodyHtml += '<div class="search-group-label">ኦርቶ-ሳይኮሎጂ (' + opHits.length + ')</div>' + opHits.map(x => '<div class="list-row" data-ga="data/orthopsychology/' + esc(x.file) + '" data-gas="' + esc(x.topic) + '"><div><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.topic) + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      if (amHits.length) bodyHtml += '<div class="search-group-label">ዓምደ ሃይማኖት (' + amHits.length + ')</div>' + amHits.map(x => '<div class="list-row" data-gam="' + esc(x.id) + '"><div><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.category || '') + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      if (teHits.length) bodyHtml += '<div class="search-group-label">ትምህርቶች (' + teHits.length + ')</div>' + teHits.map(x => '<div class="list-row" data-ga="data/teachings/' + esc(x.file) + '" data-gas="' + esc(x.topic) + '"><div><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.topic) + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      if (!bodyHtml) {
        bodyHtml = '<div class="card"><div class="muted">ለ«' + esc(q) + '» ቀጥተኛ ውጤት አልተገኘም። ለግል ወይም ጥልቅ መንፈሳዊ ጥያቄ በ@WKUGG_19_Bot መላክ ትችላለህ።</div><a class="btn btn-primary mt-12" style="width:100%" href="https://t.me/WKUGG_19_Bot?start=ask" target="_blank" rel="noopener">በ@WKUGG_19_Bot ጠይቅ ' + ICONS.external + '</a></div>';
      }
    }

    renderSubpageView({ title: 'ዓለም-አቀፍ ፍለጋ', subtitle: 'በመላው ካዝናው (ያለ ኢንተርኔት)', bodyHtml, toolbarHtml });
    const run = () => { curQ = $('#gs-inp')?.value || ''; render(); };
    $('#gs-go')?.addEventListener('click', run);
    $('#gs-inp')?.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    $$('[data-gqt]').forEach(b => b.addEventListener('click', () => { curQ = b.dataset.gqt; render(); }));
    $$('[data-gb]').forEach(el => el.addEventListener('click', () => { clearSubpages(); if (LSTATE.onJumpBible) LSTATE.onJumpBible(Number(el.dataset.gb), 0); }));
    $$('[data-gth]').forEach(el => el.addEventListener('click', () => openTheologyBookPage(el.dataset.gth, 0, true)));
    $$('[data-gq]').forEach(el => el.addEventListener('click', () => openQnaSubpage(LSTATE.qna[Number(el.dataset.gq)], true)));
    $$('[data-ga]').forEach(el => el.addEventListener('click', () => openArticleSubpage(el.dataset.ga, el.dataset.gas, true)));
    $$('[data-gam]').forEach(el => el.addEventListener('click', () => openAmdeSubpage(el.dataset.gam, true)));
  };
  pushSubpage(render);
}
