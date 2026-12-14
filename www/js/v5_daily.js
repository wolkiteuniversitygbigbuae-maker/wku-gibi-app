import { ICONS } from './v5_icons.js';
import { ET_MONTHS, ET_DAYS, gregorianToEthiopian, calculateBahireHasab, getLiturgicalStatus } from './v4_calendar.js';
import { $, $$, esc, cleanBookTitle, loadJson, getStore, setStore, showToast, pushSubpage, replaceSubpage, renderSubpageView, clearSubpages, openSheet, closeSheet, openVerseCardSheet, setWakeLock, isWakeLockActive } from './v5_core.js';

const HABITS = [
  { id: 'morning_pray', label: 'የጠዋት ጸሎት (የዘወትር ጸሎት እና ውዳሴ ማርያም)' },
  { id: 'bible_study', label: 'የዕለቱ የመጽሐፍ ቅዱስ ጥናት ምዕራፍ' },
  { id: 'evening_pray', label: 'የማታ ጸሎት እና ራስን መመርመር' },
  { id: 'study_focus', label: 'የትምህርት ታማኝነት (ትኩረት ያለው ጥናት)' },
  { id: 'kindness', label: 'በጎ ሥራ ወይም ወንድምን/እኅትን መጠየቅ' }
];

const DAILY = {
  today: gregorianToEthiopian(new Date()),
  wisdom: null, program: null, challengesData: null, bibleIdx: null,
  wisdomMode: 'verse', onJumpBible: null
};

export function getTodayStudyAssignment(program) {
  if (!program?.weeks?.length) return null;
  const startStr = getStore('study_start_date', program.defaultStartDate || '2026-12-07');
  const start = new Date(startStr + 'T00:00:00');
  const diffDays = Math.max(0, Math.floor((new Date() - start) / 86400000));
  const weekIdx = Math.floor(diffDays / 7) % program.weeks.length;
  const dayInWeek = diffDays % 7;
  const week = program.weeks[weekIdx];
  const isFamilyDay = dayInWeek === 6 || !week.days[dayInWeek];
  return { week, weekIdx, dayInWeek, isFamilyDay, reading: isFamilyDay ? null : week.days[dayInWeek], daysToFamily: isFamilyDay ? 0 : (6 - dayInWeek) };
}

export function getCurrentStudySummary() {
  const assign = getTodayStudyAssignment(DAILY.program);
  if (!assign) return 'የዛሬውን የመጽሐፍ ቅዱስ ጥናት ምዕራፍ አጥና።';
  return assign.isFamilyDay
    ? assign.week.familyMeeting.dayName + ' — ' + assign.week.familyMeeting.focus
    : 'የዛሬ ጥናት፦ ' + assign.reading.bookTitle + ' ምዕራፍ ' + assign.reading.chapter;
}

function getCurrentChallenge() {
  const list = DAILY.challengesData?.challenges || [];
  if (!list.length) return null;
  const start = new Date((DAILY.challengesData?.defaultStartDate || '2026-12-07') + 'T00:00:00');
  const diffWeeks = Math.max(0, Math.floor((new Date() - start) / (86400000 * 7)));
  const activeId = getStore('active_challenge_id', '');
  return list.find(c => c.id === activeId) || list[diffWeeks % list.length];
}

export async function initDailyTab(onJumpBible, onOpenPrayers = null) {
  DAILY.onOpenPrayers = onOpenPrayers;
  DAILY.onJumpBible = onJumpBible;
  const [wisdom, program, challengesData, bibleIdx] = await Promise.all([
    loadJson('data/daily/daily_wisdom.json', { verses: [], fathers: [] }),
    loadJson('data/study/study_program.json', null),
    loadJson('data/daily/weekly_challenges.json', { challenges: [] }),
    loadJson('data/bible/index.json', { books: [], orderBooks: [] })
  ]);
  DAILY.wisdom = wisdom;
  DAILY.program = program;
  DAILY.challengesData = challengesData;
  DAILY.bibleIdx = bibleIdx;
  renderDailyHome();
}

