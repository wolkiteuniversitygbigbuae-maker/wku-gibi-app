import { ICONS } from './v5_icons.js';
import { $, $$, esc, formatAndimtaHtml, loadJson, getStore, setStore, showToast, openSheet, closeSheet, openVerseCardSheet, scheduleDailyStudyNotification, triggerTestNotification } from './v5_core.js';
import { getTodayStudyAssignment, openFamilyDiscussionPage, renderDailyHome, getCurrentStudySummary } from './v5_daily.js';
import { resolveBibleAudioUrl, renderHumanAudioBar, stopHumanAudio } from './v5_audio.js';

const BSTATE = {
  loaded: false,
  sub: 'read',
  bibleIdx: null,
  andimtaIdx: [],
  program: null,
  curBook: null,
  curBookData: null,
  curBookAndimta: null,
  curChIdx: 0,
  showAllAndimta: false,
  openVerses: {},
  audioOpen: false,
  autoPlayNext: false
};

function getAllBooks() {
  return [...(BSTATE.bibleIdx?.books || []), ...(BSTATE.bibleIdx?.orderBooks || [])];
}

function normalizeChapters(raw) {
  return (raw?.chapters || []).map((c, i) => ({
    num: c?.chapter || c?.chapterNumber || (i + 1),
    verses: (Array.isArray(c) ? c : (c?.verses || c?.text || [])).map((v, vi) =>
      typeof v === 'string' ? { num: vi + 1, text: v } : { num: v?.verse || v?.verseNumber || (vi + 1), text: v?.text || v?.content || '' }
    ).filter(v => v.text)
  }));
}

export function stopBibleAudio() { stopHumanAudio(); }

export async function initBibleTab() {
  if (BSTATE.loaded) { renderBibleTab(); return; }
  BSTATE.loaded = true;
  const [bIdx, aIdx, prog] = await Promise.all([
    loadJson('data/bible/index.json', { books: [], orderBooks: [] }),
    loadJson('data/andimta/index.json', []),
    loadJson('data/study/study_program.json', null)
  ]);
  BSTATE.bibleIdx = bIdx;
  BSTATE.andimtaIdx = aIdx;
  BSTATE.program = prog;
  const last = getStore('last_bible', { bookId: 58, chIdx: 0 });
  await loadBookAndChapter(last.bookId, last.chIdx, true, false);
}

export async function openBibleLocation(bookId, chIdx = 0) {
  if (!BSTATE.loaded) await initBibleTab();
  BSTATE.sub = 'read';
  await loadBookAndChapter(bookId, chIdx, true, false);
}

async function loadBookAndChapter(bookId, chIdx = 0, renderNow = true, autoPlayAudio = false) {
  if (!autoPlayAudio) stopHumanAudio();
  const all = getAllBooks();
  const book = all.find(b => Number(b.id) === Number(bookId)) || all[0];
  if (!book) return;
  BSTATE.curBook = book;
  const hasAndm = BSTATE.andimtaIdx.some(a => Number(a.bookId) === Number(book.id));
  const [rawBook, rawAndm] = await Promise.all([
    loadJson('data/bible/' + (book.file || ('book_' + book.id + '.json')), null),
    hasAndm ? loadJson('data/andimta/book_' + book.id + '.json', null) : Promise.resolve(null)
  ]);
  BSTATE.curBookData = { ...book, chapters: normalizeChapters(rawBook) };
  BSTATE.curBookAndimta = rawAndm;
  BSTATE.curChIdx = Math.max(0, Math.min(chIdx, Math.max(0, BSTATE.curBookData.chapters.length - 1)));
  BSTATE.autoPlayNext = autoPlayAudio;
  setStore('last_bible', { bookId: book.id, chIdx: BSTATE.curChIdx });
  if (renderNow) renderBibleTab();
}

