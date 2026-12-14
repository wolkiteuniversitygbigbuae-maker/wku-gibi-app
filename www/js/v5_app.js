import { ICONS } from './v5_icons.js';
import { PSALM_WEEKDAY_SCHEDULE, gregorianToEthiopian } from './v4_calendar.js';
import { $, $$, esc, loadJson, showToast, applyAppearance, openAppearanceSheet, initHistoryStack, pushSubpage, replaceSubpage, renderSubpageView, clearSubpages, openSheet, closeSheet, setWakeLock, isWakeLockActive, startInAppReminderClock } from './v5_core.js';
import { initDailyTab, openQidasePage, openWudasiePage, getCurrentStudySummary } from './v5_daily.js';
import { initBibleTab, openBibleLocation, stopBibleAudio } from './v5_bible.js';
import { resolvePsalmAudioUrl, renderHumanAudioBar, stopHumanAudio } from './v5_audio.js';
import { initLibraryTab, openGlobalSearchPage } from './v5_library.js';
import { initHubTab } from './v5_hub.js';
import { initAcademicTab } from './v5_academic.js';
import { openAiAssistantPage } from './v5_ai.js';

const APP = { loaded: { bible: false, prayers: false, library: false, hub: false } };

function switchTab(tab) {
  stopBibleAudio();
  stopHumanAudio();
  clearSubpages();
  $$('.tab-view').forEach(v => v.classList.toggle('active', v.id === 'view-' + tab));
  $$('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (tab === 'bible') { APP.loaded.bible = true; initBibleTab(); }
  if (tab === 'prayers' && !APP.loaded.prayers) initPrayersTab();
  if (tab === 'academic') { APP.loaded.academic = true; initAcademicTab(); }
  if (tab === 'library') { APP.loaded.library = true; initLibraryTab(jumpToBible); }
  if (tab === 'hub') { APP.loaded.hub = true; initHubTab(jumpToRoute); }
}

async function jumpToBible(bookId, chIdx = 0) {
  switchTab('bible');
  await openBibleLocation(bookId, chIdx);
}

async function jumpToRoute(tab, sub = '') {
  switchTab(tab);
  if (tab === 'library' && sub) {
    await initLibraryTab(jumpToBible, sub);
  } else if (tab === 'bible' && sub === 'andimta') {
    await initBibleTab();
    const btn = document.querySelector('[data-bsub="andimta"]');
    if (btn) btn.click();
  }
}

// --- TAB 3: PRAYERS (14 PRAYERS + 150 PSALMS WITH HUMAN MP3 AUDIO + WAKE-LOCK) ---
async function initPrayersTab() {
  APP.loaded.prayers = true;
  const pr = await loadJson('data/prayers/index.json', []);
  const others = pr.filter(p => !p.file.includes('qidase_ze_') && p.file !== 'wudasie_maryam.json' && p.file !== 'mezmure_dawit_150.json');

  $('#view-prayers').innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand);cursor:pointer" id="pr-qidase">' +
      '<div class="row between"><div><span class="tag">መጽሐፈ ቅዳሴ</span><div class="list-title mt-8">ተሰጥዖ ቅዳሴ እና ሙሉ ሥርዓተ ቅዳሴ</div>' +
      '<div class="list-sub">በ7 ክፍሎች + 2 ቅዳሴያት • ከስክሪን መቆለፊያ ጋር</div></div>' + ICONS.chevronRight + '</div>' +
    '</div>' +
    '<div class="grid-2" style="margin-bottom:12px">' +
      '<button class="tile-btn" id="pr-wudasie"><div class="tile-ic crimson">' + ICONS.bible + '</div><div><div class="tile-title">ውዳሴ ማርያም</div><div class="tile-sub">7 ቀናት • 3 ቋንቋ</div></div></button>' +
      '<button class="tile-btn" id="pr-dawit"><div class="tile-ic gold">' + ICONS.scroll + '</div><div><div class="tile-title">መዝሙረ ዳዊት</div><div class="tile-sub">150 መዝሙራት • ከድምጽ ጋር</div></div></button>' +
    '</div>' +
    '<div class="muted" style="font-weight:700;margin:8px 4px">ሌሎች ጸሎታት እና ዜማዎች (' + others.length + ')</div>' +
    others.map(p =>
      '<div class="list-row" data-pf="' + esc(p.file) + '" data-pt="' + esc(p.title) + '">' +
        '<div><div class="list-title">' + esc(p.title) + '</div><div class="list-sub">' + esc(p.category || 'ጸሎት') + '</div></div>' +
        ICONS.chevronRight +
      '</div>'
    ).join('');

  $('#pr-qidase')?.addEventListener('click', () => openQidasePage('teseto', 'sirate', 0, true));
  $('#pr-wudasie')?.addEventListener('click', () => openWudasiePage(gregorianToEthiopian().weekdayIdx, 'both', true));
  $('#pr-dawit')?.addEventListener('click', () => openMezmureDawitPage(0, true));
  $$('[data-pf]').forEach(el => el.addEventListener('click', () => openStandardPrayerPage(el.dataset.pf, el.dataset.pt, 0, true)));
}

