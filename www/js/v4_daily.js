import { ICONS } from './v4_icons.js';
import { ET_MONTHS, ET_DAYS, gregorianToEthiopian, calculateBahireHasab, getLiturgicalStatus } from './v4_calendar.js';
import { $, $$, esc, loadJson, getStore, setStore, showToast, openSubpage, closeSubpage, openVerseCardSheet, setWakeLock, isWakeLockActive } from './v4_core.js';

const HABITS = [
  { id: 'morning_pray', label: 'የጠዋት ጸሎት (የዘወትር ጸሎት እና ውዳሴ ማርያም)' },
  { id: 'bible_study', label: 'የዕለቱ የመጽሐፍ ቅዱስ ጥናት ምዕራፍ' },
  { id: 'evening_pray', label: 'የማታ ጸሎት እና ራስን መመርመር' },
  { id: 'study_focus', label: 'የትምህርት ታማኝነት (ትኩረት ያለው ጥናት)' },
  { id: 'kindness', label: 'በጎ ሥራ ወይም ወንድምን/እኅትን መጠየቅ' }
];

let DAILY_STATE = {
  today: gregorianToEthiopian(new Date()),
  wisdom: null,
  program: null,
  challengesData: null,
  bibleIdx: null,
  wisdomMode: 'verse',
  onJumpBible: null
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
  return {
    week, weekIdx, dayInWeek, isFamilyDay,
    reading: isFamilyDay ? null : week.days[dayInWeek],
    daysToFamily: isFamilyDay ? 0 : (6 - dayInWeek)
  };
}

function getCurrentWeeklyChallenge() {
  const list = DAILY_STATE.challengesData?.challenges || [];
  if (!list.length) return null;
  const startStr = DAILY_STATE.challengesData?.defaultStartDate || '2026-12-07';
  const start = new Date(startStr + 'T00:00:00');
  const diffWeeks = Math.max(0, Math.floor((new Date() - start) / (86400000 * 7)));
  const activeId = getStore('active_challenge_id', '');
  const chosen = list.find(c => c.id === activeId) || list[diffWeeks % list.length];
  return chosen;
}

export async function initDailyTab(onJumpBible) {
  DAILY_STATE.onJumpBible = onJumpBible;
  const [wisdom, program, challengesData, bibleIdx] = await Promise.all([
    loadJson('data/daily/daily_wisdom.json', { verses: [], fathers: [] }),
    loadJson('data/study/study_program.json', null),
    loadJson('data/daily/weekly_challenges.json', { challenges: [] }),
    loadJson('data/bible/index.json', { books: [], orderBooks: [] })
  ]);
  DAILY_STATE.wisdom = wisdom;
  DAILY_STATE.program = program;
  DAILY_STATE.challengesData = challengesData;
  DAILY_STATE.bibleIdx = bibleIdx;
  renderDailyHome();
}