export function renderBibleTab() {
  const favCount = Object.keys(getStore('fav_verses', {})).length;
  const noteCount = Object.keys(getStore('notes', {})).length;

  $('#view-bible').innerHTML =
    '<div class="subtabs">' +
      '<button class="pill ' + (BSTATE.sub === 'read' ? 'active' : '') + '" data-bsub="read">ንባብና አንድምታ</button>' +
      '<button class="pill ' + (BSTATE.sub === 'plan' ? 'active' : '') + '" data-bsub="plan">የግቢ ጉባኤ ጥናት</button>' +
      '<button class="pill ' + (BSTATE.sub === 'andimta' ? 'active' : '') + '" data-bsub="andimta">አንድምታ (' + BSTATE.andimtaIdx.length + ')</button>' +
      '<button class="pill ' + (BSTATE.sub === 'search' ? 'active' : '') + '" data-bsub="search">ፍለጋ</button>' +
      '<button class="pill ' + (BSTATE.sub === 'saved' ? 'active' : '') + '" data-bsub="saved">ተወዳጅ እና ማስታወሻ (' + (favCount + noteCount) + ')</button>' +
    '</div>' +
    '<div id="bible-sub-body"></div>';

  $$('[data-bsub]').forEach(btn => btn.addEventListener('click', () => {
    stopHumanAudio();
    BSTATE.sub = btn.dataset.bsub;
    renderBibleTab();
  }));

  const body = $('#bible-sub-body');
  if (BSTATE.sub === 'read') renderBibleReader(body);
  else if (BSTATE.sub === 'plan') renderStudyPlanAndNotifications(body);
  else if (BSTATE.sub === 'andimta') renderAndimtaShelf(body);
  else if (BSTATE.sub === 'search') renderBibleSearch(body);
  else if (BSTATE.sub === 'saved') renderSavedAndNotes(body);
}

async function mountBibleAudioBar(book, chNum, autoPlay = false) {
  const slot = $('#bible-mp3-slot');
  if (!slot || !BSTATE.audioOpen) return;
  const url = await resolveBibleAudioUrl(book.id, chNum);
  const hasNext = BSTATE.curChIdx < (BSTATE.curBookData.chapters.length - 1);
  renderHumanAudioBar(slot, {
    url,
    title: book.title + ' — ምዕራፍ ' + chNum,
    autoPlay,
    onEndedNext: hasNext ? () => loadBookAndChapter(book.id, BSTATE.curChIdx + 1, true, true) : null
  });
}