export function renderDailyHome() {
  const t = DAILY.today;
  const lit = getLiturgicalStatus(t);
  const bh = calculateBahireHasab(t.year);
  const habitsToday = getStore('habits_' + t.gitsaweKey, {});
  const habitDone = HABITS.filter(h => habitsToday[h.id]).length;
  const assign = getTodayStudyAssignment(DAILY.program);
  const challenge = getCurrentChallenge();

  const vList = DAILY.wisdom?.verses || [];
  const fList = DAILY.wisdom?.fathers || [];
  const todayVerse = vList.length ? vList[(t.dayOfYear + t.year) % vList.length] : null;
  const todayFather = fList.length ? fList[(t.dayOfYear + t.year) % fList.length] : null;
  const favs = getStore('fav_verses', {});
  const isFav = todayVerse && Boolean(favs[todayVerse.ref]);

  let wisdomHtml = '<div class="muted">በመጫን ላይ...</div>';
  if (DAILY.wisdomMode === 'verse' && todayVerse) {
    wisdomHtml =
      '<div class="wisdom-quote">«' + esc(todayVerse.text) + '»</div>' +
      '<div class="row between">' +
        '<span class="wisdom-ref">' + esc(todayVerse.ref) + '</span>' +
        '<div class="row">' +
          '<button class="btn btn-sm" id="w-fav" title="ተወዳጅ">' + (isFav ? ICONS.heartFill : ICONS.heart) + '</button>' +
          '<button class="btn btn-sm" id="w-card">' + ICONS.share + ' ካርድ</button>' +
          '<button class="btn btn-sm btn-primary" id="w-open">ክፈት</button>' +
        '</div>' +
      '</div>';
  } else if (todayFather) {
    const shortF = todayFather.text.length > 180 ? todayFather.text.slice(0, 180).trim() + '...' : todayFather.text;
    wisdomHtml =
      '<div class="wisdom-quote">' + esc(shortF) + '</div>' +
      '<div class="row between">' +
        '<span class="wisdom-ref">' + esc(cleanBookTitle(todayFather.sourceTitle)) + '</span>' +
        '<div class="row">' +
          (todayFather.text.length > 180 ? '<button class="btn btn-sm" id="w-more-f">ሙሉው</button>' : '') +
          '<button class="btn btn-sm" id="w-card-f">' + ICONS.share + ' ካርድ</button>' +
        '</div>' +
      '</div>';
  }

  const notifOn = getStore('study_notif_on', false);
  const notifTime = getStore('study_notif_time', '06:30');
  const studyCardHtml = assign
    ? '<div class="study-card">' +
        '<div class="row between">' +
          '<span class="tag">የግቢ ጉባኤ የሳምንቱ ጥናት • ሳምንት ' + assign.week.week + '</span>' +
          '<span class="tag gold">' + ICONS.bell + ' ' + esc(notifTime) + (notifOn ? ' ንቁ' : '') + '</span>' +
        '</div>' +
        '<div class="study-title">' +
          (assign.isFamilyDay
            ? esc(assign.week.familyMeeting.dayName) + ' — ' + esc(assign.week.familyMeeting.focus)
            : 'ዛሬ (' + esc(assign.reading.dayName) + ')፦ ' + esc(assign.reading.bookTitle) + ' ምዕራፍ ' + assign.reading.chapter) +
        '</div>' +
        '<div class="muted">' +
          (assign.isFamilyDay
            ? 'የሳምንቱን ንባብ ከንስሐ ቤተሰብህ ጋር የምትወያይበት ቀን ነው።'
            : esc(assign.week.theme) + ' • እስከ ቤተሰብ መገናኛ ' + assign.daysToFamily + ' ቀን ቀረው') +
        '</div>' +
        '<div class="study-actions">' +
          '<button class="btn btn-primary btn-sm" id="btn-study-now">' + (assign.isFamilyDay ? 'ውይይቱን ክፈት' : 'ዛሬን አጥና') + '</button>' +
          '<a class="btn btn-sm" href="https://t.me/WKUGG_19_Bot?start=bible_q" target="_blank" rel="noopener">በቦቱ ጠይቅ</a>' +
          '<button class="btn btn-sm" id="btn-family-prep">' + ICONS.users + ' ቤተሰብ</button>' +
        '</div>' +
      '</div>'
    : '';

  let challengeHtml = '';
  if (challenge) {
    const prog = getStore('challenge_days_' + challenge.id, {});
    const doneDays = Object.values(prog).filter(Boolean).length;
    const pct = Math.round((doneDays / 7) * 100);
    challengeHtml =
      '<div class="challenge-card" id="open-challenge">' +
        '<div style="flex:1;min-width:0">' +
          '<div class="row between" style="margin-bottom:4px">' +
            '<span class="tag gold">የሳምንቱ ቻሌንጅ • ' + esc(challenge.category) + '</span>' +
            '<span style="font-size:12px;font-weight:700;color:var(--brand)">' + doneDays + ' / 7 ቀን</span>' +
          '</div>' +
          '<div class="list-title">' + esc(challenge.title) + '</div>' +
          '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '</div>' +
        ICONS.chevronRight +
      '</div>';
  }

  $('#view-daily').innerHTML =
    '<div class="hero-strip">' +
      '<div><div class="hero-date">' + esc(t.formatted) + '</div>' +
      '<div class="hero-sub">' + esc(t.evangelist) + ' • የዓመቱ ' + t.dayOfYear + 'ኛ ቀን</div></div>' +
      '<span class="fast-badge ' + (lit.kind === 'feast' ? 'feast' : '') + '">' + esc(lit.label) + '</span>' +
    '</div>' +

    '<div class="card card-elev" style="border-top:3px solid var(--brand)">' +
      '<div class="row between">' +
        '<div class="seg-switch">' +
          '<button class="seg-btn ' + (DAILY.wisdomMode === 'verse' ? 'active' : '') + '" data-wm="verse">የዕለቱ ጥቅስ</button>' +
          '<button class="seg-btn ' + (DAILY.wisdomMode === 'father' ? 'active' : '') + '" data-wm="father">የአባቶች ንግግር</button>' +
        '</div>' +
        '<span class="muted">ዕለታዊ ቃል</span>' +
      '</div>' +
      wisdomHtml +
    '</div>' +

    studyCardHtml +
    challengeHtml +

    '<div class="launcher-grid">' +
      '<button class="tile-btn" id="open-qidase">' +
        '<div class="tile-ic crimson">' + ICONS.prayer + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ተሰጥዖ ቅዳሴ</div><div class="tile-sub">ሥርዓተ ቅዳሴ • 123 የሕዝብ መልስ</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-gitsawe">' +
        '<div class="tile-ic">' + ICONS.bookOpen + '</div>' +
        '<div style="min-width:0"><div class="tile-title">የዕለቱ ግጻዌ</div><div class="tile-sub">' + esc(t.monthName) + ' ' + t.day + ' ምንባባት</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-synax">' +
        '<div class="tile-ic gold">' + ICONS.scroll + '</div>' +
        '<div style="min-width:0"><div class="tile-title">የዕለቱ ስንክሳር</div><div class="tile-sub">' + esc(t.monthName) + ' ' + t.day + ' • 366 ቀናት</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-bahire">' +
        '<div class="tile-ic">' + ICONS.calendar + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ባሕረ ሐሳብ</div><div class="tile-sub">' + esc(bh.evangelist) + ' • ' + bh.year + '</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-wudasie">' +
        '<div class="tile-ic crimson">' + ICONS.bible + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ውዳሴ ማርያም</div><div class="tile-sub">የ' + esc(t.dayName) + ' (ግዕዝ እና አማርኛ)</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-habits">' +
        '<div class="tile-ic">' + ICONS.checklist + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ዕለታዊ ሥርዓት</div><div class="tile-sub">ዛሬ ' + habitDone + ' / ' + HABITS.length + ' ተጠናቋል</div></div>' +
      '</button>' +
    '</div>' +
    '<div class="prayer-launch-bar" id="open-all-prayers">' +
      '<div class="row"><div class="tile-ic crimson" style="width:36px;height:36px">' + ICONS.prayer + '</div><div><div class="tile-title">ሙሉ የጸሎት ቤት</div><div class="tile-sub">14 ጸሎታት • 150 መዝሙረ ዳዊት ከድምጽ ጋር</div></div></div>' +
      ICONS.chevronRight +
    '</div>';

  $$('[data-wm]').forEach(b => b.addEventListener('click', () => { DAILY.wisdomMode = b.dataset.wm; renderDailyHome(); }));
  $('#w-fav')?.addEventListener('click', () => {
    if (!todayVerse) return;
    if (favs[todayVerse.ref]) delete favs[todayVerse.ref]; else favs[todayVerse.ref] = todayVerse;
    setStore('fav_verses', favs);
    showToast(favs[todayVerse.ref] ? 'በተወዳጅ ጥቅሶች ተቀምጧል' : 'ከተወዳጅ ተነሥቷል');
    renderDailyHome();
  });
  $('#w-card')?.addEventListener('click', () => todayVerse && openVerseCardSheet(todayVerse.ref, todayVerse.text));
  $('#w-card-f')?.addEventListener('click', () => todayFather && openVerseCardSheet(cleanBookTitle(todayFather.sourceTitle), todayFather.text));
  $('#w-more-f')?.addEventListener('click', () => todayFather && pushSubpage(() => renderSubpageView({
    title: 'የዕለቱ የአባቶች ንግግር', subtitle: cleanBookTitle(todayFather.sourceTitle),
    bodyHtml: '<div class="card manuscript"><p>' + esc(todayFather.text) + '</p><div class="wisdom-ref mt-8">ምንጭ፦ ' + esc(cleanBookTitle(todayFather.sourceTitle)) + '</div></div>'
  })));
  $('#w-open')?.addEventListener('click', () => todayVerse && DAILY.onJumpBible && DAILY.onJumpBible(todayVerse.bookId, todayVerse.chapter - 1));
  $('#btn-study-now')?.addEventListener('click', () => {
    if (!assign) return;
    if (assign.isFamilyDay) openFamilyDiscussionPage(assign.week, true);
    else if (DAILY.onJumpBible) DAILY.onJumpBible(assign.reading.bookId, assign.reading.chapter - 1);
  });
  $('#btn-family-prep')?.addEventListener('click', () => assign && openFamilyDiscussionPage(assign.week, true));
  $('#open-challenge')?.addEventListener('click', () => challenge && openWeeklyChallengePage(challenge.id, true));
  $('#open-qidase')?.addEventListener('click', () => openQidasePage('teseto', 'sirate', 0, true));
  $('#open-gitsawe')?.addEventListener('click', () => openGitsawePage(t.month, t.day, 'all', true));
  $('#open-synax')?.addEventListener('click', () => openSynaxariumPage(t.month, t.day, true));
  $('#open-bahire')?.addEventListener('click', () => openBahireHasabPage(t.year, true));
  $('#open-wudasie')?.addEventListener('click', () => openWudasiePage(t.weekdayIdx, 'both', true));
  $('#open-habits')?.addEventListener('click', () => openHabitsPage(true));
  $('#open-all-prayers')?.addEventListener('click', () => DAILY.onOpenPrayers && DAILY.onOpenPrayers());
}