export function renderDailyHome() {
  const t = DAILY_STATE.today;
  const lit = getLiturgicalStatus(t);
  const bh = calculateBahireHasab(t.year);
  const habitsToday = getStore('habits_' + t.gitsaweKey, {});
  const habitDone = HABITS.filter(h => habitsToday[h.id]).length;
  const assign = getTodayStudyAssignment(DAILY_STATE.program);
  const challenge = getCurrentWeeklyChallenge();

  const vList = DAILY_STATE.wisdom?.verses || [];
  const fList = DAILY_STATE.wisdom?.fathers || [];
  const todayVerse = vList.length ? vList[(t.dayOfYear + t.year) % vList.length] : null;
  const todayFather = fList.length ? fList[(t.dayOfYear + t.year) % fList.length] : null;
  const favs = getStore('fav_verses', {});
  const isFav = todayVerse && Boolean(favs[todayVerse.ref]);

  let wisdomHtml = '<div class="muted">በመጫን ላይ...</div>';
  if (DAILY_STATE.wisdomMode === 'verse' && todayVerse) {
    wisdomHtml =
      '<div class="wisdom-quote">«' + esc(todayVerse.text) + '»</div>' +
      '<div class="row between">' +
        '<span class="wisdom-ref">' + esc(todayVerse.ref) + '</span>' +
        '<div class="row">' +
          '<button class="btn btn-sm" id="w-fav">' + (isFav ? ICONS.heartFill : ICONS.heart) + '</button>' +
          '<button class="btn btn-sm" id="w-card">' + ICONS.share + ' ካርድ</button>' +
          '<button class="btn btn-sm btn-primary" id="w-open">ክፈት</button>' +
        '</div>' +
      '</div>';
  } else if (todayFather) {
    const shortF = todayFather.text.length > 185 ? todayFather.text.slice(0, 185).trim() + '...' : todayFather.text;
    wisdomHtml =
      '<div class="wisdom-quote">' + esc(shortF) + '</div>' +
      '<div class="row between">' +
        '<span class="wisdom-ref">' + esc(todayFather.sourceTitle) + '</span>' +
        '<div class="row">' +
          (todayFather.text.length > 185 ? '<button class="btn btn-sm" id="w-more-f">ሙሉው</button>' : '') +
          '<button class="btn btn-sm" id="w-card-f">' + ICONS.share + ' ካርድ</button>' +
        '</div>' +
      '</div>';
  }

  const notifTime = getStore('study_notif_time', '06:30');
  const studyCardHtml = assign
    ? '<div class="study-hero">' +
        '<div class="study-hero-top">' +
          '<span class="tag">የግቢ ጉባኤ የሳምንቱ ጥናት • ሳምንት ' + assign.week.week + '</span>' +
          '<span class="muted" style="display:inline-flex;align-items:center;gap:4px">' + ICONS.bell + ' ' + esc(notifTime) + '</span>' +
        '</div>' +
        '<div class="study-hero-title">' +
          (assign.isFamilyDay
            ? esc(assign.week.familyMeeting.dayName) + ' — ' + esc(assign.week.familyMeeting.focus)
            : 'ዛሬ (' + esc(assign.reading.dayName) + ')፦ ' + esc(assign.reading.bookTitle) + ' ምዕራፍ ' + assign.reading.chapter) +
        '</div>' +
        '<div class="study-hero-meta">' +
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

  // Compact Weekly Challenge Bar (Front & Center, Zero Scroll Bloat)
  let challengeBarHtml = '';
  if (challenge) {
    const chProgress = getStore('challenge_days_' + challenge.id, {});
    const doneDays = Object.values(chProgress).filter(Boolean).length;
    const pct = Math.round((doneDays / 7) * 100);
    challengeBarHtml =
      '<div class="challenge-bar" id="open-challenge">' +
        '<div style="flex:1;min-width:0">' +
          '<div class="row between" style="margin-bottom:3px">' +
            '<span class="tag">የሳምንቱ ቻሌንጅ • ' + esc(challenge.category) + '</span>' +
            '<span style="font-size:12px;font-weight:700;color:var(--gold)">' + doneDays + ' / 7 ቀን</span>' +
          '</div>' +
          '<div class="list-title">' + esc(challenge.title) + '</div>' +
          '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '</div>' +
        ICONS.chevronRight +
      '</div>';
  }

  $('#view-daily').innerHTML =
    '<div class="date-strip">' +
      '<div>' +
        '<div class="date-strip-main">' + esc(t.formatted) + '</div>' +
        '<div class="date-strip-sub">' + esc(t.evangelist) + ' • የዓመቱ ' + t.dayOfYear + 'ኛ ቀን</div>' +
      '</div>' +
      '<span class="fast-pill ' + (lit.kind === 'feast' ? 'feast' : '') + '">' + esc(lit.label) + '</span>' +
    '</div>' +

    '<div class="wisdom-card">' +
      '<div class="row between">' +
        '<div class="seg-switch">' +
          '<button class="seg-btn ' + (DAILY_STATE.wisdomMode === 'verse' ? 'active' : '') + '" data-wm="verse">የዕለቱ ጥቅስ</button>' +
          '<button class="seg-btn ' + (DAILY_STATE.wisdomMode === 'father' ? 'active' : '') + '" data-wm="father">የአባቶች ንግግር</button>' +
        '</div>' +
        '<span class="muted">ዕለታዊ</span>' +
      '</div>' +
      wisdomHtml +
    '</div>' +

    studyCardHtml +
    challengeBarHtml +

    '<div class="launcher-grid">' +
      '<button class="tile-btn" id="open-qidase">' +
        '<div class="tile-ic crimson">' + ICONS.prayer + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ተሰጥዖ ቅዳሴ</div><div class="tile-sub">ሥርዓተ ቅዳሴ • 123 የሕዝብ መልስ</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-bahire">' +
        '<div class="tile-ic">' + ICONS.calendar + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ባሕረ ሐሳብ</div><div class="tile-sub">' + esc(bh.evangelist) + ' • ' + bh.year + '</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-synax">' +
        '<div class="tile-ic">' + ICONS.scroll + '</div>' +
        '<div style="min-width:0"><div class="tile-title">የዕለቱ ስንክሳር</div><div class="tile-sub">' + esc(t.monthName) + ' ' + t.day + ' • 366 ቀናት</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-gitsawe">' +
        '<div class="tile-ic">' + ICONS.bookOpen + '</div>' +
        '<div style="min-width:0"><div class="tile-title">የዕለቱ ግጻዌ</div><div class="tile-sub">' + esc(t.monthName) + ' ' + t.day + ' ምንባባት</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-wudasie">' +
        '<div class="tile-ic crimson">' + ICONS.bible + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ውዳሴ ማርያም</div><div class="tile-sub">የ' + esc(t.dayName) + ' (ግዕዝ እና አማርኛ)</div></div>' +
      '</button>' +
      '<button class="tile-btn" id="open-habits">' +
        '<div class="tile-ic green">' + ICONS.checklist + '</div>' +
        '<div style="min-width:0"><div class="tile-title">ዕለታዊ ሥርዓት</div><div class="tile-sub">ዛሬ ' + habitDone + ' / ' + HABITS.length + ' ተጠናቋል</div></div>' +
      '</button>' +
    '</div>';

  // Bindings
  $$('[data-wm]').forEach(b => b.addEventListener('click', () => { DAILY_STATE.wisdomMode = b.dataset.wm; renderDailyHome(); }));
  $('#w-fav')?.addEventListener('click', () => {
    if (!todayVerse) return;
    if (favs[todayVerse.ref]) delete favs[todayVerse.ref]; else favs[todayVerse.ref] = todayVerse;
    setStore('fav_verses', favs);
    showToast(favs[todayVerse.ref] ? 'በተወዳጅ ጥቅሶች ተቀምጧል' : 'ከተወዳጅ ተነሥቷል');
    renderDailyHome();
  });
  $('#w-card')?.addEventListener('click', () => todayVerse && openVerseCardSheet(todayVerse.ref, todayVerse.text));
  $('#w-card-f')?.addEventListener('click', () => todayFather && openVerseCardSheet(todayFather.sourceTitle, todayFather.text));
  $('#w-more-f')?.addEventListener('click', () => todayFather && openSubpage({
    title: 'የዕለቱ የአባቶች ንግግር',
    subtitle: todayFather.sourceTitle,
    bodyHtml: '<div class="card manuscript"><p>' + esc(todayFather.text) + '</p><div class="wisdom-ref mt-8">ምንጭ፦ ' + esc(todayFather.sourceTitle) + '</div></div>'
  }));
  $('#w-open')?.addEventListener('click', () => {
    if (todayVerse && DAILY_STATE.onJumpBible) DAILY_STATE.onJumpBible(todayVerse.bookId, todayVerse.chapter - 1);
  });

  $('#btn-study-now')?.addEventListener('click', () => {
    if (!assign) return;
    if (assign.isFamilyDay) openFamilyDiscussionPage(assign.week);
    else if (DAILY_STATE.onJumpBible) DAILY_STATE.onJumpBible(assign.reading.bookId, assign.reading.chapter - 1);
  });
  $('#btn-family-prep')?.addEventListener('click', () => assign && openFamilyDiscussionPage(assign.week));
  $('#open-challenge')?.addEventListener('click', () => challenge && openWeeklyChallengePage(challenge.id));

  $('#open-qidase')?.addEventListener('click', () => openQidasePage('teseto', 'sirate', 0));
  $('#open-bahire')?.addEventListener('click', () => openBahireHasabPage(t.year));
  $('#open-synax')?.addEventListener('click', () => openSynaxariumPage(t.month, t.day));
  $('#open-gitsawe')?.addEventListener('click', () => openGitsawePage(t.month, t.day, 'all'));
  $('#open-wudasie')?.addEventListener('click', () => openWudasiePage(t.weekdayIdx, 'both'));
  $('#open-habits')?.addEventListener('click', () => openHabitsPage());
}