function renderBibleReader(wrap) {
  const b = BSTATE.curBookData;
  if (!b) { wrap.innerHTML = '<div class="muted">በመጫን ላይ...</div>'; return; }
  const ch = b.chapters[BSTATE.curChIdx] || { num: 1, verses: [] };
  const chAndm = BSTATE.curBookAndimta?.chapters?.[String(ch.num)] || null;
  const hasChAndm = chAndm && Object.keys(chAndm).length > 0;
  const highlights = getStore('highlights', {});
  const notes = getStore('notes', {});
  const favs = getStore('fav_verses', {});
  const readCh = getStore('read_chapters', {});
  const chKey = b.id + ':' + ch.num;
  const isRead = Boolean(readCh[chKey]);
  const stepProg = getStore('method_steps_' + chKey, {});
  const stepsDone = Object.values(stepProg).filter(Boolean).length;

  wrap.innerHTML =
    '<div class="bible-sticky">' +
      '<div class="row between">' +
        '<button class="picker-trigger" id="b-pick-book" style="flex:1"><span>' + esc(b.title) + '</span>' + (hasChAndm ? '<span class="tag gold">አንድምታ</span>' : '') + '</button>' +
        '<button class="picker-trigger" id="b-pick-ch"><span>ምዕ. ' + ch.num + ' / ' + b.chapters.length + '</span></button>' +
      '</div>' +
      '<div class="row between mt-8">' +
        '<div class="row">' +
          '<button class="btn btn-sm ' + (BSTATE.audioOpen ? 'btn-primary' : '') + '" id="b-toggle-audio">' + ICONS.volume + ' የሰው ድምጽ</button>' +
          '<button class="btn btn-sm ' + (stepsDone === 5 ? 'btn-primary' : '') + '" id="b-method">' + ICONS.layers + ' 5 እርከኖች (' + stepsDone + '/5)</button>' +
        '</div>' +
        (hasChAndm
          ? '<button class="btn btn-sm ' + (BSTATE.showAllAndimta ? 'btn-primary' : '') + '" id="b-all-andm">' + (BSTATE.showAllAndimta ? 'አንድምታ ዝጋ' : 'ሁሉም አንድምታ') + '</button>'
          : '') +
      '</div>' +
      '<div id="bible-mp3-slot"></div>' +
    '</div>' +

    '<div class="card" style="padding:12px 10px">' +
      '<div class="muted" style="font-size:11.5px;margin-bottom:8px;padding:0 8px">ማንኛውንም ጥቅስ ሲነኩ ቀለም መቀቢያ፣ ተወዳጅ፣ ካርድ፣ አንድምታ፣ ማስታወሻና በቦቱ መጠየቂያ ይከፈታል።</div>' +
      ch.verses.map((v, vIdx) => {
        const vk = b.id + ':' + ch.num + ':' + v.num;
        const ref = b.title + ' ' + ch.num + '፥' + v.num;
        const hl = highlights[vk] ? 'hl-' + highlights[vk] : '';
        const hasNote = Boolean(notes[vk]);
        const isFav = Boolean(favs[ref]);
        const vAndm = chAndm?.[String(v.num)] || '';
        const isVOpen = Boolean(BSTATE.showAllAndimta || BSTATE.openVerses[vk]);
        return '<div class="verse-row ' + hl + '" data-vidx="' + vIdx + '" data-vnum="' + v.num + '">' +
          '<span class="v-num">' + v.num + '</span>' + esc(v.text) +
          (vAndm ? '<button type="button" class="v-andm-btn ' + (isVOpen ? 'open' : '') + '" data-va="' + vk + '">' + (isVOpen ? 'ዝጋ' : 'አንድምታ') + '</button>' : '') +
          (isFav ? '<span class="v-mark">' + ICONS.heartFill + '</span>' : '') +
          (hasNote ? '<span class="v-mark">' + ICONS.note + '</span>' : '') +
          (vAndm && isVOpen ? '<div class="inline-andimta">' + formatAndimtaHtml(vAndm) + '</div>' : '') +
        '</div>';
      }).join('') +
      '<div class="row between mt-12" style="padding:12px 8px 2px;border-top:1px solid var(--border)">' +
        '<button class="btn btn-sm" id="b-prev"' + (BSTATE.curChIdx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
        '<button class="btn btn-sm ' + (isRead ? 'btn-primary' : '') + '" id="b-mark-read">' + ICONS.check + ' ' + (isRead ? 'ተጠናቋል' : 'አጠናቀቅሁ') + '</button>' +
        '<button class="btn btn-sm btn-primary" id="b-next"' + (BSTATE.curChIdx >= b.chapters.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>' +
      '</div>' +
    '</div>';

  if (BSTATE.audioOpen) {
    const ap = BSTATE.autoPlayNext;
    BSTATE.autoPlayNext = false;
    mountBibleAudioBar(b, ch.num, ap);
  }

  $('#b-pick-book')?.addEventListener('click', openBookPickerSheet);
  $('#b-pick-ch')?.addEventListener('click', () => {
    openSheet(b.title + ' — ምዕራፍ ምረጥ',
      '<div class="num-grid">' + b.chapters.map((c, i) =>
        '<button class="num-btn ' + (i === BSTATE.curChIdx ? 'active' : '') + (readCh[b.id + ':' + c.num] ? ' read-mark' : '') + '" data-sc="' + i + '">' + c.num + '</button>'
      ).join('') + '</div>'
    );
    $$('[data-sc]').forEach(btn => btn.addEventListener('click', () => { closeSheet(); loadBookAndChapter(b.id, Number(btn.dataset.sc), true, false); window.scrollTo(0, 0); }));
  });

  $('#b-toggle-audio')?.addEventListener('click', () => {
    BSTATE.audioOpen = !BSTATE.audioOpen;
    if (!BSTATE.audioOpen) stopHumanAudio();
    renderBibleReader(wrap);
    if (BSTATE.audioOpen) mountBibleAudioBar(b, ch.num, true);
  });

  $('#b-method')?.addEventListener('click', () => openOrthodoxMethodSheet(b, ch.num));
  $('#b-all-andm')?.addEventListener('click', () => { BSTATE.showAllAndimta = !BSTATE.showAllAndimta; renderBibleReader(wrap); });

  $('#b-prev')?.addEventListener('click', () => { if (BSTATE.curChIdx > 0) { loadBookAndChapter(b.id, BSTATE.curChIdx - 1, true, false); window.scrollTo(0, 0); } });
  $('#b-next')?.addEventListener('click', () => { if (BSTATE.curChIdx < b.chapters.length - 1) { loadBookAndChapter(b.id, BSTATE.curChIdx + 1, true, false); window.scrollTo(0, 0); } });
  $('#b-mark-read')?.addEventListener('click', () => {
    if (readCh[chKey]) delete readCh[chKey]; else readCh[chKey] = true;
    setStore('read_chapters', readCh);
    showToast(readCh[chKey] ? 'ምዕራፉ እንደተጠናቀቀ ተመዝግቧል' : 'ምዝገባው ተነሥቷል');
    renderBibleReader(wrap);
  });

  wrap.querySelectorAll('[data-va]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const k = btn.dataset.va;
    if (BSTATE.showAllAndimta) { BSTATE.showAllAndimta = false; BSTATE.openVerses = {}; }
    else BSTATE.openVerses[k] = !BSTATE.openVerses[k];
    renderBibleReader(wrap);
  }));

  wrap.querySelectorAll('[data-vnum]').forEach(el => el.addEventListener('click', () => {
    const vNum = Number(el.dataset.vnum);
    const vIdx = Number(el.dataset.vidx);
    const vObj = ch.verses[vIdx];
    if (vObj) openVerseActionSheet(b, ch.num, vObj, chAndm?.[String(vNum)] || '');
  }));
}