function openEtDatePickerSheet(curMonth, curDay, onSelect) {
  let selM = curMonth;
  const draw = () => {
    openSheet('ቀን ምረጥ (የኢትዮጵያ ቀን መቁጠሪያ)',
      '<div class="muted" style="margin-bottom:7px;font-weight:700">ወር ምረጥ</div>' +
      '<div class="subtabs">' +
        ET_MONTHS.map((m, i) => '<button class="pill ' + (i + 1 === selM ? 'active' : '') + '" data-pm="' + (i + 1) + '">' + m + '</button>').join('') +
      '</div>' +
      '<div class="muted" style="margin:6px 0 8px;font-weight:700">' + ET_MONTHS[selM - 1] + ' — ቀን ምረጥ</div>' +
      '<div class="num-grid">' +
        Array.from({ length: selM === 13 ? 6 : 30 }, (_, i) =>
          '<button class="num-btn ' + (selM === curMonth && i + 1 === curDay ? 'active' : '') + '" data-pd="' + (i + 1) + '">' + (i + 1) + '</button>'
        ).join('') +
      '</div>'
    );
    $$('[data-pm]').forEach(b => b.addEventListener('click', () => { selM = Number(b.dataset.pm); draw(); }));
    $$('[data-pd]').forEach(b => b.addEventListener('click', () => { const d = Number(b.dataset.pd); closeSheet(); onSelect(selM, d); }));
  };
  draw();
}