// =========================================================================
// DEDICATED SUB-PAGE: WEEKLY SPIRITUAL CHALLENGE (7-DAY INTERACTIVE TRACKER)
// =========================================================================
export function openWeeklyChallengePage(challengeId) {
  const list = DAILY_STATE.challengesData?.challenges || [];
  const ch = list.find(c => c.id === challengeId) || list[0];
  if (!ch) return;

  const progress = getStore('challenge_days_' + ch.id, {});
  const doneCount = Object.values(progress).filter(Boolean).length;
  const pct = Math.round((doneCount / 7) * 100);
  const completedTotal = list.filter(item => {
    const p = getStore('challenge_days_' + item.id, {});
    return Object.values(p).filter(Boolean).length >= 7;
  }).length;

  const bodyHtml =
    '<div class="card" style="border-left:3.5px solid var(--gold)">' +
      '<div class="row between"><span class="tag">' + esc(ch.category) + ' • ሳምንት ' + ch.week + '</span><span class="tag">' + doneCount + ' / 7 ቀን (' + pct + '%)</span></div>' +
      '<h2 style="margin:8px 0 4px;font-size:17px">' + esc(ch.title) + '</h2>' +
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
      '<div class="card" style="background:var(--surface-2);margin:8px 0 0;padding:10px 12px">' +
        '<div style="font-size:11.5px;font-weight:700;color:var(--gold);margin-bottom:3px">የዕለቱ ተግባር</div>' +
        '<div style="font-size:13.5px">' + esc(ch.dailyTask) + '</div>' +
      '</div>' +
      '<div class="muted mt-8" style="font-style:italic">' + esc(ch.verseRef) + '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">ሌሎች ሳምንታዊ ቻሌንጆች (' + list.length + ')</h3><span class="tag">የተጠናቀቁ፦ ' + completedTotal + '</span></div>' +
      list.map(item => {
        const p = getStore('challenge_days_' + item.id, {});
        const d = Object.values(p).filter(Boolean).length;
        const isActive = item.id === ch.id;
        return '<div class="list-row" data-pick-ch="' + esc(item.id) + '" style="' + (isActive ? 'border-color:var(--gold)' : '') + '">' +
          '<div><div class="list-title">' + esc(item.title) + '</div><div class="list-sub">' + esc(item.category) + ' • ' + d + ' / 7 ቀን</div></div>' +
          '<span class="tag">' + (isActive ? 'ንቁ' : (d >= 7 ? 'ተጠናቋል' : 'ምረጥ')) + '</span>' +
        '</div>';
      }).join('') +
    '</div>';

  openSubpage({ title: 'የሳምንቱ መንፈሳዊ ቻሌንጅ', subtitle: ch.title + ' • ' + doneCount + '/7 ቀን', bodyHtml });

  $$('[data-chd]').forEach(btn => btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.chd);
    progress[idx] = !progress[idx];
    setStore('challenge_days_' + ch.id, progress);
    const nowDone = Object.values(progress).filter(Boolean).length;
    if (nowDone === 7) showToast('የሳምንቱን ቻሌንጅ በድል አጠናቅቀሃል!');
    else if (progress[idx]) showToast('የዕለቱ ቻሌንጅ ተመዝግቧል');
    renderDailyHome();
    openWeeklyChallengePage(ch.id);
  }));

  $$('[data-pick-ch]').forEach(el => el.addEventListener('click', () => {
    setStore('active_challenge_id', el.dataset.pickCh);
    renderDailyHome();
    openWeeklyChallengePage(el.dataset.pickCh);
  }));
}