function openBookPickerSheet() {
  const andmSet = new Set(BSTATE.andimtaIdx.map(x => Number(x.bookId)));
  let grp = BSTATE.curBook?.group || 'ሐዲስ ኪዳን';
  const draw = () => {
    const list = grp === 'ሥርዓት' ? (BSTATE.bibleIdx.orderBooks || []) : (BSTATE.bibleIdx.books || []).filter(x => x.group === grp);
    openSheet('መጽሐፍ ምረጥ (73 በጥራዝ • 81 ቀኖና)',
      '<div class="subtabs">' +
        '<button class="pill ' + (grp === 'ብሉይ ኪዳን' ? 'active' : '') + '" data-bg="ብሉይ ኪዳን">ብሉይ ኪዳን</button>' +
        '<button class="pill ' + (grp === 'ሐዲስ ኪዳን' ? 'active' : '') + '" data-bg="ሐዲስ ኪዳን">ሐዲስ ኪዳን</button>' +
        '<button class="pill ' + (grp === 'ሥርዓት' ? 'active' : '') + '" data-bg="ሥርዓት">የሥርዓት መጻሕፍት</button>' +
      '</div>' +
      list.map(bk =>
        '<div class="list-row" data-sb="' + bk.id + '">' +
          '<div><div class="list-title">' + esc(bk.title) + '</div><div class="list-sub">' + bk.chaptersCount + ' ምዕራፎች</div></div>' +
          (andmSet.has(Number(bk.id)) ? '<span class="tag gold">አንድምታ</span>' : ICONS.chevronRight) +
        '</div>'
      ).join('')
    );
    $$('[data-bg]').forEach(b => b.addEventListener('click', () => { grp = b.dataset.bg; draw(); }));
    $$('[data-sb]').forEach(el => el.addEventListener('click', () => { closeSheet(); loadBookAndChapter(Number(el.dataset.sb), 0, true, false); window.scrollTo(0, 0); }));
  };
  draw();
}

