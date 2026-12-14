import { ICONS } from './v4_icons.js';
import { PSALM_WEEKDAY_SCHEDULE, gregorianToEthiopian } from './v4_calendar.js';
import { $, $$, esc, stripScripts, loadJson, getStore, setStore, showToast, applyAppearance, openAppearanceSheet, openSubpage, closeSubpage, closeSheet } from './v4_core.js';
import { initDailyTab, openQidasePage, openWudasiePage } from './v4_daily.js';

const APP = {
  loaded: { bible: false, prayers: false, library: false, hub: false },
  bibleIdx: null, andimtaIdx: [], curBook: null, curChIdx: 0
};

function switchTab(tab) {
  $$('.tab-view').forEach(v => v.classList.toggle('active', v.id === 'view-' + tab));
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (tab === 'bible' && !APP.loaded.bible) initBibleQuick();
  if (tab === 'prayers' && !APP.loaded.prayers) initPrayersQuick();
  if (tab === 'library' && !APP.loaded.library) initLibraryQuick();
  if (tab === 'hub' && !APP.loaded.hub) initHubQuick();
}

async function jumpToBible(bookId, chIdx = 0) {
  switchTab('bible');
  if (!APP.loaded.bible) await initBibleQuick();
  await renderBibleBook(bookId, chIdx);
}

// Temporary clean Tab 2 renderer (will be upgraded in Part 3 with Audio, 5-Step Orthodox Method & Notifications)
async function initBibleQuick() {
  APP.loaded.bible = true;
  APP.bibleIdx = await loadJson('data/bible/index.json', { books: [], orderBooks: [] });
  APP.andimtaIdx = await loadJson('data/andimta/index.json', []);
  const last = getStore('last_bible', { bookId: 58, chIdx: 0 });
  await renderBibleBook(last.bookId, last.chIdx);
}