export function openQidasePage(mode = 'teseto', part = 'sirate', secIdx = 0, isNew = false) {
  const render = async () => {
    const data = await loadJson('data/prayers/qidase_structured.json', null);
    if (!data) { showToast('መጽሐፈ ቅዳሴ አልተገኘም'); return; }
    const allParts = [
      ...data.sirateQidase.map((s, i) => ({ key: 'sirate:' + i, label: s.title, turns: s.turns, peopleCount: s.peopleCount })),
      ...data.anaphoras.map((a, i) => ({ key: 'anaph:' + i, label: a.title, turns: a.turns, peopleCount: a.peopleCount }))
    ];
    const curIdx = Math.max(0, allParts.findIndex(x => x.key === (part + ':' + secIdx)));
    const cur = allParts[curIdx];

    let bodyHtml = '';
    if (mode === 'teseto') {
      for (let i = 0; i < cur.turns.length; i++) {
        const t = cur.turns[i];
        if (t.role !== 'people') continue;
        const prev = i > 0 ? cur.turns[i - 1] : null;
        const cueHtml = (prev && prev.role !== 'people')
          ? '<div class="q-cue"><strong>' + esc(prev.speaker) + '፦</strong>' + esc(prev.text.length > 90 ? prev.text.slice(0, 90) + '...' : prev.text) + '</div>'
          : '';
        const respHtml = t.text.length <= 36
          ? '<div class="q-resp-inline"><span class="q-badge">ሕዝብ፦</span><span>' + esc(t.text) + '</span></div>'
          : '<div class="q-resp-block"><span class="q-badge">ሕዝብ (ተሰጥዖ)</span>' + esc(t.text) + '</div>';
        bodyHtml += '<div class="q-pair">' + cueHtml + respHtml + '</div>';
      }
      if (!cur.peopleCount) bodyHtml = '<div class="card muted">በዚህ ክፍል ውስጥ የተለየ የሕዝብ ተሰጥዖ የለም፤ «ሙሉ ሥርዓተ ቅዳሴ» የሚለውን ይመልከቱ።</div>';
    } else {
      bodyHtml = cur.turns.map(t =>
        '<div class="q-full-turn role-' + t.role + '"><span class="q-spk">' + esc(t.speaker) + '</span><div>' + esc(t.text) + '</div></div>'
      ).join('');
    }

    const toolbarHtml =
      '<div class="seg-switch" style="width:100%;display:grid;grid-template-columns:1fr 1fr">' +
        '<button class="seg-btn ' + (mode === 'teseto' ? 'active' : '') + '" data-qm="teseto">ተሰጥዖ (የሕዝብ መልስ)</button>' +
        '<button class="seg-btn ' + (mode === 'full' ? 'active' : '') + '" data-qm="full">ሙሉ ሥርዓተ ቅዳሴ</button>' +
      '</div>';

    const footerHtml =
      '<button class="btn btn-sm" id="q-prev"' + (curIdx <= 0 ? ' disabled' : '') + '>ቀዳሚ</button>' +
      '<button class="picker-trigger" id="q-toc" style="flex:1"><span>' + esc(cur.label) + '</span><span class="tag">' + (curIdx + 1) + '/' + allParts.length + '</span></button>' +
      '<button class="btn btn-sm btn-primary" id="q-next"' + (curIdx >= allParts.length - 1 ? ' disabled' : '') + '>ቀጣይ</button>';

    const wlActive = isWakeLockActive();
    const rightHtml = '<button class="icon-btn ' + (wlActive ? 'active' : '') + '" id="q-wl">' + ICONS.lock + '<span>' + (wlActive ? 'ንቁ' : 'አይጥፋ') + '</span></button>';

    renderSubpageView({ title: cur.label, subtitle: mode === 'teseto' ? 'ተሰጥዖ ቅዳሴ • ' + cur.peopleCount + ' የሕዝብ መልሶች' : 'ሙሉ ሥርዓተ ቅዳሴ', bodyHtml, toolbarHtml, footerHtml, rightHtml });

    const go = (m, idx) => { const [p, s] = allParts[idx].key.split(':'); openQidasePage(m, p, Number(s), false); };
    $$('[data-qm]').forEach(b => b.addEventListener('click', () => go(b.dataset.qm, curIdx)));
    $('#q-prev')?.addEventListener('click', () => curIdx > 0 && go(mode, curIdx - 1));
    $('#q-next')?.addEventListener('click', () => curIdx < allParts.length - 1 && go(mode, curIdx + 1));
    $('#q-wl')?.addEventListener('click', async () => { await setWakeLock(!isWakeLockActive()); go(mode, curIdx); });
    $('#q-toc')?.addEventListener('click', () => {
      openSheet('የመጽሐፈ ቅዳሴ ማውጫ',
        allParts.map((p, i) =>
          '<div class="list-row" data-qi="' + i + '" style="' + (i === curIdx ? 'border-color:var(--brand)' : '') + '">' +
            '<div><div class="list-title">' + esc(p.label) + '</div><div class="list-sub">' + p.peopleCount + ' የሕዝብ ተሰጥዖዎች</div></div>' +
            (i === curIdx ? '<span class="tag">አሁን</span>' : ICONS.chevronRight) +
          '</div>'
        ).join('')
      );
      $$('[data-qi]').forEach(el => el.addEventListener('click', () => { closeSheet(); go(mode, Number(el.dataset.qi)); }));
    });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

// Fixed Bible Book Matcher (maps ግብረ ሐዋርያት -> 59, መዝሙር -> 28, etc.)
function matchBibleBookId(bookTitle) {
  if (!bookTitle) return null;
  const target = String(bookTitle).trim();
  if (/ግብረs*ሐዋርያት|የሐዋርያትs*ሥራ/.test(target)) return 59;
  if (/መዝሙር|ዳዊት/.test(target)) return 28;
  const all = [...(DAILY.bibleIdx?.books || []), ...(DAILY.bibleIdx?.orderBooks || [])];
  const norm = (s) => String(s || '').replace(/ኛ/g, '').replace(/ወደ|ሰዎች|መልእክት|የ|ኦሪት|መጽሐፈ|ትንቢተ|ወንጌል/g, '').replace(/\s+/g, '').trim();
  let found = all.find(b => b.title === target || b.title.includes(target) || target.includes(b.title));
  if (found) return found.id;
  const numMatch = target.match(/[1-3፩-፫]/);
  const numNorm = numMatch ? ({ '፩': '1', '፪': '2', '፫': '3' }[numMatch[0]] || numMatch[0]) : '';
  const cleanT = norm(target).replace(/[1-3፩-፫]/g, '');
  found = all.find(b => {
    const bt = norm(b.title);
    const hasNum = !numNorm || b.title.includes(numNorm);
    return hasNum && cleanT.length >= 2 && (bt.includes(cleanT) || cleanT.includes(bt));
  });
  return found ? found.id : null;
}

const ROLE_LABELS = {
  negh: 'ነግህ (የጠዋት)', kidase: 'ቅዳሴ', msbak: 'ምስባክ', misbak: 'ምስባክ',
  wengel: 'ወንጌል', gospel: 'ወንጌል', paul: 'መልእክተ ጳውሎስ', melikt: 'መልእክት',
  catholic: 'ካቶሊክ መልእክት', gibreHawaryat: 'የሐዋርያት ሥራ', acts: 'የሐዋርያት ሥራ', mezmur: 'መዝሙር'
};

function extractGitsaweCards(dayObj) {
  const cards = [];
  function walk(node, svc, roleHint) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(x => walk(x, svc, roleHint)); return; }
    const vObj = (node.verse && typeof node.verse === 'object' && !Array.isArray(node.verse)) ? node.verse : null;
    const bookTitle = node.bookTitle || vObj?.bookTitle || '';
    const chapter = node.chapter || vObj?.chapter || null;
    const start = node.start ?? vObj?.start ?? null;
    const end = node.end ?? vObj?.end ?? null;
    const citation = node.citation || vObj?.citation || '';
    const lines = [];
    const addTxt = (val) => {
      if (!val) return;
      if (typeof val === 'string') val.split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(x => lines.push(x));
      else if (Array.isArray(val)) val.forEach(addTxt);
      else if (typeof val === 'object') { addTxt(val.geez); addTxt(val.amharic); addTxt(val.text); }
    };
    addTxt(node.geez); addTxt(node.amharic); addTxt(node.text);

    const role = ROLE_LABELS[roleHint] || node.label || node.type || (typeof node.title === 'string' && node.title.length < 48 ? node.title : '') || 'ምንባብ';
    if (bookTitle || citation || lines.length) {
      // Single clean non-duplicated citation
      const citeDisplay = citation
        ? String(citation).trim()
        : (chapter ? ('ምዕራፍ ' + chapter + (start ? (' ቁጥር ' + start + (end && end !== start ? '–' + end : '')) : '')) : '');
      cards.push({
        service: svc, role: String(role).trim(), bookTitle: String(bookTitle).trim(),
        chapter: chapter ? Number(chapter) : null, citeDisplay, lines,
        isMisbak: /ምስባክ|መዝሙር/.test(String(role) + ' ' + String(bookTitle))
      });
    }
    const skip = new Set(['id','date','order','monthIndex','bookTitle','chapter','start','end','citation','text','geez','amharic','verse','title','label','type','season']);
    for (const [k, val] of Object.entries(node)) {
      if (skip.has(k) || !val || typeof val !== 'object') continue;
      let nextSvc = svc;
      if (k === 'negh' || /ነግህ/.test(k)) nextSvc = 'ነግህ (የጠዋት)';
      else if (k === 'kidase' || /ቅዳሴ/.test(k)) nextSvc = 'ቅዳሴ';
      else if (k === 'sections' && Array.isArray(val)) {
        val.forEach(sec => {
          const st = sec?.title || sec?.name || svc;
          walk(sec, /ነግህ/.test(st) ? 'ነግህ (የጠዋት)' : (/ቅዳሴ/.test(st) ? 'ቅዳሴ' : st), '');
        });
        continue;
      }
      walk(val, nextSvc, ROLE_LABELS[k] ? k : roleHint);
    }
  }
  walk(dayObj, 'የዕለቱ ምንባባት', '');
  return cards;
}