function openVerseActionSheet(book, chNum, vObj, andimtaText) {
  const vk = book.id + ':' + chNum + ':' + vObj.num;
  const ref = book.title + ' ' + chNum + '፥' + vObj.num;
  const highlights = getStore('highlights', {});
  const notes = getStore('notes', {});
  const favs = getStore('fav_verses', {});
  const curHl = highlights[vk] || '';
  const curNote = notes[vk]?.text || '';
  const isFav = Boolean(favs[ref]);

  openSheet(ref,
    '<div class="card" style="background:var(--surface-2);font-family:var(--reader-font);font-size:15.5px;line-height:1.85;margin-bottom:12px">«' + esc(vObj.text) + '»</div>' +

    '<div class="row" style="margin-bottom:12px">' +
      '<button class="btn btn-sm ' + (isFav ? 'btn-primary' : '') + '" id="va-fav">' + (isFav ? ICONS.heartFill : ICONS.heart) + ' ' + (isFav ? 'ተወዳጅ ነው' : 'ተወዳጅ') + '</button>' +
      '<button class="btn btn-sm" id="va-card">' + ICONS.share + ' ካርድ</button>' +
      '<button class="btn btn-sm" id="va-listen">' + ICONS.volume + ' ምዕራፉን ስማ</button>' +
      '<button class="btn btn-sm" id="va-bot">' + ICONS.send + ' በቦቱ ጠይቅ</button>' +
    '</div>' +

    '<div class="muted" style="font-weight:700;margin-bottom:6px">ቀለም መቀቢያ (Highlight)</div>' +
    '<div class="swatch-row" style="margin-bottom:14px">' +
      [['hope','ተስፋ','#C49A2A'],['cmd','ትእዛዝ','#8F2536'],['myst','ምሥጢር','#0E6245'],['pray','ጸሎት','#2563EB']].map(([k, lb, col]) =>
        '<button class="swatch-btn ' + (curHl === k ? 'active' : '') + '" data-hl="' + k + '"><span class="swatch-dot" style="background:' + col + '"></span>' + lb + '</button>'
      ).join('') +
      (curHl ? '<button class="swatch-btn" data-hl="">አጥፋ</button>' : '') +
    '</div>' +

    '<div class="card" style="border-left:3.5px solid var(--gold);margin-bottom:14px">' +
      '<div style="font-size:12px;font-weight:700;color:var(--gold);margin-bottom:5px">የሊቃውንት አንድምታ</div>' +
      (andimtaText
        ? '<div class="manuscript" style="font-size:14.5px;line-height:1.82">' + formatAndimtaHtml(andimtaText) + '</div>'
        : '<div class="muted">ለዚህ መጽሐፍ አንድምታ ገና አልተጨመረም፤ 13ቱ የሐዲስ ኪዳን መጻሕፍት (5,603 ጥቅሶች) ሙሉ አንድምታ አላቸው።</div>') +
    '</div>' +

    '<div class="muted" style="font-weight:700;margin-bottom:6px">የግል ጥናት ማስታወሻ</div>' +
    '<textarea class="textarea" id="va-note" rows="3" placeholder="የተረዳኸውን ወይም ለቤተሰብ ውይይት የሚሆን ማስታወሻ ጻፍ...">' + esc(curNote) + '</textarea>' +
    '<div class="row between mt-8">' +
      '<button class="btn btn-primary btn-sm" id="va-save-note">ማስታወሻ አስቀምጥ</button>' +
      '<button class="btn btn-sm" id="va-copy">' + ICONS.copy + ' ቅዳ</button>' +
    '</div>'
  );

  $('#va-fav')?.addEventListener('click', () => {
    if (favs[ref]) delete favs[ref];
    else favs[ref] = { bookId: book.id, bookTitle: book.title, chapter: chNum, verse: vObj.num, ref, text: vObj.text };
    setStore('fav_verses', favs);
    showToast(favs[ref] ? 'በተወዳጅ ጥቅሶች ተቀምጧል' : 'ከተወዳጅ ተነሥቷል');
    openVerseActionSheet(book, chNum, vObj, andimtaText);
    renderBibleTab();
  });
  $('#va-card')?.addEventListener('click', () => openVerseCardSheet(ref, vObj.text));
  $('#va-listen')?.addEventListener('click', () => {
    closeSheet();
    BSTATE.audioOpen = true;
    BSTATE.autoPlayNext = true;
    renderBibleTab();
  });
  $('#va-bot')?.addEventListener('click', async () => {
    const qText = 'ስለ ' + ref + ' («' + vObj.text.slice(0, 90) + '...») ያልገባኝ ጥያቄ አለኝ፦ ';
    try { await navigator.clipboard.writeText(qText); } catch (_) {}
    showToast('ጥቅሱ ተቀድቷል — ቦቱ ውስጥ Paste አድርገህ ላክ');
    window.open('https://t.me/WKUGG_19_Bot?start=bible_q', '_blank', 'noopener');
  });
  $$('[data-hl]').forEach(btn => btn.addEventListener('click', () => {
    const val = btn.dataset.hl;
    if (val) highlights[vk] = val; else delete highlights[vk];
    setStore('highlights', highlights);
    closeSheet();
    renderBibleTab();
  }));
  $('#va-save-note')?.addEventListener('click', () => {
    const txt = ($('#va-note').value || '').trim();
    if (txt) notes[vk] = { text: txt, ref, verse: vObj.text, bookId: book.id, chIdx: chNum - 1 };
    else delete notes[vk];
    setStore('notes', notes);
    showToast('ማስታወሻው ተቀምጧል');
    closeSheet();
    renderBibleTab();
  });
  $('#va-copy')?.addEventListener('click', async () => {
    const clip = '«' + vObj.text + '»\n— ' + ref + (andimtaText ? '\n\nአንድምታ፦ ' + andimtaText : '');
    try { await navigator.clipboard.writeText(clip); showToast('ጥቅሱ ተቀድቷል'); } catch {}
  });
}