// =========================================================================
// CLEAN GITSAWE PARSER & CARD RENDERER (ZERO RAW JSON KEYS + JUMP TO BIBLE)
// =========================================================================
function matchBibleBookId(bookTitle) {
  if (!bookTitle) return null;
  const all = [...(DAILY_STATE.bibleIdx?.books || []), ...(DAILY_STATE.bibleIdx?.orderBooks || [])];
  const norm = (s) => String(s || '')
    .replace(/ኛ/g, '')
    .replace(/ወደ|ሰዎች|መልእክት|የ|ኦሪት|መጽሐፈ|ትንቢተ|ወንጌል/g, '')
    .replace(/s+/g, '')
    .trim();
  const target = String(bookTitle).trim();
  // Exact or substring match first
  let found = all.find(b => b.title === target || b.title.includes(target) || target.includes(b.title));
  if (found) return found.id;

  // Handle "ወደ ቆሮንቶስ ሰዎች 2" -> "2ኛ ወደ ቆሮንቶስ ሰዎች"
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
  negh: 'ነግህ (የጠዋት ምንባባት)',
  kidase: 'ቅዳሴ (የቅዳሴ ምንባባት)',
  msbak: 'ምስባክ',
  misbak: 'ምስባክ',
  wengel: 'ወንጌል',
  gospel: 'ወንጌል',
  paul: 'መልእክተ ጳውሎስ',
  melikt: 'መልእክት',
  catholic: 'ካቶሊክ (የሐዋርያት መልእክት)',
  gibreHawaryat: 'የሐዋርያት ሥራ',
  acts: 'የሐዋርያት ሥራ',
  mezmur: 'መዝሙር',
  psalm: 'መዝሙር'
};

function extractGitsaweCards(dayObj) {
  const cards = [];

  function parseReading(node, serviceName, roleHint) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(x => parseReading(x, serviceName, roleHint)); return; }

    // Check if this node itself is a liturgical reading (has verse/bookTitle/citation/text)
    const vObj = (node.verse && typeof node.verse === 'object' && !Array.isArray(node.verse)) ? node.verse : null;
    const bookTitle = node.bookTitle || vObj?.bookTitle || '';
    const chapter = node.chapter || vObj?.chapter || null;
    const start = node.start ?? vObj?.start ?? null;
    const end = node.end ?? vObj?.end ?? null;
    const citation = node.citation || vObj?.citation || '';
    const rawLines = [];
    const pushText = (val) => {
      if (!val) return;
      if (typeof val === 'string') {
        val.split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(x => rawLines.push(x));
      } else if (Array.isArray(val)) {
        val.forEach(pushText);
      } else if (typeof val === 'object') {
        pushText(val.geez); pushText(val.amharic); pushText(val.text);
      }
    };
    pushText(node.geez);
    pushText(node.amharic);
    pushText(node.text);

    const role = ROLE_LABELS[roleHint] || node.label || node.type || (typeof node.title === 'string' && node.title.length < 45 ? node.title : '') || roleHint || 'ምንባብ';

    if (bookTitle || citation || rawLines.length) {
      const rangeStr = chapter
        ? ('ምዕራፍ ' + chapter + (start ? (' ቁጥር ' + start + (end && end !== start ? ' – ' + end : '')) : ''))
        : '';
      cards.push({
        service: serviceName,
        role: String(role).trim(),
        bookTitle: String(bookTitle).trim(),
        chapter: chapter ? Number(chapter) : null,
        rangeStr,
        citation: String(citation).trim(),
        lines: rawLines,
        isMisbak: /ምስባክ|መዝሙር/.test(String(role) + ' ' + String(bookTitle))
      });
    }

    // Recurse into sub-collections (sections, readings, items, negh, kidase, etc.)
    const skip = new Set(['id', 'date', 'order', 'monthIndex', 'bookTitle', 'chapter', 'start', 'end', 'citation', 'text', 'geez', 'amharic', 'verse', 'title', 'label', 'type', 'season']);
    for (const [k, val] of Object.entries(node)) {
      if (skip.has(k) || !val || typeof val !== 'object') continue;
      let nextService = serviceName;
      if (k === 'negh' || /ነግህ/.test(k)) nextService = 'ነግህ (የጠዋት)';
      else if (k === 'kidase' || /ቅዳሴ/.test(k)) nextService = 'ቅዳሴ';
      else if (k === 'sections' && Array.isArray(val)) {
        val.forEach(sec => {
          const secTitle = sec?.title || sec?.name || serviceName;
          const secService = /ነግህ/.test(secTitle) ? 'ነግህ (የጠዋት)' : (/ቅዳሴ/.test(secTitle) ? 'ቅዳሴ' : secTitle);
          parseReading(sec, secService, '');
        });
        continue;
      }
      parseReading(val, nextService, ROLE_LABELS[k] ? k : roleHint);
    }
  }

  parseReading(dayObj, 'የዕለቱ ምንባባት', '');
  return cards;
}