export function openGitsawePage(month, day, filterSvc = 'all', isNew = false) {
  const render = async () => {
    const gIdx = await loadJson('data/gitsawe/index.json', []);
    const entry = Array.isArray(gIdx) ? gIdx[month - 1] : null;
    const fn = typeof entry === 'string' ? (entry.endsWith('.json') ? entry : entry + '.json') : (entry?.file || '01-meskerem.json');
    const gData = await loadJson('data/gitsawe/' + fn, null);
    const key = String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    const dayObj = gData?.days?.find(x => x.date === key) || gData?.days?.[day - 1];

    const toolbarHtml =
      '<button class="picker-trigger" id="git-date-btn" style="flex:1"><span>' + ET_MONTHS[month - 1] + ' ' + day + '</span><span class="tag">ቀን ቀይር</span></button>' +
      '<button class="btn btn-sm" id="git-today">ዛሬ</button>';

    let bodyHtml = '';
    if (!dayObj) bodyHtml = '<div class="card muted">ለዚህ ቀን ግጻዌ አልተገኘም።</div>';
    else {
      const cards = extractGitsaweCards(dayObj);
      const services = [...new Set(cards.map(c => c.service))];
      if (dayObj.title || gData?.season) {
        bodyHtml += '<div class="card" style="border-left:3.5px solid var(--gold)">' +
          (gData?.season ? '<span class="tag gold">' + esc(gData.season) + '</span>' : '') +
          (dayObj.title ? '<div style="font-weight:700;font-size:15px;margin-top:6px">' + esc(dayObj.title) + '</div>' : '') +
        '</div>';
      }
      if (services.length > 1) {
        bodyHtml += '<div class="subtabs">' +
          '<button class="pill ' + (filterSvc === 'all' ? 'active' : '') + '" data-gsvc="all">ሁሉም (' + cards.length + ')</button>' +
          services.map(s => '<button class="pill ' + (filterSvc === s ? 'active' : '') + '" data-gsvc="' + esc(s) + '">' + esc(s) + '</button>').join('') +
        '</div>';
      }
      const shown = filterSvc === 'all' ? services : services.filter(s => s === filterSvc);
      for (const svc of shown) {
        bodyHtml += '<div class="git-group-head">' + esc(svc) + '</div>';
        for (const c of cards.filter(x => x.service === svc)) {
          const bid = matchBibleBookId(c.bookTitle);
          bodyHtml +=
            '<div class="git-card ' + (c.isMisbak ? 'is-misbak' : '') + '">' +
              '<div class="row between" style="align-items:flex-start">' +
                '<div>' +
                  '<div class="git-role">' + esc(c.role) + '</div>' +
                  (c.bookTitle ? '<div class="git-book">' + esc(c.bookTitle) + '</div>' : '') +
                  (c.citeDisplay ? '<div class="git-cite">' + esc(c.citeDisplay) + '</div>' : '') +
                '</div>' +
                (bid && c.chapter ? '<button class="btn btn-primary btn-sm" data-gj="' + bid + ':' + (c.chapter - 1) + '">በመጽሐፍ ቅዱስ</button>' : '') +
              '</div>' +
              (c.lines.length ? '<div class="git-lines">' + c.lines.map(l => '<p>' + esc(l) + '</p>').join('') + '</div>' : '') +
            '</div>';
        }
      }
    }

    renderSubpageView({ title: 'ግጻዌ — ' + ET_MONTHS[month - 1] + ' ' + day, subtitle: dayObj?.title || 'የዕለቱ ምንባባት', bodyHtml, toolbarHtml });
    $('#git-date-btn')?.addEventListener('click', () => openEtDatePickerSheet(month, day, (m, d) => openGitsawePage(m, d, 'all', false)));
    $('#git-today')?.addEventListener('click', () => openGitsawePage(DAILY.today.month, DAILY.today.day, 'all', false));
    $$('[data-gsvc]').forEach(b => b.addEventListener('click', () => openGitsawePage(month, day, b.dataset.gsvc, false)));
    $$('[data-gj]').forEach(btn => btn.addEventListener('click', () => {
      const [bid, ci] = btn.dataset.gj.split(':').map(Number);
      clearSubpages();
      if (DAILY.onJumpBible) DAILY.onJumpBible(bid, Math.max(0, ci));
    }));
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openWeeklyChallengePage(challengeId, isNew = false) {
  const render = () => {
    const list = DAILY.challengesData?.challenges || [];
    const ch = list.find(c => c.id === challengeId) || list[0];
    if (!ch) return;
    const progress = getStore('challenge_days_' + ch.id, {});
    const doneCount = Object.values(progress).filter(Boolean).length;
    const pct = Math.round((doneCount / 7) * 100);
    const completedTotal = list.filter(x => Object.values(getStore('challenge_days_' + x.id, {})).filter(Boolean).length >= 7).length;

    const bodyHtml =
      '<div class="card card-elev" style="border-left:4px solid var(--gold)">' +
        '<div class="row between"><span class="tag gold">' + esc(ch.category) + ' • ሳምንት ' + ch.week + '</span><span class="tag">' + doneCount + ' / 7 ቀን (' + pct + '%)</span></div>' +
        '<h2 style="margin:9px 0 4px;font-size:17px">' + esc(ch.title) + '</h2>' +
        '<p class="muted" style="margin:0 0 10px;font-size:13.5px">' + esc(ch.goal) + '</p>' +
        '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="ch-day-grid">' +
          ET_DAYS.map((dn, i) => {
            const isDone = Boolean(progress[i]);
            return '<button class="ch-day-btn ' + (isDone ? 'done' : '') + '" data-chd="' + i + '">' +
              '<span class="ch-day-circle">' + (isDone ? ICONS.check : (i + 1)) + '</span>' +
              '<span>' + esc(dn.slice(0, 3)) + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="stat-tile mt-8"><div class="stat-lb" style="color:var(--brand);font-weight:700">የዕለቱ ተግባር</div><div style="font-size:13.5px;margin-top:3px">' + esc(ch.dailyTask) + '</div></div>' +
        '<div class="muted mt-8" style="font-style:italic">' + esc(ch.verseRef) + '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">ሌሎች ሳምንታዊ ቻሌንጆች (' + list.length + ')</h3><span class="tag">የተጠናቀቁ፦ ' + completedTotal + '</span></div>' +
        list.map(item => {
          const d = Object.values(getStore('challenge_days_' + item.id, {})).filter(Boolean).length;
          const isAct = item.id === ch.id;
          return '<div class="list-row" data-pch="' + esc(item.id) + '" style="' + (isAct ? 'border-color:var(--brand)' : '') + '">' +
            '<div><div class="list-title">' + esc(item.title) + '</div><div class="list-sub">' + esc(item.category) + ' • ' + d + ' / 7 ቀን</div></div>' +
            '<span class="tag ' + (d >= 7 ? '' : 'gold') + '">' + (isAct ? 'ንቁ' : (d >= 7 ? 'ተጠናቋል' : 'ምረጥ')) + '</span>' +
          '</div>';
        }).join('') +
      '</div>';

    renderSubpageView({ title: 'የሳምንቱ መንፈሳዊ ቻሌንጅ', subtitle: ch.title + ' • ' + doneCount + '/7 ቀን', bodyHtml });
    $$('[data-chd]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.chd);
      progress[idx] = !progress[idx];
      setStore('challenge_days_' + ch.id, progress);
      if (Object.values(progress).filter(Boolean).length === 7) showToast('የሳምንቱን ቻሌንጅ አጠናቅቀሃል!');
      renderDailyHome();
      openWeeklyChallengePage(ch.id, false);
    }));
    $$('[data-pch]').forEach(el => el.addEventListener('click', () => {
      setStore('active_challenge_id', el.dataset.pch);
      renderDailyHome();
      openWeeklyChallengePage(el.dataset.pch, false);
    }));
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openSynaxariumPage(month, day, isNew = false) {
  const render = async () => {
    const doy = Math.min(366, Math.max(1, (month - 1) * 30 + day));
    const list = await loadJson('data/synaxarium/' + doy + '.json', []);
    const toolbarHtml =
      '<button class="picker-trigger" id="syn-date-btn" style="flex:1"><span>' + ET_MONTHS[month - 1] + ' ' + day + '</span><span class="tag">ቀን ቀይር</span></button>' +
      '<button class="btn btn-sm" id="syn-today">ዛሬ</button>';
    const bodyHtml = Array.isArray(list) && list.length
      ? list.map(it =>
          '<div class="card"><span class="tag gold">' + esc(it.type || (ET_MONTHS[month - 1] + ' ' + day)) + '</span>' +
          '<h3 style="margin:8px 0 10px;font-size:16.5px;color:var(--brand)">' + esc(it.title || 'ስንክሳር') + '</h3>' +
          '<div class="manuscript">' + String(it.story || '').split(/\n+/).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('') + '</div></div>'
        ).join('')
      : '<div class="card muted">ለዚህ ቀን የስንክሳር ጽሑፍ አልተገኘም።</div>';
    renderSubpageView({ title: 'ስንክሳር — ' + ET_MONTHS[month - 1] + ' ' + day, subtitle: 'የዓመቱ ' + doy + 'ኛ ቀን • ' + list.length + ' መታሰቢያዎች', bodyHtml, toolbarHtml });
    $('#syn-date-btn')?.addEventListener('click', () => openEtDatePickerSheet(month, day, (m, d) => openSynaxariumPage(m, d, false)));
    $('#syn-today')?.addEventListener('click', () => openSynaxariumPage(DAILY.today.month, DAILY.today.day, false));
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

// Single Clean Year Switcher in Bahire Hasab (Zero duplicate inputs)
export function openBahireHasabPage(year, isNew = false) {
  const render = () => {
    const bh = calculateBahireHasab(year);
    const toolbarHtml =
      '<button class="btn btn-sm" id="bh-m">' + (bh.year - 1) + ' ዓ.ም.</button>' +
      '<button class="picker-trigger" id="bh-pick" style="flex:1;justify-content:center"><span>' + bh.year + ' ዓ.ም. • ' + esc(bh.evangelist) + '</span></button>' +
      '<button class="btn btn-sm btn-primary" id="bh-p">' + (bh.year + 1) + ' ዓ.ም.</button>';
    const bodyHtml =
      '<div class="grid-2">' +
        '<div class="stat-tile"><div class="stat-lb">ዓመተ ዓለም</div><div class="stat-num">' + bh.ameteAlem + '</div></div>' +
        '<div class="stat-tile"><div class="stat-lb">መስከረም 1</div><div class="stat-num">' + esc(bh.meskerem1Day) + '</div></div>' +
        '<div class="stat-tile"><div class="stat-lb">ወንበር / አበቅቴ</div><div class="stat-num">' + bh.wenber + ' / ' + bh.abekte + '</div></div>' +
        '<div class="stat-tile"><div class="stat-lb">በዓለ መጥቅዕ</div><div class="stat-num" style="font-size:14.5px">' + esc(bh.metki) + '</div></div>' +
      '</div>' +
      '<div class="card mt-12" style="padding:0;overflow:hidden">' +
        '<table class="bh-table"><thead><tr><th>በዓል / ጾም</th><th>ቀን</th><th>ዕለት</th></tr></thead><tbody>' +
          bh.feasts.map(f => '<tr><td><strong>' + esc(f.name) + '</strong></td><td class="bh-date">' + esc(f.date) + '</td><td class="muted">' + esc(f.note) + '</td></tr>').join('') +
        '</tbody></table>' +
      '</div>';
    renderSubpageView({ title: 'ባሕረ ሐሳብ', subtitle: bh.year + ' ዓ.ም. • ' + bh.evangelist, bodyHtml, toolbarHtml });
    $('#bh-m')?.addEventListener('click', () => openBahireHasabPage(bh.year - 1, false));
    $('#bh-p')?.addEventListener('click', () => openBahireHasabPage(bh.year + 1, false));
    $('#bh-pick')?.addEventListener('click', () => {
      openSheet('ዓመተ ምሕረት ምረጥ',
        '<div class="row"><input class="input" id="bh-y-inp" type="number" value="' + bh.year + '" style="flex:1"><button class="btn btn-primary" id="bh-y-go">አስላ</button></div>' +
        '<div class="num-grid mt-12">' +
          Array.from({ length: 12 }, (_, i) => bh.year - 4 + i).map(y =>
            '<button class="num-btn ' + (y === bh.year ? 'active' : '') + '" data-bhy="' + y + '">' + y + '</button>'
          ).join('') +
        '</div>'
      );
      $('#bh-y-go')?.addEventListener('click', () => { const y = Number($('#bh-y-inp').value) || bh.year; closeSheet(); openBahireHasabPage(y, false); });
      $$('[data-bhy]').forEach(b => b.addEventListener('click', () => { closeSheet(); openBahireHasabPage(Number(b.dataset.bhy), false); }));
    });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openWudasiePage(dayIdx = 0, langMode = 'both', isNew = false) {
  const render = async () => {
    const data = await loadJson('data/prayers/wudasie_maryam.json', null);
    if (!data?.days?.length) { showToast('ውዳሴ ማርያም አልተገኘም'); return; }
    const idx = Math.max(0, Math.min(dayIdx, data.days.length - 1));
    const d = data.days[idx];

    const toolbarHtml =
      '<div class="subtabs" style="width:100%;margin-bottom:0;padding-bottom:2px">' +
        data.days.map((x, i) => '<button class="pill ' + (i === idx ? 'active' : '') + '" data-wd="' + i + '">' + esc(x.amName) + '</button>').join('') +
      '</div>' +
      '<div class="seg-switch" style="width:100%;display:grid;grid-template-columns:repeat(4,1fr)">' +
        [['both','ግዕዝ+አማ'],['am','አማርኛ'],['geez','ግዕዝ'],['en','EN']].map(([k, lb]) =>
          '<button class="seg-btn ' + (langMode === k ? 'active' : '') + '" data-wl="' + k + '">' + lb + '</button>'
        ).join('') +
      '</div>';

    let bodyHtml = '<div class="manuscript">';
    if (langMode === 'both') {
      const len = Math.max((d.geez || []).length, (d.am || []).length);
      bodyHtml += '<h3>' + esc(d.gzTitle || d.amTitle) + '</h3>' +
        Array.from({ length: len }, (_, i) =>
          '<div class="parallel-block">' +
            (d.geez?.[i] ? '<div class="parallel-geez">' + esc(d.geez[i]) + '</div>' : '') +
            (d.am?.[i] ? '<div>' + esc(d.am[i]) + '</div>' : '') +
          '</div>'
        ).join('');
    } else {
      const arr = d[langMode] || [];
      const ttl = langMode === 'geez' ? d.gzTitle : (langMode === 'en' ? d.enTitle : d.amTitle);
      bodyHtml += '<h3>' + esc(ttl) + '</h3>' + arr.map(p => '<p>' + esc(p) + '</p>').join('');
    }
    bodyHtml += '</div>';

    const wlActive = isWakeLockActive();
    const rightHtml = '<button class="icon-btn ' + (wlActive ? 'active' : '') + '" id="wm-lock">' + ICONS.lock + '<span>' + (wlActive ? 'ንቁ' : 'አይጥፋ') + '</span></button>';
    renderSubpageView({ title: 'ውዳሴ ማርያም — የ' + d.amName, subtitle: 'ዘቅዱስ ኤፍሬም ሶርያዊ', bodyHtml, toolbarHtml, rightHtml });
    $$('[data-wd]').forEach(b => b.addEventListener('click', () => openWudasiePage(Number(b.dataset.wd), langMode, false)));
    $$('[data-wl]').forEach(b => b.addEventListener('click', () => openWudasiePage(idx, b.dataset.wl, false)));
    $('#wm-lock')?.addEventListener('click', async () => { await setWakeLock(!isWakeLockActive()); openWudasiePage(idx, langMode, false); });
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openHabitsPage(isNew = false) {
  const render = () => {
    const t = DAILY.today;
    const key = 'habits_' + t.gitsaweKey;
    const done = getStore(key, {});
    const count = HABITS.filter(h => done[h.id]).length;
    const pct = Math.round((count / HABITS.length) * 100);
    const historyDots = [];
    let streak = 0;
    for (let back = 6; back >= 0; back--) {
      const dt = new Date(); dt.setDate(dt.getDate() - back);
      const et = gregorianToEthiopian(dt);
      const h = getStore('habits_' + et.gitsaweKey, {});
      const c = HABITS.filter(x => h[x.id]).length;
      historyDots.push({ day: et.dayName.slice(0, 2), c, hit: c >= 3 });
    }
    for (let i = historyDots.length - 1; i >= 0; i--) { if (historyDots[i].hit) streak++; else break; }

    const bodyHtml =
      '<div class="card card-elev">' +
        '<div class="row between"><div><div class="card-title">የዛሬ ሂደት</div><div class="muted">' + esc(t.formatted) + '</div></div>' +
        '<span class="tag">' + count + ' / ' + HABITS.length + ' (' + pct + '%)</span></div>' +
        '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="week-dots">' + historyDots.map(d => '<div class="w-dot ' + (d.hit ? 'hit' : '') + '"><div>' + esc(d.day) + '</div><div>' + d.c + '/5</div></div>').join('') + '</div>' +
        '<div class="muted mt-8">ተከታታይ ቀናት (ቢያንስ 3/5)፦ <strong>' + streak + ' ቀን</strong></div>' +
      '</div>' +
      HABITS.map(h => '<div class="habit-row ' + (done[h.id] ? 'done' : '') + '" data-hp="' + h.id + '"><div class="habit-box">' + (done[h.id] ? ICONS.check : '') + '</div><div>' + h.label + '</div></div>').join('');
    renderSubpageView({ title: 'ዕለታዊ መንፈሳዊ ሥርዓት', subtitle: 'የጸሎት፣ የንባብና የትጋት ክትትል', bodyHtml });
    $$('[data-hp]').forEach(el => el.addEventListener('click', () => { done[el.dataset.hp] = !done[el.dataset.hp]; setStore(key, done); renderDailyHome(); openHabitsPage(false); }));
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}

export function openFamilyDiscussionPage(week, isNew = false) {
  const render = () => {
    const favs = Object.values(getStore('fav_verses', {}));
    const reflections = Object.values(getStore('family_reflections', {}));
    const bodyHtml =
      '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
        '<span class="tag">ሳምንት ' + week.week + ' • የቤተሰብ መገናኛ ዝግጅት</span>' +
        '<h3 style="margin:8px 0 4px">' + esc(week.title) + '</h3>' +
        '<div class="muted">' + esc(week.familyMeeting.dayName) + '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">የሳምንቱ የውይይት ጥያቄዎች</h3></div>' +
        '<ol style="margin:0;padding-left:18px;font-size:14px;line-height:1.8">' +
          week.familyMeeting.discussionQuestions.map(q => '<li style="margin-bottom:8px">' + esc(q) + '</li>').join('') +
        '</ol>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">የሳምንቱ ምዕራፎች</h3><span class="tag">6 ቀናት</span></div>' +
        week.days.map(d =>
          '<div class="list-row" data-fdb="' + d.bookId + '" data-fdc="' + (d.chapter - 1) + '">' +
            '<div class="list-title">' + esc(d.dayName) + ' — ' + esc(d.bookTitle) + ' ምዕራፍ ' + d.chapter + '</div>' +
            ICONS.chevronRight +
          '</div>'
        ).join('') +
      '</div>' +
      (reflections.length
        ? '<div class="card"><div class="card-head"><h3 class="card-title">በ5ቱ እርከኖች ያዘጋጀሃቸው ነጥቦች (' + reflections.length + ')</h3></div>' +
            reflections.slice(-6).reverse().map(r => '<div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--border)"><div class="wisdom-ref">' + esc(r.ref) + '</div><div style="font-size:13.5px">' + esc(r.text) + '</div></div>').join('') +
          '</div>'
        : '') +
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">የያዝካቸው ተወዳጅ ጥቅሶች (' + favs.length + ')</h3></div>' +
        (favs.length
          ? favs.slice(0, 6).map(v => '<div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--border)"><div class="wisdom-ref">' + esc(v.ref) + '</div><div style="font-size:13.5px">«' + esc(v.text) + '»</div></div>').join('')
          : '<div class="muted">በንባብ ላይ የወደድከውን ጥቅስ ስትይዝ እዚህ ለቤተሰብ ውይይትህ ዝግጁ ሆኖ ይቀርባል።</div>') +
      '</div>' +
      '<a class="btn btn-primary" style="width:100%" href="https://t.me/WKUGG_19_Bot?start=family_q" target="_blank" rel="noopener">የከበደኝን ጥያቄ በ@WKUGG_19_Bot ላክ ' + ICONS.external + '</a>';
    renderSubpageView({ title: 'የቤተሰብ መገናኛ ውይይት', subtitle: week.title, bodyHtml });
    $$('[data-fdb]').forEach(el => el.addEventListener('click', () => {
      clearSubpages();
      if (DAILY.onJumpBible) DAILY.onJumpBible(Number(el.dataset.fdb), Number(el.dataset.fdc));
    }));
  };
  if (isNew) pushSubpage(render); else replaceSubpage(render);
}