function openOrthodoxMethodSheet(book, chNum) {
  const steps = BSTATE.program?.orthodoxMethod || [];
  const chKey = book.id + ':' + chNum;
  const doneMap = getStore('method_steps_' + chKey, {});
  const reflections = getStore('family_reflections', {});
  const curRefl = reflections[chKey]?.text || '';

  openSheet('ኦርቶዶክሳዊ የመጽሐፍ ቅዱስ ጥናት (5 እርከኖች)',
    '<div class="muted" style="margin-bottom:10px">' + esc(book.title) + ' ምዕራፍ ' + chNum + ' — በቤተክርስቲያን ሥርዓት መሠረት ደረጃ በደረጃ አጥና።</div>' +
    steps.map(s => {
      const ok = Boolean(doneMap[s.step]);
      return '<div class="card" style="padding:12px 13px;border-left:3.5px solid ' + (ok ? 'var(--brand)' : 'var(--gold)') + ';cursor:pointer" data-mstep="' + s.step + '">' +
        '<div class="row between">' +
          '<div class="row"><div class="habit-box" style="' + (ok ? 'background:var(--brand);border-color:var(--brand)' : '') + '">' + (ok ? ICONS.check : '') + '</div>' +
          '<strong>' + s.step + '. ' + esc(s.title) + '</strong></div>' +
          '<span class="tag gold">' + esc(s.geezTerm) + '</span>' +
        '</div>' +
        '<div class="muted mt-8" style="font-size:13px;line-height:1.7">' + esc(s.summary) + '</div>' +
        '<div style="font-size:12px;color:var(--brand);font-weight:700;margin-top:6px">' + esc(s.actionPrompt) + '</div>' +
      '</div>';
    }).join('') +
    '<div class="muted" style="font-weight:700;margin:10px 0 6px">ለሳምንቱ የቤተሰብ ውይይት የያዝኩት ዋና ሐሳብ / ጥያቄ</div>' +
    '<textarea class="textarea" id="m-refl" rows="3" placeholder="ከዚህ ምዕራፍ የተማርኩትን ወይም የቤተሰብ ውይይት ጥያቄዬን...">' + esc(curRefl) + '</textarea>' +
    '<button class="btn btn-primary mt-8" style="width:100%" id="m-save">ለቤተሰብ ውይይት አስቀምጥ</button>'
  );

  $$('[data-mstep]').forEach(el => el.addEventListener('click', () => {
    const st = el.dataset.mstep;
    doneMap[st] = !doneMap[st];
    setStore('method_steps_' + chKey, doneMap);
    openOrthodoxMethodSheet(book, chNum);
    renderBibleTab();
  }));
  $('#m-save')?.addEventListener('click', () => {
    const txt = ($('#m-refl').value || '').trim();
    if (txt) reflections[chKey] = { ref: book.title + ' ምዕራፍ ' + chNum, text: txt, ts: Date.now() };
    else delete reflections[chKey];
    setStore('family_reflections', reflections);
    showToast('ለቤተሰብ ውይይት ገጽ ተቀምጧል');
    closeSheet();
  });
}

function renderStudyPlanAndNotifications(wrap) {
  const prog = BSTATE.program;
  if (!prog) { wrap.innerHTML = '<div class="muted">የጥናት መርሐ ግብሩ አልተገኘም።</div>'; return; }
  const assign = getTodayStudyAssignment(prog);
  const notifOn = getStore('study_notif_on', false);
  const notifTime = getStore('study_notif_time', '06:30');
  const startDate = getStore('study_start_date', prog.defaultStartDate || '2026-12-07');
  const readCh = getStore('read_chapters', {});

  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="card-head"><h3 class="card-title">' + ICONS.bell + ' የዕለቱ የጥናት ማስታወሻ (Notification)</h3><span class="tag ' + (notifOn ? '' : 'gold') + '">' + (notifOn ? 'ንቁ ነው' : 'ጠፍቷል') + '</span></div>' +
      '<div class="muted" style="margin-bottom:10px">በመረጥከው ሰዓት የዛሬውን የግቢ ጉባኤ የመጽሐፍ ቅዱስ ጥናት ምዕራፍ እንዲያስታውስህ አስተካክል።</div>' +
      '<div class="row">' +
        '<input class="input" type="time" id="nt-time" value="' + esc(notifTime) + '" style="flex:1">' +
        '<button class="btn ' + (notifOn ? 'btn-primary' : '') + '" id="nt-toggle">' + (notifOn ? 'ማስታወሻ አጥፋ' : 'ማስታወሻ አብራ') + '</button>' +
        '<button class="btn btn-sm" id="nt-test">ሞክር</button>' +
      '</div>' +
      '<div class="row between mt-12" style="padding-top:10px;border-top:1px solid var(--border)">' +
        '<span class="muted">የመርሐ ግብሩ መነሻ ቀን፦</span>' +
        '<input class="input" type="date" id="st-start" value="' + esc(startDate) + '" style="width:170px;padding:6px 10px">' +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የ28 ሳምንት የግቢ ጉባኤ መርሐ ግብር</h3><span class="tag">አሁን፦ ሳምንት ' + (assign?.week?.week || 1) + '</span></div>' +
      prog.weeks.map(w => {
        const doneInWeek = w.days.filter(d => readCh[d.bookId + ':' + d.chapter]).length;
        const isNow = assign && assign.week.week === w.week;
        return '<div class="list-row" data-wk="' + w.week + '" style="' + (isNow ? 'border-color:var(--brand);background:var(--brand-soft)' : '') + '">' +
          '<div><div class="list-title">' + esc(w.title) + '</div><div class="list-sub">' + esc(w.theme) + ' • ' + doneInWeek + '/6 ምዕራፍ ተጠናቋል</div></div>' +
          '<span class="tag">' + (isNow ? 'የዚህ ሳምንት' : 'ክፈት') + '</span>' +
        '</div>';
      }).join('') +
    '</div>';

  $('#nt-toggle')?.addEventListener('click', async () => {
    const nextOn = !notifOn;
    const tVal = $('#nt-time').value || '06:30';
    await scheduleDailyStudyNotification(nextOn, tVal, getCurrentStudySummary());
    showToast(nextOn ? ('ዕለታዊ ማስታወሻ በ' + tVal + ' ተቀናብሯል') : 'ዕለታዊ ማስታወሻ ጠፍቷል');
    renderDailyHome();
    renderStudyPlanAndNotifications(wrap);
  });
  $('#nt-time')?.addEventListener('change', async () => {
    const tVal = $('#nt-time').value || '06:30';
    setStore('study_notif_time', tVal);
    if (getStore('study_notif_on', false)) await scheduleDailyStudyNotification(true, tVal, getCurrentStudySummary());
    renderDailyHome();
  });
  $('#nt-test')?.addEventListener('click', () => triggerTestNotification(getCurrentStudySummary()));
  $('#st-start')?.addEventListener('change', () => {
    setStore('study_start_date', $('#st-start').value);
    showToast('የጥናት መነሻ ቀን ተዘምኗል');
    renderDailyHome();
    renderStudyPlanAndNotifications(wrap);
  });
  $$('[data-wk]').forEach(el => el.addEventListener('click', () => {
    const w = prog.weeks.find(x => x.week === Number(el.dataset.wk));
    if (w) openFamilyDiscussionPage(w, true);
  }));
}