async function renderBibleBook(bookId, chIdx = 0) {
  const all = [...(APP.bibleIdx?.books || []), ...(APP.bibleIdx?.orderBooks || [])];
  const book = all.find(b => Number(b.id) === Number(bookId)) || all[0];
  if (!book) return;
  const hasAndm = APP.andimtaIdx.some(a => Number(a.bookId) === Number(book.id));
  const [rawBook, rawAndm] = await Promise.all([
    loadJson('data/bible/' + (book.file || ('book_' + book.id + '.json')), null),
    hasAndm ? loadJson('data/andimta/book_' + book.id + '.json', null) : Promise.resolve(null)
  ]);
  const chs = (rawBook?.chapters || []).map((c, i) => ({
    num: c?.chapter || c?.chapterNumber || (i + 1),
    verses: (Array.isArray(c) ? c : (c?.verses || c?.text || [])).map((v, vi) => typeof v === 'string' ? { num: vi + 1, text: v } : { num: v?.verse || v?.verseNumber || (vi + 1), text: v?.text || v?.content || '' }).filter(v => v.text)
  }));
  const idx = Math.max(0, Math.min(chIdx, Math.max(0, chs.length - 1)));
  const ch = chs[idx] || { num: 1, verses: [] };
  const chAndm = rawAndm?.chapters?.[String(ch.num)] || {};
  setStore('last_bible', { bookId: book.id, chIdx: idx });

  $('#view-bible').innerHTML =
    '<div class="card">' +
      '<div class="row between">' +
        '<select class="select" id="qb-book" style="flex:1">' + all.map(b => '<option value="' + b.id + '"' + (b.id === book.id ? ' selected' : '') + '>' + esc(b.title) + '</option>').join('') + '</select>' +
        '<select class="select" id="qb-ch" style="width:96px">' + chs.map((c, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>ምዕ. ' + c.num + '</option>').join('') + '</select>' +
      '</div>' +
      '<div class="muted mt-8">ሙሉው የድምጽ ማጫወቻ፣ ኦርቶዶክሳዊ የጥናት 5 እርከኖች እና Notification በክፍል 3 ይገባሉ።</div>' +
    '</div>' +
    '<div class="card manuscript">' +
      ch.verses.map(v => {
        const a = chAndm[String(v.num)];
        return '<p><strong style="color:var(--crimson);margin-right:6px">' + v.num + '</strong>' + esc(v.text) +
          (a ? '<br><span class="muted" style="font-size:13px;border-left:2px solid var(--gold);padding-left:8px;display:inline-block;margin-top:4px">' + esc(a.slice(0, 220)) + (a.length > 220 ? '...' : '') + '</span>' : '') +
        '</p>';
      }).join('') +
    '</div>';

  $('#qb-book')?.addEventListener('change', (e) => renderBibleBook(Number(e.target.value), 0));
  $('#qb-ch')?.addEventListener('change', (e) => renderBibleBook(book.id, Number(e.target.value)));
}

// Temporary clean Tab 3 Prayers launcher (Part 4 expands further)
async function initPrayersQuick() {
  APP.loaded.prayers = true;
  const pr = await loadJson('data/prayers/index.json', []);
  $('#view-prayers').innerHTML =
    '<div class="list-row" id="pr-qidase-btn" style="border-left:3px solid var(--crimson)"><div><div class="list-title">ተሰጥዖ ቅዳሴ እና ሙሉ ሥርዓተ ቅዳሴ</div><div class="list-sub">በ7 ክፍሎች + 2 ቅዳሴያት • ከስክሪን መቆለፊያ ጋር</div></div>' + ICONS.chevronRight + '</div>' +
    pr.filter(p => !p.file.includes('qidase_ze_')).map((p, i) =>
      '<div class="list-row" data-pq="' + esc(p.file) + '" data-pt="' + esc(p.title) + '"><div><div class="list-title">' + esc(p.title) + '</div><div class="list-sub">' + esc(p.category || 'ጸሎት') + '</div></div>' + ICONS.chevronRight + '</div>'
    ).join('');

  $('#pr-qidase-btn')?.addEventListener('click', () => openQidasePage('teseto', 'sirate', 0));
  $$('[data-pq]').forEach(el => el.addEventListener('click', async () => {
    const f = el.dataset.pq;
    if (f === 'wudasie_maryam.json') { openWudasiePage(gregorianToEthiopian().weekdayIdx, 'both'); return; }
    const d = await loadJson('data/prayers/' + f, null);
    if (!d) return;
    if (f === 'mezmure_dawit_150.json') {
      const ch0 = d.chapters?.[0];
      const html = '<div class="manuscript">' + (ch0?.sections || []).map(s => '<h3>' + esc(s.title) + '</h3>' + (s.verses || []).map(v => '<p><strong>' + v.verse + '</strong> ' + esc(v.text) + '</p>').join('')).join('') + '</div>';
      openSubpage({ title: 'መዝሙረ ዳዊት', subtitle: 'መዝሙር 1 / 150', bodyHtml: html });
    } else {
      const html = '<div class="manuscript">' + (d.sections || []).map(s => '<h3>' + esc(s.heading) + '</h3>' + (s.paragraphs || []).map(p => '<p>' + esc(p) + '</p>').join('')).join('') + '</div>';
      openSubpage({ title: d.title, subtitle: d.category || 'ጸሎት', bodyHtml: html });
    }
  }));
}

// Temporary clean Tab 4 Library & Tab 5 Hub (upgraded fully in Part 4)
async function initLibraryQuick() {
  APP.loaded.library = true;
  const [th, op, te] = await Promise.all([
    loadJson('data/theology/index.json', []),
    loadJson('data/orthopsychology/index.json', []),
    loadJson('data/teachings/index.json', [])
  ]);
  $('#view-library').innerHTML =
    '<div class="card"><div class="card-title">የአባቶች መጻሕፍት (' + th.length + ') • ኦርቶ-ሳይኮሎጂ (' + op.length + ') • ትምህርቶች (' + te.length + ')</div><div class="muted mt-8">ሙሉ ቤተ መጻሕፍት፣ 27 ኩዊዞች እና ኦርቶ-ሳይኮሎጂ በክፍል 4 ይዋቀራሉ።</div></div>' +
    th.map(b => '<div class="list-row" data-thf="' + esc(b.file) + '"><div><div class="list-title">' + esc(b.title) + '</div><div class="list-sub">' + b.sectionsCount + ' ክፍሎች</div></div>' + ICONS.chevronRight + '</div>').join('');
  $$('[data-thf]').forEach(el => el.addEventListener('click', async () => {
    const d = await loadJson('data/theology/' + el.dataset.thf, null);
    if (!d) return;
    const s0 = d.sections?.[0];
    openSubpage({ title: d.title, subtitle: 'ክፍል 1 / ' + (d.sections?.length || 1), bodyHtml: '<div class="manuscript"><h3>' + esc(s0?.heading || d.title) + '</h3>' + (s0?.paragraphs || []).map(p => '<p>' + esc(p) + '</p>').join('') + '</div>' });
  }));
}

function initHubQuick() {
  APP.loaded.hub = true;
  $('#view-hub').innerHTML =
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የግቢ ጉባኤ አገልግሎቶች</h3><span class="tag">WKU</span></div>' +
      '<div class="grid-2">' +
        '<a class="btn btn-primary" href="https://t.me/WKUGG_19_Bot" target="_blank" rel="noopener">@WKUGG_19_Bot ' + ICONS.external + '</a>' +
        '<a class="btn btn-primary" href="https://wolkiteuniversitygbigbuae-maker.github.io/wkugg-portal/" target="_blank" rel="noopener">ዲጂታል ፖርታል ' + ICONS.external + '</a>' +
        '<a class="btn" href="https://wolkiteuniversitygbigbuae-maker.github.io/wkublock/" target="_blank" rel="noopener">የዶርም ማስተካከያ ' + ICONS.external + '</a>' +
        '<a class="btn" href="https://wku-beteseb-hub.wkugbigubae.workers.dev" target="_blank" rel="noopener">WKU ቤተሰብ Hub ' + ICONS.external + '</a>' +
      '</div>' +
    '</div>';
}

// =========================================================================
// BOOTSTRAP
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  applyAppearance();

  $('#brand-seal').innerHTML = ICONS.cross;
  $('#btn-appearance').innerHTML = ICONS.type + '<span>ገጽታ</span>';
  $('#sp-back').innerHTML = ICONS.back + '<span>ተመለስ</span>';

  const navIcons = { daily: ICONS.sun, bible: ICONS.bible, prayers: ICONS.prayer, library: ICONS.library, hub: ICONS.fellowship };
  $$('.nav-btn').forEach(btn => {
    const ic = btn.querySelector('.nav-ic');
    if (ic) ic.innerHTML = navIcons[btn.dataset.tab] || '';
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('#btn-appearance')?.addEventListener('click', openAppearanceSheet);
  $('#sp-back')?.addEventListener('click', closeSubpage);
  $('#sheet-backdrop')?.addEventListener('click', (e) => { if (e.target.id === 'sheet-backdrop') closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeSubpage(); } });

  const spBody = $('#sp-body');
  const spProg = $('#sp-progress');
  spBody?.addEventListener('scroll', () => {
    const max = spBody.scrollHeight - spBody.clientHeight;
    spProg.style.width = max > 0 ? Math.min(100, Math.round((spBody.scrollTop / max) * 100)) + '%' : '0%';
  });

  await initDailyTab(jumpToBible);
});
