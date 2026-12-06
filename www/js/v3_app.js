
import { ET_MONTHS, gregorianToEthiopian, calculateBahireHasab } from './v3_calendar.js';
import { BOOK_CONTEXTS, STUDY_TRACKS, FEELINGS_FIRST_AID, ORTHOPSYCH_LESSONS } from './v3_data.js';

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

function getStore(k, def) {
  try { const v = localStorage.getItem('wku_v3_' + k); return v ? JSON.parse(v) : def; } catch (_) { return def; }
}
function setStore(k, val) {
  try { localStorage.setItem('wku_v3_' + k, JSON.stringify(val)); } catch (_) {}
}

let toastTimer;
function showToast(msg) {
  const el = $('#v3-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
}

// =========================================================================
// THEME, FONT SIZE & NAVIGATION
// =========================================================================
let fontSize = Number(getStore('fontSize', 16.5));
function applyFont() {
  document.documentElement.style.setProperty('--reader-size', fontSize + 'px');
  setStore('fontSize', fontSize);
}

function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  setStore('theme', t);
  const btn = $('#btn-theme');
  if (btn) btn.textContent = t === 'dark' ? '☀️' : '🌙';
}

function switchTab(id) {
  $$('.tab-view').forEach(v => v.classList.toggle('active', v.id === 'view-' + id));
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (id === 'bible' && !STATE.bibleLoaded) initBible();
  if (id === 'library' && !STATE.libLoaded) initLibrary();
  if (id === 'soul' && !STATE.soulLoaded) initSoulCampus();
  if (id === 'hub' && !STATE.hubLoaded) initHub();
}

function openReader(title, subtitle, htmlContent) {
  $('#reader-title').textContent = title;
  $('#reader-sub').textContent = subtitle || '';
  $('#reader-body').innerHTML = htmlContent;
  $('#reader-overlay').classList.add('open');
  $('#reader-body').scrollTop = 0;
}
function closeReader() { $('#reader-overlay').classList.remove('open'); }
function openSheet(html) { $('#sheet-content').innerHTML = html; $('#sheet-backdrop').classList.add('open'); }
function closeSheet() { $('#sheet-backdrop').classList.remove('open'); }

const STATE = {
  today: gregorianToEthiopian(new Date()),
  bibleLoaded: false,
  libLoaded: false,
  soulLoaded: false,
  hubLoaded: false,
  canon: null,
  curBook: null,
  curBookData: null,
  curChapterIdx: 0,
  bibleSub: 'read',
  libSub: 'et_books',
  soulSub: 'aid',
  articlesIdx: [],
  qnaAll: [],
  quizData: [],
  etBooksIdx: [],
  prayersIdx: [],
  shenoudaIdx: []
};

// =========================================================================
// TAB 1: DAILY (REAL ETHIOPIAN DATE, SYNAXARIUM, GITSAWE, BAHIRE HASAB, 5+2)
// =========================================================================
const GITSAWE_LABELS = {
  negh: '🌅 ነግህ (የጠዋት)', kidase: '⛪ ቅዳሴ', msbak: '🎵 ምስባክ', wengel: '📖 ወንጌል',
  melikt: '✉️ መልእክት', paul: '✉️ ጳውሎስ', catholic: '✉️ ካቶሊክ', gibreHawaryat: '📜 የሐዋርያት ሥራ',
  acts: '📜 የሐዋርያት ሥራ', mezmur: '🎶 መዝሙር', text: '', geez: 'ግዕዝ', amharic: 'አማርኛ', ref: 'ምንባብ'
};

function renderSmartObject(obj, depth = 0) {
  if (obj == null) return '';
  if (typeof obj === 'string' || typeof obj === 'number') {
    const s = String(obj).trim();
    return s ? `<p style="margin:4px 0">${esc(s)}</p>` : '';
  }
  if (Array.isArray(obj)) {
    return obj.map(x => renderSmartObject(x, depth + 1)).join('');
  }
  if (typeof obj === 'object') {
    let out = '';
    for (const [k, v] of Object.entries(obj)) {
      if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
      if (['id', 'date', 'order', 'monthIndex'].includes(k)) continue;
      const label = GITSAWE_LABELS[k] !== undefined ? GITSAWE_LABELS[k] : k;
      const inner = renderSmartObject(v, depth + 1);
      if (!inner) continue;
      if (label) {
        out += `<div style="margin:8px 0;padding-left:${depth ? 10 : 0}px;border-left:${depth ? '2px solid var(--border)' : 'none'}"><div style="font-size:12.5px;font-weight:800;color:var(--gold)">${esc(label)}</div>${inner}</div>`;
      } else {
        out += inner;
      }
    }
    return out;
  }
  return '';
}

async function initDaily() {
  const t = STATE.today;
  $('#daily-date-label').textContent = t.formatted;
  $('#daily-year-sub').textContent = `የዕለቱ ስንክሳር (ቀን ${t.dayOfYear}/366) • ግጻዌ • ባሕረ ሐሳብ — 100% Offline`;

  renderHabits();
  renderBahireHasab(t.year);
  await loadDailySynaxarium(t.month, t.day);
  await loadDailyGitsawe(t.month, t.day);

  $('#bh-calc-btn')?.addEventListener('click', () => {
    const y = Number($('#bh-year-input').value) || t.year;
    renderBahireHasab(y);
  });
  $('#daily-month-sel')?.addEventListener('change', onDailyDateChange);
  $('#daily-day-sel')?.addEventListener('change', onDailyDateChange);

  // Populate month/day pickers
  const mSel = $('#daily-month-sel');
  const dSel = $('#daily-day-sel');
  if (mSel && dSel) {
    mSel.innerHTML = ET_MONTHS.map((m, i) => `<option value="${i+1}" ${i+1===t.month?'selected':''}>${m}</option>`).join('');
    dSel.innerHTML = Array.from({length: 30}, (_, i) => `<option value="${i+1}" ${i+1===t.day?'selected':''}>${i+1}</option>`).join('');
  }
}

async function onDailyDateChange() {
  const m = Number($('#daily-month-sel').value) || STATE.today.month;
  const d = Number($('#daily-day-sel').value) || STATE.today.day;
  await loadDailySynaxarium(m, d);
  await loadDailyGitsawe(m, d);
}