function openMezmureDawitPage(chIdx = 0, isNew = false) {
  const render = async () => {
    const data = await loadJson('data/prayers/mezmure_dawit_150.json', null);
    if (!data?.chapters?.length) { showToast('መዝሙረ ዳዊት አልተገኘም'); return; }
    const idx = Math.max(0, Math.min(chIdx, data.chapters.length - 1));
    const ch = data.chapters[idx];
    const toolbarHtml =
      '<div class="subtabs" style="width:100%;margin-bottom:0;padding-bottom:2px">' +
        PSALM_WEEKDAY_SCHEDULE.slice(0, 6).map(s =>
          '<button class="pill ' + ((idx + 1) >= s.start && (idx + 1) <= s.end ? 'active' : '') + '" data-psj="' + (s.start - 1) + '">' + s.dayName + ' (' + s.start + '-' + s.end + ')</button>'
        ).join('') +
      '</div>';
    const bodyHtml = '<div id="ps-mp3-slot" style="margin-bottom:14px"></div><div class="manuscript">' + (ch.sections || []).map(sec =>
      '<h3>' + esc(sec.title || ('መዝሙር ' + (idx + 1))) + '</h3>' +
      (sec.verses || []).map(v => '<p><span class="v-num">' + esc(v.verse) + '</span>' + esc(v.text) + '</p>').join('')
    ).join('') + '</div>';
    const footerHtml =
      '<button class="btn btn-sm" id="ps-prev"' + (idx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
      '<button class="picker-trigger" id="ps-pick" style="flex:1"><span>መዝሙር ' + (ch.chapter || (idx + 1)) + ' / 150</span><span class="tag">ምረጥ</span></button>' +
      '<button class="btn btn-sm btn-primary" id="ps-next"' + (idx >= data.chapters.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>';
    const wl = isWakeLockActive();
    const rightHtml = '<button class="icon-btn ' + (wl ? 'active' : '') + '" id="ps-wl">' + ICONS.lock + '<span>' + (wl ? 'ንቁ' : 'አይጥፋ') + '</span></button>';
    renderSubpageView({ title: 'መዝሙረ ዳዊት — መዝሙር ' + (ch.chapter || (idx + 1)), subtitle: '150 መዝሙራት • ከተቀዳ የሰው ድምጽ ጋር', bodyHtml, toolbarHtml, footerHtml, rightHtml });
    const psUrl = await resolvePsalmAudioUrl(ch.chapter || (idx + 1));
    renderHumanAudioBar($('#ps-mp3-slot'), {
      url: psUrl,
      title: 'መዝሙረ ዳዊት — መዝሙር ' + (ch.chapter || (idx + 1)),
      autoPlay: false,
      onEndedNext: idx < data.chapters.length - 1 ? () => openMezmureDawitPage(idx + 1, false) : null
    });
    $('#ps-prev')?.addEventListener('click', () => idx > 0 && openMezmureDawitPage(idx - 1, false));
    $('#ps-next')?.addEventListener('click', () => idx < data.chapters.length - 1 && openMezmureDawitPage(idx + 1, false));
    $('#ps-wl')?.addEventListener('click', async () => { await setWakeLock(!isWakeLockActive()); openMezmureDawitPage(idx, false); });
    $$('[data-psj]').forEach(b => b.addEventListener('click', () => openMezmureDawitPage(Number(b.dataset.psj), false)));
    $('#ps-pick')?.addEventListener('click', () => {
      openSheet('መዝሙር ምረጥ (1 – 150)',
        '<div class="num-grid">' + data.chapters.map((c, i) => '<button class="num-btn ' + (i === idx ? 'active' : '') + '" data-psi="' + i + '">' + (c.chapter || (i + 1)) + '</button>').join('') + '</div>'
      );
      $$('[data-psi]').forEach(b => b.addEventListener('click', () => { closeSheet(); openMezmureDawitPage(Number(b.dataset.psi), false); }));
    });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

function openStandardPrayerPage(file, title, secIdx = 0, isNew = false) {
  const render = async () => {
    const d = await loadJson('data/prayers/' + file, null);
    if (!d?.sections?.length) return;
    const idx = Math.max(0, Math.min(secIdx, d.sections.length - 1));
    const sec = d.sections[idx];
    const bodyHtml = '<div class="manuscript"><h3>' + esc(sec.heading || d.title) + '</h3>' + (sec.paragraphs || []).map(p => '<p>' + esc(p) + '</p>').join('') + '</div>';
    const footerHtml = d.sections.length > 1
      ? '<button class="btn btn-sm" id="sp-p"' + (idx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
        '<span class="muted">ክፍል ' + (idx + 1) + ' / ' + d.sections.length + '</span>' +
        '<button class="btn btn-sm btn-primary" id="sp-n"' + (idx >= d.sections.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>'
      : '';
    const wl = isWakeLockActive();
    const rightHtml = '<button class="icon-btn ' + (wl ? 'active' : '') + '" id="sp-wl">' + ICONS.lock + '<span>' + (wl ? 'ንቁ' : 'አይጥፋ') + '</span></button>';
    renderSubpageView({ title: d.title || title, subtitle: d.category || 'ጸሎት', bodyHtml, footerHtml, rightHtml });
    $('#sp-p')?.addEventListener('click', () => idx > 0 && openStandardPrayerPage(file, title, idx - 1, false));
    $('#sp-n')?.addEventListener('click', () => idx < d.sections.length - 1 && openStandardPrayerPage(file, title, idx + 1, false));
    $('#sp-wl')?.addEventListener('click', async () => { await setWakeLock(!isWakeLockActive()); openStandardPrayerPage(file, title, idx, false); });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

// =========================================================================
// BOOTSTRAP
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  applyAppearance();
  initHistoryStack();

  $('#brand-seal').innerHTML = ICONS.cross;
  if ($('#btn-ai')) $('#btn-ai').innerHTML = ICONS.sparkles;
  if ($('#side-ai')) $('#side-ai').innerHTML = ICONS.sparkles + '<span>የጥናት ረዳት (AI)</span>';
  $('#side-seal').innerHTML = ICONS.cross;
  $('#btn-gsearch').innerHTML = ICONS.search;
  $('#side-gsearch').innerHTML = ICONS.search + '<span>ዓለም-አቀፍ ፍለጋ</span>';
  $('#btn-appearance').innerHTML = ICONS.type + '<span>ገጽታ</span>';
  $('#side-appearance').innerHTML = ICONS.type + '<span>የንባብ ገጽታ እና ፊደል</span>';
  $('#sp-back').innerHTML = ICONS.back + '<span>ተመለስ</span>';
  $('#sheet-close').innerHTML = ICONS.close;

  const navIcons = { daily: ICONS.sun, bible: ICONS.bible, prayers: ICONS.prayer, academic: ICONS.grad, library: ICONS.library, hub: ICONS.fellowship };
  $$('[data-tab]').forEach(btn => {
    const ic = btn.querySelector('.nav-ic');
    if (ic) ic.innerHTML = navIcons[btn.dataset.tab] || '';
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('#btn-appearance')?.addEventListener('click', openAppearanceSheet);
  $('#side-appearance')?.addEventListener('click', openAppearanceSheet);
  $('#btn-ai')?.addEventListener('click', () => openAiAssistantPage(''));
  $('#side-ai')?.addEventListener('click', () => openAiAssistantPage(''));
  $('#btn-gsearch')?.addEventListener('click', () => openGlobalSearchPage(''));
  $('#side-gsearch')?.addEventListener('click', () => openGlobalSearchPage(''));

  const spBody = $('#sp-body');
  const spProg = $('#sp-progress');
  spBody?.addEventListener('scroll', () => {
    const max = spBody.scrollHeight - spBody.clientHeight;
    spProg.style.width = max > 0 ? Math.min(100, Math.round((spBody.scrollTop / max) * 100)) + '%' : '0%';
  });

  await initDailyTab(jumpToBible, () => switchTab('prayers'));
  startInAppReminderClock(getCurrentStudySummary);
});