export async function openGitsawePage(month, day, filterSvc = 'all') {
  const gIdx = await loadJson('data/gitsawe/index.json', []);
  const entry = Array.isArray(gIdx) ? gIdx[month - 1] : null;
  const fn = typeof entry === 'string' ? (entry.endsWith('.json') ? entry : entry + '.json') : (entry?.file || '01-meskerem.json');
  const gData = await loadJson('data/gitsawe/' + fn, null);
  const key = String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  const dayObj = gData?.days?.find(x => x.date === key) || gData?.days?.[day - 1];

  const toolbarHtml =
    '<select class="select" id="git-m" style="flex:1;padding:6px 8px">' +
      ET_MONTHS.map((m, i) => '<option value="' + (i + 1) + '"' + (i + 1 === month ? ' selected' : '') + '>' + m + '</option>').join('') +
    '</select>' +
    '<select class="select" id="git-d" style="width:76px;padding:6px 8px">' +
      Array.from({ length: 30 }, (_, i) => '<option value="' + (i + 1) + '"' + (i + 1 === day ? ' selected' : '') + '>' + (i + 1) + '</option>').join('') +
    '</select>' +
    '<button class="btn btn-sm" id="git-today">ዛሬ</button>';

  let bodyHtml = '';
  if (!dayObj) {
    bodyHtml = '<div class="card muted">ለዚህ ቀን ግጻዌ አልተገኘም።</div>';
  } else {
    const cards = extractGitsaweCards(dayObj);
    const services = [...new Set(cards.map(c => c.service))];

    if (dayObj.title || gData?.season) {
      bodyHtml +=
        '<div class="card" style="padding:12px 14px;border-left:3px solid var(--gold)">' +
          (gData?.season ? '<span class="tag">' + esc(gData.season) + '</span>' : '') +
          (dayObj.title ? '<div style="font-weight:700;font-size:14.5px;margin-top:6px">' + esc(dayObj.title) + '</div>' : '') +
        '</div>';
    }

    if (services.length > 1) {
      bodyHtml += '<div class="subtabs">' +
        '<button class="pill ' + (filterSvc === 'all' ? 'active' : '') + '" data-gsvc="all">ሁሉም (' + cards.length + ')</button>' +
        services.map(s => '<button class="pill ' + (filterSvc === s ? 'active' : '') + '" data-gsvc="' + esc(s) + '">' + esc(s) + '</button>').join('') +
      '</div>';
    }

    const shownServices = filterSvc === 'all' ? services : services.filter(s => s === filterSvc);
    for (const svc of shownServices) {
      const groupCards = cards.filter(c => c.service === svc);
      bodyHtml += '<div class="git-section-head">' + esc(svc) + '</div>';
      for (const c of groupCards) {
        const bid = matchBibleBookId(c.bookTitle);
        bodyHtml +=
          '<div class="git-card ' + (c.isMisbak ? 'is-misbak' : '') + '">' +
            '<div class="git-card-top">' +
              '<div>' +
                '<div class="git-role">' + esc(c.role) + '</div>' +
                (c.bookTitle ? '<div class="git-book">' + esc(c.bookTitle) + '</div>' : '') +
                '<div class="git-cite">' + esc([c.rangeStr, c.citation].filter(Boolean).join(' • ')) + '</div>' +
              '</div>' +
              (bid && c.chapter
                ? '<button class="btn btn-primary btn-sm" data-git-jump="' + bid + ':' + (c.chapter - 1) + '">በመጽሐፍ ቅዱስ ክፈት</button>'
                : '') +
            '</div>' +
            (c.lines.length
              ? '<div class="git-lines">' + c.lines.map(l => '<p>' + esc(l) + '</p>').join('') + '</div>'
              : '') +
          '</div>';
      }
    }
  }

  openSubpage({ title: 'ግጻዌ — ' + ET_MONTHS[month - 1] + ' ' + day, subtitle: dayObj?.title || 'የዕለቱ ምንባባት', bodyHtml, toolbarHtml });
  $('#git-m')?.addEventListener('change', () => openGitsawePage(Number($('#git-m').value), Number($('#git-d').value), 'all'));
  $('#git-d')?.addEventListener('change', () => openGitsawePage(Number($('#git-m').value), Number($('#git-d').value), 'all'));
  $('#git-today')?.addEventListener('click', () => openGitsawePage(DAILY_STATE.today.month, DAILY_STATE.today.day, 'all'));
  $$('[data-gsvc]').forEach(b => b.addEventListener('click', () => openGitsawePage(month, day, b.dataset.gsvc)));
  $$('[data-git-jump]').forEach(btn => btn.addEventListener('click', () => {
    const [bid, ci] = btn.dataset.gitJump.split(':').map(Number);
    closeSubpage();
    if (DAILY_STATE.onJumpBible) DAILY_STATE.onJumpBible(bid, Math.max(0, ci));
  }));
}