function renderAndimtaShelf(wrap) {
  const tot = BSTATE.andimtaIdx.reduce((s, a) => s + Number(a.versesCovered || 0), 0);
  wrap.innerHTML =
    '<div class="card card-elev"><div class="card-title">የሊቃውንት አንድምታ (' + BSTATE.andimtaIdx.length + ' መጻሕፍት • ' + tot.toLocaleString() + ' ጥቅሶች)</div>' +
    '<div class="muted mt-8">ማንኛውንም መጽሐፍ ሲነኩ በንባብ ገጹ ላይ ከሙሉ አንድምታው ጋር ይከፈታል።</div></div>' +
    BSTATE.andimtaIdx.map(a =>
      '<div class="list-row" data-abid="' + a.bookId + '">' +
        '<div><div class="list-title">' + esc(a.title) + '</div><div class="list-sub">' + a.chaptersCovered + ' ምዕራፎች • ' + a.versesCovered + ' የተተረጎሙ ጥቅሶች</div></div>' +
        '<span class="tag gold">አጥና</span>' +
      '</div>'
    ).join('');
  wrap.querySelectorAll('[data-abid]').forEach(el => el.addEventListener('click', () => {
    BSTATE.sub = 'read';
    loadBookAndChapter(Number(el.dataset.abid), 0, true, false);
  }));
}