async function loadDailySynaxarium(month, day) {
  const doy = Math.min(366, Math.max(1, (month - 1) * 30 + day));
  const box = $('#daily-synaxarium');
  box.innerHTML = '<div class="muted">ስንክሳር በመጫን ላይ...</div>';
  const list = await loadJson(`/data/synaxarium/${doy}.json`, []);
  if (!Array.isArray(list) || !list.length) {
    box.innerHTML = '<div class="muted">ለዚህ ቀን የስንክሳር መረጃ አልተገኘም።</div>';
    return;
  }
  box.innerHTML = list.map((item, idx) => `
    <div class="list-item" data-syn-idx="${idx}">
      <div>
        <div class="list-title">${esc(item.title || 'የዕለቱ ስንክሳር')}</div>
        <div class="list-meta">${esc(item.type || ET_MONTHS[month-1] + ' ' + day)}</div>
      </div>
      <span class="badge">አንብብ</span>
    </div>
  `).join('');
  box.querySelectorAll('[data-syn-idx]').forEach(el => {
    el.addEventListener('click', () => {
      const it = list[Number(el.dataset.synIdx)];
      const body = String(it.story || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
      openReader(it.title || 'ስንክሳር', `${ET_MONTHS[month-1]} ${day} • ${it.type || ''}`, body);
    });
  });
}

async function loadDailyGitsawe(month, day) {
  const box = $('#daily-gitsawe');
  box.innerHTML = '<div class="muted">ግጻዌ በመጫን ላይ...</div>';
  const gIdx = await loadJson('/data/gitsawe/index.json', []);
  const fileEntry = Array.isArray(gIdx) ? gIdx[month - 1] : null;
  const fileName = typeof fileEntry === 'string' ? (fileEntry.endsWith('.json') ? fileEntry : fileEntry + '.json') : (fileEntry?.file || `${String(month).padStart(2,'0')}-meskerem.json`);
  const gData = await loadJson(`/data/gitsawe/${fileName}`, null);
  const key = `${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const dayObj = gData?.days?.find(x => x.date === key) || gData?.days?.[day - 1];
  if (!dayObj) {
    box.innerHTML = '<div class="muted">ለዚህ ቀን ግጻዌ አልተገኘም።</div>';
    return;
  }
  box.innerHTML = `
    <div style="font-weight:800;margin-bottom:6px;color:var(--navy)">${esc(dayObj.title || (ET_MONTHS[month-1] + ' ' + day))}</div>
    <div class="muted" style="margin-bottom:8px">${esc(gData.season || '')}</div>
    <button class="btn btn-primary btn-sm" id="btn-open-gitsawe">📜 የዕለቱን ሙሉ ግጻዌ ክፈት</button>
  `;
  $('#btn-open-gitsawe')?.addEventListener('click', () => {
    openReader(`ግጻዌ — ${ET_MONTHS[month-1]} ${day}`, dayObj.title || '', renderSmartObject(dayObj));
  });
}

function renderBahireHasab(year) {
  const bh = calculateBahireHasab(year);
  if ($('#bh-year-input')) $('#bh-year-input').value = bh.year;
  $('#bh-output').innerHTML = `
    <div class="grid-2" style="margin:10px 0">
      <div class="card" style="margin:0;padding:10px;background:var(--surface-2)">
        <div class="list-meta">ዓመተ ዓለም / ወንጌላዊ</div>
        <div style="font-weight:800">${bh.ameteAlem} • ${bh.evangelist}</div>
      </div>
      <div class="card" style="margin:0;padding:10px;background:var(--surface-2)">
        <div class="list-meta">መስከረም 1 / መባጃ ሐመር</div>
        <div style="font-weight:800">${bh.meskerem1Day} • ${bh.mebajaHamer}</div>
      </div>
      <div class="card" style="margin:0;padding:10px;background:var(--surface-2)">
        <div class="list-meta">ወንበር / አበቅቴ</div>
        <div style="font-weight:800">${bh.wenber} / ${bh.abekte}</div>
      </div>
      <div class="card" style="margin:0;padding:10px;background:var(--surface-2)">
        <div class="list-meta">በዓለ መጥቅዕ</div>
        <div style="font-weight:800">${bh.metki}</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:8px">
      ${bh.feasts.map(f => `
        <div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--surface)">
          <div style="font-size:12px;font-weight:800;color:var(--text)">${f.name}</div>
          <div style="font-size:12px;color:var(--gold);font-weight:700">${f.date} <span class="muted">(${f.note})</span></div>
        </div>
      `).join('')}
    </div>
  `;
}

const HABITS = [
  { id: 'morning_pray', label: '🌅 የጠዋት ጸሎት (ውዳሴ ማርያም / የዘወትር ጸሎት)' },
  { id: 'bible_read', label: '📖 የዕለቱ የመጽሐፍ ቅዱስ ንባብ (ቢያንስ 1 ምዕራፍ)' },
  { id: 'evening_pray', label: '🌙 የማታ ጸሎት እና ራስን መመርመር' },
  { id: 'study_focus', label: '📚 የትምህርት ታማኝነት (ያለ ስልክ መዘናጋት ጥናት)' },
  { id: 'kindness', label: '🤝 አንድ በጎ ሥራ / ወንድምን መጠየቅ' }
];
function renderHabits() {
  const key = 'habits_' + STATE.today.gitsaweKey;
  const done = getStore(key, {});
  const count = HABITS.filter(h => done[h.id]).length;
  $('#habits-pct').textContent = `${count}/${HABITS.length}`;
  $('#habits-bar').style.width = Math.round((count / HABITS.length) * 100) + '%';
  $('#habits-list').innerHTML = HABITS.map(h => `
    <div class="habit-item ${done[h.id] ? 'done' : ''}" data-hid="${h.id}">
      <div class="habit-check">${done[h.id] ? '✓' : ''}</div>
      <div>${h.label}</div>
    </div>
  `).join('');
  $$('[data-hid]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.dataset.hid;
      done[id] = !done[id];
      setStore(key, done);
      renderHabits();
      if (done[id]) showToast('በርታ! መንፈሳዊ ክትትል ተመዝግቧል');
    });
  });
}

// =========================================================================
// TAB 2: ENGAGING BIBLE STUDY ENGINE (73 PRINT / 81 CANON)
// =========================================================================
async function initBible() {
  STATE.bibleLoaded = true;
  STATE.canon = await loadJson('/data/bible/canon_v3.json', { books: [] });
  if (!STATE.articlesIdx.length) STATE.articlesIdx = await loadJson('/data/articles/index.json', []);
  if (!STATE.qnaAll.length) STATE.qnaAll = await loadJson('/data/qanda/all_qna.json', []);

  $$('[data-bsub]').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.bibleSub = btn.dataset.bsub;
      $$('[data-bsub]').forEach(b => b.classList.toggle('active', b === btn));
      renderBibleSub();
    });
  });

  // Load last read book or Gospel of John / Genesis
  const last = getStore('last_bible', { bookId: 58, chIdx: 0 });
  const target = STATE.canon.books.find(b => Number(b.id) === Number(last.bookId)) || STATE.canon.books[0];
  if (target) await selectBibleBook(target.id, last.chIdx || 0, false);
  renderBibleSub();
}

function normalizeBookChapters(data) {
  const raw = data?.chapters || [];
  if (!Array.isArray(raw)) return [];
  return raw.map((ch, idx) => {
    const chNum = ch?.chapter || ch?.chapterNumber || ch?.number || (idx + 1);
    const vRaw = Array.isArray(ch) ? ch : (ch?.verses || ch?.text || []);
    const verses = Array.isArray(vRaw)
      ? vRaw.map((v, vi) => {
          if (typeof v === 'string') return { num: vi + 1, text: v };
          return {
            num: v?.verse || v?.verseNumber || v?.number || (vi + 1),
            text: v?.text || v?.content || v?.amharic || ''
          };
        }).filter(v => v.text)
      : [];
    return { num: chNum, verses };
  });
}

async function selectBibleBook(bookId, chIdx = 0, renderNow = true) {
  const book = STATE.canon.books.find(b => Number(b.id) === Number(bookId)) || STATE.canon.books[0];
  if (!book) return;
  STATE.curBook = book;
  const raw = await loadJson(`/data/bible/book_${book.id}.json`, null);
  STATE.curBookData = { ...book, chapters: normalizeBookChapters(raw) };
  STATE.curChapterIdx = Math.max(0, Math.min(chIdx, Math.max(0, STATE.curBookData.chapters.length - 1)));
  setStore('last_bible', { bookId: book.id, chIdx: STATE.curChapterIdx });
  if (renderNow) renderBibleSub();
}

async function openBibleByName(nameFragment, chapterNum = 1) {
  switchTab('bible');
  if (!STATE.bibleLoaded) await initBible();
  const found = STATE.canon.books.find(b => b.title.includes(nameFragment) || b.abbv.includes(nameFragment)) || STATE.canon.books[0];
  STATE.bibleSub = 'read';
  $$('[data-bsub]').forEach(b => b.classList.toggle('active', b.dataset.bsub === 'read'));
  await selectBibleBook(found.id, Math.max(0, chapterNum - 1), true);
}

function renderBibleSub() {
  const wrap = $('#bible-body');
  if (STATE.bibleSub === 'read') renderBibleReader(wrap);
  else if (STATE.bibleSub === 'tracks') renderStudyTracks(wrap);
  else if (STATE.bibleSub === 'search') renderBibleSearch(wrap);
  else if (STATE.bibleSub === 'notes') renderBibleNotes(wrap);
}

function renderBibleReader(wrap) {
  const b = STATE.curBookData;
  if (!b) { wrap.innerHTML = '<div class="muted">መጽሐፍ ቅዱስ በመጫን ላይ...</div>'; return; }
  const ch = b.chapters[STATE.curChapterIdx] || { num: 1, verses: [] };
  const ctx = BOOK_CONTEXTS[b.bookNumber] || BOOK_CONTEXTS[b.id];
  const highlights = getStore('highlights', {});
  const notes = getStore('notes', {});

  wrap.innerHTML = `
    <div class="card" style="padding:12px">
      <div class="row" style="justify-content:space-between">
        <div>
          <span class="badge">${esc(b.testament)} • ${esc(b.division)}</span>
          <h3 style="margin:6px 0 0;font-size:17px">${esc(b.title)} — ምዕራፍ ${ch.num}</h3>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-pick-book">📚 መጽሐፍ ምረጥ</button>
      </div>
      <div class="row mt-8" style="justify-content:space-between">
        <button class="btn btn-sm" id="btn-prev-ch" ${STATE.curChapterIdx <= 0 ? 'disabled' : ''}>◀ ቀዳሚ ምዕራፍ</button>
        <button class="btn btn-sm" id="btn-pick-ch">ምዕራፍ ${ch.num} / ${b.chapters.length} ▾</button>
        <button class="btn btn-sm" id="btn-next-ch" ${STATE.curChapterIdx >= b.chapters.length - 1 ? 'disabled' : ''}>ቀጣይ ምዕራፍ ▶</button>
      </div>
    </div>

    ${ctx ? `
      <div class="context-box">
        <div style="font-weight:800;color:var(--navy);margin-bottom:3px">🧭 የመጽሐፉ ዐውድ • ጸሐፊ፦ ${esc(ctx.author)}</div>
        <div>${esc(ctx.theme)} <span class="badge">${esc(ctx.keyVerse)}</span></div>
      </div>
    ` : ''}

    <div class="card" style="padding:12px 10px">
      <div class="muted" style="font-size:11.5px;margin-bottom:8px;padding:0 6px">💡 ማንኛውንም ጥቅስ ሲነኩ የጥናት ሳጥን (Highlight፣ ማስታወሻ፣ ተዛማጅ ድርሳናትና አንድምታ) ይከፈታል።</div>
      ${ch.verses.map(v => {
        const vk = `${b.id}:${ch.num}:${v.num}`;
        const hl = highlights[vk] ? 'hl-' + highlights[vk] : '';
        const hasNote = Boolean(notes[vk]);
        return `
          <div class="verse-row ${hl}" data-vnum="${v.num}">
            <span class="verse-num">${v.num}</span>${esc(v.text)}${hasNote ? '<span class="verse-star" title="ማስታወሻ አለው">📝</span>' : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;

  $('#btn-prev-ch')?.addEventListener('click', () => { if (STATE.curChapterIdx > 0) { STATE.curChapterIdx--; setStore('last_bible', { bookId: b.id, chIdx: STATE.curChapterIdx }); renderBibleReader(wrap); window.scrollTo(0, 0); } });
  $('#btn-next-ch')?.addEventListener('click', () => { if (STATE.curChapterIdx < b.chapters.length - 1) { STATE.curChapterIdx++; setStore('last_bible', { bookId: b.id, chIdx: STATE.curChapterIdx }); renderBibleReader(wrap); window.scrollTo(0, 0); } });
  $('#btn-pick-book')?.addEventListener('click', openBookPickerSheet);
  $('#btn-pick-ch')?.addEventListener('click', () => {
    openSheet(`
      <div class="card-head"><h3 class="card-title">${esc(b.title)} — ምዕራፍ ምረጥ</h3><button class="icon-btn" id="sh-x">✕</button></div>
      <div class="ch-grid">${b.chapters.map((c, i) => `<button class="ch-btn ${i===STATE.curChapterIdx?'active':''}" data-ci="${i}">${c.num}</button>`).join('')}</div>
    `);
    $('#sh-x')?.addEventListener('click', closeSheet);
    $$('[data-ci]').forEach(btn => btn.addEventListener('click', () => {
      STATE.curChapterIdx = Number(btn.dataset.ci);
      setStore('last_bible', { bookId: b.id, chIdx: STATE.curChapterIdx });
      closeSheet();
      renderBibleReader(wrap);
      window.scrollTo(0, 0);
    }));
  });

  wrap.querySelectorAll('[data-vnum]').forEach(el => {
    el.addEventListener('click', () => {
      const vNum = Number(el.dataset.vnum);
      const vObj = ch.verses.find(x => x.num === vNum);
      if (vObj) openVerseStudyDrawer(b, ch.num, vObj);
    });
  });
}

function openBookPickerSheet() {
  const books = STATE.canon.books;
  let filter = 'ብሉይ ኪዳን';
  const draw = () => {
    const filtered = books.filter(b => b.testament === filter);
    openSheet(`
      <div class="card-head">
        <div>
          <h3 class="card-title">መጽሐፍ ምረጥ (73 በጥራዝ • 81 ቀኖና)</h3>
          <div class="list-meta">46 ብሉይ + 27 ሐዲስ በጥራዝ • 8 የሥርዓት መጻሕፍት በቀኖና</div>
        </div>
        <button class="icon-btn" id="sh-x">✕</button>
      </div>
      <div class="row" style="margin-bottom:10px">
        <button class="pill-btn ${filter==='ብሉይ ኪዳን'?'active':''}" id="bp-old">ብሉይ ኪዳን</button>
        <button class="pill-btn ${filter==='ሐዲስ ኪዳን'?'active':''}" id="bp-new">ሐዲስ ኪዳን</button>
        <button class="pill-btn" id="bp-canon">ℹ️ ስለ 81 ቀኖና</button>
      </div>
      <div style="max-height:52vh;overflow-y:auto">
        ${filtered.map(bk => `
          <div class="list-item" data-bkid="${bk.id}">
            <div>
              <div class="list-title">${esc(bk.title)}</div>
              <div class="list-meta">${esc(bk.division)} • ${bk.chaptersCount} ምዕራፎች</div>
            </div>
            <span class="badge">${esc(bk.abbv)}</span>
          </div>
        `).join('')}
      </div>
    `);
    $('#sh-x')?.addEventListener('click', closeSheet);
    $('#bp-old')?.addEventListener('click', () => { filter = 'ብሉይ ኪዳን'; draw(); });
    $('#bp-new')?.addEventListener('click', () => { filter = 'ሐዲስ ኪዳን'; draw(); });
    $('#bp-canon')?.addEventListener('click', () => {
      openSheet(`<div class="card-head"><h3 class="card-title">የ81 ቀኖና መግለጫ</h3><button class="icon-btn" id="sh-x">✕</button></div><p>${esc(STATE.canon.note)}</p>`);
      $('#sh-x')?.addEventListener('click', closeSheet);
    });
    $$('[data-bkid]').forEach(el => el.addEventListener('click', async () => {
      closeSheet();
      await selectBibleBook(Number(el.dataset.bkid), 0, true);
    }));
  };
  draw();
}

async function openVerseStudyDrawer(book, chNum, verseObj) {
  const vk = `${book.id}:${chNum}:${verseObj.num}`;
  const highlights = getStore('highlights', {});
  const notes = getStore('notes', {});
  const curHl = highlights[vk] || '';
  const curNote = notes[vk] || '';

  // Check if verified Andimta file exists for this book (ZERO FAKE DATA)
  const andimtaData = await loadJson(`/data/andimta/book_${book.id}.json`, null);
  const verifiedAndimta = andimtaData?.[chNum]?.[verseObj.num] || andimtaData?.[`${chNum}:${verseObj.num}`] || null;

  // Smart matching against Amde Haymanot & 285 Q&A using significant Amharic words from the verse
  const words = verseObj.text.replace(/[።፣፤፥፧?!.,"'«»]/g, ' ').split(/\s+/).filter(w => w.length >= 4).slice(0, 6);
  const relArticles = STATE.articlesIdx.filter(a => words.some(w => a.title.includes(w))).slice(0, 3);
  const relQna = STATE.qnaAll.filter(q => words.some(w => q.q.includes(w) || q.a.includes(w))).slice(0, 2);

  openSheet(`
    <div class="card-head">
      <div>
        <span class="badge">${esc(book.title)} ${chNum}፥${verseObj.num}</span>
        <h3 class="card-title" style="margin-top:4px">የጥቅስ ጥናት ሳጥን</h3>
      </div>
      <button class="icon-btn" id="sh-x">✕</button>
    </div>

    <div class="card" style="background:var(--surface-2);font-size:15px;line-height:1.8">${esc(verseObj.text)}</div>

    <div style="font-size:12.5px;font-weight:800;margin-bottom:6px">🎨 ቀለም መቀቢያ (Highlight)</div>
    <div class="row" style="margin-bottom:12px">
      <button class="btn btn-sm ${curHl==='hope'?'btn-gold':''}" data-hl="hope">🟡 ተስፋ</button>
      <button class="btn btn-sm ${curHl==='cmd'?'btn-gold':''}" data-hl="cmd">🔴 ትእዛዝ</button>
      <button class="btn btn-sm ${curHl==='myst'?'btn-gold':''}" data-hl="myst">🔵 ምሥጢር</button>
      <button class="btn btn-sm ${curHl==='pray'?'btn-gold':''}" data-hl="pray">🟢 ጸሎት</button>
      ${curHl ? '<button class="btn btn-sm" data-hl="">✕ አጥፋ</button>' : ''}
    </div>

    <div class="card" style="background:var(--surface-2)">
      <div style="font-size:12.5px;font-weight:800;color:var(--gold);margin-bottom:4px">📜 የሊቃውንት አንድምታ</div>
      ${verifiedAndimta
        ? `<div style="font-size:13.5px;line-height:1.7">${esc(verifiedAndimta)}</div>`
        : '<div class="muted" style="font-size:12.5px">የተረጋገጠው የዚህ ምዕራፍ አንድምታ ገና አልተጫነም (ያልተረጋገጠ ሳምፕል አናስገባም)። የአንድምታ ፋይሉ ሲገባ እዚህ ቦታ ራሱ ይታያል።</div>'}
    </div>

    ${(relArticles.length || relQna.length) ? `
      <div style="font-size:12.5px;font-weight:800;margin:10px 0 6px">🔗 ተዛማጅ የቤተክርስቲያን ትምህርቶች</div>
      ${relArticles.map(a => `
        <div class="list-item" data-open-art="${esc(a.id)}">
          <div><div class="list-title">${esc(a.title)}</div><div class="list-meta">ዓምደ ሃይማኖት • ${esc(a.category)}</div></div>
          <span class="badge">አንብብ</span>
        </div>
      `).join('')}
      ${relQna.map((q, i) => `
        <div class="list-item" data-open-relq="${i}">
          <div><div class="list-title">${esc(q.q)}</div><div class="list-meta">ጋሻና ሰይፍ • ${esc(q.catTitle)}</div></div>
          <span class="badge">መልስ</span>
        </div>
      `).join('')}
    ` : ''}

    <div style="font-size:12.5px;font-weight:800;margin:10px 0 6px">📝 የግል የጥናት ማስታወሻ</div>
    <textarea class="textarea" id="verse-note-input" rows="3" placeholder="ከዚህ ጥቅስ የተማርኩትን እዚህ ጻፍ...">${esc(curNote)}</textarea>
    <div class="row mt-8" style="justify-content:space-between">
      <button class="btn btn-primary btn-sm" id="btn-save-note">💾 ማስታወሻ አስቀምጥ</button>
      <button class="btn btn-sm" id="btn-copy-verse">📋 ጥቅሱን ቅዳ</button>
    </div>
  `);

  $('#sh-x')?.addEventListener('click', closeSheet);
  $$('[data-hl]').forEach(btn => btn.addEventListener('click', () => {
    const val = btn.dataset.hl;
    if (val) highlights[vk] = val; else delete highlights[vk];
    setStore('highlights', highlights);
    showToast(val ? 'ጥቅሱ ቀለም ተቀብቷል' : 'ቀለሙ ተነሥቷል');
    closeSheet();
    renderBibleSub();
  }));
  $('#btn-save-note')?.addEventListener('click', () => {
    const txt = $('#verse-note-input').value.trim();
    if (txt) notes[vk] = { text: txt, ref: `${book.title} ${chNum}፥${verseObj.num}`, verse: verseObj.text, bookId: book.id, chIdx: chNum - 1 };
    else delete notes[vk];
    setStore('notes', notes);
    showToast('የጥናት ማስታወሻ ተቀምጧል!');
    closeSheet();
    renderBibleSub();
  });
  $('#btn-copy-verse')?.addEventListener('click', async () => {
    const clip = `«${verseObj.text}»\n— ${book.title} ${chNum}፥${verseObj.num} (WKU ግቢ ጉባኤ)`;
    try { await navigator.clipboard.writeText(clip); showToast('ጥቅሱ ተቀድቷል!'); } catch (_) { showToast('መቅዳት አልተቻለም'); }
  });
  $$('[data-open-art]').forEach(el => el.addEventListener('click', () => { closeSheet(); openArticle(el.dataset.openArt); }));
  $$('[data-open-relq]').forEach(el => el.addEventListener('click', () => {
    const q = relQna[Number(el.dataset.openRelq)];
    closeSheet();
    openReader(q.q, q.catTitle, `<p>${esc(q.a).replace(/\n/g, '<br>')}</p>`);
  }));
}

function renderStudyTracks(wrap) {
  const prog = getStore('track_prog', {});
  wrap.innerHTML = `
    <div class="card" style="background:var(--gold-soft);border-color:rgba(197,155,39,0.4)">
      <div style="font-weight:800;font-size:14.5px">🧭 የተመሩ የመጽሐፍ ቅዱስ ጥናት ጉዞዎች</div>
      <div class="muted" style="margin-top:3px">በየቀኑ 5–10 ደቂቃ፦ ምንባብ → ቁልፍ ነጥብ → ራስን መጠየቂያ → ፈጣን ሙከራ።</div>
    </div>
    ${STUDY_TRACKS.map(tr => {
      const doneDays = tr.days.filter(d => prog[`${tr.id}_${d.day}`]).length;
      const pct = Math.round((doneDays / tr.days.length) * 100);
      return `
        <div class="card">
          <div class="card-head">
            <div>
              <span class="badge">${esc(tr.badge)} • ${doneDays}/${tr.days.length} ቀን</span>
              <h3 class="card-title" style="margin-top:4px">${esc(tr.title)}</h3>
              <div class="list-meta">${esc(tr.subtitle)}</div>
            </div>
          </div>
          <div class="prog-track" style="margin-bottom:10px"><div class="prog-fill" style="width:${pct}%"></div></div>
          ${tr.days.map(d => {
            const isDone = Boolean(prog[`${tr.id}_${d.day}`]);
            return `
              <div class="list-item" data-tr="${tr.id}" data-day="${d.day}">
                <div>
                  <div class="list-title">${isDone ? '✅ ' : '📖 '}ቀን ${d.day}፦ ${esc(d.title)}</div>
                  <div class="list-meta">${esc(d.bookMatch)} ምዕራፍ ${d.chapter}</div>
                </div>
                <span class="badge">${isDone ? 'ተጠናቋል' : 'ጀምር'}</span>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }).join('')}
  `;
  wrap.querySelectorAll('[data-tr]').forEach(el => {
    el.addEventListener('click', () => {
      const tr = STUDY_TRACKS.find(x => x.id === el.dataset.tr);
      const d = tr.days.find(x => x.day === Number(el.dataset.day));
      openTrackDaySheet(tr, d);
    });
  });
}

function openTrackDaySheet(tr, d) {
  const prog = getStore('track_prog', {});
  openSheet(`
    <div class="card-head">
      <div><span class="badge">${esc(tr.title)} • ቀን ${d.day}</span><h3 class="card-title" style="margin-top:4px">${esc(d.title)}</h3></div>
      <button class="icon-btn" id="sh-x">✕</button>
    </div>
    <div class="card" style="background:var(--surface-2)">
      <div style="font-weight:800;font-size:13px;color:var(--gold)">① የዕለቱ ምንባብ</div>
      <p style="margin:6px 0">${esc(d.focus)}</p>
      <button class="btn btn-primary btn-sm" id="btn-go-track-ch">📖 ${esc(d.bookMatch)} ምዕራፍ ${d.chapter}ን ክፈት</button>
    </div>
    <div class="card">
      <div style="font-weight:800;font-size:13px;color:var(--gold)">② ራስን መጠየቂያ (Reflection)</div>
      <p style="margin:6px 0 0;font-size:13.5px">${esc(d.reflect)}</p>
    </div>
    <div class="card">
      <div style="font-weight:800;font-size:13px;color:var(--gold);margin-bottom:6px">③ ፈጣን የመረዳት ሙከራ</div>
      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px">${esc(d.quiz.q)}</div>
      ${d.quiz.opts.map((o, idx) => `<button class="btn" style="width:100%;justify-content:flex-start;margin-bottom:6px" data-qopt="${idx}">${esc(o)}</button>`).join('')}
      <div id="track-q-msg" class="muted mt-8"></div>
    </div>
  `);
  $('#sh-x')?.addEventListener('click', closeSheet);
  $('#btn-go-track-ch')?.addEventListener('click', () => { closeSheet(); openBibleByName(d.bookMatch, d.chapter); });
  $$('[data-qopt]').forEach(btn => btn.addEventListener('click', () => {
    const chosen = Number(btn.dataset.qopt);
    if (chosen === d.quiz.ans) {
      prog[`${tr.id}_${d.day}`] = true;
      setStore('track_prog', prog);
      $('#track-q-msg').innerHTML = '<strong style="color:#10B981">✅ ትክክል! የዛሬው የጥናት ቀን ተጠናቋል።</strong>';
      showToast('ቀን ' + d.day + ' ተጠናቋል!');
      renderBibleSub();
    } else {
      $('#track-q-msg').innerHTML = '<strong style="color:#EF4444">❌ እንደገና ሞክር — ምንባቡን አስተውል።</strong>';
    }
  }));
}

function renderBibleSearch(wrap) {
  wrap.innerHTML = `
    <div class="card">
      <div class="row">
        <input class="input" id="bs-input" placeholder="ቃል ፈልግ (ለምሳሌ፦ ጥምቀት፣ ታቦት፣ ፍቅር፣ ጸጋ)..." style="flex:1">
        <button class="btn btn-primary" id="bs-go">🔍 ፈልግ</button>
      </div>
      <div class="row mt-8">
        ${['ጥምቀት','ታቦት','ንስሐ','ማርያም','ሰላም','ቁርባን'].map(t => `<button class="btn btn-sm" data-qchip="${t}">${t}</button>`).join('')}
      </div>
    </div>
    <div id="bs-status" class="muted" style="margin:6px 4px"></div>
    <div id="bs-results"></div>
  `;
  const runSearch = async (term) => {
    const q = term.trim();
    if (q.length < 2) { showToast('ቢያንስ 2 ፊደል አስገባ'); return; }
    $('#bs-input').value = q;
    const status = $('#bs-status');
    const resBox = $('#bs-results');
    resBox.innerHTML = '';
    const hits = [];
    const books = STATE.canon.books;
    for (let i = 0; i < books.length; i++) {
      const bk = books[i];
      if (i % 8 === 0) status.textContent = `በመፈለግ ላይ... (${i+1}/${books.length} መጻሕፍት • ${hits.length} ተገኙ)`;
      const raw = await loadJson(`/data/bible/book_${bk.id}.json`, null);
      const chs = normalizeBookChapters(raw);
      for (let ci = 0; ci < chs.length; ci++) {
        for (const v of chs[ci].verses) {
          if (v.text.includes(q)) {
            hits.push({ book: bk, chIdx: ci, chNum: chs[ci].num, vNum: v.num, text: v.text });
            if (hits.length >= 60) break;
          }
        }
        if (hits.length >= 60) break;
      }
      if (hits.length >= 60) break;
    }
    status.textContent = `ለ«${q}» ${hits.length}${hits.length>=60?'+':''} ጥቅሶች ተገኝተዋል።`;
    resBox.innerHTML = hits.length ? hits.map((h, i) => `
      <div class="list-item" data-hit="${i}">
        <div>
          <div class="list-title" style="color:var(--gold)">${esc(h.book.title)} ${h.chNum}፥${h.vNum}</div>
          <div class="list-meta" style="color:var(--text);font-size:13px">${esc(h.text.slice(0, 150))}</div>
        </div>
      </div>
    `).join('') : '<div class="card muted">ምንም ጥቅስ አልተገኘም።</div>';
    resBox.querySelectorAll('[data-hit]').forEach(el => el.addEventListener('click', async () => {
      const h = hits[Number(el.dataset.hit)];
      STATE.bibleSub = 'read';
      $$('[data-bsub]').forEach(b => b.classList.toggle('active', b.dataset.bsub === 'read'));
      await selectBibleBook(h.book.id, h.chIdx, true);
    }));
  };
  $('#bs-go')?.addEventListener('click', () => runSearch($('#bs-input').value));
  $('#bs-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch($('#bs-input').value); });
  wrap.querySelectorAll('[data-qchip]').forEach(b => b.addEventListener('click', () => runSearch(b.dataset.qchip)));
}

function renderBibleNotes(wrap) {
  const notes = getStore('notes', {});
  const entries = Object.entries(notes);
  wrap.innerHTML = entries.length ? entries.map(([k, n]) => `
    <div class="card">
      <div class="card-head">
        <span class="badge">${esc(n.ref)}</span>
        <button class="btn btn-sm" data-goto-note="${esc(k)}">📖 ክፈት</button>
      </div>
      <div class="muted" style="font-size:12.5px;margin-bottom:6px">«${esc(n.verse)}»</div>
      <div style="font-size:14px;font-weight:600">${esc(n.text)}</div>
    </div>
  `).join('') : '<div class="card muted">ገና ምንም የጥናት ማስታወሻ አልጻፍክም። በመጽሐፍ ቅዱስ ውስጥ ማንኛውንም ጥቅስ ነክተህ ማስታወሻ አስቀምጥ።</div>';
  wrap.querySelectorAll('[data-goto-note]').forEach(btn => btn.addEventListener('click', async () => {
    const n = notes[btn.dataset.gotoNote];
    STATE.bibleSub = 'read';
    $$('[data-bsub]').forEach(b => b.classList.toggle('active', b.dataset.bsub === 'read'));
    await selectBibleBook(n.bookId, n.chIdx || 0, true);
  }));
}

// =========================================================================
// TAB 3: LIBRARY (ET AMHARIC BOOKS, PRAYERS, AMDE 165, Q&A 285, SHENOUDA 15)
// =========================================================================
async function initLibrary() {
  STATE.libLoaded = true;
  STATE.etBooksIdx = await loadJson('/data/et_books/index.json', []);
  STATE.prayersIdx = await loadJson('/data/prayers/index.json', []);
  STATE.articlesIdx = await loadJson('/data/articles/index.json', []);
  STATE.qnaAll = await loadJson('/data/qanda/all_qna.json', []);
  STATE.shenoudaIdx = await loadJson('/data/books/index.json', []);
  STATE.quizData = await loadJson('/data/qanda/quiz.json', []);

  $$('[data-lsub]').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.libSub = btn.dataset.lsub;
      $$('[data-lsub]').forEach(b => b.classList.toggle('active', b === btn));
      renderLibrarySub();
    });
  });
  renderLibrarySub();
}

function renderLibrarySub() {
  const wrap = $('#library-body');
  if (STATE.libSub === 'et_books') {
    wrap.innerHTML = `
      <div class="card" style="background:var(--gold-soft)">
        <div style="font-weight:800">🇪🇹 የኢትዮጵያ ኦርቶዶክስ አማርኛ መጻሕፍት (${STATE.etBooksIdx.length})</div>
        <div class="muted">ሙሉ የሥነ-መለኮት ቅጾች እና የቤተክርስቲያን ታሪክ — 100% Offline።</div>
      </div>
      ${STATE.etBooksIdx.map((b, i) => `
        <div class="list-item" data-etb="${i}">
          <div>
            <div class="list-title">${esc(b.title)}</div>
            <div class="list-meta">${esc(b.category)} • ${b.chaptersCount} ክፍሎች • ${b.sizeKB} KB</div>
          </div>
          <span class="badge">ክፈት</span>
        </div>
      `).join('')}
    `;
    wrap.querySelectorAll('[data-etb]').forEach(el => el.addEventListener('click', () => openEtBook(STATE.etBooksIdx[Number(el.dataset.etb)])));
  }
  else if (STATE.libSub === 'prayers') {
    wrap.innerHTML = `
      <div class="card" style="background:var(--gold-soft)">
        <div style="font-weight:800">🙏 የጸሎት ቤት እና መዝሙረ ዳዊት (${STATE.prayersIdx.length})</div>
        <div class="muted">የዘወትር ጸሎት፣ ውዳሴ ማርያም፣ መዝሙረ ዳዊትና ሥርዓተ ቅዳሴ።</div>
      </div>
      ${STATE.prayersIdx.length ? STATE.prayersIdx.map((p, i) => `
        <div class="list-item" data-pr="${i}">
          <div><div class="list-title">${esc(p.title)}</div><div class="list-meta">${esc(p.category)} • ${p.sectionsCount} ክፍሎች</div></div>
          <span class="badge">ጸልይ</span>
        </div>
      `).join('') : '<div class="card muted">ጸሎታት በመዘጋጀት ላይ።</div>'}
    `;
    wrap.querySelectorAll('[data-pr]').forEach(el => el.addEventListener('click', () => openPrayer(STATE.prayersIdx[Number(el.dataset.pr)])));
  }
  else if (STATE.libSub === 'amde') {
    wrap.innerHTML = `
      <div class="card" style="padding:10px">
        <input class="input" id="amde-q" placeholder="ከ${STATE.articlesIdx.length} ዓምደ ሃይማኖት ድርሳናት ፈልግ...">
      </div>
      <div id="amde-list"></div>
    `;
    const draw = (q = '') => {
      const list = STATE.articlesIdx.filter(a => !q || a.title.includes(q) || (a.category || '').includes(q));
      $('#amde-list').innerHTML = list.slice(0, 80).map(a => `
        <div class="list-item" data-art="${esc(a.id)}">
          <div><div class="list-title">${esc(a.title)}</div><div class="list-meta">${esc(a.category || 'ዓምደ ሃይማኖት')}</div></div>
          <span class="badge">አንብብ</span>
        </div>
      `).join('');
      $('#amde-list').querySelectorAll('[data-art]').forEach(el => el.addEventListener('click', () => openArticle(el.dataset.art)));
    };
    draw();
    $('#amde-q')?.addEventListener('input', (e) => draw(e.target.value.trim()));
  }
  else if (STATE.libSub === 'qna') {
    const cats = [...new Set(STATE.qnaAll.map(x => x.catTitle))];
    wrap.innerHTML = `
      <div class="card" style="padding:10px">
        <input class="input" id="qna-q" placeholder="ከ${STATE.qnaAll.length} ጋሻና ሰይፍ ጥያቄና መልሶች ፈልግ...">
        <select class="select mt-8" id="qna-cat">
          <option value="">ሁሉም ርዕሶች (${STATE.qnaAll.length})</option>
          ${cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
        </select>
      </div>
      <div id="qna-list"></div>
    `;
    const draw = () => {
      const q = ($('#qna-q').value || '').trim();
      const c = $('#qna-cat').value;
      const list = STATE.qnaAll.filter(x => (!c || x.catTitle === c) && (!q || x.q.includes(q) || x.a.includes(q)));
      $('#qna-list').innerHTML = list.slice(0, 60).map((item, i) => `
        <div class="list-item" data-qidx="${i}">
          <div><div class="list-title">${esc(item.q)}</div><div class="list-meta">${esc(item.catTitle)}</div></div>
          <span class="badge">መልስ</span>
        </div>
      `).join('');
      $('#qna-list').querySelectorAll('[data-qidx]').forEach(el => el.addEventListener('click', () => {
        const it = list[Number(el.dataset.qidx)];
        openReader(it.q, it.catTitle, `<p>${esc(it.a).replace(/\n/g, '<br>')}</p>`);
      }));
    };
    draw();
    $('#qna-q')?.addEventListener('input', draw);
    $('#qna-cat')?.addEventListener('change', draw);
  }
  else if (STATE.libSub === 'shenouda') {
    wrap.innerHTML = `
      <div class="card" style="background:var(--gold-soft)">
        <div style="font-weight:800">📕 የብፁዕ ወቅዱስ አቡነ ሺኖዳ 3ኛ መጻሕፍት (${STATE.shenoudaIdx.length})</div>
        <div class="muted">ሙሉ ምዕራፎች — 100% Offline።</div>
      </div>
      ${STATE.shenoudaIdx.map((b, i) => `
        <div class="list-item" data-shb="${i}">
          <div><div class="list-title">${esc(b.title)}</div><div class="list-meta">${esc(b.author || 'Pope Shenouda III')} • ${b.chaptersCount} Chapters</div></div>
          <span class="badge">Read</span>
        </div>
      `).join('')}
    `;
    wrap.querySelectorAll('[data-shb]').forEach(el => el.addEventListener('click', () => openShenoudaBook(STATE.shenoudaIdx[Number(el.dataset.shb)])));
  }
}

async function openEtBook(meta) {
  const data = await loadJson(`/data/et_books/${meta.file}`, null);
  if (!data) { showToast('መጽሐፉ አልተገኘም'); return; }
  const html = data.chapters.map((ch, idx) => `
    <div style="margin-bottom:22px;padding-bottom:14px;border-bottom:1px solid var(--border)">
      <h3>${esc(ch.title || 'ክፍል ' + (idx+1))}</h3>
      ${(ch.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}
    </div>
  `).join('');
  openReader(data.title, data.category, html);
}

async function openPrayer(meta) {
  const data = await loadJson(`/data/prayers/${meta.file}`, null);
  if (!data) { showToast('ጸሎቱ አልተገኘም'); return; }
  const html = (data.sections || []).map(s => `
    <h3>${esc(s.title)}</h3>
    ${(s.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}
  `).join('');
  openReader(data.title, data.category, html);
}

async function openArticle(id) {
  const data = await loadJson(`/data/articles/${id}.json`, null);
  if (!data) { showToast('ድርሳኑ አልተገኘም'); return; }
  openReader(data.title || id, data.category || 'ዓምደ ሃይማኖት', stripScripts(data.html || ''));
}

async function openShenoudaBook(meta) {
  const data = await loadJson(`/data/books/${meta.file}`, null);
  if (!data) { showToast('መጽሐፉ አልተገኘም'); return; }
  const html = (data.chapters || []).map(c => `
    <div style="margin-bottom:24px;padding-bottom:14px;border-bottom:1px solid var(--border)">
      <h3>${esc(c.title)}</h3>
      ${stripScripts(c.html || '')}
    </div>
  `).join('');
  openReader(data.title, data.author || 'H.H. Pope Shenouda III', html);
}

// =========================================================================
// TAB 4: ORTHO-PSYCHOLOGY, YOUTH CARE, WKU CAMPUS & OFFLINE BOT
// =========================================================================
let pomoTimer = null, pomoSec = 25 * 60, pomoRunning = false;

async function initSoulCampus() {
  STATE.soulLoaded = true;
  if (!STATE.qnaAll.length) STATE.qnaAll = await loadJson('/data/qanda/all_qna.json', []);
  if (!STATE.articlesIdx.length) STATE.articlesIdx = await loadJson('/data/articles/index.json', []);

  $$('[data-ssub]').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.soulSub = btn.dataset.ssub;
      $$('[data-ssub]').forEach(b => b.classList.toggle('active', b === btn));
      renderSoulSub();
    });
  });
  renderSoulSub();
}

function renderSoulSub() {
  const wrap = $('#soul-body');
  if (STATE.soulSub === 'aid') {
    wrap.innerHTML = `
      <div class="card" style="background:var(--gold-soft)">
        <div style="font-weight:800;font-size:15px">💚 አሁን ምን እየተሰማህ ነው?</div>
        <div class="muted">በኦርቶዶክሳዊ የአባቶች የነፍስ ሕክምናና በጤናማ ሥነ-ልቦና የተዘጋጀ ፈጣን እገዛ — የሚሰማህን ንካ።</div>
      </div>
      <div class="grid-2">
        ${FEELINGS_FIRST_AID.map(f => `
          <button class="feeling-card" data-fid="${f.id}">
            <span class="feeling-emoji">${f.emoji}</span>
            <span class="feeling-label">${esc(f.label)}</span>
            <span class="feeling-short">${esc(f.short)}</span>
          </button>
        `).join('')}
      </div>
    `;
    wrap.querySelectorAll('[data-fid]').forEach(btn => btn.addEventListener('click', () => {
      const f = FEELINGS_FIRST_AID.find(x => x.id === btn.dataset.fid);
      openSheet(`
        <div class="card-head">
          <div><span class="badge">${f.emoji} ኦርቶ-ሳይኮሎጂ እገዛ</span><h3 class="card-title" style="margin-top:4px">${esc(f.label)}</h3></div>
          <button class="icon-btn" id="sh-x">✕</button>
        </div>
        <div class="card" style="background:var(--surface-2)"><div style="font-weight:800;color:var(--gold);margin-bottom:4px">🧠 ምን እየሆነ ነው?</div><p style="margin:0;font-size:14px">${esc(f.diagnosis)}</p></div>
        <div class="card">
          <div style="font-weight:800;color:var(--gold);margin-bottom:6px">✅ 3 ተግባራዊ የዛሬ እርምጃዎች</div>
          <ol style="margin:0;padding-left:18px;font-size:13.5px">${f.steps.map(s => `<li style="margin-bottom:6px">${esc(s)}</li>`).join('')}</ol>
        </div>
        <div class="card" style="background:var(--gold-soft)">
          <div style="font-weight:800;font-size:13px;margin-bottom:4px">📖 የሚያጽናና ቃል</div>
          <div style="font-size:13.5px;margin-bottom:8px">${esc(f.verseRef)}</div>
          <button class="btn btn-primary btn-sm" id="btn-aid-bible">ምዕራፉን በመጽሐፍ ቅዱስ ክፈት</button>
        </div>
        <div class="card">
          <div style="font-weight:800;color:var(--gold);margin-bottom:4px">🙏 አጭር ጸሎት</div>
          <p style="margin:0;font-style:italic;font-size:13.5px">${esc(f.prayer)}</p>
        </div>
      `);
      $('#sh-x')?.addEventListener('click', closeSheet);
      $('#btn-aid-bible')?.addEventListener('click', () => { closeSheet(); openBibleByName(f.bookMatch, f.chapter); });
    }));
  }
  else if (STATE.soulSub === 'lessons') {
    wrap.innerHTML = ORTHOPSYCH_LESSONS.map(l => `
      <div class="list-item" data-opl="${l.id}">
        <div>
          <div class="list-title">${esc(l.title)}</div>
          <div class="list-meta">${esc(l.tag)} • ⏱ ${esc(l.readMin)}</div>
        </div>
        <span class="badge">አንብብ</span>
      </div>
    `).join('');
    wrap.querySelectorAll('[data-opl]').forEach(el => el.addEventListener('click', () => {
      const l = ORTHOPSYCH_LESSONS.find(x => x.id === el.dataset.opl);
      const html = l.sections.map(s => `<h3>${esc(s.h)}</h3><p>${esc(s.p)}</p>`).join('');
      openReader(l.title, `ኦርቶ-ሳይኮሎጂ • ${l.tag}`, html);
    }));
  }
  else if (STATE.soulSub === 'campus') {
    renderCampusTools(wrap);
  }
  else if (STATE.soulSub === 'bot') {
    renderOfflineBot(wrap);
  }
}

function renderCampusTools(wrap) {
  const courses = getStore('gpa_courses', [
    { name: 'Course 1', ects: 5, grade: 4.0 },
    { name: 'Course 2', ects: 5, grade: 3.5 },
    { name: 'Course 3', ects: 4, grade: 3.75 }
  ]);
  const calc = () => {
    let pts = 0, cr = 0;
    courses.forEach(c => { pts += Number(c.ects) * Number(c.grade); cr += Number(c.ects); });
    return { gpa: cr ? (pts / cr).toFixed(2) : '0.00', cr };
  };
  const { gpa, cr } = calc();
  const mm = String(Math.floor(pomoSec / 60)).padStart(2, '0');
  const ss = String(pomoSec % 60).padStart(2, '0');

  wrap.innerHTML = `
    <div class="card">
      <div class="card-head"><h3 class="card-title">⏱️ የትኩረት ጥናት ቆጣሪ (Pomodoro)</h3><span class="badge">25 ደቂቃ</span></div>
      <div style="text-align:center;font-size:38px;font-weight:800;color:var(--navy);margin:6px 0" id="pomo-disp">${mm}:${ss}</div>
      <div class="row" style="justify-content:center">
        <button class="btn btn-primary btn-sm" id="pomo-toggle">${pomoRunning ? '⏸ አቁም' : '▶ ጀምር'}</button>
        <button class="btn btn-sm" id="pomo-reset">↺ እንደገና</button>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <h3 class="card-title">🎓 WKU ECTS & GPA አስሊ</h3>
        <span class="badge" style="font-size:13px">GPA: ${gpa} (${cr} ECTS)</span>
      </div>
      <div id="gpa-rows">
        ${courses.map((c, i) => `
          <div class="row" style="margin-bottom:8px">
            <input class="input" style="flex:2;padding:7px" value="${esc(c.name)}" data-gn="${i}" placeholder="ኮርስ">
            <input class="input" style="width:64px;padding:7px" type="number" min="1" max="15" value="${c.ects}" data-ge="${i}">
            <select class="select" style="width:92px;padding:7px" data-gg="${i}">
              ${[['A+/A',4],['A-',3.75],['B+',3.5],['B',3],['B-',2.75],['C+',2.5],['C',2],['C-',1.75],['D',1],['F',0]].map(([lb, val]) => `<option value="${val}" ${Number(c.grade)===val?'selected':''}>${lb}</option>`).join('')}
            </select>
            <button class="icon-btn" data-gdel="${i}">✕</button>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-sm mt-8" id="gpa-add">+ ኮርስ ጨምር</button>
    </div>
  `;

  $('#pomo-toggle')?.addEventListener('click', () => {
    if (pomoRunning) { clearInterval(pomoTimer); pomoRunning = false; }
    else {
      pomoRunning = true;
      pomoTimer = setInterval(() => {
        if (pomoSec > 0) {
          pomoSec--;
          const d = $('#pomo-disp');
          if (d) d.textContent = `${String(Math.floor(pomoSec/60)).padStart(2,'0')}:${String(pomoSec%60).padStart(2,'0')}`;
        } else {
          clearInterval(pomoTimer); pomoRunning = false;
          showToast('🎉 25 ደቂቃ ጥናት ጨርሰሃል! 5 ደቂቃ ዕረፍት ውሰድ');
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
  wrap.querySelectorAll('[data-gdel]').forEach(el => el.addEventListener('click', () => { courses.splice(Number(el.dataset.gdel), 1); setStore('gpa_courses', courses); renderCampusTools(wrap); }));
}

function renderOfflineBot(wrap) {
  const history = getStore('bot_chat', [
    { who: 'bot', text: 'ሰላም! እኔ የWKU ግቢ ጉባኤ Offline መንፈሳዊ ረዳት ነኝ። ስለ እምነት፣ ሥርዓተ ቤተክርስቲያን ወይም ሥነ-ልቦና ጥያቄ ጠይቀኝ — ያለ ኢንተርኔት ከ285+ ጋሻና ሰይፍ እና ከ165 ዓምደ ሃይማኖት ፈልጌ እመልስልሃለሁ።' }
  ]);
  wrap.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h3 class="card-title">🤖 Offline መንፈሳዊ ቦት</h3>
        <a class="btn btn-sm btn-primary" href="https://t.me/WKUGG_19_Bot" target="_blank" rel="noopener">✈️ @WKUGG_19_Bot</a>
      </div>
      <div class="chat-box" id="bot-box">
        ${history.map(m => `<div class="bubble ${m.who}">${esc(m.text).replace(/\n/g, '<br>')}</div>`).join('')}
      </div>
      <div class="row">
        <input class="input" id="bot-inp" placeholder="ጥያቄህን እዚህ ጻፍ (ለምሳሌ፦ ታቦት፣ ንስሐ፣ ጥምቀት)..." style="flex:1">
        <button class="btn btn-primary" id="bot-send">ላክ</button>
      </div>
    </div>
  `;
  const box = $('#bot-box');
  if (box) box.scrollTop = box.scrollHeight;

  const ask = () => {
    const q = ($('#bot-inp').value || '').trim();
    if (!q) return;
    history.push({ who: 'user', text: q });
    const terms = q.split(/\s+/).filter(w => w.length >= 2);
    // Score Q&A matches
    let bestQ = null, bestScore = 0;
    for (const item of STATE.qnaAll) {
      let sc = 0;
      for (const t of terms) {
        if (item.q.includes(t)) sc += 3;
        if (item.a.includes(t)) sc += 1;
      }
      if (sc > bestScore) { bestScore = sc; bestQ = item; }
    }
    if (bestQ && bestScore >= 2) {
      history.push({ who: 'bot', text: `📌 ${bestQ.q}\n\n${bestQ.a.slice(0, 700)}${bestQ.a.length > 700 ? '...' : ''}\n\n(ምንጭ፦ ${bestQ.catTitle})` });
    } else {
      const art = STATE.articlesIdx.find(a => terms.some(t => a.title.includes(t)));
      if (art) {
        history.push({ who: 'bot', text: `📚 ከዚህ ጋር የሚገናኝ ሙሉ ድርሳን ተገኝቷል፦ «${art.title}»። ቤተ መጻሕፍት → ዓምደ ሃይማኖት ውስጥ ሙሉውን ማንበብ ትችላለህ።` });
      } else {
        history.push({ who: 'bot', text: 'ለዚህ ጥያቄ ቀጥተኛ Offline መልስ አልተገኘም። ከላይ ያለውን «@WKUGG_19_Bot» ቁልፍ ነክተህ ለግቢ ጉባኤው የትምህርት ክፍል ሚስጥራዊ ጥያቄ መላክ ትችላለህ።' });
      }
    }
    setStore('bot_chat', history.slice(-20));
    renderOfflineBot(wrap);
  };
  $('#bot-send')?.addEventListener('click', ask);
  $('#bot-inp')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(); });
}

// =========================================================================
// TAB 5: FELLOWSHIP & HUB (READY FOR PHASE 2 LIVE GAS INTEGRATION)
// =========================================================================
function initHub() {
  STATE.hubLoaded = true;
  $('#hub-body').innerHTML = `
    <div class="hero-card">
      <div class="hero-kicker">WKU GIBI GUBAE ECOSYSTEM • PHASE 2 READY</div>
      <h2 class="hero-date">ኅብረት፣ ኖላዊ እና ዲጂታል ፖርታል</h2>
      <p class="hero-sub">የ2,458+ አባላት ዲጂታል መታወቂያ፣ የንስሐ ቤተሰብ፣ ብሎክ/ዶርም እና ኖላዊ Outreach በምዕራፍ 2 ቀጥታ እዚህ ውስጥ በLive GAS Sync ይዋሐዳሉ።</p>
    </div>

    <div class="card">
      <div class="card-head"><h3 class="card-title">🔗 ቀጥተኛ የግቢ ጉባኤ አገልግሎቶች</h3><span class="badge">Live</span></div>
      <div class="grid-2">
        <a class="btn btn-primary" href="https://t.me/WKUGG_19_Bot" target="_blank" rel="noopener">✈️ @WKUGG_19_Bot</a>
        <a class="btn btn-primary" href="https://wolkiteuniversitygbigbuae-maker.github.io/wkugg-portal/" target="_blank" rel="noopener">🪪 ዲጂታል ፖርታል</a>
        <a class="btn" href="https://wolkiteuniversitygbigbuae-maker.github.io/wkublock/" target="_blank" rel="noopener">🏢 የዶርም ማስተካከያ</a>
        <a class="btn" href="https://wku-beteseb-hub.wkugbigubae.workers.dev" target="_blank" rel="noopener">🏠 WKU ቤተሰብ Hub</a>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h3 class="card-title">📌 በምዕራፍ 2 የሚገቡ ዋና ውህደቶች</h3><span class="badge">ቀጣይ ምዕራፍ</span></div>
      <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.8">
        <li>የWKU-GG ዲጂታል መታወቂያ ካርድና QR ኮድ ቀጥታ በአፑ ውስጥ (Live Sync + Offline Cache)</li>
        <li>የንስሐ ቤተሰብ፣ የዲፓርትመንት ቲም እና የብሎክ/ዶርም ዝርዝር ከቀጥታ መደወያ ጋር</li>
        <li>የኖላዊ (Outreach v2.2) ክትትል ሞጁል ለአገልጋዮችና መሪዎች</li>
        <li>የTelegraph ኮርሶች እና የአድሚን አቴንዳንስ መቆጣጠሪያ ከ@WKUGG_19_Bot ጋር</li>
      </ul>
    </div>
  `;
}

// =========================================================================
// BOOTSTRAP
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  applyTheme(getStore('theme', 'light'));
  applyFont();

  $('#btn-theme')?.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });
  $('#btn-font-up')?.addEventListener('click', () => { fontSize = Math.min(23, fontSize + 1.5); applyFont(); showToast('ፊደል ጨምሯል'); });
  $('#btn-font-dn')?.addEventListener('click', () => { fontSize = Math.max(13, fontSize - 1.5); applyFont(); showToast('ፊደል ቀንሷል'); });

  $$('.nav-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  $('#reader-close')?.addEventListener('click', closeReader);
  $('#sheet-backdrop')?.addEventListener('click', (e) => { if (e.target.id === 'sheet-backdrop') closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeReader(); } });

  await initDaily();
});