// =========================================================================
// SUB-PAGES: QIDASE, BAHIRE HASAB, SYNAXARIUM, WUDASIE, HABITS, FAMILY
// =========================================================================
export async function openQidasePage(mode = 'teseto', part = 'sirate', secIdx = 0) {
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
    bodyHtml += '<div class="card" style="padding:10px 12px;border-left:3px solid var(--green)"><div class="muted">በቤተክርስቲያን ሲያስቀድሱ የምእመናንን መልስ (ተሰጥዖ) በግልጽ እንዲያነቡ የካህኑ/ዲያቆኑ መሪ ቃል በአጭሩና የሕዝቡ መልስ ጎልቶ ቀርቧል።</div></div>';
    for (let i = 0; i < cur.turns.length; i++) {
      const t = cur.turns[i];
      if (t.role === 'people') {
        const prev = i > 0 ? cur.turns[i - 1] : null;
        if (prev && prev.role !== 'people') {
          const cue = prev.text.length > 95 ? prev.text.slice(0, 95) + '...' : prev.text;
          bodyHtml += '<div class="q-turn cue-dim"><span class="q-spk">' + esc(prev.speaker) + ' (መሪ)</span><div>' + esc(cue) + '</div></div>';
        }
        bodyHtml += '<div class="q-turn role-people"><span class="q-spk">' + esc(t.speaker) + ' (ተሰጥዖ)</span><div>' + esc(t.text) + '</div></div>';
      }
    }
    if (!cur.peopleCount) bodyHtml += '<div class="card muted">በዚህ ክፍል ውስጥ የተለየ የሕዝብ ተሰጥዖ የለም፤ «ሙሉ ቅዳሴ» የሚለውን ይመልከቱ።</div>';
  } else {
    bodyHtml = cur.turns.map(t =>
      '<div class="q-turn role-' + t.role + '"><span class="q-spk">' + esc(t.speaker) + '</span><div>' + esc(t.text) + '</div></div>'
    ).join('');
  }

  bodyHtml +=
    '<div class="row between mt-12">' +
      '<button class="btn btn-sm" id="q-prev"' + (curIdx <= 0 ? ' disabled' : '') + '>ቀዳሚ ክፍል</button>' +
      '<span class="muted">ክፍል ' + (curIdx + 1) + ' / ' + allParts.length + '</span>' +
      '<button class="btn btn-sm btn-primary" id="q-next"' + (curIdx >= allParts.length - 1 ? ' disabled' : '') + '>ቀጣይ ክፍል</button>' +
    '</div>';

  const toolbarHtml =
    '<div class="seg-switch" style="width:100%;display:grid;grid-template-columns:1fr 1fr">' +
      '<button class="seg-btn ' + (mode === 'teseto' ? 'active' : '') + '" data-qm="teseto">ተሰጥዖ ቅዳሴ (የሕዝብ መልስ)</button>' +
      '<button class="seg-btn ' + (mode === 'full' ? 'active' : '') + '" data-qm="full">ሙሉ ሥርዓተ ቅዳሴ</button>' +
    '</div>' +
    '<select class="select" id="q-sec" style="padding:7px 9px;font-size:12.5px">' +
      allParts.map((p, i) => '<option value="' + i + '"' + (i === curIdx ? ' selected' : '') + '>' + esc(p.label) + ' (' + p.peopleCount + ' ተሰጥዖ)</option>').join('') +
    '</select>';

  const wlActive = isWakeLockActive();
  const rightHtml = '<button class="icon-btn ' + (wlActive ? 'active' : '') + '" id="q-wl" title="ስክሪን አይጥፋ">' + ICONS.lock + '<span>' + (wlActive ? 'ንቁ' : 'አይጥፋ') + '</span></button>';
  openSubpage({ title: cur.label, subtitle: mode === 'teseto' ? 'ተሰጥዖ ቅዳሴ • ' + cur.peopleCount + ' የሕዝብ መልሶች' : 'ሙሉ ሥርዓተ ቅዳሴ', bodyHtml, toolbarHtml, rightHtml });

  const go = (m, idx) => { const [p, s] = allParts[idx].key.split(':'); openQidasePage(m, p, Number(s)); };
  $$('[data-qm]').forEach(b => b.addEventListener('click', () => go(b.dataset.qm, curIdx)));
  $('#q-sec')?.addEventListener('change', (e) => go(mode, Number(e.target.value)));
  $('#q-prev')?.addEventListener('click', () => curIdx > 0 && go(mode, curIdx - 1));
  $('#q-next')?.addEventListener('click', () => curIdx < allParts.length - 1 && go(mode, curIdx + 1));
  $('#q-wl')?.addEventListener('click', async () => { await setWakeLock(!isWakeLockActive()); go(mode, curIdx); });
}