function renderBibleSearch(wrap) {
  let scope = 'all';
  wrap.innerHTML =
    '<div class="card card-elev">' +
      '<div class="row"><input class="input" id="bs-q" placeholder="ቃል ወይም ሐረግ ፈልግ..." style="flex:1"><button class="btn btn-primary" id="bs-go">' + ICONS.search + ' ፈልግ</button></div>' +
      '<div class="subtabs mt-8" style="margin-bottom:0">' +
        '<button class="pill active" data-bscope="all">ሁሉም መጻሕፍት</button>' +
        '<button class="pill" data-bscope="ብሉይ ኪዳን">ብሉይ ኪዳን</button>' +
        '<button class="pill" data-bscope="ሐዲስ ኪዳን">ሐዲስ ኪዳን</button>' +
      '</div>' +
    '</div>' +
    '<div id="bs-status" class="muted" style="margin:6px 4px"></div><div id="bs-res"></div>';

  wrap.querySelectorAll('[data-bscope]').forEach(b => b.addEventListener('click', () => {
    scope = b.dataset.bscope;
    wrap.querySelectorAll('[data-bscope]').forEach(x => x.classList.toggle('active', x === b));
  }));

  const run = async () => {
    const q = ($('#bs-q').value || '').trim();
    if (q.length < 2) { showToast('ቢያንስ 2 ፊደል አስገባ'); return; }
    const books = getAllBooks().filter(b => scope === 'all' || b.group === scope);
    const hits = [];
    for (let i = 0; i < books.length; i++) {
      if (i % 6 === 0) $('#bs-status').textContent = 'በመፈለግ ላይ (' + (i + 1) + '/' + books.length + ')...';
      const raw = await loadJson('data/bible/' + (books[i].file || ('book_' + books[i].id + '.json')), null);
      const chs = normalizeChapters(raw);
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
    $('#bs-status').textContent = 'ለ«' + q + '» ' + hits.length + (hits.length >= 60 ? '+' : '') + ' ጥቅሶች ተገኝተዋል።';
    $('#bs-res').innerHTML = hits.length
      ? hits.map((h, i) => '<div class="list-row" data-bhit="' + i + '"><div><div class="wisdom-ref">' + esc(h.book.title) + ' ' + h.chNum + '፥' + h.vNum + '</div><div style="font-size:13.5px;margin-top:2px">' + esc(h.text.slice(0, 170)) + '</div></div>' + ICONS.chevronRight + '</div>').join('')
      : '<div class="card muted">ምንም ጥቅስ አልተገኘም።</div>';
    $('#bs-res').querySelectorAll('[data-bhit]').forEach(el => el.addEventListener('click', () => {
      const h = hits[Number(el.dataset.bhit)];
      BSTATE.sub = 'read';
      loadBookAndChapter(h.book.id, h.chIdx, true, false);
    }));
  };
  $('#bs-go')?.addEventListener('click', run);
  $('#bs-q')?.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
}

function renderSavedAndNotes(wrap) {
  const favs = Object.values(getStore('fav_verses', {}));
  const notes = Object.entries(getStore('notes', {}));
  const readCount = Object.keys(getStore('read_chapters', {})).length;

  wrap.innerHTML =
    '<div class="card"><div class="row between"><div class="card-title">የመጽሐፍ ቅዱስ ንባብ ሂደት</div><span class="tag">' + readCount + ' ምዕራፎች ተጠናቀዋል</span></div></div>' +
    '<div class="card"><div class="card-head"><h3 class="card-title">ተወዳጅ ጥቅሶች (' + favs.length + ')</h3></div>' +
      (favs.length
        ? favs.map((v, i) =>
            '<div style="padding:10px 0;border-bottom:1px solid var(--border)">' +
              '<div class="row between"><span class="wisdom-ref">' + esc(v.ref) + '</span>' +
              '<div class="row"><button class="btn btn-sm" data-fc="' + i + '">' + ICONS.share + ' ካርድ</button>' +
              '<button class="btn btn-sm btn-primary" data-fg="' + i + '">ክፈት</button></div></div>' +
              '<div style="font-size:14px;margin-top:5px">«' + esc(v.text) + '»</div>' +
            '</div>'
          ).join('')
        : '<div class="muted">ገና ተወዳጅ ጥቅስ አልያዝክም። ማንኛውንም ጥቅስ ነክተህ «ተወዳጅ» በል።</div>') +
    '</div>' +
    '<div class="card"><div class="card-head"><h3 class="card-title">የግል ጥናት ማስታወሻዎች (' + notes.length + ')</h3></div>' +
      (notes.length
        ? notes.map(([k, n]) =>
            '<div style="padding:10px 0;border-bottom:1px solid var(--border)">' +
              '<div class="row between"><span class="tag">' + esc(n.ref) + '</span><button class="btn btn-sm" data-ng="' + esc(k) + '">ወደ ምዕራፉ</button></div>' +
              '<div class="muted mt-8">«' + esc(n.verse) + '»</div>' +
              '<div style="font-size:14px;margin-top:5px">' + esc(n.text) + '</div>' +
            '</div>'
          ).join('')
        : '<div class="muted">ገና ምንም ማስታወሻ አልተቀመጠም።</div>') +
    '</div>';

  wrap.querySelectorAll('[data-fc]').forEach(b => b.addEventListener('click', () => { const v = favs[Number(b.dataset.fc)]; openVerseCardSheet(v.ref, v.text); }));
  wrap.querySelectorAll('[data-fg]').forEach(b => b.addEventListener('click', () => { const v = favs[Number(b.dataset.fg)]; BSTATE.sub = 'read'; loadBookAndChapter(v.bookId, Math.max(0, (v.chapter || 1) - 1), true, false); }));
  wrap.querySelectorAll('[data-ng]').forEach(b => b.addEventListener('click', () => { const n = getStore('notes', {})[b.dataset.ng]; BSTATE.sub = 'read'; loadBookAndChapter(n.bookId, n.chIdx || 0, true, false); }));
}
