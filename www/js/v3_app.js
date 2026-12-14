import { ICONS } from './v3_icons.js';
import { ET_MONTHS, PSALM_WEEKDAY_SCHEDULE, gregorianToEthiopian, calculateBahireHasab } from './v3_calendar.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const stripScripts = (h) => String(h ?? '').replace(/<script[\s\S]*?<\/script>/gi, '');

const CACHE = {};
async function loadJson(url, fallback = null) {
  if (CACHE[url]) return CACHE[url];
  try {
    const r = await fetch(url);
    if (!r.ok) return fallback;
    const d = await r.json();
    CACHE[url] = d;
    return d;
  } catch (_) { return fallback; }
}

const getStore = (k, def) => { try { const v = localStorage.getItem('wkugg_v3_' + k); return v ? JSON.parse(v) : def; } catch { return def; } };
const setStore = (k, val) => { try { localStorage.setItem('wkugg_v3_' + k, JSON.stringify(val)); } catch {} };

let toastTimer;
function showToast(msg) {
  const el = $('#v3-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// =========================================================================
// APPEARANCE (THEME, ETHIOPIC FONT, SIZE)
// =========================================================================
let readerSize = Number(getStore('fontSize', 16.5));
function applyAppearance() {
  document.documentElement.setAttribute('data-theme', getStore('theme', 'parchment'));
  document.documentElement.setAttribute('data-font', getStore('font', 'noto'));
  document.documentElement.style.setProperty('--reader-size', readerSize + 'px');
}

function openAppearanceSheet() {
  const curTheme = getStore('theme', 'parchment');
  const curFont = getStore('font', 'noto');
  openSheet(
    '<div class="card-head"><h3 class="card-title">የንባብ ገጽታ እና ፊደል</h3><button class="icon-btn" id="sh-x">' + ICONS.close + '</button></div>' +
    '<div class="muted" style="margin-bottom:6px">የገጽታ ቀለም</div>' +
    '<div class="grid-3" style="margin-bottom:14px">' +
      '<button class="pill ' + (curTheme === 'parchment' ? 'active' : '') + '" data-set-theme="parchment">ብራና</button>' +
      '<button class="pill ' + (curTheme === 'paper' ? 'active' : '') + '" data-set-theme="paper">ነጭ ወረቀት</button>' +
      '<button class="pill ' + (curTheme === 'dark' ? 'active' : '') + '" data-set-theme="dark">ጨለማ</button>' +
    '</div>' +
    '<div class="muted" style="margin-bottom:6px">የኢትዮጵያ ፊደል ዓይነት</div>' +
    '<div class="grid-3" style="margin-bottom:14px">' +
      '<button class="pill ' + (curFont === 'noto' ? 'active' : '') + '" data-set-font="noto">ኖቶ ሰሪፍ</button>' +
      '<button class="pill ' + (curFont === 'garima' ? 'active' : '') + '" data-set-font="garima">አባ ገሪማ</button>' +
      '<button class="pill ' + (curFont === 'shiromeda' ? 'active' : '') + '" data-set-font="shiromeda">ሽሮሜዳ</button>' +
    '</div>' +
    '<div class="muted" style="margin-bottom:6px">የፊደል መጠን (' + readerSize.toFixed(1) + 'px)</div>' +
    '<div class="row">' +
      '<button class="btn" id="ap-dn" style="flex:1">አሳንስ (A-)</button>' +
      '<button class="btn" id="ap-rst">መደበኛ</button>' +
      '<button class="btn" id="ap-up" style="flex:1">አጉላ (A+)</button>' +
    '</div>'
  );
  $('#sh-x')?.addEventListener('click', closeSheet);
  $$('[data-set-theme]').forEach(b => b.addEventListener('click', () => { setStore('theme', b.dataset.setTheme); applyAppearance(); openAppearanceSheet(); }));
  $$('[data-set-font]').forEach(b => b.addEventListener('click', () => { setStore('font', b.dataset.setFont); applyAppearance(); openAppearanceSheet(); }));
  $('#ap-dn')?.addEventListener('click', () => { readerSize = Math.max(13.5, readerSize - 1); setStore('fontSize', readerSize); applyAppearance(); openAppearanceSheet(); });
  $('#ap-up')?.addEventListener('click', () => { readerSize = Math.min(23, readerSize + 1); setStore('fontSize', readerSize); applyAppearance(); openAppearanceSheet(); });
  $('#ap-rst')?.addEventListener('click', () => { readerSize = 16.5; setStore('fontSize', readerSize); applyAppearance(); openAppearanceSheet(); });
}

// =========================================================================
// OVERLAY READER & SHEET
// =========================================================================
function openReader(title, subtitle, bodyHtml, toolbarHtml = '') {
  $('#reader-title').textContent = title;
  $('#reader-sub').textContent = subtitle || '';
  $('#reader-body').innerHTML = bodyHtml;
  const tb = $('#reader-toolbar');
  if (toolbarHtml) { tb.innerHTML = toolbarHtml; tb.style.display = 'flex'; }
  else { tb.innerHTML = ''; tb.style.display = 'none'; }
  $('#reader-overlay').classList.add('open');
  $('#reader-body').scrollTop = 0;
}
function closeReader() { $('#reader-overlay').classList.remove('open'); }
function openSheet(html) { $('#sheet-content').innerHTML = html; $('#sheet-backdrop').classList.add('open'); }
function closeSheet() { $('#sheet-backdrop').classList.remove('open'); }

const STATE = {
  today: gregorianToEthiopian(new Date()),
  bibleLoaded: false, libLoaded: false, psychLoaded: false, hubLoaded: false,
  bibleSub: 'read', libSub: 'prayers', psychSub: 'articles',
  bibleIdx: null, andimtaIdx: [],
  curBook: null, curBookData: null, curBookAndimta: null, curChIdx: 0,
  inlineAndimta: getStore('inline_andimta', false),
  openVerses: {},
  prayersIdx: [], theologyIdx: [], amdeIdx: [], teachingsIdx: [], qnaAll: [], shenoudaIdx: [],
  psychIdx: [], psychPage: 30, teachPage: 30
};

function saveContinue(item) {
  setStore('continue_reading', { ...item, ts: Date.now() });
  renderContinueCard();
}

function switchTab(tab) {
  $$('.tab-view').forEach(v => v.classList.toggle('active', v.id === 'view-' + tab));
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (tab === 'bible' && !STATE.bibleLoaded) initBible();
  if (tab === 'library' && !STATE.libLoaded) initLibrary();
  if (tab === 'psych' && !STATE.psychLoaded) initPsych();
  if (tab === 'hub' && !STATE.hubLoaded) initHub();
}

// =========================================================================
// TAB 1: DAILY (ETHIOPIAN DATE, WUDASIE, PSALMS SCHEDULE, SYNAXARIUM, GITSAWE, BAHIRE HASAB)
// =========================================================================
const GITSAWE_MAP = {
  negh: 'ነግህ (የጠዋት)', kidase: 'ቅዳሴ', msbak: 'ምስባክ', wengel: 'ወንጌል',
  melikt: 'መልእክት', paul: 'ጳውሎስ', catholic: 'ካቶሊክ', gibreHawaryat: 'የሐዋርያት ሥራ',
  acts: 'የሐዋርያት ሥራ', mezmur: 'መዝሙር', text: '', geez: 'ግዕዝ', amharic: 'አማርኛ', ref: 'ምንባብ'
};

function renderLiturgicalObj(obj, depth = 0) {
  if (obj == null) return '';
  if (typeof obj === 'string' || typeof obj === 'number') {
    const s = String(obj).trim();
    return s ? '<p style="margin:4px 0">' + esc(s) + '</p>' : '';
  }
  if (Array.isArray(obj)) return obj.map(x => renderLiturgicalObj(x, depth + 1)).join('');
  if (typeof obj === 'object') {
    let out = '';
    for (const [k, v] of Object.entries(obj)) {
      if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
      if (['id', 'date', 'order', 'monthIndex'].includes(k)) continue;
      const lbl = GITSAWE_MAP[k] !== undefined ? GITSAWE_MAP[k] : k;
      const inner = renderLiturgicalObj(v, depth + 1);
      if (!inner) continue;
      out += lbl
        ? '<div style="margin:10px 0;padding-left:' + (depth ? 12 : 0) + 'px;border-left:' + (depth ? '2px solid var(--border)' : 'none') + '"><div style="font-size:12px;font-weight:700;color:var(--gold)">' + esc(lbl) + '</div>' + inner + '</div>'
        : inner;
    }
    return out;
  }
  return '';
}

async function initDaily() {
  const t = STATE.today;
  const psToday = PSALM_WEEKDAY_SCHEDULE[t.weekdayIdx] || PSALM_WEEKDAY_SCHEDULE[0];

  $('#daily-date').textContent = t.formatted;
  $('#daily-meta').textContent = t.evangelist + ' • የዓመቱ ' + t.dayOfYear + 'ኛ ቀን';
  $('#today-wudasie-val').textContent = 'የ' + t.dayName + ' ውዳሴ ማርያም';
  $('#today-psalm-val').textContent = psToday.label;

  $('#btn-today-wudasie')?.addEventListener('click', () => openWudasieMaryam(t.weekdayIdx));
  $('#btn-today-psalm')?.addEventListener('click', () => openMezmureDawit(psToday.start - 1));

  renderContinueCard();
  renderHabits();
  renderBahireHasab(t.year);

  const mSel = $('#daily-month');
  const dSel = $('#daily-day');
  mSel.innerHTML = ET_MONTHS.map((m, i) => '<option value="' + (i + 1) + '"' + (i + 1 === t.month ? ' selected' : '') + '>' + m + '</option>').join('');
  dSel.innerHTML = Array.from({ length: 30 }, (_, i) => '<option value="' + (i + 1) + '"' + (i + 1 === t.day ? ' selected' : '') + '>' + (i + 1) + '</option>').join('');

  const onPick = () => {
    const m = Number(mSel.value) || t.month;
    const d = Number(dSel.value) || t.day;
    loadDailySynaxarium(m, d);
    loadDailyGitsawe(m, d);
  };
  mSel.addEventListener('change', onPick);
  dSel.addEventListener('change', onPick);
  $('#bh-calc-btn')?.addEventListener('click', () => renderBahireHasab(Number($('#bh-year').value) || t.year));

  await Promise.all([loadDailySynaxarium(t.month, t.day), loadDailyGitsawe(t.month, t.day)]);
}

function renderContinueCard() {
  const slot = $('#continue-slot');
  const c = getStore('continue_reading', null);
  if (!slot || !c) { if (slot) slot.innerHTML = ''; return; }
  slot.innerHTML =
    '<div class="list-row" id="btn-continue" style="border-left:3px solid var(--gold)">' +
      '<div><div class="list-sub" style="color:var(--gold);font-weight:700">ካቆምክበት ቀጥል</div>' +
      '<div class="list-title">' + esc(c.title) + '</div>' +
      '<div class="list-sub">' + esc(c.sub || '') + '</div></div>' +
      '<span class="tag">ክፈት</span>' +
    '</div>';
  $('#btn-continue')?.addEventListener('click', async () => {
    if (c.type === 'bible') {
      switchTab('bible');
      if (!STATE.bibleLoaded) await initBible();
      STATE.bibleSub = 'read';
      $$('[data-bsub]').forEach(b => b.classList.toggle('active', b.dataset.bsub === 'read'));
      await selectBibleBook(c.bookId, c.chIdx || 0, true);
    } else if (c.type === 'theology') {
      openTheologyBook({ file: c.file, title: c.title }, c.secIdx || 0);
    } else if (c.type === 'psych') {
      openArticleFile('data/orthopsychology/' + c.file, 'ኦርቶ-ሳይኮሎጂ');
    } else if (c.type === 'teaching') {
      openArticleFile('data/teachings/' + c.file, 'የማኅበረ ቅዱሳን ትምህርት');
    }
  });
}

async function loadDailySynaxarium(month, day) {
  const doy = Math.min(366, Math.max(1, (month - 1) * 30 + day));
  const box = $('#daily-synaxarium');
  box.innerHTML = '<div class="muted">በመጫን ላይ...</div>';
  const list = await loadJson('data/synaxarium/' + doy + '.json', []);
  if (!Array.isArray(list) || !list.length) {
    box.innerHTML = '<div class="muted">ለዚህ ቀን የስንክሳር ጽሑፍ አልተገኘም።</div>';
    return;
  }
  box.innerHTML = list.map((it, i) =>
    '<div class="list-row" data-syn="' + i + '">' +
      '<div><div class="list-title">' + esc(it.title || 'የዕለቱ ስንክሳር') + '</div>' +
      '<div class="list-sub">' + esc(it.type || (ET_MONTHS[month - 1] + ' ' + day)) + '</div></div>' +
      ICONS.chevronRight +
    '</div>'
  ).join('');
  box.querySelectorAll('[data-syn]').forEach(el => el.addEventListener('click', () => {
    const it = list[Number(el.dataset.syn)];
    const html = String(it.story || '').split(/\n+/).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('');
    openReader(it.title || 'ስንክሳር', ET_MONTHS[month - 1] + ' ' + day + ' • ' + (it.type || ''), html);
  }));
}

async function loadDailyGitsawe(month, day) {
  const box = $('#daily-gitsawe');
  box.innerHTML = '<div class="muted">በመጫን ላይ...</div>';
  const gIdx = await loadJson('data/gitsawe/index.json', []);
  const entry = Array.isArray(gIdx) ? gIdx[month - 1] : null;
  const fileName = typeof entry === 'string'
    ? (entry.endsWith('.json') ? entry : entry + '.json')
    : (entry?.file || String(month).padStart(2, '0') + '-meskerem.json');
  const gData = await loadJson('data/gitsawe/' + fileName, null);
  const key = String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  const dayObj = gData?.days?.find(x => x.date === key) || gData?.days?.[day - 1];
  if (!dayObj) { box.innerHTML = '<div class="muted">ለዚህ ቀን ግጻዌ አልተገኘም።</div>'; return; }
  box.innerHTML =
    '<div class="list-title">' + esc(dayObj.title || (ET_MONTHS[month - 1] + ' ' + day)) + '</div>' +
    '<div class="list-sub" style="margin-bottom:10px">' + esc(gData.season || '') + '</div>' +
    '<button class="btn btn-primary btn-sm" id="btn-open-gitsawe">የዕለቱን ሙሉ ግጻዌ ክፈት</button>';
  $('#btn-open-gitsawe')?.addEventListener('click', () => {
    openReader('ግጻዌ — ' + ET_MONTHS[month - 1] + ' ' + day, dayObj.title || '', renderLiturgicalObj(dayObj));
  });
}

function renderBahireHasab(year) {
  const bh = calculateBahireHasab(year);
  if ($('#bh-year')) $('#bh-year').value = bh.year;
  $('#bh-output').innerHTML =
    '<div class="grid-2 mt-8">' +
      '<div class="stat-tile"><div class="stat-lb">ዓመተ ዓለም / ወንጌላዊ</div><div style="font-weight:700;font-size:13.5px">' + bh.ameteAlem + ' • ' + bh.evangelist + '</div></div>' +
      '<div class="stat-tile"><div class="stat-lb">መስከረም 1 / መባጃ ሐመር</div><div style="font-weight:700;font-size:13.5px">' + bh.meskerem1Day + ' • ' + bh.mebajaHamer + '</div></div>' +
      '<div class="stat-tile"><div class="stat-lb">ወንበር / አበቅቴ</div><div style="font-weight:700;font-size:13.5px">' + bh.wenber + ' / ' + bh.abekte + '</div></div>' +
      '<div class="stat-tile"><div class="stat-lb">በዓለ መጥቅዕ</div><div style="font-weight:700;font-size:13.5px">' + bh.metki + '</div></div>' +
    '</div>' +
    '<div class="grid-2 mt-8">' +
      bh.feasts.map(f =>
        '<div style="padding:8px 10px;border-radius:9px;border:1px solid var(--border);background:var(--surface)">' +
          '<div style="font-size:12px;font-weight:700">' + f.name + '</div>' +
          '<div style="font-size:12px;color:var(--gold);font-weight:700">' + f.date + ' <span class="muted">(' + f.note + ')</span></div>' +
        '</div>'
      ).join('') +
    '</div>';
}

const HABITS = [
  { id: 'morning_pray', label: 'የጠዋት ጸሎት (የዘወትር ጸሎት እና ውዳሴ ማርያም)' },
  { id: 'bible_read', label: 'የዕለቱ የመጽሐፍ ቅዱስ ንባብ' },
  { id: 'evening_pray', label: 'የማታ ጸሎት እና ራስን መመርመር' },
  { id: 'study_focus', label: 'የትምህርት ታማኝነት (ትኩረት ያለው ጥናት)' },
  { id: 'charity', label: 'በጎ ሥራ ወይም ወንድምን መጠየቅ' }
];
function renderHabits() {
  const key = 'habits_' + STATE.today.gitsaweKey;
  const done = getStore(key, {});
  const cnt = HABITS.filter(h => done[h.id]).length;
  $('#habits-pct').textContent = cnt + ' / ' + HABITS.length;
  $('#habits-bar').style.width = Math.round((cnt / HABITS.length) * 100) + '%';
  $('#habits-list').innerHTML = HABITS.map(h =>
    '<div class="habit-row ' + (done[h.id] ? 'done' : '') + '" data-hid="' + h.id + '">' +
      '<div class="habit-box">' + (done[h.id] ? ICONS.check : '') + '</div>' +
      '<div>' + h.label + '</div>' +
    '</div>'
  ).join('');
  $$('[data-hid]').forEach(el => el.addEventListener('click', () => {
    done[el.dataset.hid] = !done[el.dataset.hid];
    setStore(key, done);
    renderHabits();
  }));
}

// =========================================================================
// TAB 2: BIBLE & AUTHENTIC ANDIMTA STUDY ENGINE (73 PRINT / 81 CANON + 5,603 ANDIMTA VERSES)
// =========================================================================
function getBibleDivision(b) {
  const id = Number(b.id);
  if (b.group && b.group.includes('ሥርዓት')) return 'የሥርዓት መጻሕፍት';
  if (id <= 5) return 'ኦሪት (ሕግ)';
  if (id <= 26) return 'ታሪክ';
  if (id <= 34) return 'ጥበብና መዝሙር';
  if (id <= 54) return 'ነቢያት';
  if (id <= 58) return '፬ቱ ወንጌላት';
  if (id === 59) return 'የሐዋርያት ሥራ';
  if (id === 81) return 'ትንቢት (ራእይ)';
  return 'መልእክታት';
}

function normalizeBibleChapters(data) {
  const raw = data?.chapters || [];
  return raw.map((ch, idx) => {
    const num = ch?.chapter || ch?.chapterNumber || ch?.number || (idx + 1);
    const vr = Array.isArray(ch) ? ch : (ch?.verses || ch?.text || []);
    const verses = Array.isArray(vr) ? vr.map((v, vi) => {
      if (typeof v === 'string') return { num: vi + 1, text: v };
      return { num: v?.verse || v?.verseNumber || v?.number || (vi + 1), text: v?.text || v?.content || '' };
    }).filter(v => v.text) : [];
    return { num, verses };
  });
}

async function initBible() {
  STATE.bibleLoaded = true;
  STATE.bibleIdx = await loadJson('data/bible/index.json', { books: [], orderBooks: [] });
  STATE.andimtaIdx = await loadJson('data/andimta/index.json', []);
  if (!STATE.amdeIdx.length) STATE.amdeIdx = await loadJson('data/articles/index.json', []);
  if (!STATE.qnaAll.length) STATE.qnaAll = await loadJson('data/qanda/all_qna.json', []);
  if (!STATE.teachingsIdx.length) STATE.teachingsIdx = await loadJson('data/teachings/index.json', []);

  $$('[data-bsub]').forEach(btn => btn.addEventListener('click', () => {
    STATE.bibleSub = btn.dataset.bsub;
    $$('[data-bsub]').forEach(b => b.classList.toggle('active', b === btn));
    renderBibleSub();
  }));

  const last = getStore('last_bible', { bookId: 58, chIdx: 0 });
  await selectBibleBook(last.bookId, last.chIdx || 0, false);
  renderBibleSub();
}

function getAllBibleBooks() {
  return [...(STATE.bibleIdx?.books || []), ...(STATE.bibleIdx?.orderBooks || [])];
}

async function selectBibleBook(bookId, chIdx = 0, renderNow = true) {
  const all = getAllBibleBooks();
  const book = all.find(b => Number(b.id) === Number(bookId)) || all[0];
  if (!book) return;
  STATE.curBook = book;
  const hasAndm = STATE.andimtaIdx.some(a => Number(a.bookId) === Number(book.id));
  const [rawBook, rawAndm] = await Promise.all([
    loadJson('data/bible/' + (book.file || ('book_' + book.id + '.json')), null),
    hasAndm ? loadJson('data/andimta/book_' + book.id + '.json', null) : Promise.resolve(null)
  ]);
  STATE.curBookData = { ...book, chapters: normalizeBibleChapters(rawBook) };
  STATE.curBookAndimta = rawAndm;
  STATE.curChIdx = Math.max(0, Math.min(chIdx, Math.max(0, STATE.curBookData.chapters.length - 1)));
  setStore('last_bible', { bookId: book.id, chIdx: STATE.curChIdx });
  saveContinue({ type: 'bible', bookId: book.id, chIdx: STATE.curChIdx, title: book.title + ' ምዕራፍ ' + (STATE.curBookData.chapters[STATE.curChIdx]?.num || 1), sub: 'መጽሐፍ ቅዱስ እና አንድምታ' });
  if (renderNow) renderBibleSub();
}

function renderBibleSub() {
  const wrap = $('#bible-body');
  if (STATE.bibleSub === 'read') renderBibleReader(wrap);
  else if (STATE.bibleSub === 'andimta') renderAndimtaShelf(wrap);
  else if (STATE.bibleSub === 'search') renderBibleSearch(wrap);
  else if (STATE.bibleSub === 'notes') renderBibleNotes(wrap);
}

function renderBibleReader(wrap) {
  const b = STATE.curBookData;
  if (!b) { wrap.innerHTML = '<div class="muted">በመጫን ላይ...</div>'; return; }
  const ch = b.chapters[STATE.curChIdx] || { num: 1, verses: [] };
  const chAndm = STATE.curBookAndimta?.chapters?.[String(ch.num)] || null;
  const hasChAndm = chAndm && Object.keys(chAndm).length > 0;
  const highlights = getStore('highlights', {});
  const notes = getStore('notes', {});
  const readChapters = getStore('read_chapters', {});
  const chKey = b.id + ':' + ch.num;
  const isRead = Boolean(readChapters[chKey]);

  wrap.innerHTML =
    '<div class="card" style="padding:12px">' +
      '<div class="row between">' +
        '<div>' +
          '<span class="tag">' + esc(b.group || '') + ' • ' + esc(getBibleDivision(b)) + '</span>' +
          (hasChAndm ? ' <span class="tag">አንድምታ አለው</span>' : '') +
          '<h3 style="margin:6px 0 0;font-size:17px">' + esc(b.title) + ' — ምዕራፍ ' + ch.num + '</h3>' +
        '</div>' +
        '<button class="btn btn-primary btn-sm" id="btn-pick-book">መጽሐፍ ምረጥ</button>' +
      '</div>' +
      '<div class="row between mt-8">' +
        '<button class="btn btn-sm" id="btn-prev-ch"' + (STATE.curChIdx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
        '<button class="btn btn-sm" id="btn-pick-ch">ምዕራፍ ' + ch.num + ' / ' + b.chapters.length + '</button>' +
        '<button class="btn btn-sm" id="btn-next-ch"' + (STATE.curChIdx >= b.chapters.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>' +
      '</div>' +
      (hasChAndm
        ? '<div class="row between mt-8" style="padding-top:8px;border-top:1px solid var(--border)">' +
            '<span class="muted">የሊቃውንት አንድምታ በጥቅሱ ሥር</span>' +
            '<button class="btn btn-sm ' + (STATE.inlineAndimta ? 'btn-primary' : '') + '" id="btn-toggle-andimta">' + (STATE.inlineAndimta ? 'ሁሉንም አንድምታ ዝጋ' : 'ሁሉንም አንድምታ ክፈት') + '</button>' +
          '</div>'
        : '') +
    '</div>' +

    '<div class="card" style="padding:12px 10px">' +
      '<div class="muted" style="font-size:11.5px;margin-bottom:8px;padding:0 6px">ማንኛውንም ጥቅስ ሲነኩ የጥናት ሳጥን (አንድምታ፣ ቀለም መቀቢያ፣ ማስታወሻና ተዛማጅ ምንጮች) ይከፈታል።</div>' +
      ch.verses.map(v => {
        const vk = b.id + ':' + ch.num + ':' + v.num;
        const hl = highlights[vk] ? 'hl-' + highlights[vk] : '';
        const hasNote = Boolean(notes[vk]);
        const vAndm = chAndm?.[String(v.num)] || '';
        const isVOpen = Boolean(STATE.inlineAndimta || STATE.openVerses[vk]);
        return '<div class="verse-wrap ' + hl + '" data-vnum="' + v.num + '">' +
          '<span class="v-num">' + v.num + '</span>' + esc(v.text) +
          (vAndm ? '<button type="button" class="v-andimta-btn ' + (isVOpen ? 'open' : '') + '" data-toggle-va="' + vk + '">' + (isVOpen ? 'አንድምታ ዝጋ' : 'አንድምታ') + '</button>' : '') +
          (hasNote ? '<span class="v-note-mark">' + ICONS.note + '</span>' : '') +
          (vAndm && isVOpen
            ? '<div class="inline-andimta"><span class="inline-andimta-label">የሊቃውንት አንድምታ (ቁ. ' + v.num + ')</span>' + formatAndimtaHtml(vAndm) + '</div>'
            : '') +
        '</div>';
      }).join('') +
      '<div class="row between mt-12" style="padding:10px 6px 2px;border-top:1px solid var(--border)">' +
        '<button class="btn btn-sm ' + (isRead ? 'btn-primary' : '') + '" id="btn-mark-read">' + (isRead ? 'ተነብቧል' : 'ምዕራፉን እንደተነበበ መዝግብ') + '</button>' +
        (STATE.curChIdx < b.chapters.length - 1 ? '<button class="btn btn-sm btn-primary" id="btn-next-bottom">ቀጣይ ምዕራፍ</button>' : '') +
      '</div>' +
    '</div>';

  const goCh = (idx) => {
    STATE.curChIdx = idx;
    setStore('last_bible', { bookId: b.id, chIdx: idx });
    saveContinue({ type: 'bible', bookId: b.id, chIdx: idx, title: b.title + ' ምዕራፍ ' + (b.chapters[idx]?.num || 1), sub: 'መጽሐፍ ቅዱስ እና አንድምታ' });
    renderBibleReader(wrap);
    window.scrollTo(0, 0);
  };
  $('#btn-prev-ch')?.addEventListener('click', () => { if (STATE.curChIdx > 0) goCh(STATE.curChIdx - 1); });
  $('#btn-next-ch')?.addEventListener('click', () => { if (STATE.curChIdx < b.chapters.length - 1) goCh(STATE.curChIdx + 1); });
  $('#btn-next-bottom')?.addEventListener('click', () => goCh(STATE.curChIdx + 1));
  $('#btn-pick-book')?.addEventListener('click', openBookPickerSheet);
  $('#btn-toggle-andimta')?.addEventListener('click', () => {
    STATE.inlineAndimta = !STATE.inlineAndimta;
    setStore('inline_andimta', STATE.inlineAndimta);
    renderBibleReader(wrap);
  });
  $('#btn-mark-read')?.addEventListener('click', () => {
    if (readChapters[chKey]) delete readChapters[chKey]; else readChapters[chKey] = true;
    setStore('read_chapters', readChapters);
    showToast(readChapters[chKey] ? 'ምዕራፉ እንደተነበበ ተመዝግቧል' : 'ምዝገባው ተነሥቷል');
    renderBibleReader(wrap);
  });
  $('#btn-pick-ch')?.addEventListener('click', () => {
    openSheet(
      '<div class="card-head"><h3 class="card-title">' + esc(b.title) + ' — ምዕራፍ ምረጥ</h3><button class="icon-btn" id="sh-x">' + ICONS.close + '</button></div>' +
      '<div class="ch-grid">' + b.chapters.map((c, i) =>
        '<button class="ch-btn ' + (i === STATE.curChIdx ? 'active' : '') + (readChapters[b.id + ':' + c.num] ? ' read-mark' : '') + '" data-ci="' + i + '">' + c.num + '</button>'
      ).join('') + '</div>'
    );
    $('#sh-x')?.addEventListener('click', closeSheet);
    $$('[data-ci]').forEach(btn => btn.addEventListener('click', () => { closeSheet(); goCh(Number(btn.dataset.ci)); }));
  });
  wrap.querySelectorAll('[data-toggle-va]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const k = btn.dataset.toggleVa;
    if (STATE.inlineAndimta) {
      STATE.inlineAndimta = false;
      setStore('inline_andimta', false);
      STATE.openVerses = {};
    } else {
      STATE.openVerses[k] = !STATE.openVerses[k];
    }
    renderBibleReader(wrap);
  }));
  wrap.querySelectorAll('[data-vnum]').forEach(el => el.addEventListener('click', () => {
    const vNum = Number(el.dataset.vnum);
    const vObj = ch.verses.find(x => x.num === vNum);
    if (vObj) openVerseStudySheet(b, ch.num, vObj, chAndm?.[String(vNum)] || '');
  }));
}

function openBookPickerSheet() {
  const andmIds = new Set(STATE.andimtaIdx.map(x => Number(x.bookId)));
  let tab = 'ብሉይ ኪዳን';
  const draw = () => {
    const list = tab === 'ሥርዓት'
      ? (STATE.bibleIdx.orderBooks || [])
      : (STATE.bibleIdx.books || []).filter(b => b.group === tab);
    openSheet(
      '<div class="card-head"><div><h3 class="card-title">መጽሐፍ ምረጥ (73 በጥራዝ • 81 ቀኖና)</h3>' +
      '<div class="list-sub">46 ብሉይ እና 27 ሐዲስ በአንድ ጥራዝ • 8 የሥርዓት መጻሕፍት በቀኖና</div></div>' +
      '<button class="icon-btn" id="sh-x">' + ICONS.close + '</button></div>' +
      '<div class="subtabs">' +
        '<button class="pill ' + (tab === 'ብሉይ ኪዳን' ? 'active' : '') + '" data-bpt="ብሉይ ኪዳን">ብሉይ ኪዳን</button>' +
        '<button class="pill ' + (tab === 'ሐዲስ ኪዳን' ? 'active' : '') + '" data-bpt="ሐዲስ ኪዳን">ሐዲስ ኪዳን</button>' +
        '<button class="pill ' + (tab === 'ሥርዓት' ? 'active' : '') + '" data-bpt="ሥርዓት">የሥርዓት መጻሕፍት (2)</button>' +
        '<button class="pill ' + (tab === 'ቀኖና' ? 'active' : '') + '" data-bpt="ቀኖና">ስለ 81 ቀኖና</button>' +
      '</div>' +
      (tab === 'ቀኖና'
        ? '<p style="font-size:14px;line-height:1.85">' + esc(STATE.bibleIdx.canonNote || '') + '</p>'
        : '<div style="max-height:52vh;overflow-y:auto">' +
            list.map(bk =>
              '<div class="list-row" data-bkid="' + bk.id + '">' +
                '<div><div class="list-title">' + esc(bk.title) + '</div>' +
                '<div class="list-sub">' + esc(getBibleDivision(bk)) + ' • ' + bk.chaptersCount + ' ምዕራፎች</div></div>' +
                '<div class="row">' + (andmIds.has(Number(bk.id)) ? '<span class="tag">አንድምታ</span>' : '') + '<span class="tag">' + esc(bk.abbv) + '</span></div>' +
              '</div>'
            ).join('') +
          '</div>')
    );
    $('#sh-x')?.addEventListener('click', closeSheet);
    $$('[data-bpt]').forEach(btn => btn.addEventListener('click', () => { tab = btn.dataset.bpt; draw(); }));
    $$('[data-bkid]').forEach(el => el.addEventListener('click', async () => {
      closeSheet();
      await selectBibleBook(Number(el.dataset.bkid), 0, true);
    }));
  };
  draw();
}

function openVerseStudySheet(book, chNum, verseObj, andimtaText) {
  const vk = book.id + ':' + chNum + ':' + verseObj.num;
  const highlights = getStore('highlights', {});
  const notes = getStore('notes', {});
  const curHl = highlights[vk] || '';
  const curNote = notes[vk]?.text || '';

  const words = verseObj.text.replace(/[።፣፤፥፧?!.,"'«»‹›]/g, ' ').split(/\s+/).filter(w => w.length >= 4).slice(0, 6);
  const relAmde = STATE.amdeIdx.filter(a => a.language === 'am' && words.some(w => a.title.includes(w))).slice(0, 2);
  const relQna = STATE.qnaAll.filter(q => words.some(w => q.q.includes(w))).slice(0, 2);
  const relTeach = STATE.teachingsIdx.filter(t => words.some(w => t.title.includes(w))).slice(0, 2);

  openSheet(
    '<div class="card-head"><div><span class="tag">' + esc(book.title) + ' ' + chNum + '፥' + verseObj.num + '</span>' +
    '<h3 class="card-title" style="margin-top:4px">የጥቅስ ጥናት</h3></div>' +
    '<button class="icon-btn" id="sh-x">' + ICONS.close + '</button></div>' +

    '<div class="card" style="background:var(--surface-2);font-family:var(--reader-font);font-size:15.5px;line-height:1.85">' + esc(verseObj.text) + '</div>' +

    '<div class="card" style="border-left:3px solid var(--gold)">' +
      '<div style="font-size:12px;font-weight:700;color:var(--gold);margin-bottom:5px">የሊቃውንት አንድምታ</div>' +
      (andimtaText
        ? '<div class="inline-andimta" style="margin:4px 0 0;border:none;padding:0;background:transparent">' + formatAndimtaHtml(andimtaText) + '</div>'
        : '<div class="muted">ለዚህ መጽሐፍ የተረጋገጠ አንድምታ ገና አልተጨመረም። አሁን የተጫኑት 13ቱ የሐዲስ ኪዳን መጻሕፍት (5,603 ጥቅሶች) ናቸው።</div>') +
    '</div>' +

    '<div class="muted" style="margin-bottom:6px;font-weight:700">ቀለም መቀቢያ</div>' +
    '<div class="row" style="margin-bottom:12px">' +
      '<button class="btn btn-sm ' + (curHl === 'hope' ? 'btn-primary' : '') + '" data-hl="hope">ተስፋ</button>' +
      '<button class="btn btn-sm ' + (curHl === 'cmd' ? 'btn-primary' : '') + '" data-hl="cmd">ትእዛዝ</button>' +
      '<button class="btn btn-sm ' + (curHl === 'myst' ? 'btn-primary' : '') + '" data-hl="myst">ምሥጢር</button>' +
      '<button class="btn btn-sm ' + (curHl === 'pray' ? 'btn-primary' : '') + '" data-hl="pray">ጸሎት</button>' +
      (curHl ? '<button class="btn btn-sm" data-hl="">አጥፋ</button>' : '') +
    '</div>' +

    ((relAmde.length || relQna.length || relTeach.length)
      ? '<div class="muted" style="margin:10px 0 6px;font-weight:700">ተዛማጅ የቤተክርስቲያን ምንጮች</div>' +
        relAmde.map(a => '<div class="list-row" data-ra="' + esc(a.id) + '"><div><div class="list-title">' + esc(a.title) + '</div><div class="list-sub">ዓምደ ሃይማኖት</div></div>' + ICONS.chevronRight + '</div>').join('') +
        relQna.map((q, i) => '<div class="list-row" data-rq="' + i + '"><div><div class="list-title">' + esc(q.q) + '</div><div class="list-sub">ጋሻና ሰይፍ • ' + esc(q.catTitle) + '</div></div>' + ICONS.chevronRight + '</div>').join('') +
        relTeach.map(t => '<div class="list-row" data-rt="' + esc(t.file) + '"><div><div class="list-title">' + esc(t.title) + '</div><div class="list-sub">ማኅበረ ቅዱሳን • ' + esc(t.topic) + '</div></div>' + ICONS.chevronRight + '</div>').join('')
      : '') +

    '<div class="muted" style="margin:10px 0 6px;font-weight:700">የግል ማስታወሻ</div>' +
    '<textarea class="textarea" id="v-note-inp" rows="3" placeholder="የጥናት ማስታወሻህን እዚህ ጻፍ...">' + esc(curNote) + '</textarea>' +
    '<div class="row between mt-8">' +
      '<button class="btn btn-primary btn-sm" id="btn-save-vnote">ማስታወሻ አስቀምጥ</button>' +
      '<button class="btn btn-sm" id="btn-copy-v">' + ICONS.copy + ' ጥቅሱን ቅዳ</button>' +
    '</div>'
  );

  $('#sh-x')?.addEventListener('click', closeSheet);
  $$('[data-hl]').forEach(btn => btn.addEventListener('click', () => {
    const val = btn.dataset.hl;
    if (val) highlights[vk] = val; else delete highlights[vk];
    setStore('highlights', highlights);
    closeSheet();
    renderBibleSub();
  }));
  $('#btn-save-vnote')?.addEventListener('click', () => {
    const txt = $('#v-note-inp').value.trim();
    if (txt) notes[vk] = { text: txt, ref: book.title + ' ' + chNum + '፥' + verseObj.num, verse: verseObj.text, bookId: book.id, chIdx: chNum - 1 };
    else delete notes[vk];
    setStore('notes', notes);
    showToast('ማስታወሻው ተቀምጧል');
    closeSheet();
    renderBibleSub();
  });
  $('#btn-copy-v')?.addEventListener('click', async () => {
    const clip = '«' + verseObj.text + '»\n— ' + book.title + ' ' + chNum + '፥' + verseObj.num + (andimtaText ? '\n\nአንድምታ፦ ' + andimtaText : '');
    try { await navigator.clipboard.writeText(clip); showToast('ጥቅሱ ተቀድቷል'); } catch { showToast('መቅዳት አልተቻለም'); }
  });
  $$('[data-ra]').forEach(el => el.addEventListener('click', () => { closeSheet(); openAmdeArticle(el.dataset.ra); }));
  $$('[data-rq]').forEach(el => el.addEventListener('click', () => {
    const q = relQna[Number(el.dataset.rq)];
    closeSheet();
    openReader(q.q, q.catTitle, '<p>' + esc(q.a).replace(/\n/g, '<br>') + '</p>');
  }));
  $$('[data-rt]').forEach(el => el.addEventListener('click', () => { closeSheet(); openArticleFile('data/teachings/' + el.dataset.rt, 'የማኅበረ ቅዱሳን ትምህርት'); }));
}

function renderAndimtaShelf(wrap) {
  const totVerses = STATE.andimtaIdx.reduce((s, a) => s + Number(a.versesCovered || 0), 0);
  wrap.innerHTML =
    '<div class="card">' +
      '<div class="card-title">የሊቃውንት አንድምታ (13 መጻሕፍት • ' + totVerses + ' ጥቅሶች)</div>' +
      '<div class="muted mt-8">ማንኛውንም መጽሐፍ ሲመርጡ ቀጥታ ከአንድምታው ጋር በንባብ ገጹ ላይ ይከፈታል።</div>' +
    '</div>' +
    STATE.andimtaIdx.map(a =>
      '<div class="list-row" data-andm-id="' + a.bookId + '">' +
        '<div><div class="list-title">' + esc(a.title) + '</div>' +
        '<div class="list-sub">' + a.chaptersCovered + ' ምዕራፎች • ' + a.versesCovered + ' የተተረጎሙ ጥቅሶች</div></div>' +
        '<span class="tag">አጥና</span>' +
      '</div>'
    ).join('');
  wrap.querySelectorAll('[data-andm-id]').forEach(el => el.addEventListener('click', async () => {
    STATE.inlineAndimta = false;
    STATE.openVerses = {};
    STATE.bibleSub = 'read';
    $$('[data-bsub]').forEach(b => b.classList.toggle('active', b.dataset.bsub === 'read'));
    await selectBibleBook(Number(el.dataset.andmId), 0, true);
  }));
}

function renderBibleSearch(wrap) {
  wrap.innerHTML =
    '<div class="card">' +
      '<div class="row">' +
        '<input class="input" id="bs-q" placeholder="ቃል ወይም ሐረግ ፈልግ..." style="flex:1">' +
        '<button class="btn btn-primary" id="bs-go">' + ICONS.search + ' ፈልግ</button>' +
      '</div>' +
      '<div class="row mt-8">' +
        '<select class="select" id="bs-scope" style="flex:1">' +
          '<option value="all">በሁሉም መጻሕፍት ውስጥ</option>' +
          '<option value="ብሉይ ኪዳን">በብሉይ ኪዳን ብቻ</option>' +
          '<option value="ሐዲስ ኪዳን">በሐዲስ ኪዳን ብቻ</option>' +
        '</select>' +
      '</div>' +
    '</div>' +
    '<div id="bs-status" class="muted" style="margin:6px 4px"></div>' +
    '<div id="bs-res"></div>';

  const run = async () => {
    const q = ($('#bs-q').value || '').trim();
    if (q.length < 2) { showToast('ቢያንስ 2 ፊደል አስገባ'); return; }
    const scope = $('#bs-scope').value;
    const books = getAllBibleBooks().filter(b => scope === 'all' || b.group === scope);
    const status = $('#bs-status');
    const res = $('#bs-res');
    res.innerHTML = '';
    const hits = [];
    for (let i = 0; i < books.length; i++) {
      if (i % 6 === 0) status.textContent = 'በመፈለግ ላይ (' + (i + 1) + '/' + books.length + ')...';
      const raw = await loadJson('data/bible/' + (books[i].file || ('book_' + books[i].id + '.json')), null);
      const chs = normalizeBibleChapters(raw);
      for (let ci = 0; ci < chs.length; ci++) {
        for (const v of chs[ci].verses) {
          if (v.text.includes(q)) {
            hits.push({ book: books[i], chIdx: ci, chNum: chs[ci].num, vNum: v.num, text: v.text });
            if (hits.length >= 60) break;
          }
        }
        if (hits.length >= 60) break;
      }
      if (hits.length >= 60) break;
    }
    status.textContent = 'ለ«' + q + '» ' + hits.length + (hits.length >= 60 ? '+' : '') + ' ጥቅሶች ተገኝተዋል።';
    res.innerHTML = hits.length ? hits.map((h, i) =>
      '<div class="list-row" data-hit="' + i + '">' +
        '<div><div class="list-sub" style="color:var(--gold);font-weight:700">' + esc(h.book.title) + ' ' + h.chNum + '፥' + h.vNum + '</div>' +
        '<div style="font-size:13.5px;margin-top:3px">' + esc(h.text.slice(0, 170)) + '</div></div>' +
      '</div>'
    ).join('') : '<div class="card muted">ምንም ጥቅስ አልተገኘም።</div>';
    res.querySelectorAll('[data-hit]').forEach(el => el.addEventListener('click', async () => {
      const h = hits[Number(el.dataset.hit)];
      STATE.bibleSub = 'read';
      $$('[data-bsub]').forEach(b => b.classList.toggle('active', b.dataset.bsub === 'read'));
      await selectBibleBook(h.book.id, h.chIdx, true);
    }));
  };
  $('#bs-go')?.addEventListener('click', run);
  $('#bs-q')?.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
}

function renderBibleNotes(wrap) {
  const notes = getStore('notes', {});
  const readCh = getStore('read_chapters', {});
  const readCount = Object.keys(readCh).length;
  const entries = Object.entries(notes);
  wrap.innerHTML =
    '<div class="card"><div class="row between"><div class="card-title">የንባብ ሂደት</div><span class="tag">' + readCount + ' ምዕራፎች ተነበዋል</span></div></div>' +
    (entries.length ? entries.map(([k, n]) =>
      '<div class="card">' +
        '<div class="row between"><span class="tag">' + esc(n.ref) + '</span><button class="btn btn-sm" data-gnote="' + esc(k) + '">ወደ ምዕራፉ ሂድ</button></div>' +
        '<div class="muted mt-8">«' + esc(n.verse) + '»</div>' +
        '<div style="margin-top:6px;font-size:14px">' + esc(n.text) + '</div>' +
      '</div>'
    ).join('') : '<div class="card muted">ገና ምንም ማስታወሻ አልተቀመጠም። በንባብ ላይ ማንኛውንም ጥቅስ ነክተህ ማስታወሻ ጻፍ።</div>');
  wrap.querySelectorAll('[data-gnote]').forEach(b => b.addEventListener('click', async () => {
    const n = notes[b.dataset.gnote];
    STATE.bibleSub = 'read';
    $$('[data-bsub]').forEach(x => x.classList.toggle('active', x.dataset.bsub === 'read'));
    await selectBibleBook(n.bookId, n.chIdx || 0, true);
  }));
}

// =========================================================================
// TAB 3: PRAYERS (14), THEOLOGY BOOKS (13), AMDE (165), TEACHINGS (615), Q&A (285), SHENOUDA (15)
// =========================================================================
async function initLibrary() {
  STATE.libLoaded = true;
  const [pr, th, am, te, qa, sh] = await Promise.all([
    loadJson('data/prayers/index.json', []),
    loadJson('data/theology/index.json', []),
    loadJson('data/articles/index.json', []),
    loadJson('data/teachings/index.json', []),
    loadJson('data/qanda/all_qna.json', []),
    loadJson('data/books/index.json', [])
  ]);
  STATE.prayersIdx = pr;
  STATE.theologyIdx = th;
  STATE.amdeIdx = am;
  STATE.teachingsIdx = te;
  STATE.qnaAll = qa;
  STATE.shenoudaIdx = sh;

  $$('[data-lsub]').forEach(btn => btn.addEventListener('click', () => {
    STATE.libSub = btn.dataset.lsub;
    $$('[data-lsub]').forEach(b => b.classList.toggle('active', b === btn));
    renderLibrarySub();
  }));
  renderLibrarySub();
}

function renderLibrarySub() {
  const wrap = $('#library-body');
  if (STATE.libSub === 'prayers') {
    wrap.innerHTML = STATE.prayersIdx.map((p, i) =>
      '<div class="list-row" data-pidx="' + i + '">' +
        '<div><div class="list-title">' + esc(p.title) + '</div>' +
        '<div class="list-sub">' + esc(p.category || 'ጸሎት') + ' • ' + (Array.isArray(p.languages) ? p.languages.join(' / ') : 'am') + '</div></div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');
    wrap.querySelectorAll('[data-pidx]').forEach(el => el.addEventListener('click', () => {
      const p = STATE.prayersIdx[Number(el.dataset.pidx)];
      if (p.file === 'wudasie_maryam.json') openWudasieMaryam(STATE.today.weekdayIdx);
      else if (p.file === 'mezmure_dawit_150.json') openMezmureDawit(0);
      else openStandardPrayer(p);
    }));
  }
  else if (STATE.libSub === 'theology') {
    wrap.innerHTML = STATE.theologyIdx.map((b, i) =>
      '<div class="list-row" data-tidx="' + i + '">' +
        '<div><div class="list-title">' + esc(b.title) + '</div>' +
        '<div class="list-sub">' + b.sectionsCount + ' ክፍሎች • አማርኛ</div></div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');
    wrap.querySelectorAll('[data-tidx]').forEach(el => el.addEventListener('click', () => openTheologyBook(STATE.theologyIdx[Number(el.dataset.tidx)], 0)));
  }
  else if (STATE.libSub === 'amde') {
    wrap.innerHTML =
      '<div class="card" style="padding:10px">' +
        '<input class="input" id="amde-q" placeholder="ከ' + STATE.amdeIdx.length + ' ዓምደ ሃይማኖት ድርሳናት ፈልግ...">' +
        '<div class="row mt-8">' +
          '<select class="select" id="amde-lang" style="flex:1">' +
            '<option value="am">አማርኛ (' + STATE.amdeIdx.filter(x => x.language === 'am').length + ')</option>' +
            '<option value="all">ሁሉም ቋንቋዎች (' + STATE.amdeIdx.length + ')</option>' +
            '<option value="om">Afaan Oromoo</option>' +
            '<option value="en">English</option>' +
          '</select>' +
        '</div>' +
      '</div><div id="amde-list"></div>';
    const draw = () => {
      const q = ($('#amde-q').value || '').trim();
      const lg = $('#amde-lang').value;
      const list = STATE.amdeIdx.filter(a => (lg === 'all' || a.language === lg) && (!q || a.title.includes(q) || (a.category || '').includes(q)));
      $('#amde-list').innerHTML = list.slice(0, 80).map(a =>
        '<div class="list-row" data-aid="' + esc(a.id) + '">' +
          '<div><div class="list-title">' + esc(a.title) + '</div><div class="list-sub">' + esc(a.category || '') + '</div></div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('');
      $('#amde-list').querySelectorAll('[data-aid]').forEach(el => el.addEventListener('click', () => openAmdeArticle(el.dataset.aid)));
    };
    draw();
    $('#amde-q')?.addEventListener('input', draw);
    $('#amde-lang')?.addEventListener('change', draw);
  }
  else if (STATE.libSub === 'teachings') {
    const topics = [...new Set(STATE.teachingsIdx.map(x => x.topic).filter(Boolean))];
    wrap.innerHTML =
      '<div class="card" style="padding:10px">' +
        '<input class="input" id="teach-q" placeholder="ከ' + STATE.teachingsIdx.length + ' የማኅበረ ቅዱሳን ትምህርቶች ፈልግ...">' +
        '<select class="select mt-8" id="teach-topic">' +
          '<option value="">ሁሉም ምድቦች (' + STATE.teachingsIdx.length + ')</option>' +
          topics.map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('') +
        '</select>' +
      '</div><div id="teach-list"></div>';
    const draw = () => {
      const q = ($('#teach-q').value || '').trim();
      const tp = $('#teach-topic').value;
      const list = STATE.teachingsIdx.filter(x => (!tp || x.topic === tp) && (!q || x.title.includes(q)));
      const shown = list.slice(0, STATE.teachPage);
      $('#teach-list').innerHTML = shown.map(x =>
        '<div class="list-row" data-tf="' + esc(x.file) + '">' +
          '<div><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.topic) + ' • ' + esc(x.author || 'ማኅበረ ቅዱሳን') + '</div></div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('') + (list.length > shown.length ? '<button class="btn" style="width:100%" id="teach-more">ተጨማሪ አሳይ (' + shown.length + '/' + list.length + ')</button>' : '');
      $('#teach-list').querySelectorAll('[data-tf]').forEach(el => el.addEventListener('click', () => openArticleFile('data/teachings/' + el.dataset.tf, 'የማኅበረ ቅዱሳን ትምህርት', 'teaching', el.dataset.tf)));
      $('#teach-more')?.addEventListener('click', () => { STATE.teachPage += 40; draw(); });
    };
    draw();
    $('#teach-q')?.addEventListener('input', () => { STATE.teachPage = 30; draw(); });
    $('#teach-topic')?.addEventListener('change', () => { STATE.teachPage = 30; draw(); });
  }
  else if (STATE.libSub === 'qna') {
    const cats = [...new Set(STATE.qnaAll.map(x => x.catTitle))];
    wrap.innerHTML =
      '<div class="card" style="padding:10px">' +
        '<input class="input" id="qna-q" placeholder="ከ' + STATE.qnaAll.length + ' ጥያቄና መልሶች ፈልግ...">' +
        '<select class="select mt-8" id="qna-c">' +
          '<option value="">ሁሉም ርዕሶች (' + STATE.qnaAll.length + ')</option>' +
          cats.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('') +
        '</select>' +
      '</div><div id="qna-list"></div>';
    const draw = () => {
      const q = ($('#qna-q').value || '').trim();
      const c = $('#qna-c').value;
      const list = STATE.qnaAll.filter(x => (!c || x.catTitle === c) && (!q || x.q.includes(q) || x.a.includes(q)));
      $('#qna-list').innerHTML = list.slice(0, 60).map((it, i) =>
        '<div class="list-row" data-qi="' + i + '">' +
          '<div><div class="list-title">' + esc(it.q) + '</div><div class="list-sub">' + esc(it.catTitle) + '</div></div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('');
      $('#qna-list').querySelectorAll('[data-qi]').forEach(el => el.addEventListener('click', () => {
        const it = list[Number(el.dataset.qi)];
        openReader(it.q, it.catTitle, '<p>' + esc(it.a).replace(/\n/g, '<br>') + '</p>');
      }));
    };
    draw();
    $('#qna-q')?.addEventListener('input', draw);
    $('#qna-c')?.addEventListener('change', draw);
  }
  else if (STATE.libSub === 'shenouda') {
    wrap.innerHTML = STATE.shenoudaIdx.map((b, i) =>
      '<div class="list-row" data-si="' + i + '">' +
        '<div><div class="list-title">' + esc(b.title) + '</div>' +
        '<div class="list-sub">' + esc(b.author || 'H. H. Pope Shenouda III') + ' • ' + b.chaptersCount + ' Chapters</div></div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');
    wrap.querySelectorAll('[data-si]').forEach(el => el.addEventListener('click', () => openShenoudaBook(STATE.shenoudaIdx[Number(el.dataset.si)], 0)));
  }
}

// --- Dedicated 3-Language + Parallel Wudasie Maryam Reader ---
async function openWudasieMaryam(dayIdx = 0, langMode = 'both') {
  const data = await loadJson('data/prayers/wudasie_maryam.json', null);
  if (!data?.days?.length) { showToast('ውዳሴ ማርያም አልተገኘም'); return; }
  const idx = Math.max(0, Math.min(dayIdx, data.days.length - 1));
  const d = data.days[idx];
  const toolbar =
    '<select class="select" id="wm-day" style="flex:1;padding:6px 8px;font-size:12.5px">' +
      data.days.map((x, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>የ' + esc(x.amName) + ' (' + esc(x.gzName) + ')</option>').join('') +
    '</select>' +
    '<select class="select" id="wm-lang" style="flex:1;padding:6px 8px;font-size:12.5px">' +
      '<option value="both"' + (langMode === 'both' ? ' selected' : '') + '>ግዕዝ እና አማርኛ</option>' +
      '<option value="am"' + (langMode === 'am' ? ' selected' : '') + '>አማርኛ ብቻ</option>' +
      '<option value="geez"' + (langMode === 'geez' ? ' selected' : '') + '>ግዕዝ ብቻ</option>' +
      '<option value="en"' + (langMode === 'en' ? ' selected' : '') + '>English</option>' +
    '</select>';

  let body = '';
  if (langMode === 'both') {
    const len = Math.max((d.geez || []).length, (d.am || []).length);
    body = '<h3>' + esc(d.gzTitle || d.amTitle) + '</h3>' +
      Array.from({ length: len }, (_, i) =>
        '<div class="parallel-block">' +
          (d.geez?.[i] ? '<div class="parallel-geez">' + esc(d.geez[i]) + '</div>' : '') +
          (d.am?.[i] ? '<div class="parallel-am">' + esc(d.am[i]) + '</div>' : '') +
        '</div>'
      ).join('');
  } else {
    const arr = d[langMode] || [];
    const title = langMode === 'geez' ? d.gzTitle : (langMode === 'en' ? d.enTitle : d.amTitle);
    body = '<h3>' + esc(title) + '</h3>' + arr.map(p => '<p>' + esc(p) + '</p>').join('');
  }

  openReader('ውዳሴ ማርያም — የ' + d.amName, 'ዘቅዱስ ኤፍሬም ሶርያዊ', body, toolbar);
  $('#wm-day')?.addEventListener('change', (e) => openWudasieMaryam(Number(e.target.value), $('#wm-lang').value));
  $('#wm-lang')?.addEventListener('change', (e) => openWudasieMaryam(Number($('#wm-day').value), e.target.value));
}

// --- Dedicated 150-Psalm Mezmure Dawit Reader with Weekday Schedule ---
async function openMezmureDawit(chIdx = 0) {
  const data = await loadJson('data/prayers/mezmure_dawit_150.json', null);
  if (!data?.chapters?.length) { showToast('መዝሙረ ዳዊት አልተገኘም'); return; }
  const idx = Math.max(0, Math.min(chIdx, data.chapters.length - 1));
  const ch = data.chapters[idx];
  const toolbar =
    '<button class="btn btn-sm" id="ps-prev"' + (idx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
    '<select class="select" id="ps-pick" style="flex:1;padding:6px 8px;font-size:12.5px">' +
      data.chapters.map((c, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>መዝሙር ' + (c.chapter || (i + 1)) + '</option>').join('') +
    '</select>' +
    '<button class="btn btn-sm" id="ps-next"' + (idx >= data.chapters.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>';

  const schedBar = '<div class="subtabs" style="margin-bottom:14px">' +
    PSALM_WEEKDAY_SCHEDULE.map(s =>
      '<button class="pill ' + ((idx + 1) >= s.start && (idx + 1) <= s.end ? 'active' : '') + '" data-ps-jump="' + (s.start - 1) + '">' + s.dayName + ' (' + s.start + '-' + s.end + ')</button>'
    ).join('') + '</div>';

  const body = schedBar + (ch.sections || []).map(sec =>
    '<h3>' + esc(sec.title || ('መዝሙር ' + ch.chapter)) + '</h3>' +
    (sec.verses || []).map(v => '<p><span class="v-num">' + esc(v.verse) + '</span>' + esc(v.text) + '</p>').join('')
  ).join('');

  openReader('መዝሙረ ዳዊት — መዝሙር ' + (ch.chapter || (idx + 1)), '150 መዝሙራት • ከዕለታዊ መርሐ ግብር ጋር', body, toolbar);
  $('#ps-prev')?.addEventListener('click', () => openMezmureDawit(idx - 1));
  $('#ps-next')?.addEventListener('click', () => openMezmureDawit(idx + 1));
  $('#ps-pick')?.addEventListener('change', (e) => openMezmureDawit(Number(e.target.value)));
  $$('[data-ps-jump]').forEach(b => b.addEventListener('click', () => openMezmureDawit(Number(b.dataset.psJump))));
}

// --- Standard Multi-Section Prayer Reader ---
async function openStandardPrayer(meta, secIdx = 0) {
  const data = await loadJson('data/prayers/' + meta.file, null);
  if (!data?.sections?.length) { showToast('ጸሎቱ አልተገኘም'); return; }
  const idx = Math.max(0, Math.min(secIdx, data.sections.length - 1));
  const sec = data.sections[idx];
  const toolbar = data.sections.length > 1
    ? '<button class="btn btn-sm" id="sp-prev"' + (idx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
      '<select class="select" id="sp-pick" style="flex:1;padding:6px 8px;font-size:12.5px">' +
        data.sections.map((s, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>' + esc(s.heading || ('ክፍል ' + (i + 1))) + '</option>').join('') +
      '</select>' +
      '<button class="btn btn-sm" id="sp-next"' + (idx >= data.sections.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>'
    : '';
  const body = '<h3>' + esc(sec.heading || data.title) + '</h3>' +
    formatLiturgyParagraphs(sec.paragraphs || []);
  openReader(data.title, data.category || 'ጸሎት', body, toolbar);
  $('#sp-prev')?.addEventListener('click', () => openStandardPrayer(meta, idx - 1));
  $('#sp-next')?.addEventListener('click', () => openStandardPrayer(meta, idx + 1));
  $('#sp-pick')?.addEventListener('change', (e) => openStandardPrayer(meta, Number(e.target.value)));
}

// --- Paginated Ethiopian Fathers / Theology E-Book Reader (Instant even for 2.8 MB Fetiha Negest) ---
async function openTheologyBook(meta, secIdx = 0) {
  const data = await loadJson('data/theology/' + meta.file, null);
  if (!data?.sections?.length) { showToast('መጽሐፉ አልተገኘም'); return; }
  const idx = Math.max(0, Math.min(secIdx, data.sections.length - 1));
  const sec = data.sections[idx];
  saveContinue({ type: 'theology', file: meta.file, title: data.title, secIdx: idx, sub: (sec.heading || ('ክፍል ' + (idx + 1))) + ' (' + (idx + 1) + '/' + data.sections.length + ')' });

  const toolbar =
    '<button class="btn btn-sm" id="tb-prev"' + (idx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
    '<select class="select" id="tb-pick" style="flex:1;padding:6px 8px;font-size:12.5px">' +
      data.sections.map((s, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>' + (i + 1) + '. ' + esc((s.heading || ('ክፍል ' + (i + 1))).slice(0, 55)) + '</option>').join('') +
    '</select>' +
    '<button class="btn btn-sm" id="tb-next"' + (idx >= data.sections.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>';

  const body = '<h2>' + esc(sec.heading || ('ክፍል ' + (idx + 1))) + '</h2>' +
    (sec.paragraphs || []).map(p => '<p>' + esc(p) + '</p>').join('') +
    '<div class="row between mt-12" style="padding-top:14px;border-top:1px solid var(--border)">' +
      '<button class="btn btn-sm" id="tb-prev2"' + (idx <= 0 ? ' disabled' : '') + '>ቀዳሚ ክፍል</button>' +
      '<span class="muted">ክፍል ' + (idx + 1) + ' / ' + data.sections.length + '</span>' +
      '<button class="btn btn-sm btn-primary" id="tb-next2"' + (idx >= data.sections.length - 1 ? ' disabled' : '') + '>ቀጣይ ክፍል</button>' +
    '</div>';

  openReader(data.title, 'ክፍል ' + (idx + 1) + ' ከ' + data.sections.length, body, toolbar);
  $('#tb-prev')?.addEventListener('click', () => openTheologyBook(meta, idx - 1));
  $('#tb-next')?.addEventListener('click', () => openTheologyBook(meta, idx + 1));
  $('#tb-prev2')?.addEventListener('click', () => openTheologyBook(meta, idx - 1));
  $('#tb-next2')?.addEventListener('click', () => openTheologyBook(meta, idx + 1));
  $('#tb-pick')?.addEventListener('change', (e) => openTheologyBook(meta, Number(e.target.value)));
}

async function openAmdeArticle(id) {
  const data = await loadJson('data/articles/' + id + '.json', null);
  if (!data) { showToast('ድርሳኑ አልተገኘም'); return; }
  openReader(data.title || id, data.category || 'ዓምደ ሃይማኖት', stripScripts(data.html || ''));
}

async function openArticleFile(url, fallbackSub, saveType = '', saveFile = '') {
  const data = await loadJson(url, null);
  if (!data) { showToast('ጽሑፉ አልተገኘም'); return; }
  if (saveType && saveFile) saveContinue({ type: saveType, file: saveFile, title: data.title, sub: data.topic || fallbackSub });
  const savedMap = getStore('saved_articles', {});
  const isSaved = Boolean(savedMap[url]);
  const toolbar =
    '<span class="muted" style="flex:1">' + esc(data.topic || fallbackSub) + ' • ' + esc(data.author || 'ማኅበረ ቅዱሳን') + '</span>' +
    '<button class="btn btn-sm ' + (isSaved ? 'btn-primary' : '') + '" id="art-save">' + ICONS.bookmark + ' ' + (isSaved ? 'ተቀምጧል' : 'አስቀምጥ') + '</button>';
  const body = (data.paragraphs || []).map(p => '<p>' + esc(p) + '</p>').join('') +
    (data.sourceUrl ? '<div class="muted mt-12" style="padding-top:12px;border-top:1px solid var(--border)">ምንጭ፦ ' + esc(data.author || 'ማኅበረ ቅዱሳን') + '</div>' : '');
  openReader(data.title, data.topic || fallbackSub, body, toolbar);
  $('#art-save')?.addEventListener('click', () => {
    if (savedMap[url]) delete savedMap[url]; else savedMap[url] = { url, title: data.title, topic: data.topic || fallbackSub };
    setStore('saved_articles', savedMap);
    showToast(savedMap[url] ? 'በዕልባት ተቀምጧል' : 'ከዕልባት ተነሥቷል');
    openArticleFile(url, fallbackSub, saveType, saveFile);
  });
}

async function openShenoudaBook(meta, chIdx = 0) {
  const data = await loadJson('data/books/' + meta.file, null);
  if (!data?.chapters?.length) { showToast('Book not found'); return; }
  const idx = Math.max(0, Math.min(chIdx, data.chapters.length - 1));
  const ch = data.chapters[idx];
  const toolbar =
    '<button class="btn btn-sm" id="sh-prev"' + (idx <= 0 ? ' disabled' : '') + '>Prev</button>' +
    '<select class="select" id="sh-pick" style="flex:1;padding:6px 8px;font-size:12.5px">' +
      data.chapters.map((c, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>' + esc(c.title) + '</option>').join('') +
    '</select>' +
    '<button class="btn btn-sm" id="sh-next"' + (idx >= data.chapters.length - 1 ? ' disabled' : '') + '>Next</button>';
  openReader(data.title, data.author || 'H. H. Pope Shenouda III', stripScripts(ch.html || ''), toolbar);
  $('#sh-prev')?.addEventListener('click', () => openShenoudaBook(meta, idx - 1));
  $('#sh-next')?.addEventListener('click', () => openShenoudaBook(meta, idx + 1));
  $('#sh-pick')?.addEventListener('change', (e) => openShenoudaBook(meta, Number(e.target.value)));
}

// =========================================================================
// TAB 4: ORTHO-PSYCHOLOGY (399 REAL ARTICLES), UNIFIED OFFLINE SEARCH & WKU CAMPUS
// =========================================================================
let pomoTimer = null, pomoSec = 25 * 60, pomoRunning = false;

async function initPsych() {
  STATE.psychLoaded = true;
  STATE.psychIdx = await loadJson('data/orthopsychology/index.json', []);
  if (!STATE.qnaAll.length) STATE.qnaAll = await loadJson('data/qanda/all_qna.json', []);
  if (!STATE.amdeIdx.length) STATE.amdeIdx = await loadJson('data/articles/index.json', []);
  if (!STATE.teachingsIdx.length) STATE.teachingsIdx = await loadJson('data/teachings/index.json', []);

  $$('[data-psub]').forEach(btn => btn.addEventListener('click', () => {
    STATE.psychSub = btn.dataset.psub;
    $$('[data-psub]').forEach(b => b.classList.toggle('active', b === btn));
    renderPsychSub();
  }));
  renderPsychSub();
}

function renderPsychSub() {
  const wrap = $('#psych-body');
  if (STATE.psychSub === 'articles') {
    const topicOrder = [
      'ሱስና ራስን መግዛት', 'ጭንቀት', 'ጓደኝነትና ጋብቻ', 'ንስሐ',
      'የግቢ ሕይወት', 'ሳይንስና እምነት'
    ];
    let activeTopic = '';
    wrap.innerHTML =
      '<div class="card" style="padding:10px">' +
        '<input class="input" id="op-q" placeholder="ከ' + STATE.psychIdx.length + ' የኦርቶ-ሳይኮሎጂ ጽሑፎች ፈልግ...">' +
        '<div class="subtabs mt-8" style="margin-bottom:0">' +
          '<button class="pill active" data-opt="">ሁሉም (' + STATE.psychIdx.length + ')</button>' +
          topicOrder.map(t => {
            const c = STATE.psychIdx.filter(x => x.topic === t).length;
            return c ? '<button class="pill" data-opt="' + esc(t) + '">' + esc(t) + ' (' + c + ')</button>' : '';
          }).join('') +
        '</div>' +
      '</div><div id="op-list"></div>';

    const draw = () => {
      const q = ($('#op-q').value || '').trim();
      const list = STATE.psychIdx.filter(x => (!activeTopic || x.topic === activeTopic) && (!q || x.title.includes(q)));
      const shown = list.slice(0, STATE.psychPage);
      $('#op-list').innerHTML = shown.map(x =>
        '<div class="list-row" data-opf="' + esc(x.file) + '">' +
          '<div><div class="list-title">' + esc(x.title) + '</div>' +
          '<div class="list-sub">' + esc(x.topic) + ' • ' + Math.max(2, Math.round((x.paragraphsCount || 8) / 4)) + ' ደቂቃ ንባብ</div></div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('') + (list.length > shown.length ? '<button class="btn" style="width:100%" id="op-more">ተጨማሪ አሳይ (' + shown.length + '/' + list.length + ')</button>' : '');
      $('#op-list').querySelectorAll('[data-opf]').forEach(el => el.addEventListener('click', () => openArticleFile('data/orthopsychology/' + el.dataset.opf, 'ኦርቶ-ሳይኮሎጂ', 'psych', el.dataset.opf)));
      $('#op-more')?.addEventListener('click', () => { STATE.psychPage += 35; draw(); });
    };
    draw();
    $('#op-q')?.addEventListener('input', () => { STATE.psychPage = 30; draw(); });
    wrap.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => {
      activeTopic = b.dataset.opt;
      STATE.psychPage = 30;
      wrap.querySelectorAll('[data-opt]').forEach(x => x.classList.toggle('active', x === b));
      draw();
    }));
  }
  else if (STATE.psychSub === 'saved') {
    const saved = Object.values(getStore('saved_articles', {}));
    wrap.innerHTML = saved.length
      ? saved.map(s => '<div class="list-row" data-surl="' + esc(s.url) + '"><div><div class="list-title">' + esc(s.title) + '</div><div class="list-sub">' + esc(s.topic) + '</div></div>' + ICONS.chevronRight + '</div>').join('')
      : '<div class="card muted">ገና ምንም ጽሑፍ በዕልባት አላስቀመጥክም። ማንኛውንም ጽሑፍ ስታነብ ከላይ «አስቀምጥ» የሚለውን ተጫን።</div>';
    wrap.querySelectorAll('[data-surl]').forEach(el => el.addEventListener('click', () => openArticleFile(el.dataset.surl, 'የተቀመጠ ጽሑፍ')));
  }
  else if (STATE.psychSub === 'search') {
    wrap.innerHTML =
      '<div class="card">' +
        '<div class="card-title">የተዋሐደ ፍለጋ (' + (STATE.qnaAll.length + STATE.amdeIdx.length + STATE.psychIdx.length + STATE.teachingsIdx.length) + ' ጽሑፎች)</div>' +
        '<div class="muted mt-8">በአንድ ጊዜ ከጋሻና ሰይፍ (' + STATE.qnaAll.length + ')፣ ከዓምደ ሃይማኖት (' + STATE.amdeIdx.length + ')፣ ከኦርቶ-ሳይኮሎጂ (' + STATE.psychIdx.length + ') እና ከማኅበረ ቅዱሳን ትምህርቶች (' + STATE.teachingsIdx.length + ') ይፈልጋል።</div>' +
        '<div class="row mt-8">' +
          '<input class="input" id="uni-q" placeholder="ጥያቄ ወይም ርዕስ ጻፍ (ለምሳሌ፦ ጭንቀት፣ ታቦት፣ ንስሐ፣ ጋብቻ)..." style="flex:1">' +
          '<button class="btn btn-primary" id="uni-go">' + ICONS.search + ' ፈልግ</button>' +
        '</div>' +
      '</div><div id="uni-res"></div>';

    const runUni = () => {
      const q = ($('#uni-q').value || '').trim();
      if (q.length < 2) { showToast('ቢያንስ 2 ፊደል አስገባ'); return; }
      const qHits = STATE.qnaAll.filter(x => x.q.includes(q) || x.a.includes(q)).slice(0, 12);
      const opHits = STATE.psychIdx.filter(x => x.title.includes(q)).slice(0, 12);
      const amHits = STATE.amdeIdx.filter(x => x.title.includes(q)).slice(0, 10);
      const teHits = STATE.teachingsIdx.filter(x => x.title.includes(q)).slice(0, 12);

      let html = '';
      if (qHits.length) {
        html += '<div class="muted" style="margin:10px 4px 6px;font-weight:700">ጋሻና ሰይፍ (' + qHits.length + ')</div>' +
          qHits.map((x, i) => '<div class="list-row" data-uq="' + i + '"><div><div class="list-title">' + esc(x.q) + '</div><div class="list-sub">' + esc(x.catTitle) + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      }
      if (opHits.length) {
        html += '<div class="muted" style="margin:10px 4px 6px;font-weight:700">ኦርቶ-ሳይኮሎጂ (' + opHits.length + ')</div>' +
          opHits.map(x => '<div class="list-row" data-uop="' + esc(x.file) + '"><div><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.topic) + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      }
      if (amHits.length) {
        html += '<div class="muted" style="margin:10px 4px 6px;font-weight:700">ዓምደ ሃይማኖት (' + amHits.length + ')</div>' +
          amHits.map(x => '<div class="list-row" data-uam="' + esc(x.id) + '"><div><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.category) + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      }
      if (teHits.length) {
        html += '<div class="muted" style="margin:10px 4px 6px;font-weight:700">የማኅበረ ቅዱሳን ትምህርቶች (' + teHits.length + ')</div>' +
          teHits.map(x => '<div class="list-row" data-ute="' + esc(x.file) + '"><div><div class="list-title">' + esc(x.title) + '</div><div class="list-sub">' + esc(x.topic) + '</div></div>' + ICONS.chevronRight + '</div>').join('');
      }
      if (!html) {
        html = '<div class="card muted">ለዚህ ቃል ቀጥተኛ ውጤት አልተገኘም። ለግል ወይም ሚስጥራዊ መንፈሳዊ ጥያቄ በ@WKUGG_19_Bot ለትምህርትና ምክር ክፍል መላክ ትችላለህ።</div>';
      }
      $('#uni-res').innerHTML = html;
      $$('[data-uq]').forEach(el => el.addEventListener('click', () => {
        const it = qHits[Number(el.dataset.uq)];
        openReader(it.q, it.catTitle, '<p>' + esc(it.a).replace(/\n/g, '<br>') + '</p>');
      }));
      $$('[data-uop]').forEach(el => el.addEventListener('click', () => openArticleFile('data/orthopsychology/' + el.dataset.uop, 'ኦርቶ-ሳይኮሎጂ')));
      $$('[data-uam]').forEach(el => el.addEventListener('click', () => openAmdeArticle(el.dataset.uam)));
      $$('[data-ute]').forEach(el => el.addEventListener('click', () => openArticleFile('data/teachings/' + el.dataset.ute, 'የማኅበረ ቅዱሳን ትምህርት')));
    };
    $('#uni-go')?.addEventListener('click', runUni);
    $('#uni-q')?.addEventListener('keydown', e => { if (e.key === 'Enter') runUni(); });
  }
  else if (STATE.psychSub === 'campus') {
    renderCampusTools(wrap);
  }
}

function renderCampusTools(wrap) {
  const courses = getStore('gpa_courses', [
    { name: 'Course 1', ects: 5, grade: 4.0 },
    { name: 'Course 2', ects: 5, grade: 3.5 },
    { name: 'Course 3', ects: 4, grade: 3.75 }
  ]);
  let pts = 0, cr = 0;
  courses.forEach(c => { pts += Number(c.ects) * Number(c.grade); cr += Number(c.ects); });
  const gpa = cr ? (pts / cr).toFixed(2) : '0.00';
  const mm = String(Math.floor(pomoSec / 60)).padStart(2, '0');
  const ss = String(pomoSec % 60).padStart(2, '0');

  wrap.innerHTML =
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የትኩረት ጥናት ቆጣሪ (Pomodoro)</h3><span class="tag">25 ደቂቃ</span></div>' +
      '<div style="text-align:center;font-size:36px;font-weight:700;color:var(--navy);margin:6px 0" id="pomo-disp">' + mm + ':' + ss + '</div>' +
      '<div class="row" style="justify-content:center">' +
        '<button class="btn btn-primary btn-sm" id="pomo-toggle">' + (pomoRunning ? 'አቁም' : 'ጀምር') + '</button>' +
        '<button class="btn btn-sm" id="pomo-reset">እንደገና</button>' +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">WKU ECTS እና GPA አስሊ</h3><span class="tag">GPA: ' + gpa + ' (' + cr + ' ECTS)</span></div>' +
      courses.map((c, i) =>
        '<div class="row" style="margin-bottom:7px">' +
          '<input class="input" style="flex:2;padding:7px" value="' + esc(c.name) + '" data-gn="' + i + '" placeholder="ኮርስ">' +
          '<input class="input" style="width:62px;padding:7px" type="number" min="1" max="15" value="' + c.ects + '" data-ge="' + i + '">' +
          '<select class="select" style="width:88px;padding:7px" data-gg="' + i + '">' +
            [['A+/A',4],['A-',3.75],['B+',3.5],['B',3],['B-',2.75],['C+',2.5],['C',2],['C-',1.75],['D',1],['F',0]]
              .map(([lb, v]) => '<option value="' + v + '"' + (Number(c.grade) === v ? ' selected' : '') + '>' + lb + '</option>').join('') +
          '</select>' +
          '<button class="icon-btn" data-gd="' + i + '">' + ICONS.close + '</button>' +
        '</div>'
      ).join('') +
      '<button class="btn btn-sm mt-8" id="gpa-add">+ ኮርስ ጨምር</button>' +
    '</div>';

  $('#pomo-toggle')?.addEventListener('click', () => {
    if (pomoRunning) { clearInterval(pomoTimer); pomoRunning = false; }
    else {
      pomoRunning = true;
      pomoTimer = setInterval(() => {
        if (pomoSec > 0) {
          pomoSec--;
          const d = $('#pomo-disp');
          if (d) d.textContent = String(Math.floor(pomoSec / 60)).padStart(2, '0') + ':' + String(pomoSec % 60).padStart(2, '0');
        } else {
          clearInterval(pomoTimer); pomoRunning = false;
          showToast('የ25 ደቂቃ የጥናት ዙር ተጠናቋል');
        }
      }, 1000);
    }
    renderCampusTools(wrap);
  });
  $('#pomo-reset')?.addEventListener('click', () => { clearInterval(pomoTimer); pomoRunning = false; pomoSec = 25 * 60; renderCampusTools(wrap); });
  $('#gpa-add')?.addEventListener('click', () => { courses.push({ name: 'Course ' + (courses.length + 1), ects: 5, grade: 3.5 }); setStore('gpa_courses', courses); renderCampusTools(wrap); });
  wrap.querySelectorAll('[data-gn]').forEach(el => el.addEventListener('change', () => { courses[el.dataset.gn].name = el.value; setStore('gpa_courses', courses); }));
  wrap.querySelectorAll('[data-ge]').forEach(el => el.addEventListener('change', () => { courses[el.dataset.ge].ects = Number(el.value) || 1; setStore('gpa_courses', courses); renderCampusTools(wrap); }));
  wrap.querySelectorAll('[data-gg]').forEach(el => el.addEventListener('change', () => { courses[el.dataset.gg].grade = Number(el.value); setStore('gpa_courses', courses); renderCampusTools(wrap); }));
  wrap.querySelectorAll('[data-gd]').forEach(el => el.addEventListener('click', () => { courses.splice(Number(el.dataset.gd), 1); setStore('gpa_courses', courses); renderCampusTools(wrap); }));
}

// =========================================================================
// TAB 5: FELLOWSHIP, PORTAL ECOSYSTEM & VERIFIED VAULT SUMMARY
// =========================================================================
async function initHub() {
  STATE.hubLoaded = true;
  const [opList, teList, amList, qaList, prList, thList, andmList, shList] = await Promise.all([
    loadJson('data/orthopsychology/index.json', []),
    loadJson('data/teachings/index.json', []),
    loadJson('data/articles/index.json', []),
    loadJson('data/qanda/all_qna.json', []),
    loadJson('data/prayers/index.json', []),
    loadJson('data/theology/index.json', []),
    loadJson('data/andimta/index.json', []),
    loadJson('data/books/index.json', [])
  ]);
  const andmVerses = andmList.reduce((s, x) => s + Number(x.versesCovered || 0), 0);

  $('#hub-body').innerHTML =
    '<div class="hero-banner">' +
      '<div class="hero-kicker"><span>ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ</span><span>የአገልግሎት መድረክ</span></div>' +
      '<h2 class="hero-date">ኅብረት እና የግቢ ጉባኤ አገልግሎቶች</h2>' +
      '<p class="hero-meta" style="margin-bottom:0">የአባላት ዲጂታል ፖርታል፣ የቴሌግራም መንፈሳዊ ረዳት፣ የብሎክና ዶርም አገልግሎት እንዲሁም የንስሐ ቤተሰብ መገናኛ።</p>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">ቀጥተኛ የግቢ ጉባኤ አገልግሎቶች</h3><span class="tag">ቀጥታ መገናኛ</span></div>' +
      '<div class="grid-2">' +
        '<a class="btn btn-primary" href="https://t.me/WKUGG_19_Bot" target="_blank" rel="noopener">@WKUGG_19_Bot ' + ICONS.external + '</a>' +
        '<a class="btn btn-primary" href="https://wolkiteuniversitygbigbuae-maker.github.io/wkugg-portal/" target="_blank" rel="noopener">ዲጂታል ፖርታል ' + ICONS.external + '</a>' +
        '<a class="btn" href="https://wolkiteuniversitygbigbuae-maker.github.io/wkublock/" target="_blank" rel="noopener">የዶርም ማስተካከያ ' + ICONS.external + '</a>' +
        '<a class="btn" href="https://wku-beteseb-hub.wkugbigubae.workers.dev" target="_blank" rel="noopener">WKU ቤተሰብ Hub ' + ICONS.external + '</a>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የመጻሕፍት ካዝና (ያለ ኢንተርኔት)</h3><span class="tag">ለመክፈት ይንኩ</span></div>' +
      '<div class="grid-3">' +
        '<div class="stat-tile clickable" data-jump="bible:read"><div class="stat-num">73 / 81</div><div class="stat-lb">መጽሐፍ ቅዱስ</div></div>' +
        '<div class="stat-tile clickable" data-jump="bible:andimta"><div class="stat-num">' + andmVerses.toLocaleString() + '</div><div class="stat-lb">የአንድምታ ጥቅሶች</div></div>' +
        '<div class="stat-tile clickable" data-jump="library:prayers"><div class="stat-num">' + prList.length + '</div><div class="stat-lb">ጸሎታትና ቅዳሴ</div></div>' +
        '<div class="stat-tile clickable" data-jump="library:theology"><div class="stat-num">' + thList.length + '</div><div class="stat-lb">የአባቶች መጻሕፍት</div></div>' +
        '<div class="stat-tile clickable" data-jump="psych:articles"><div class="stat-num">' + opList.length + '</div><div class="stat-lb">ኦርቶ-ሳይኮሎጂ</div></div>' +
        '<div class="stat-tile clickable" data-jump="library:teachings"><div class="stat-num">' + teList.length + '</div><div class="stat-lb">የማኅበረ ቅዱሳን ትምህርት</div></div>' +
        '<div class="stat-tile clickable" data-jump="daily:"><div class="stat-num">366</div><div class="stat-lb">ስንክሳር እና ግጻዌ</div></div>' +
        '<div class="stat-tile clickable" data-jump="library:qna"><div class="stat-num">' + (amList.length + qaList.length) + '</div><div class="stat-lb">ዓምደ ሃይማኖትና Q&A</div></div>' +
        '<div class="stat-tile clickable" data-jump="library:shenouda"><div class="stat-num">' + shList.length + '</div><div class="stat-lb">አቡነ ሺኖዳ (EN)</div></div>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="row between">' +
        '<div><div class="card-title">የንባብ ገጽታ እና ፊደል</div><div class="muted">ብራና / ነጭ / ጨለማ • አባ ገሪማ / ሽሮሜዳ / ኖቶ</div></div>' +
        '<button class="btn btn-primary btn-sm" id="hub-appearance">አስተካክል</button>' +
      '</div>' +
    '</div>';

  $('#hub-appearance')?.addEventListener('click', openAppearanceSheet);
  $$('[data-jump]').forEach(el => el.addEventListener('click', async () => {
    const [tab, sub] = el.dataset.jump.split(':');
    switchTab(tab);
    if (tab === 'bible' && sub) {
      if (!STATE.bibleLoaded) await initBible();
      STATE.bibleSub = sub;
      $$('[data-bsub]').forEach(b => b.classList.toggle('active', b.dataset.bsub === sub));
      renderBibleSub();
    } else if (tab === 'library' && sub) {
      if (!STATE.libLoaded) await initLibrary();
      STATE.libSub = sub;
      $$('[data-lsub]').forEach(b => b.classList.toggle('active', b.dataset.lsub === sub));
      renderLibrarySub();
    } else if (tab === 'psych' && sub) {
      if (!STATE.psychLoaded) await initPsych();
      STATE.psychSub = sub;
      $$('[data-psub]').forEach(b => b.classList.toggle('active', b.dataset.psub === sub));
      renderPsychSub();
    }
  }));
}

// =========================================================================
// BOOTSTRAP
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  applyAppearance();

  $('#brand-seal').innerHTML = ICONS.cross;
  $('#btn-appearance').innerHTML = ICONS.type + '<span>ገጽታ</span>';
  $('#reader-close').innerHTML = ICONS.back + '<span>ተመለስ</span>';
  $('#reader-appearance').innerHTML = ICONS.type;

  const navIcons = { daily: ICONS.sun, bible: ICONS.book, library: ICONS.library, psych: ICONS.mind, hub: ICONS.fellowship };
  $$('.nav-btn').forEach(btn => {
    const ic = btn.querySelector('.nav-ic');
    if (ic) ic.innerHTML = navIcons[btn.dataset.tab] || '';
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('#btn-appearance')?.addEventListener('click', openAppearanceSheet);
  $('#reader-appearance')?.addEventListener('click', openAppearanceSheet);
  $('#reader-close')?.addEventListener('click', closeReader);
  $('#sheet-backdrop')?.addEventListener('click', (e) => { if (e.target.id === 'sheet-backdrop') closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeReader(); } });

  const rBody = $('#reader-body');
  const rProg = $('#reader-progress');
  rBody?.addEventListener('scroll', () => {
    if (!rProg) return;
    const max = rBody.scrollHeight - rBody.clientHeight;
    rProg.style.width = max > 0 ? Math.min(100, Math.round((rBody.scrollTop / max) * 100)) + '%' : '0%';
  });

  // Update dynamic counts on pills
  loadJson('data/orthopsychology/index.json', []).then(a => { const el = $('#cnt-psych'); if (el) el.textContent = a.length; });
  loadJson('data/teachings/index.json', []).then(a => { const el = $('#cnt-teach'); if (el) el.textContent = a.length; });

  await initDaily();
});