export function openBahireHasabPage(year) {
  const bh = calculateBahireHasab(year);
  const bodyHtml =
    '<div class="card">' +
      '<div class="row between">' +
        '<button class="btn btn-sm" id="bh-minus">' + (bh.year - 1) + ' ዓ.ም.</button>' +
        '<div style="text-align:center"><div style="font-size:19px;font-weight:700">' + bh.year + ' ዓ.ም.</div><div class="muted">' + esc(bh.evangelist) + '</div></div>' +
        '<button class="btn btn-sm" id="bh-plus">' + (bh.year + 1) + ' ዓ.ም.</button>' +
      '</div>' +
      '<div class="row mt-8">' +
        '<input class="input" id="bh-inp" type="number" value="' + bh.year + '" style="flex:1">' +
        '<button class="btn btn-primary" id="bh-go">አስላ</button>' +
      '</div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="stat-tile"><div class="stat-lb">ዓመተ ዓለም</div><div class="stat-num">' + bh.ameteAlem + '</div></div>' +
      '<div class="stat-tile"><div class="stat-lb">መስከረም 1</div><div class="stat-num">' + esc(bh.meskerem1Day) + '</div></div>' +
      '<div class="stat-tile"><div class="stat-lb">ወንበር / አበቅቴ</div><div class="stat-num">' + bh.wenber + ' / ' + bh.abekte + '</div></div>' +
      '<div class="stat-tile"><div class="stat-lb">በዓለ መጥቅዕ</div><div class="stat-num" style="font-size:14px">' + esc(bh.metki) + '</div></div>' +
    '</div>' +
    '<div class="card mt-12" style="padding:0;overflow:hidden">' +
      '<table class="bh-table"><thead><tr><th>በዓል / ጾም</th><th>ቀን</th><th>ዕለት</th></tr></thead><tbody>' +
        bh.feasts.map(f => '<tr><td><strong>' + esc(f.name) + '</strong></td><td class="bh-date">' + esc(f.date) + '</td><td class="muted">' + esc(f.note) + '</td></tr>').join('') +
      '</tbody></table>' +
    '</div>';
  openSubpage({ title: 'ባሕረ ሐሳብ', subtitle: bh.year + ' ዓ.ም. • ' + bh.evangelist, bodyHtml });
  $('#bh-minus')?.addEventListener('click', () => openBahireHasabPage(bh.year - 1));
  $('#bh-plus')?.addEventListener('click', () => openBahireHasabPage(bh.year + 1));
  $('#bh-go')?.addEventListener('click', () => openBahireHasabPage(Number($('#bh-inp').value) || bh.year));
}

export async function openSynaxariumPage(month, day) {
  const doy = Math.min(366, Math.max(1, (month - 1) * 30 + day));
  const list = await loadJson('data/synaxarium/' + doy + '.json', []);
  const toolbarHtml =
    '<select class="select" id="syn-m" style="flex:1;padding:6px 8px">' +
      ET_MONTHS.map((m, i) => '<option value="' + (i + 1) + '"' + (i + 1 === month ? ' selected' : '') + '>' + m + '</option>').join('') +
    '</select>' +
    '<select class="select" id="syn-d" style="width:76px;padding:6px 8px">' +
      Array.from({ length: 30 }, (_, i) => '<option value="' + (i + 1) + '"' + (i + 1 === day ? ' selected' : '') + '>' + (i + 1) + '</option>').join('') +
    '</select>' +
    '<button class="btn btn-sm" id="syn-today">ዛሬ</button>';
  const bodyHtml = Array.isArray(list) && list.length
    ? list.map(it =>
        '<div class="card"><span class="tag">' + esc(it.type || (ET_MONTHS[month - 1] + ' ' + day)) + '</span>' +
        '<h3 style="margin:8px 0 10px;font-size:16px">' + esc(it.title || 'ስንክሳር') + '</h3>' +
        '<div class="manuscript">' + String(it.story || '').split(/\n+/).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('') + '</div></div>'
      ).join('')
    : '<div class="card muted">ለዚህ ቀን የስንክሳር ጽሑፍ አልተገኘም።</div>';
  openSubpage({ title: 'ስንክሳር — ' + ET_MONTHS[month - 1] + ' ' + day, subtitle: 'የዓመቱ ' + doy + 'ኛ ቀን • ' + list.length + ' መታሰቢያዎች', bodyHtml, toolbarHtml });
  $('#syn-m')?.addEventListener('change', () => openSynaxariumPage(Number($('#syn-m').value), Number($('#syn-d').value)));
  $('#syn-d')?.addEventListener('change', () => openSynaxariumPage(Number($('#syn-m').value), Number($('#syn-d').value)));
  $('#syn-today')?.addEventListener('click', () => openSynaxariumPage(DAILY_STATE.today.month, DAILY_STATE.today.day));
}

export async function openWudasiePage(dayIdx = 0, langMode = 'both') {
  const data = await loadJson('data/prayers/wudasie_maryam.json', null);
  if (!data?.days?.length) { showToast('ውዳሴ ማርያም አልተገኘም'); return; }
  const idx = Math.max(0, Math.min(dayIdx, data.days.length - 1));
  const d = data.days[idx];
  const toolbarHtml =
    '<select class="select" id="wm-day" style="flex:1;padding:6px 8px;font-size:12.5px">' +
      data.days.map((x, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>የ' + esc(x.amName) + ' (' + esc(x.gzName) + ')</option>').join('') +
    '</select>' +
    '<select class="select" id="wm-lang" style="flex:1;padding:6px 8px;font-size:12.5px">' +
      '<option value="both"' + (langMode === 'both' ? ' selected' : '') + '>ግዕዝ እና አማርኛ</option>' +
      '<option value="am"' + (langMode === 'am' ? ' selected' : '') + '>አማርኛ ብቻ</option>' +
      '<option value="geez"' + (langMode === 'geez' ? ' selected' : '') + '>ግዕዝ ብቻ</option>' +
      '<option value="en"' + (langMode === 'en' ? ' selected' : '') + '>English</option>' +
    '</select>';
  let bodyHtml = '<div class="manuscript">';
  if (langMode === 'both') {
    const len = Math.max((d.geez || []).length, (d.am || []).length);
    bodyHtml += '<h3>' + esc(d.gzTitle || d.amTitle) + '</h3>' +
      Array.from({ length: len }, (_, i) =>
        '<div class="parallel-block">' +
          (d.geez?.[i] ? '<div class="parallel-geez">' + esc(d.geez[i]) + '</div>' : '') +
          (d.am?.[i] ? '<div class="parallel-am">' + esc(d.am[i]) + '</div>' : '') +
        '</div>'
      ).join('');
  } else {
    const arr = d[langMode] || [];
    const t = langMode === 'geez' ? d.gzTitle : (langMode === 'en' ? d.enTitle : d.amTitle);
    bodyHtml += '<h3>' + esc(t) + '</h3>' + arr.map(p => '<p>' + esc(p) + '</p>').join('');
  }
  bodyHtml += '</div>';
  const wlActive = isWakeLockActive();
  const rightHtml = '<button class="icon-btn ' + (wlActive ? 'active' : '') + '" id="wm-wl">' + ICONS.lock + '<span>' + (wlActive ? 'ንቁ' : 'አይጥፋ') + '</span></button>';
  openSubpage({ title: 'ውዳሴ ማርያም — የ' + d.amName, subtitle: 'ዘቅዱስ ኤፍሬም ሶርያዊ', bodyHtml, toolbarHtml, rightHtml });
  $('#wm-day')?.addEventListener('change', (e) => openWudasiePage(Number(e.target.value), $('#wm-lang').value));
  $('#wm-lang')?.addEventListener('change', (e) => openWudasiePage(Number($('#wm-day').value), e.target.value));
  $('#wm-wl')?.addEventListener('click', async () => { await setWakeLock(!isWakeLockActive()); openWudasiePage(idx, langMode); });
}

export function openHabitsPage() {
  const t = DAILY_STATE.today;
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
    '<div class="card">' +
      '<div class="row between"><div><div class="card-title">የዛሬ ሂደት</div><div class="muted">' + esc(t.formatted) + '</div></div>' +
      '<span class="tag">' + count + ' / ' + HABITS.length + ' (' + pct + '%)</span></div>' +
      '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="week-dots">' + historyDots.map(d => '<div class="w-dot ' + (d.hit ? 'hit' : '') + '"><div>' + esc(d.day) + '</div><div>' + d.c + '/5</div></div>').join('') + '</div>' +
      '<div class="muted mt-8">ተከታታይ ቀናት (ቢያንስ 3/5)፦ <strong>' + streak + ' ቀን</strong></div>' +
    '</div>' +
    HABITS.map(h => '<div class="habit-row ' + (done[h.id] ? 'done' : '') + '" data-hp="' + h.id + '"><div class="habit-box">' + (done[h.id] ? ICONS.check : '') + '</div><div>' + h.label + '</div></div>').join('');
  openSubpage({ title: 'ዕለታዊ መንፈሳዊ ሥርዓት', subtitle: 'የጸሎት፣ የንባብና የትጋት ክትትል', bodyHtml });
  $$('[data-hp]').forEach(el => el.addEventListener('click', () => { done[el.dataset.hp] = !done[el.dataset.hp]; setStore(key, done); renderDailyHome(); openHabitsPage(); }));
}

export function openFamilyDiscussionPage(week) {
  const favs = Object.values(getStore('fav_verses', {}));
  const bodyHtml =
    '<div class="card" style="border-left:3px solid var(--crimson)">' +
      '<div class="tag">ሳምንት ' + week.week + ' • የቤተሰብ መገናኛ ዝግጅት</div>' +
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
        '<div class="list-row" data-fd-b="' + d.bookId + '" data-fd-c="' + (d.chapter - 1) + '">' +
          '<div><div class="list-title">' + esc(d.dayName) + ' — ' + esc(d.bookTitle) + ' ምዕራፍ ' + d.chapter + '</div></div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('') +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የያዝካቸው ተወዳጅ ጥቅሶች (' + favs.length + ')</h3></div>' +
      (favs.length
        ? favs.slice(0, 6).map(v => '<div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--border)"><div class="wisdom-ref">' + esc(v.ref) + '</div><div style="font-size:13.5px">«' + esc(v.text) + '»</div></div>').join('')
        : '<div class="muted">በንባብ ላይ የወደድከውን ጥቅስ ስትይዝ እዚህ ለቤተሰብ ውይይትህ ዝግጁ ሆኖ ይቀርባል።</div>') +
    '</div>' +
    '<a class="btn btn-primary" style="width:100%" href="https://t.me/WKUGG_19_Bot?start=family_q" target="_blank" rel="noopener">የከበደኝን ጥያቄ በ@WKUGG_19_Bot ላክ ' + ICONS.external + '</a>';
  openSubpage({ title: 'የቤተሰብ መገናኛ ውይይት', subtitle: week.title, bodyHtml });
  $$('[data-fd-b]').forEach(el => el.addEventListener('click', () => {
    closeSubpage();
    if (DAILY_STATE.onJumpBible) DAILY_STATE.onJumpBible(Number(el.dataset.fdB), Number(el.dataset.fdC));
  }));
}
