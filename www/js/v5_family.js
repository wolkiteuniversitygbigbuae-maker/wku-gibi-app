/* WKU_HUB_LIVE_URL_MIGRATION */
(function () {
  try {
    ['wku_fam_hub_url', 'wku_fam_hub_override_url'].forEach(function (k) {
      var v = localStorage.getItem(k);
      if (v && /127\.0\.0\.1:4180|localhost:4180/i.test(v)) {
        localStorage.setItem(k, v.replace(/https?:\/\/(127\.0\.0\.1|localhost):4180/gi, 'https://wku-beteseb-hub.wkugbigubae.workers.dev'));
      }
    });
  } catch (e) {}
})();
import { ICONS } from './v5_icons.js';
import { $, $$, esc, loadJson, getStore, setStore, showToast, pushSubpage, renderSubpageView, openSheet, closeSheet } from './v5_core.js';

const PORTAL_URL = 'https://wolkiteuniversitygbigbuae-maker.github.io/wkugg-portal/';
const FAMILY_HUB_URL = getStore('wku_fam_hub_url', 'https://wku-beteseb-hub.wkugbigubae.workers.dev');

const ETH_MONTHS = ['መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት', 'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ'];
const ETH_DAYS = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];
const DAY_PICKER = [
  [1, 'ሰኞ'], [2, 'ማክሰኞ'], [3, 'ረቡዕ'], [4, 'ሐሙስ'], [5, 'ዓርብ'], [6, 'ቅዳሜ'], [0, 'እሑድ']
];
const ANCHOR_TAHSAS_1_UTC = Date.UTC(2026, 11, 10); // ሐሙስ ታኅሣሥ 1 ቀን 2019

const FSTATE = {
  loaded: false,
  data: null,
  schedule: null,
  tab: 'weekly', // 'weekly' | 'about' | 'my' | 'articles' | 'safety'
  selWeekIdx: -1,
  selMonthFilter: 'ሁሉም',
  notifCheckHandle: null
};

function getLocalTodayUtc() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

function todayIso() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function utcToEth(utcMs) {
  const diffDays = Math.round((utcMs - ANCHOR_TAHSAS_1_UTC) / 86400000);
  const mOff = Math.floor(diffDays / 30);
  const ethDay = ((diffDays % 30) + 30) % 30 + 1;
  const ethMonth = ETH_MONTHS[3 + mOff] || 'ታኅሣሥ';
  const jsDay = new Date(utcMs).getUTCDay();
  const weekday = ETH_DAYS[jsDay];
  return {
    jsDay,
    weekday,
    ethMonth,
    ethDay,
    shortLabel: ethMonth + ' ' + ethDay,
    fullLabel: weekday + ' ' + ethMonth + ' ' + ethDay + ' ቀን 2019'
  };
}

function getTodayEthInfo() {
  return utcToEth(getLocalTodayUtc());
}

function getFamilyCard() {
  const def = {
    priest: '',
    famCode: '',
    father: '',
    mother: '',
    meetingDay: null, // null = not set yet (syncs from Family Hub or chosen by student); 0=Sun..6=Sat
    meetingTime: '',
    place: '',
    tgLink: '',
    myRole: '',
    syncedFromHub: false
  };
  const saved = getStore('wku_my_family_card', def);
  return { ...def, ...saved };
}

function getWeekMeetingInfo(week, card) {
  const p = (week.startDate || '').split('-').map(Number);
  if (p.length !== 3) return { hasDay: false, label: 'እንደ ቤተሰብህ መርሐ ግብር (ከቤተሰብ Hub)', diffDays: null };
  const monUtc = Date.UTC(p[0], p[1] - 1, p[2]);
  const sunUtc = monUtc + 6 * 86400000;
  const spanLabel = utcToEth(monUtc).shortLabel + ' – ' + utcToEth(sunUtc).shortLabel + ' ቀን 2019';

  if (card.meetingDay === null || card.meetingDay === undefined || card.meetingDay === '') {
    return { hasDay: false, spanLabel, label: 'እንደ ቤተሰብህ መርሐ ግብር (ከቤተሰብ Hub)', diffDays: null };
  }

  const dNum = Number(card.meetingDay);
  const offsetFromMon = dNum === 0 ? 6 : (dNum - 1);
  const meetUtc = monUtc + offsetFromMon * 86400000;
  const meetEth = utcToEth(meetUtc);
  const diffDays = Math.round((meetUtc - getLocalTodayUtc()) / 86400000);
  const timePart = card.meetingTime ? (' • ' + card.meetingTime) : '';
  return {
    hasDay: true,
    spanLabel,
    meetUtc,
    meetEth,
    label: meetEth.fullLabel + timePart,
    diffDays
  };
}

function formatCountdown(diffDays) {
  if (diffDays === null) return '';
  if (diffDays === 0) return 'መገናኛ ዛሬ ነው!';
  if (diffDays === 1) return 'መገናኛ ነገ ነው!';
  if (diffDays > 1) return 'ለመገናኛ ' + diffDays + ' ቀን ቀረው';
  return 'የሳምንቱ መገናኛ አልፏል';
}

function getEffectiveWeeks() {
  const base = FSTATE.schedule?.weeks || [];
  const remoteOv = getStore('wku_fam_hub_overrides', {});
  return base.map(w => {
    const patch = remoteOv[w.weekId];
    if (!patch) return w;
    return {
      ...w,
      isAssembly: patch.isAssembly !== undefined ? patch.isAssembly : w.isAssembly,
      isExamWeek: patch.isExamWeek !== undefined ? patch.isExamWeek : w.isExamWeek,
      bible10Min: patch.bible10Min ? { ...w.bible10Min, ...patch.bible10Min } : w.bible10Min,
      discussion25Min: patch.discussion25Min ? { ...w.discussion25Min, ...patch.discussion25Min } : w.discussion25Min
    };
  });
}

function findCurrentWeekIndex(weeks) {
  if (!weeks.length) return 0;
  const t = todayIso();
  const exact = weeks.findIndex(w => t >= w.startDate && t <= w.endDate);
  if (exact !== -1) return exact;
  const nextUp = weeks.findIndex(w => w.endDate >= t);
  return nextUp !== -1 ? nextUp : weeks.length - 1;
}

function getTodayChapterText(week) {
  const eth = getTodayEthInfo();
  const list = week?.bible10Min?.dailyChapters || [];
  if (eth.jsDay >= 1 && eth.jsDay <= 6 && list[eth.jsDay - 1]) {
    return list[eth.jsDay - 1];
  }
  return week?.bible10Min?.readingRange || 'የዕለቱ የመጽሐፍ ቅዱስ ንባብ';
}

// =========================================================================
// OUTSIDE-THE-APP REMINDER ENGINE (Uses each family's own meeting day!)
// =========================================================================
function getReminderPrefs() {
  return getStore('wku_daily_reminder_prefs', { enabled: false, time: '06:30', lastFiredDate: '' });
}

async function fireOutsideNotification(title, body) {
  const capLocal = window.Capacitor?.Plugins?.LocalNotifications;
  if (capLocal) {
    try {
      await capLocal.schedule({
        notifications: [{
          id: Math.floor(Date.now() % 100000),
          title,
          body,
          schedule: { at: new Date(Date.now() + 1200) }
        }]
      });
      return true;
    } catch {}
  }

  if (!('Notification' in window)) return false;
  if (Notification.permission !== 'granted') {
    const res = await Notification.requestPermission();
    if (res !== 'granted') return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: 'icons/icon-192.png',
          badge: 'icons/icon-192.png',
          tag: 'wku-daily-reading',
          renotify: true
        });
        return true;
      }
    }
  } catch {}

  try {
    const n = new Notification(title, { body, icon: 'icons/icon-192.png', tag: 'wku-daily-reading' });
    n.onclick = () => { window.focus(); n.close(); };
    return true;
  } catch {
    return false;
  }
}

async function scheduleDailyOutsideReminder(prefs, week) {
  const [hh, mm] = (prefs.time || '06:30').split(':').map(Number);
  const todayCh = getTodayChapterText(week);
  const card = getFamilyCard();

  const capLocal = window.Capacitor?.Plugins?.LocalNotifications;
  if (capLocal) {
    try {
      const perm = await capLocal.requestPermissions();
      if (perm?.display === 'granted') {
        await capLocal.cancel({ notifications: [{ id: 201901 }, { id: 201902 }] }).catch(() => {});
        if (prefs.enabled) {
          const notifs = [{
            id: 201901,
            title: 'የዕለቱ ንባብ ማስታወሻ — WKU ግቢ ጉባኤ',
            body: 'የዛሬውን ዕለታዊ ንባብ (' + todayCh + ') ለማንበብ አፑን ክፈት!',
            schedule: { on: { hour: hh, minute: mm }, repeats: true, allowWhileIdle: true }
          }];
          // Only schedule family meeting day alarm if this family has set/synced a specific weekday
          if (card.meetingDay !== null && card.meetingDay !== undefined && card.meetingDay !== '') {
            const capWeekday = Number(card.meetingDay) + 1; // Capacitor: 1=Sun .. 7=Sat
            notifs.push({
              id: 201902,
              title: 'የቤተሰብህ ሳምንታዊ መገናኛ — ' + ETH_DAYS[Number(card.meetingDay)],
              body: 'ዛሬ የቤተሰብህ መገናኛ ቀን ነው' + (card.meetingTime ? (' (' + card.meetingTime + ')') : '') + ' — ዝግጅትህን ለማየት አፑን ክፈት!',
              schedule: { on: { weekday: capWeekday, hour: 8, minute: 0 }, repeats: true, allowWhileIdle: true }
            });
          }
          await capLocal.schedule({ notifications: notifs });
        }
        return true;
      }
    } catch {}
  }

  if (prefs.enabled && 'Notification' in window) {
    if (Notification.permission === 'default') {
      const p = await Notification.requestPermission();
      if (p !== 'granted') return false;
    } else if (Notification.permission === 'denied') {
      return false;
    }
  }
  startBackgroundReminderLoop();
    startPassiveReadingAutoTracker();
  return true;
}

function startBackgroundReminderLoop() {
  if (FSTATE.notifCheckHandle) return;
  FSTATE.notifCheckHandle = setInterval(() => {
    const prefs = getReminderPrefs();
    if (!prefs.enabled) return;
    const now = new Date();
    const curHHMM = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const tIso = todayIso();
    if (curHHMM >= prefs.time && prefs.lastFiredDate !== tIso) {
      const weeks = getEffectiveWeeks();
      const curWk = weeks[findCurrentWeekIndex(weeks)];
      const ch = getTodayChapterText(curWk);
      prefs.lastFiredDate = tIso;
      setStore('wku_daily_reminder_prefs', prefs);
      fireOutsideNotification(
        'የዛሬው ዕለታዊ ንባብ — WKU ግቢ ጉባኤ',
        'ዛሬ (' + getTodayEthInfo().fullLabel + ')፦ ' + ch + ' • ለማንበብ አፑን ክፈት!'
      );
    }
  }, 30000);
}

function downloadOfflineCalendarAlarm(timeStr, week) {
  const [hh, mm] = (timeStr || '06:30').split(':').map(n => String(Number(n) || 0).padStart(2, '0'));
  const startStamp = todayIso().replace(/-/g, '') + 'T' + hh + mm + '00';
  const endHour = String((Number(hh) + 1) % 24).padStart(2, '0');
  const endStamp = todayIso().replace(/-/g, '') + 'T' + endHour + mm + '00';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WKU Gibi Gubae//Daily Reading Reminder//AM',
    'BEGIN:VEVENT',
    'UID:wku-daily-reading-2019@wkugg',
    'DTSTART:' + startStamp,
    'DTEND:' + endStamp,
    'RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR,SA',
    'SUMMARY:WKU ግቢ ጉባኤ — የዕለቱ መጽሐፍ ቅዱስ ንባብ (አፑን ክፈት)',
    'DESCRIPTION:የሳምንቱ ንባብ (' + (week?.bible10Min?.readingRange || 'የማቴዎስ ወንጌል') + ') — የዛሬውን ምዕራፍ ለማንበብ አፑን ክፈት።',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:የዛሬውን ዕለታዊ ንባብ ለማንበብ WKU ግቢ ጉባኤ አፕን ክፈት!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'WKU_Daily_Bible_Reminder.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function openReminderSheet(week, rerenderFn) {
  const prefs = getReminderPrefs();
  const todayCh = getTodayChapterText(week);
  const presets = [
    ['06:00', 'ጠዋት 12:00 (06:00)'],
    ['06:30', 'ጠዋት 12:30 (06:30)'],
    ['12:30', 'ቀን 6:30 (12:30)'],
    ['20:00', 'ማታ 2:00 (20:00)']
  ];
  let selTime = prefs.time || '06:30';

  openSheet('ከአፑ ውጪ የሚታይ የዕለቱ ንባብ ማስታወሻ',
    '<div class="tier-card" style="background:var(--surface-2);margin-bottom:10px">' +
      '<div style="font-size:12px;font-weight:700;color:var(--brand)">አፑን ሳትከፍት ከላይ (Notification Bar) ላይ ያስታውስሃል</div>' +
      '<div class="muted" style="font-size:12px;margin-top:3px">ዛሬ፦ <strong>' + esc(todayCh) + '</strong> — በመረጥከው ሰዓት አፑን እንድትከፍት ያስታውስሃል።</div>' +
    '</div>' +
    '<div style="font-weight:700;font-size:12.5px;margin-bottom:6px">የማስታወሻ ሰዓት ምረጥ፦</div>' +
    '<div class="grid-2" style="gap:6px;margin-bottom:10px">' +
      presets.map(([val, lbl]) => '<button class="pill ' + (selTime === val ? 'active' : '') + '" data-rtime="' + val + '" type="button">' + lbl + '</button>').join('') +
    '</div>' +
    '<input class="input" id="rem-custom-time" type="time" value="' + esc(selTime) + '" style="margin-bottom:10px">' +
    '<div class="grid-2" style="margin-bottom:8px">' +
      '<button class="btn btn-primary btn-sm" id="rem-enable">' + ICONS.bell + ' ' + (prefs.enabled ? 'ሰዓቱን አዘምን' : 'ማስታወሻ አብራ') + '</button>' +
      '<button class="btn btn-sm" id="rem-test">አሁን ውጪ ሞክር</button>' +
    '</div>' +
    '<div class="grid-2">' +
      '<button class="btn btn-sm" id="rem-ics">' + ICONS.calendar + ' ወደ ስልክ ካሌንደር (.ics)</button>' +
      (prefs.enabled
        ? '<button class="btn btn-sm" id="rem-off">ማስታወሻ አጥፋ</button>'
        : '<a class="btn btn-sm" href="https://t.me/WKUGG_19_Bot?start=daily_remind" target="_blank" rel="noopener">በTelegram አስታውሰኝ ' + ICONS.external + '</a>') +
    '</div>'
  );

  $$('[data-rtime]').forEach(b => b.addEventListener('click', () => {
    selTime = b.dataset.rtime;
    $('#rem-custom-time').value = selTime;
    $$('[data-rtime]').forEach(x => x.classList.toggle('active', x === b));
  }));

  $('#rem-enable')?.addEventListener('click', async () => {
    const tVal = $('#rem-custom-time')?.value || selTime || '06:30';
    const next = { ...prefs, enabled: true, time: tVal };
    const ok = await scheduleDailyOutsideReminder(next, week);
    if (!ok) {
      showToast('የNotification ፈቃድ ተከልክሏል — ከብራውዘር ፈቃድ ስጥ ወይም .ics ተጠቀም');
      return;
    }
    setStore('wku_daily_reminder_prefs', next);
    closeSheet();
    showToast('የዕለቱ ንባብ ውጪ ማስታወሻ በ ' + tVal + ' ተቀናብሯል!');
    fireOutsideNotification('የዕለቱ ንባብ ማስታወሻ ተጀምሯል', 'በየቀኑ ' + tVal + ' ላይ «' + todayCh + '»ን እንድታነብ አስታውስሃለሁ!');
    rerenderFn();
  });

  $('#rem-test')?.addEventListener('click', async () => {
    const ok = await fireOutsideNotification(
      'የዛሬው ዕለታዊ ንባብ — WKU ግቢ ጉባኤ',
      'ዛሬ (' + getTodayEthInfo().fullLabel + ')፦ ' + todayCh + ' • ለማንበብ አፑን ክፈት!'
    );
    showToast(ok ? 'ማስታወሻው ከአፑ ውጪ (Notification Bar) ተልኳል!' : 'የNotification ፈቃድ አልተሰጠም');
  });

  $('#rem-ics')?.addEventListener('click', () => {
    downloadOfflineCalendarAlarm($('#rem-custom-time')?.value || selTime, week);
    showToast('የስልክ ካሌንደር ማስታወሻ (.ics) ወርዷል — ክፈተውና Save አድርግ');
  });

  $('#rem-off')?.addEventListener('click', async () => {
    const next = { ...prefs, enabled: false };
    setStore('wku_daily_reminder_prefs', next);
    await scheduleDailyOutsideReminder(next, week);
    closeSheet();
    showToast('ማስታወሻው ጠፍቷል');
    rerenderFn();
  });
}

// =========================================================================
// FAMILY SCHEDULE & CARD EDITOR (EACH FAMILY HAS ITS OWN DAY/TIME FROM HUB)
// =========================================================================

function getMyDailyProgress() {
  return getStore('wku_my_daily_progress', {
    portalId: (getLoggedStudent()?.portalId || ''),
    readDates: [],
    lastReadTitle: '',
    trackType: 'SKILL',
    currentCourse: '',
    startFrom: '',
    dailyAnchor: 'ከጠዋት ጸሎት በኋላ • 20 ደቂቃ',
    milestones: [],
    milestoneIdx: 0,
    focusLockUntil: '',
    parkingLot: [],
    courseProgressPct: 0,
    streakDays: 0,
    lastCheckinDate: '',
    prayerDays: 0,
    booksTouched: [],
    shareWithLeader: true,
    synced: false
  });
}

function computeStreakDays(datesArr) {
  const uniq = Array.from(new Set(datesArr || [])).sort();
  if (!uniq.length) return 0;
  let streak = 1;
  for (let i = uniq.length - 1; i > 0; i--) {
    const a = new Date(uniq[i] + 'T00:00:00');
    const b = new Date(uniq[i - 1] + 'T00:00:00');
    const diff = Math.round((a - b) / 86400000);
    if (diff <= 2) streak++;
    else break;
  }
  return streak;
}

function daysUntilIsoDate(iso) {
  if (!iso) return 0;
  const p = String(iso).slice(0, 10).split('-').map(Number);
  if (p.length !== 3) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((new Date(p[0], p[1] - 1, p[2]) - today) / 86400000);
}

function recordPersonalReadingAuto(title, isBookOrCourse = false, extra = {}) {
  const cleanTitle = String(title || '').trim().slice(0, 80);
  const cur = getMyDailyProgress();
  const todayKey = new Date().toISOString().slice(0, 10);
  const dates = new Set(cur.readDates || []);
  dates.add(todayKey);
  const recentDates = Array.from(dates).sort().slice(-30);

  const books = new Set(cur.booksTouched || []);
  let course = extra.currentCourse !== undefined ? extra.currentCourse : (cur.currentCourse || '');
  let pct = Number(cur.courseProgressPct || 0);
  if (isBookOrCourse && cleanTitle) {
    books.add(cleanTitle);
    // Respect Focus Lock: passive browsing never overwrites the student's locked 1 skill!
    const locked = daysUntilIsoDate(cur.focusLockUntil) > 0 && Boolean(cur.currentCourse);
    if (!locked || extra.explicitChoice) {
      course = cleanTitle;
    }
    pct = Math.min(100, Math.max(10, pct + Number(extra.pctStep ?? 10)));
  } else if (extra.pctStep) {
    pct = Math.min(100, pct + Number(extra.pctStep));
  }

  const finalPct = extra.courseProgressPct !== undefined ? Number(extra.courseProgressPct) : pct;
  const milestones = extra.milestones !== undefined ? extra.milestones : (cur.milestones || []);
  const mIdx = extra.milestoneIdx !== undefined
    ? Number(extra.milestoneIdx)
    : (finalPct >= 100 ? 4 : (finalPct >= 75 ? 3 : (finalPct >= 50 ? 2 : (finalPct >= 25 ? 1 : 0))));

  const next = {
    ...cur,
    readDates: recentDates,
    lastReadTitle: cleanTitle || cur.lastReadTitle || course,
    trackType: extra.trackType !== undefined ? extra.trackType : (cur.trackType || 'SKILL'),
    currentCourse: course,
    startFrom: extra.startFrom !== undefined ? extra.startFrom : (cur.startFrom || ''),
    dailyAnchor: extra.dailyAnchor !== undefined ? extra.dailyAnchor : (cur.dailyAnchor || 'ከጠዋት ጸሎት በኋላ • 20 ደቂቃ'),
    milestones,
    milestoneIdx: mIdx,
    focusLockUntil: extra.focusLockUntil !== undefined ? extra.focusLockUntil : (cur.focusLockUntil || ''),
    parkingLot: extra.parkingLot !== undefined ? extra.parkingLot : (cur.parkingLot || []),
    courseProgressPct: finalPct,
    streakDays: computeStreakDays(recentDates),
    lastCheckinDate: todayKey,
    booksTouched: Array.from(books).slice(-12),
    synced: false
  };
  setStore('wku_my_daily_progress', next);

  const now = Date.now();
  if (next.shareWithLeader !== false && (extra.forceSync || !window.__wkuLastProgPush || now - window.__wkuLastProgPush > 45000)) {
    window.__wkuLastProgPush = now;
    pushProgressToFamilyHub(null, true);
  }
  return next;
}

function startPassiveReadingAutoTracker() {
  if (window.__wkuAutoTrackStarted) return;
  window.__wkuAutoTrackStarted = true;

  let dwellTimer = null;
  const scanActiveReading = () => {
    clearTimeout(dwellTimer);
    dwellTimer = setTimeout(() => {
      const activeNav = document.querySelector('.nav-item.active, .sb-item.active, [aria-current="page"]');
      const navTxt = (activeNav?.textContent || '').trim();
      const heading = document.querySelector('main h1, main h2, .reader-title, .book-title, .chapter-title');
      const hTxt = (heading?.textContent || '').trim();
      if (!hTxt || hTxt.length < 3) return;
      const isBible = navTxt.includes('መጽሐፍ ቅዱስ') || hTxt.includes('ወንጌል') || hTxt.includes('መዝሙር') || hTxt.includes('ኦሪት') || hTxt.includes('ምዕራፍ');
      const isBook = navTxt.includes('ቤተ መጻሕፍት') || navTxt.includes('አካዳሚክ') || navTxt.includes('ኮርስ');
      if (isBible) recordPersonalReadingAuto(hTxt, false);
      else if (isBook) recordPersonalReadingAuto(hTxt, true, { pctStep: 5 });
    }, 20000);
  };

  document.addEventListener('click', (e) => {
    const btn = e.target?.closest('button, a');
    const txt = (btn?.textContent || '').trim();
    if (!txt) return;
    if (txt.includes('ዛሬን አጥና') || txt.includes('ማቴ.') || txt.includes('ማር.') || txt.includes('ሉቃ.') || txt.includes('ዮሐ.')) {
      recordPersonalReadingAuto(txt.replace(/•\s*ዛሬ/, '').trim(), false);
    } else {
      scanActiveReading();
    }
  }, { passive: true });
}

async function pushProgressToFamilyHub(wk, silent = true) {
  const _linkedStu = getLoggedStudent();
  if (!_linkedStu && !String(getMyDailyProgress().portalId || '').trim()) return;
  const prog = getMyDailyProgress();
  const card = getFamilyCard();
  const sc = FSTATE.schedule;
  const syncUrl = getStore('wku_fam_hub_override_url', sc?.remoteOverrideUrl || 'https://wku-beteseb-hub.wkugbigubae.workers.dev/api/public/sync');
  const postUrl = syncUrl.replace(/\/api\/public\/sync.*$/, '/api/public/student-progress');
  const todayKey = new Date().toISOString().slice(0, 10);
  const mList = prog.milestones || [];
  const mIdx = Math.max(0, Math.min(4, Number(prog.milestoneIdx || 0)));
  const mLabel = mIdx >= 4 ? '✓ 4ቱም ምዕራፎች ተጠናቀዋል!' : (mList[mIdx] || ('ምዕራፍ ' + (mIdx + 1) + ' / 4'));

  const payload = {
    portalId: String(getLoggedStudent()?.portalId || prog.portalId || '').trim().toUpperCase(),
    familyCode: String(getLoggedStudent()?.familyCode || card.famCode || 'FAM-01').trim().toUpperCase(),
    weekId: wk?.weekId || '2019-W01',
    todayReadDone: (prog.readDates || []).includes(todayKey),
    todayReadLabel: prog.lastReadTitle || '',
    weeklyReadDays: Math.min(6, (prog.readDates || []).slice(-6).length),
    trackType: prog.trackType || 'SKILL',
    currentCourse: prog.currentCourse || '',
    startFrom: prog.startFrom || '',
    dailyAnchor: prog.dailyAnchor || '',
    focusLockUntil: prog.focusLockUntil || '',
    milestoneIdx: mIdx,
    milestoneLabel: mLabel,
    courseProgressPct: Number(prog.courseProgressPct || 0),
    streakDays: Number(prog.streakDays || computeStreakDays(prog.readDates)),
    lastCheckinDate: prog.lastCheckinDate || todayKey,
    prayerDays: Number(prog.prayerDays || 0),
    note: '',
    shareWithLeader: prog.shareWithLeader !== false
  };

  if (!navigator.onLine) return false;
  try {
    const r = await fetch(postUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) return false;
    setStore('wku_my_daily_progress', { ...prog, synced: true });
    if (!silent) showToast(prog.shareWithLeader ? 'ለቤተሰብ ማበረታቻ ተጋርቷል' : 'ለግልህ/ሽ ብቻ ተዘጋጅቷል');
    return true;
  } catch {
    return false;
  }
}

export async function syncFromFamilyHub(silent = true) {
  const sc = FSTATE.schedule;
  const hubBase = getStore('wku_fam_hub_override_url', sc?.remoteOverrideUrl || 'https://wku-beteseb-hub.wkugbigubae.workers.dev/api/public/sync');
  if (!hubBase || !navigator.onLine) return false;
  const cur = getFamilyCard();
  const famCode = (cur.famCode || 'FAM-01').trim().toUpperCase();
  const url = hubBase + (hubBase.includes('?') ? '&' : '?') + 'fam=' + encodeURIComponent(famCode);
  try {
    const r = await fetch(url);
    if (!r.ok) return false;
    const payload = await r.json();
    if (!payload || typeof payload !== 'object') return false;
    if (payload.weeks) setStore('wku_fam_hub_overrides', payload.weeks);
    if (payload.familySchedule) {
      const fsData = payload.familySchedule;
      setStore('wku_my_family_card', {
        ...cur,
        famCode: fsData.code || famCode,
        priest: fsData.priestName || cur.priest,
        meetingDay: fsData.meetingDay !== undefined ? fsData.meetingDay : cur.meetingDay,
        meetingTime: fsData.meetingTime || cur.meetingTime,
        place: fsData.place || cur.place,
        oneWeekOverrideNote: fsData.oneWeekOverrideNote || '',
        syncedFromHub: true,
        lastSyncAt: new Date().toISOString()
      });
    }
    if (!silent) showToast('ከቤተሰብ Hub ተዘምኗል (' + famCode + ')');
    return true;
  } catch {
    if (!silent) showToast('ከቤተሰብ Hub ጋር መገናኘት አልተቻለም (Offline ሁኔታ)');
    return false;
  }
}

export async function ensureFamilyData() {
  if (!FSTATE.loaded) {
    FSTATE.loaded = true;
    const [fd, sc] = await Promise.all([
      loadJson('data/fellowship/family_fellowship.json', null),
      loadJson('data/fellowship/family_schedule.json', null)
    ]);
    FSTATE.data = fd;
    FSTATE.schedule = sc;
    startBackgroundReminderLoop();
    await syncFromFamilyHub(true);
  }
  return FSTATE.data;
}

// =========================================================================
// PREMIUM WEEKLY VIEW (DYNAMIC PER-FAMILY MEETING DAY FROM HUB)
// =========================================================================
function renderScheduledWeeklyView(wrap, fd, rerenderFn) {
  const weeks = getEffectiveWeeks();
  if (!weeks.length) {
    wrap.innerHTML = '<div class="card"><div class="muted">የሳምንታዊ መርሐ ግብር ዳታ አልተገኘም።</div></div>';
    return;
  }
  const curIdx = findCurrentWeekIndex(weeks);
  if (FSTATE.selWeekIdx < 0 || FSTATE.selWeekIdx >= weeks.length) FSTATE.selWeekIdx = curIdx;
  const wk = weeks[FSTATE.selWeekIdx];
  const isThisWeek = FSTATE.selWeekIdx === curIdx;
  const bs = wk.bible10Min;
  const ds = wk.discussion25Min;
  const ethNow = getTodayEthInfo();
  const card = getFamilyCard();
  const meet = getWeekMeetingInfo(wk, card);
  const remPrefs = getReminderPrefs();
  const todayChapter = getTodayChapterText(wk);

  const months = ['ሁሉም', ...new Set(weeks.map(w => w.ethMonth))];
  const filteredWeeks = FSTATE.selMonthFilter === 'ሁሉም'
    ? weeks
    : weeks.filter(w => w.ethMonth === FSTATE.selMonthFilter);

  const topRightChip = meet.hasDay
    ? esc(formatCountdown(meet.diffDays))
    : ('ሳምንት ' + wk.seq + ' / ' + weeks.length);

  const discussionCardHtml = wk.isExamWeek && !wk.isAssembly
    ? ('<div class="card card-elev" style="border-left:4px solid var(--gold)">' +
        '<div class="row between"><span class="tag gold">የፈተና ሳምንት • 20 ደቂቃ ብቻ</span><span class="muted" style="font-size:11.5px">' + esc(meet.spanLabel) + '</span></div>' +
        '<h3 style="margin:8px 0 4px">አጭር የፈተና ማበረታቻ እና ጸሎት (ረዥም ውይይት የለም)</h3>' +
        '<div class="qna-point mt-8"><strong>1. (3 ደቂቃ)</strong> ለፈተና ጥበብና ሰላም አጭር ጸሎት።</div>' +
        '<div class="qna-point"><strong>2. (12 ደቂቃ)</strong> ፈጣን ደህንነት መጠያየቅና ኖት መቀባበል።</div>' +
        '<div class="qna-point"><strong>3. (5 ደቂቃ)</strong> በ20ኛው ደቂቃ በጸሎት መለያየት።</div>' +
      '</div>')
    : ('<div class="card card-elev" style="border-left:4px solid ' + (wk.isAssembly ? 'var(--gold)' : 'var(--brand)') + '">' +
        '<div class="row between" style="gap:6px;flex-wrap:wrap">' +
          '<span class="tag ' + (wk.isAssembly ? 'gold' : '') + '">' + esc(ds.badge) + '</span>' +
          '<span class="tag gold">' + (wk.isAssembly ? 'ጠቅላላ ጉባኤ' : '25 ደቂቃ ውይይት') + '</span>' +
        '</div>' +
        '<h3 style="margin:9px 0 4px">' + esc(ds.title) + '</h3>' +
        '<div class="muted" style="font-size:12.5px;margin-bottom:10px"><strong>ዓላማ፦</strong> ' + esc(ds.goal) + '</div>' +
        '<div class="tier-card" style="background:var(--surface-2);margin-bottom:10px">' +
          '<div style="font-size:11.5px;font-weight:700;color:var(--brand);margin-bottom:3px">የውይይቱ መነሻ ቃል</div>' +
          '<div style="font-size:13px;line-height:1.72">' + esc(ds.starter) + '</div>' +
        '</div>' +
        '<div style="font-weight:700;font-size:13px;color:var(--brand);margin-bottom:6px">' +
          (wk.isAssembly ? 'የ4ኛው ሳምንት ዋና ተግባራት፦' : 'የ25 ደቂቃው ውይይት 3 አሳታፊ ጥያቄዎች፦') +
        '</div>' +
        (ds.questions || []).map((q, idx) =>
          '<div class="qna-point" style="font-size:13px;line-height:1.68"><strong>' + (idx + 1) + '.</strong> ' + esc(q) + '</div>'
        ).join('') +
        '<div class="tier-card t2 mt-8" style="margin-bottom:0">' +
          '<div style="font-size:12px;font-weight:700;color:var(--brand)">የሳምንቱ ተግባራዊ ማስታወሻ</div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:2px">' + esc(ds.actionNote) + '</div>' +
        '</div>' +
      '</div>');

  wrap.innerHTML =
    '<div class="fam-hero-card">' +
      '<div class="fam-hero-top">' +
        '<span class="fam-hero-chip">ዛሬ፦ ' + esc(ethNow.fullLabel) + '</span>' +
        '<span class="fam-hero-chip gold">' + topRightChip + '</span>' +
      '</div>' +
      '<div class="fam-hero-title">' + (isThisWeek ? 'የዚህ ሳምንት የቤተሰብ መርሐ ግብር' : 'ሳምንት ' + wk.seq + ' — ' + esc(wk.ethMonth)) + '</div>' +
      '<div class="fam-hero-sub">' +
        ICONS.calendar +
        (meet.hasDay
          ? ('<span>የቤተሰብህ መገናኛ፦ <strong>' + esc(meet.label) + '</strong>' + (card.place ? (' • ' + esc(card.place)) : '') + (card.oneWeekOverrideNote ? ('<br><span style="color:#FCE9A8">ማሳሰቢያ፦ ' + esc(card.oneWeekOverrideNote) + '</span>') : '') + '</span>')
          : ('<span>መገናኛ፦ <strong>እንደ ቤተሰብህ መርሐ ግብር (ከቤተሰብ Hub)</strong> • ሳምንቱ፦ ' + esc(meet.spanLabel) + '</span>')) +
      '</div>' +
      '<div class="fam-nav-strip">' +
        '<button class="fam-nav-btn" id="fs-prev" ' + (FSTATE.selWeekIdx <= 0 ? 'disabled' : '') + '>‹ ቀዳሚ</button>' +
        '<button class="fam-nav-mid" id="fs-mid-action" style="display:inline-flex;align-items:center;justify-content:center;gap:5px">' +
          (isThisWeek ? ('ቤተሰብ Hub ክፈት ' + ICONS.external) : 'ወደ ዛሬ ሳምንት ተመለስ') +
        '</button>' +
        '<button class="fam-nav-btn" id="fs-next" ' + (FSTATE.selWeekIdx >= weeks.length - 1 ? 'disabled' : '') + '>ቀጣይ ›</button>' +
      '</div>' +
    '</div>' +

    '<div class="fam-remind-bar">' +
      '<div style="min-width:0;flex:1">' +
        '<div class="row" style="gap:6px;flex-wrap:wrap">' +
          '<span style="font-weight:700;font-size:13px;color:var(--brand)">' + ICONS.bell + ' ከአፑ ውጪ የዕለቱ ንባብ ማስታወሻ</span>' +
          '<span class="tag ' + (remPrefs.enabled ? '' : 'gold') + '">' + (remPrefs.enabled ? 'በርቷል' : 'አልበራም') + '</span>' +
        '</div>' +
        '<div class="muted" style="font-size:12px;margin-top:2px">' +
          (isThisWeek && ethNow.jsDay >= 1 && ethNow.jsDay <= 6
            ? 'የዛሬው ንባብ፦ <strong>' + esc(todayChapter) + '</strong> — አፑን እንድትከፍት ከውጪ ያስታውስሃል።'
            : 'በየቀኑ አፑን እንድትከፍትና የዕለቱን ንባብ እንዳትረሳ ከስልክህ ውጪ (Notification) ያስታውስሃል።') +
        '</div>' +
      '</div>' +
      '<button class="btn btn-primary btn-sm" id="fs-open-remind">' + ICONS.bell + ' ' + (remPrefs.enabled ? esc(remPrefs.time) : 'አብራ') + '</button>' +
    '</div>' +

    '<div class="bible-box">' +
      '<div class="row between" style="margin-bottom:6px;gap:6px;flex-wrap:wrap">' +
        '<span class="tag">' + ICONS.bookOpen + ' የ10 ደቂቃ የጋራ መጽሐፍ ቅዱስ ጥናት</span>' +
        '<span class="tag gold">ከሳምንቱ ዕለታዊ ንባብ</span>' +
      '</div>' +
      '<div style="font-weight:700;font-size:14.5px;color:var(--brand)">' + esc(bs.readingRange) + '</div>' +
      '<div class="row mt-8" style="gap:5px;flex-wrap:wrap">' +
        (bs.dailyChapters || []).map((ch, idx) => {
          const isTodayChap = isThisWeek && ethNow.jsDay >= 1 && ethNow.jsDay <= 6 && (ethNow.jsDay - 1 === idx);
          return '<span class="fam-chap-pill ' + (isTodayChap ? 'today' : '') + '">' + esc(ch) + (isTodayChap ? ' • ዛሬ' : '') + '</span>';
        }).join('') +
      '</div>' +
      '<div style="font-size:13px;line-height:1.7;margin:9px 0 6px;font-style:italic">' + esc(bs.focusVerse) + '</div>' +
      '<div style="font-size:12.5px;line-height:1.6"><strong>የ10 ደቂቃ ማሰላሰያ ጥያቄ፦</strong> ' + esc(bs.question) + '</div>' +
    '</div>' +

    discussionCardHtml +

    /* WKU_PUBLIC_ATTENDANCE_CODE_UI */
    '<div class="card mt-12" id="fs-code-att-box">' +
      '<div class="row between" style="gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
        '<div>' +
          '<div style="font-weight:700;font-size:13.5px;color:var(--brand)">የአቴንዳንስ ኮድ ማስገቢያ (6 አሃዝ)</div>' +
          '<div class="muted" style="font-size:12px">ወላጅ ወይም መሪ የሰጠውን 6-አሃዝ ኮድ አስገብተው የሳምንቱን አቴንዳንስ ያስመዝግቡ</div>' +
        '</div>' +
        '<span class="tag">' + esc(wk.weekId || '') + '</span>' +
      '</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap">' +
        '<input class="input" id="fs-att-code" type="text" inputmode="numeric" maxlength="6" placeholder="6-አሃዝ ኮድ (ምሳሌ 123456)" style="max-width:190px;letter-spacing:2px;font-weight:700" />' +
        '<input class="input" id="fs-att-student" type="text" placeholder="Portal ID ወይም ስም (አማራጭ)" style="max-width:210px" />' +
        '<button class="btn btn-primary btn-sm" id="fs-att-submit" type="button">አቴንዳንስ አስመዝግብ</button>' +
      '</div>' +
      '<div class="muted mt-8" id="fs-att-status" style="font-size:12px"></div>' +
    '</div>' +
'<div class="fam-hub-card mt-12">' +
      '<div style="min-width:0;flex:1">' +
        '<div style="font-weight:700;font-size:13.5px;color:var(--brand)">' + ICONS.users + ' የቤተሰብ Hub (ለመሪዎችና ለተወካዮች)</div>' +
        '<div class="muted" style="font-size:12px;margin-top:2px">የእያንዳንዱን ቤተሰብ የመገናኛ ቀንና ሰዓት፣ የQR አቴንዳንስ፣ የልጆች ልደት/ፈተና እና የሳምንቱን ማስተካከያ በ«ቤተሰብ Hub» ይመራሉ።</div>' +
      '</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn btn-sm" id="fs-sync-hub" title="ከቤተሰብ Hub አድስ">↻ አድስ</button><a class="btn btn-primary btn-sm" href="' + esc(FAMILY_HUB_URL) + '" target="_blank" rel="noopener">ወደ Hub ግባ ' + ICONS.external + '</a></div>' +
    '</div>' +

    '<details class="card mt-12">' +
      '<summary class="row between" style="font-weight:700;font-size:13.5px;color:var(--brand);list-style:none;cursor:pointer">' +
        '<span>' + ICONS.calendar + ' የዓመቱ ሙሉ ሳምንታዊ ፕሮግራም (' + weeks.length + ' ሳምንታት)</span>' +
        '<span class="tag">ዝርዝር</span>' +
      '</summary>' +
      '<div class="mt-12">' +
        '<div class="skill-subbar">' +
          months.map(m => '<button class="pill ' + (FSTATE.selMonthFilter === m ? 'active' : '') + '" data-smf="' + esc(m) + '">' + esc(m) + '</button>').join('') +
        '</div>' +
        filteredWeeks.map(item => {
          const realIdx = weeks.findIndex(x => x.weekId === item.weekId);
          const active = realIdx === FSTATE.selWeekIdx;
          const isCur = realIdx === curIdx;
          const mInfo = getWeekMeetingInfo(item, card);
          return '<div class="list-row" style="' + (active ? 'background:var(--brand-soft);border-radius:10px;padding:8px 10px' : '') + '" data-pickw="' + realIdx + '">' +
            '<div style="min-width:0;flex:1">' +
              '<div class="row" style="gap:5px;margin-bottom:2px;flex-wrap:wrap">' +
                '<span class="tag ' + (item.isAssembly ? 'gold' : '') + '">ሳምንት ' + item.seq + '</span>' +
                '<span class="muted" style="font-size:11px">' + esc(mInfo.hasDay ? mInfo.meetEth.fullLabel : mInfo.spanLabel) + '</span>' +
                (isCur ? '<span class="tag">ይህ ሳምንት</span>' : '') +
              '</div>' +
              '<div class="list-title" style="font-size:13px">' + esc(item.discussion25Min.title) + '</div>' +
              '<div class="list-sub" style="font-size:11.5px">10 ደቂቃ ንባብ፦ ' + esc(item.bible10Min.readingRange) + '</div>' +
            '</div>' +
            ICONS.chevronRight +
          '</div>';
        }).join('') +
      '</div>' +
    '</details>';

  $('#fs-prev')?.addEventListener('click', () => { if (FSTATE.selWeekIdx > 0) { FSTATE.selWeekIdx--; rerenderFn(); } });
  $('#fs-next')?.addEventListener('click', () => { if (FSTATE.selWeekIdx < weeks.length - 1) { FSTATE.selWeekIdx++; rerenderFn(); } });
  $('#fs-mid-action')?.addEventListener('click', () => {
    if (!isThisWeek) { FSTATE.selWeekIdx = curIdx; rerenderFn(); }
    else window.open(FAMILY_HUB_URL, '_blank', 'noopener');
  });
  $('#fs-open-remind')?.addEventListener('click', () => openReminderSheet(wk, rerenderFn));
  
  $('#fs-att-submit')?.addEventListener('click', async () => {
    const codeInp = $('#fs-att-code');
    const stuInp = $('#fs-att-student');
    const stEl = $('#fs-att-status');
    const btn = $('#fs-att-submit');
    const code = String(codeInp?.value || '').replace(/\D/g, '').slice(0, 6);
    const studentRef = String(stuInp?.value || getLoggedStudent()?.portalId || getLoggedStudent()?.fullName || '').trim();
    if (code.length !== 6) {
      if (stEl) stEl.textContent = 'እባክዎ ትክክለኛ ባለ 6 አሃዝ ኮድ ያስገቡ።';
      showToast('ባለ 6 አሃዝ ኮድ ያስገቡ');
      return;
    }
    const famCode = String(getLoggedStudent()?.familyCode || card?.famCode || FSTATE.famCode || 'FAM-01').trim().toUpperCase();
    const weekId = String(wk?.weekId || '').trim();
    const baseUrl = String(FAMILY_HUB_URL || 'https://wku-beteseb-hub.wkugbigubae.workers.dev').replace(/\/$/, '');
    if (btn) btn.disabled = true;
    if (stEl) stEl.textContent = 'እየተላከ ነው...';
    try {
      const res = await fetch(baseUrl + '/api/public/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, familyCode: famCode, weekId, studentRef, source: 'wku-gibi-app' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        const msg = data.error || 'አቴንዳንስ ማስመዝገብ አልተቻለም';
        if (stEl) stEl.textContent = '❌ ' + msg;
        showToast(msg);
      } else {
        if (codeInp) codeInp.value = '';
        if (stEl) stEl.textContent = '✅ አቴንዳንስ በተሳካ ሁኔታ ተመዝግቧል (' + (data.weekId || weekId) + ')';
        showToast('አቴንዳንስ ተመዝግቧል');
      }
    } catch (err) {
      if (stEl) stEl.textContent = '❌ የኔትወርክ ችግር፦ ' + (err && err.message ? err.message : 'መገናኘት አልተቻለም');
      showToast('የኔትወርክ ችግር አጋጥሟል');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
$('#fs-sync-hub')?.addEventListener('click', async () => { const ok = await syncFromFamilyHub(false); await pushProgressToFamilyHub(wk, true); if (ok) rerenderFn(); });
  $$('[data-smf]').forEach(b => b.addEventListener('click', () => { FSTATE.selMonthFilter = b.dataset.smf; rerenderFn(); }));
  $$('[data-pickw]').forEach(el => el.addEventListener('click', () => { FSTATE.selWeekIdx = Number(el.dataset.pickw); rerenderFn(); }));
}

export async function renderWeeklyFamilyGuideIntoSubpage() {
  const fd = await ensureFamilyData();
  await syncFromFamilyHub(true);
  if (!fd) return;
  const render = () => {
    renderSubpageView({
      title: 'የቤተሰብ ሳምንታዊ መገናኛ',
      subtitle: '10 ደቂቃ ዕለታዊ ንባብ + 25 ደቂቃ የሳምንቱ ውይይት',
      bodyHtml: '<div id="fam-sub-host"></div>'
    });
    const host = $('#fam-sub-host');
    if (host) renderScheduledWeeklyView(host, fd, render);
  };
  render();
}

export async function openWeeklyFamilyGuidePage() {
  pushSubpage(() => { renderWeeklyFamilyGuideIntoSubpage(); });
}

export async function renderFamilyFellowshipTab(wrap) {
  const fd = await ensureFamilyData();
  await syncFromFamilyHub(true);
  if (!wrap || !fd) return;

  const tabs = [
    ['weekly', 'የሳምንቱ ፕሮግራም'],
    ['about', 'ስለ ቤተሰብ'],
    ['my', 'የእኔ ቤተሰብ'],
    ['articles', 'መመሪያ (' + (fd.articles?.length || 0) + ')'],
    ['safety', 'መብት & ደህንነት']
  ];

  wrap.innerHTML =
    '<div class="skill-subbar">' +
      tabs.map(([k, lb]) => '<button class="pill ' + (FSTATE.tab === k ? 'active' : '') + '" data-ftab="' + k + '">' + lb + '</button>').join('') +
    '</div>' +
    '<div id="fam-inner"></div>';

  $$('[data-ftab]').forEach(b => b.addEventListener('click', () => {
    FSTATE.tab = b.dataset.ftab;
    renderFamilyFellowshipTab(wrap);
  }));

  const inner = $('#fam-inner');
  if (FSTATE.tab === 'weekly') renderScheduledWeeklyView(inner, fd, () => renderFamilyFellowshipTab(wrap));
  else if (FSTATE.tab === 'about') renderAboutFamilyView(inner, fd, wrap);
  else if (FSTATE.tab === 'my') renderMyFamilyView(inner, fd, wrap);
  else if (FSTATE.tab === 'articles') renderFamilyArticlesView(inner, fd, wrap);
  else renderRightsAndSafetyView(inner, fd);
}

function renderAboutFamilyView(wrap, fd, outerWrap) {
  const ab = fd.aboutOverview;
  const agenda = fd.meetingAgendaNormal || [];
  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<span class="tag">' + ICONS.info + ' ስለ ቤተሰብ ኅብረት</span>' +
      '<h3 style="margin:8px 0 6px">' + esc(ab.headline) + '</h3>' +
      '<div class="muted" style="font-size:13px;line-height:1.75">' + esc(ab.intro) + '</div>' +
      '<div class="tier-card mt-12" style="margin-bottom:0"><div style="font-size:12.5px;font-weight:700;color:var(--brand)">' + esc(fd.motto) + '</div></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">4ቱ የቤተሰብ ኅብረት መሠረታዊ ዓምዶች</h3></div>' +
      (ab.pillars || []).map(p =>
        '<div class="tier-card" style="background:var(--surface-2)"><div style="font-weight:700;font-size:13px;color:var(--brand)">' + esc(p.title) + '</div><div class="muted" style="font-size:12.5px;margin-top:3px;line-height:1.65">' + esc(p.desc) + '</div></div>'
      ).join('') +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">' + ICONS.clock + ' የ60 ደቂቃው መገናኛ ክፍፍል</h3><span class="tag gold">10 ንባብ + 25 ውይይት</span></div>' +
      agenda.map(ag =>
        '<div class="fam-step-row"><span class="fam-min-badge">' + ag.mins + ' ደቂቃ</span><div style="flex:1;min-width:0"><div class="list-title" style="font-size:13px">' + ag.step + '. ' + esc(ag.title) + '</div><div class="list-sub">' + esc(ag.desc) + '</div></div></div>'
      ).join('') +
      '<div class="grid-2 mt-12">' +
        '<button class="btn btn-primary btn-sm" id="ab-go-weekly">የዚህን ሳምንት ፕሮግራም ክፈት</button>' +
        '<a class="btn btn-sm" href="' + PORTAL_URL + '" target="_blank" rel="noopener">' + ICONS.qr + ' ዲጂታል መታወቂያ (ፖርታል) ' + ICONS.external + '</a>' +
      '</div>' +
    '</div>';

  $('#ab-go-weekly')?.addEventListener('click', () => { FSTATE.tab = 'weekly'; renderFamilyFellowshipTab(outerWrap); });
}

function renderMyFamilyView(wrap, fd, outerWrap) {
  const card = getFamilyCard();
  const schedDisplay = (card.meetingDay !== null && card.meetingDay !== undefined && card.meetingDay !== '')
    ? (ETH_DAYS[Number(card.meetingDay)] + (card.meetingTime ? (' • ' + card.meetingTime) : ''))
    : 'በቤተሰብ Hub የሚወሰን';

  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="card-head">' +
        '<div><span class="tag">' + ICONS.users + ' የእኔ ቤተሰብ መለያ</span><h3 style="margin:6px 0 2px">' + esc(card.famCode || 'በቤተሰብ Hub የሚመዘገብ') + '</h3></div>' +
        '<a class="btn btn-sm" href="' + esc(FAMILY_HUB_URL) + '" target="_blank" rel="noopener">ቤተሰብ Hub ' + ICONS.external + '</a>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="stat-tile"><div class="muted">የንስሐ አባት (ካህን)</div><div style="font-weight:700;color:var(--brand);margin-top:2px">' + esc(card.priest || 'ገና አልተጻፈም') + '</div></div>' +
        '<div class="stat-tile"><div class="muted">የቤተሰብህ መገናኛ</div><div style="font-weight:700;color:var(--brand);margin-top:2px">' + esc(schedDisplay) + '</div></div>' +
        '<div class="stat-tile"><div class="muted">የቤተሰብ አባት</div><div style="font-weight:700;margin-top:2px">' + esc(card.father || '—') + '</div></div>' +
        '<div class="stat-tile"><div class="muted">የቤተሰብ እናት</div><div style="font-weight:700;margin-top:2px">' + esc(card.mother || '—') + '</div></div>' +
      '</div>' +
      (card.place ? '<div class="muted mt-8" style="font-size:12.5px"><strong>የመገናኛ ቦታ፦</strong> ' + esc(card.place) + '</div>' : '') +
      '<div class="grid-2 mt-12">' +
        '<a class="btn btn-primary btn-sm" href="' + PORTAL_URL + '" target="_blank" rel="noopener">' + ICONS.qr + ' የግቢ ጉባኤ ፖርታል (ID) ' + ICONS.external + '</a>' +
        (card.tgLink
          ? '<a class="btn btn-sm" href="' + esc(card.tgLink) + '" target="_blank" rel="noopener">የቤተሰብ ቴሌግራም ' + ICONS.external + '</a>'
          : '<a class="btn btn-sm" href="https://t.me/WKUGG_19_Bot?start=family" target="_blank" rel="noopener">የንስሐ አባት ቀጠሮ ' + ICONS.external + '</a>') +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የዚህ ወር የልጆች የተግባር ተራ (4ቱ ተራዎች)</h3><span class="tag gold">በየወሩ ይቀያየራል</span></div>' +
      (fd.rotatingRoles || []).map(r => {
        const picked = card.myRole === r.id;
        return '<button class="rule-check ' + (picked ? 'checked' : '') + '" data-frole="' + esc(r.id) + '">' +
          '<div class="rule-box">' + (picked ? ICONS.check : '') + '</div>' +
          '<div style="flex:1;min-width:0"><div class="row between"><div class="list-title" style="font-size:13.5px">' + esc(r.title) + '</div>' + (picked ? '<span class="tag">የእኔ ተራ</span>' : '') + '</div><div class="list-sub" style="margin-top:2px">' + esc(r.desc) + '</div></div>' +
        '</button>';
      }).join('') +
    '</div>' +
    '<div class="tier-card" style="margin-bottom:0">' +
      '<div style="font-size:12.5px;font-weight:700;color:var(--brand)">የቤተሰብ ኅብረት መሠረታዊ መርሕ</div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:3px">' + esc(fd.coreDefinition) + '</div>' +
    '</div>';
  $$('[data-frole]').forEach(b => b.addEventListener('click', () => {
    card.myRole = card.myRole === b.dataset.frole ? '' : b.dataset.frole;
    setStore('wku_my_family_card', card);
    renderMyFamilyView(wrap, fd, outerWrap);
  }));
}

function renderFamilyArticlesView(wrap, fd, outerWrap) {
  const arts = fd.articles || [];
  const readMap = getStore('wku_fam_read', {});
  const readCnt = arts.filter(a => readMap[a.id]).length;

  wrap.innerHTML =
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">' + ICONS.bookOpen + ' የቤተሰብ ኅብረት መሠረታዊ መመሪያዎች</h3><span class="tag gold">' + readCnt + '/' + arts.length + ' ተነቧል</span></div>' +
      arts.map(a => {
        const isRead = Boolean(readMap[a.id]);
        return '<div class="list-row" data-fart="' + esc(a.id) + '">' +
          '<div style="min-width:0;flex:1">' +
            '<div class="row" style="gap:6px;margin-bottom:3px"><span class="tag">' + esc(a.tag) + '</span><span class="muted" style="font-size:11px">' + (a.sections?.length || 0) + ' ክፍል • ' + esc(a.readTime) + '</span>' + (isRead ? '<span class="tag gold">ተነቧል</span>' : '') + '</div>' +
            '<div class="list-title">' + esc(a.title) + '</div>' +
            '<div class="list-sub">' + esc(a.subtitle) + '</div>' +
          '</div>' + ICONS.chevronRight +
        '</div>';
      }).join('') +
    '</div>';

  $$('[data-fart]').forEach(el => el.addEventListener('click', () => {
    const a = arts.find(x => x.id === el.dataset.fart);
    if (!a) return;
    const m = getStore('wku_fam_read', {}); m[a.id] = true; setStore('wku_fam_read', m);
    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag">' + esc(a.tag) + '</span><span class="muted">' + esc(a.readTime) + ' • Offline</span></div>' +
        '<h1>' + esc(a.title) + '</h1><p class="muted">' + esc(a.subtitle) + '</p>' +
        (a.sections || []).map(s => '<div class="sec-block"><h2>' + esc(s.heading) + '</h2><p>' + esc(s.body) + '</p></div>').join('') +
      '</div>';
    pushSubpage(() => renderSubpageView({ title: a.title, subtitle: 'የቤተሰብ ኅብረት መመሪያ', bodyHtml }));
    renderFamilyFellowshipTab(outerWrap);
  }));
}

function renderRightsAndSafetyView(wrap, fd) {
  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="card-head"><h3 class="card-title">' + ICONS.shield + ' የእያንዳንዱ አባል 5 የተረጋገጡ መብቶች</h3></div>' +
      (fd.memberRights || []).map(r => '<div class="tier-card" style="background:var(--surface-2)"><div style="font-weight:700;font-size:13px;color:var(--brand)">' + esc(r.title) + '</div><div class="muted" style="font-size:12.5px;margin-top:3px">' + esc(r.desc) + '</div></div>').join('') +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የድጋፍና የስጋት ደረጃ ምደባ (6 መስኮች)</h3><span class="tag">ደረጃ 1–3</span></div>' +
      (fd.riskMatrix || []).map((rm, i) => '<div class="list-row" data-frm="' + i + '"><div style="min-width:0;flex:1"><div class="list-title">' + esc(rm.domain) + '</div><div class="list-sub">ደረጃ 1፦ ' + esc(rm.t1) + '</div></div>' + ICONS.chevronRight + '</div>').join('') +
      '<div class="tier-card t3 mt-8" style="margin-bottom:0"><div style="font-weight:700;font-size:12.5px;color:var(--crimson)">በምስጢር ስም የማይደበቁ 4ቱ የሕይወት አደጋ ሁኔታዎች</div>' +
        (fd.lifeSafetyExceptions || []).map(ex => '<div class="muted" style="font-size:12px;margin-top:3px">' + esc(ex) + '</div>').join('') +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">ቅሬታ እና ሐሳብ ማቅረቢያ (ማቴ. 18፥15)</h3></div>' +
      (fd.grievanceSteps || []).map((g, i) => '<div class="tier-card ' + (i === 1 ? 't2' : (i === 2 ? 't3' : '')) + '"><div style="font-weight:700;font-size:13px">' + esc(g.step) + '</div><div class="muted" style="font-size:12.5px;margin-top:2px">' + esc(g.desc) + '</div></div>').join('') +
      '<a class="btn btn-primary mt-8" style="width:100%" href="https://t.me/WKUGG_19_Bot?start=family_support" target="_blank" rel="noopener">' + ICONS.send + ' ምስጢራዊ ድጋፍ / ቅሬታ ላክ (@WKUGG_19_Bot)</a>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የግል ዳታ ጥበቃ (አዋጅ ቁጥር 1321/2024)</h3><span class="tag gold">ሕጋዊ ዋስትና</span></div>' +
      (fd.privacyRules1321 || []).map(p => '<div class="qna-point" style="font-size:12.5px;padding:8px 11px">' + esc(p) + '</div>').join('') +
    '</div>';

  $$('[data-frm]').forEach(el => el.addEventListener('click', () => {
    const rm = fd.riskMatrix[Number(el.dataset.frm)];
    if (!rm) return;
    const bodyHtml =
      '<div class="reader-sheet manuscript"><h1>' + esc(rm.domain) + ' — የድጋፍ ደረጃዎች</h1>' +
      '<div class="tier-card"><strong>ደረጃ 1 (በቤተሰብ)፦</strong><div class="muted mt-8">' + esc(rm.t1) + '</div></div>' +
      '<div class="tier-card t2"><strong>ደረጃ 2 (በ24–48 ሰዓት ወደ ካህን / ባለሙያ)፦</strong><div class="muted mt-8">' + esc(rm.t2) + '</div></div>' +
      '<div class="tier-card t3"><strong>ደረጃ 3 (አስቸኳይ — ወዲያውኑ!)፦</strong><div class="muted mt-8">' + esc(rm.t3) + '</div></div></div>';
    pushSubpage(() => renderSubpageView({ title: rm.domain, subtitle: 'የድጋፍ መመሪያ', bodyHtml }));
  }));
}

// === WKU AUTO-MOUNT JOURNEY CARD ===
const FOCUS_TRACKS = [
  {
    type: 'SKILL',
    name: 'ፕሮግራሚንግ & ዌብ (Coding)',
    startFrom: '1 ቋንቋ ብቻ ምረጥ (HTML/CSS ወይም Python) → በቀን 1 ርዕስ + 10 መስመር ኮድ',
    milestones: ['1. መሠረታዊ ሕግጋት (Variables/Loops)', '2. 3 ትንንሽ መለማመጃዎች መሥራት', '3. 1 ቀላል የራስህ ፕሮጀክት መገንባት', '4. ጨርሰህ ለጓደኛ/ቤተሰብ ማሳየት']
  },
  {
    type: 'SKILL',
    name: 'እንግሊዝኛ ንባብ & ንግግር (English)',
    startFrom: 'በቀን 1 ገጽ እንግሊዝኛ + 5 አዳዲስ ቃላት + 2 ደቂቃ ጮክ ብሎ መናገር',
    milestones: ['1. 7 ቀን ተከታታይ 1 ገጽ ማንበብ', '2. 50 ተግባራዊ ቃላትን በዓረፍተ ነገር መጠቀም', '3. 1 አጭር ጽሑፍ/መጽሐፍ በራስህ ማጠቃለል', '4. 3 ደቂቃ በእንግሊዝኛ ሳታቆም መናገር']
  },
  {
    type: 'SKILL',
    name: 'ግራፊክ ዲዛይን / ቪዲዮ ኤዲቲንግ',
    startFrom: '1 መሣሪያ ብቻ ምረጥ (Canva / CapCut) → በሳምንት 1 ፖስተር ሠርተህ ተለማመድ',
    milestones: ['1. ቀለም፣ ፊደልና አቀማመጥ መሠረት', '2. 3 ዝግጁ ዲዛይኖችን ደግሞ መሥራት', '3. ለግቢ ጉባኤ 1 ኦሪጅናል ፖስተር/ቪዲዮ', '4. 5 ሥራዎች ያሉት አነስተኛ Portfolio']
  },
  {
    type: 'SKILL',
    name: 'Excel፣ Word & ዲጂታል ቢሮ ክህሎት',
    startFrom: 'Excel መሠረታዊ ሠንጠረዥ + ዋና ፎርሙላዎች (SUM, IF, VLOOKUP) በቀን 15 ደቂቃ',
    milestones: ['1. ንጹሕ Word ሪፖርት & Format', '2. የExcel ፎርሙላዎችና ቻርት', '3. የግል ወጪ/በጀት መቆጣጠሪያ መሥራት', '4. ለቤተሰብ/ክበብ 1 ዝግጁ ዳታ ሠንጠረዥ']
  },
  {
    type: 'SKILL',
    name: 'ሥራ ፈጠራ & ንግድ (Business)',
    startFrom: '1 የአካባቢ ችግር መለየት → 5 ሰዎችን መጠየቅ → 1 ገጽ ቀላል የንግድ ዕቅድ',
    milestones: ['1. 1 ችግርና ገበያ በጥናት መለየት', '2. ወጪና ገቢን በትክክል ማስላት', '3. በትንሽ ካፒታል 1 ሙከራ (MVP) መጀመር', '4. የመጀመሪያ ደንበኛ/ግብረ መልስ መሰብሰብ']
  },
  {
    type: 'SKILL',
    name: 'የአደባባይ ንግግር & መሪነት',
    startFrom: 'በሳምንት 1 የ2 ደቂቃ ሐሳብ መጻፍ → በስልክ ድምፅ ቀድተህ መለማመድ',
    milestones: ['1. 2 ደቂቃ ሐሳብን በ3 ነጥብ ማደራጀት', '2. ድምፅና የዓይን ግንኙነት ልምምድ', '3. በንዑስ ቤተሰብ ውስጥ 1 ርዕስ ማቅረብ', '4. 5 ደቂቃ ያለ ፍርሃት ማቅረብ']
  },
  {
    type: 'SPIRITUAL',
    name: 'መሠረተ ሃይማኖት / መንፈሳዊ ንባብ',
    startFrom: 'በአፑ «ቤተ መጻሕፍት» → አዕማደ ምሥጢር ወይም የአቡነ ሺኖዳ መጻሕፍት (ምዕራፍ 1)',
    milestones: ['1. 1ኛ ምዕራፍ አንብቦ 1 ቁም ነገር መጻፍ', '2. የመጽሐፉን ግማሽ (50%) በጽናት መዝለቅ', '3. ያነበብከውን በዕለት ጸሎት ማዋሐድ', '4. ሙሉ መጽሐፉን ጨርሶ ለቤተሰብ ማጋራት']
  },
  {
    type: 'ACADEMIC',
    name: 'የግቢ ዋና ኮርስ (Major / Mid-Exam)',
    startFrom: '1ኛ) Course Outline 2ኛ) ያለፉ 2 ዓመት ፈተናዎች 3ኛ) 1ኛ ምዕራፍ',
    milestones: ['1. Outline & Past Exam ንድፍ ማውጣት', '2. ምዕራፍ 1–2 በራስህ ማጠቃለያ መጻፍ', '3. ተግባራዊ ጥያቄዎችን መሥራት', '4. ያለፈ ፈተና በሰዓት ሠርቶ ራስን መፈተሽ']
  }
];

const DISCIPLINE_ANCHORS = [
  'ከጠዋት ጸሎት በኋላ • 20 ደቂቃ',
  'ከምሳ በኋላ ላይብረሪ • 25 ደቂቃ',
  'ከእራት በኋላ ዶርም • 25 ደቂቃ',
  'ከመኝታ በፊት • 15 ደቂቃ'
];

let __wkuFocusTimerHandle = null;
let __wkuFocusSecLeft = 25 * 60;
let __wkuFocusRunning = false;

function fmtMinSec(sec) {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function openFocusWorkspaceModal(initialMode = 'main') {
  const old = document.getElementById('wku-disc-modal');
  if (old) old.remove();

  const modal = document.createElement('div');
  modal.id = 'wku-disc-modal';
  modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(7,25,17,0.58);display:flex;align-items:center;justify-content:center;padding:12px';

  let mode = initialMode; // 'main' | 'pick'
  let pickedType = getMyDailyProgress().trackType || 'SKILL';
  let pickedMilestones = (getMyDailyProgress().milestones?.length === 4) ? getMyDailyProgress().milestones : FOCUS_TRACKS[0].milestones;

  const refreshCompactBanner = () => {
    const c = document.getElementById('fs-progress-card');
    if (c) c.remove();
    renderPersonalJourneyCardNow();
  };

  const draw = () => {
    const prog = getMyDailyProgress();
    const todayKey = new Date().toISOString().slice(0, 10);
    const doneToday = (prog.readDates || []).includes(todayKey);
    const streak = Number(prog.streakDays || computeStreakDays(prog.readDates));
    const cPct = Number(prog.courseProgressPct || 0);
    const lockDays = daysUntilIsoDate(prog.focusLockUntil);
    const isLocked = lockDays > 0 && Boolean(prog.currentCourse);
    const mList = (prog.milestones && prog.milestones.length) ? prog.milestones : ['1. መነሻና መሠረት', '2. ዕለታዊ ተግባራዊ ልምምድ', '3. 1 ትንሽ ፕሮጀክት መሥራት', '4. ጨርሶ ውጤት ማሳየት'];
    const mIdx = Math.max(0, Math.min(4, Number(prog.milestoneIdx || 0)));
    const parked = prog.parkingLot || [];

    if (!prog.currentCourse) mode = 'pick';

    const bodyHtml = mode === 'pick'
      ? (
        (isLocked
          ? '<div style="background:rgba(184,134,11,0.12);border-left:3px solid #B8860B;border-radius:10px;padding:9px 11px;font-size:12px;margin-bottom:10px">' +
              '<strong>🔒 ' + lockDays + ' ቀን ቆልፍ ቀረው፦</strong> አሁን በ«' + esc(prog.currentCourse) + '» ላይ ነህ። ሌላ ሐሳብ ካለ ወደ Parking Lot ማስቀመጥ ይመከራል።' +
            '</div>'
          : '<div style="background:rgba(14,98,69,0.07);border-left:3px solid #0E6245;border-radius:10px;padding:9px 11px;font-size:12px;margin-bottom:10px">' +
              '<strong>1 ክህሎት ብቻ ምረጥ፦</strong> ለ30 ቀን ቆልፈህ ሌላ ሳትቀላቅል እሱ ላይ ብቻ ሥራ።' +
            '</div>') +
        '<div style="font-size:12px;font-weight:700;color:#0E6245;margin-bottom:6px">1. ዝግጁ ዱካ ምረጥ (ከየት እንደምትጀምር አብሮ ይሰጣል)፦</div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;margin-bottom:10px;padding-right:2px">' +
          FOCUS_TRACKS.map((tr, i) =>
            '<button type="button" data-trk="' + i + '" style="display:block;width:100%;text-align:left;padding:9px 11px;border-radius:10px;border:1px solid #dce5df;background:#f7faf8;cursor:pointer">' +
              '<div style="font-weight:700;font-size:12.5px;color:#12211a">' + esc(tr.name) + '</div>' +
              '<div style="font-size:11px;color:#4f6359;margin-top:2px">ከየት፦ ' + esc(tr.startFrom) + '</div>' +
            '</button>'
          ).join('') +
        '</div>' +
        '<div style="font-size:12px;font-weight:700;margin-bottom:3px">የመረጥከው 1 ክህሎት / ኮርስ፦</div>' +
        '<input class="input" id="wdm-name" value="' + esc(prog.currentCourse || '') + '" placeholder="ለምሳሌ፦ Python / እንግሊዝኛ / መሠረተ ሃይማኖት" style="width:100%;margin-bottom:8px;box-sizing:border-box">' +
        '<div style="font-size:12px;font-weight:700;margin-bottom:3px">ከየት ነው የምጀምረው? (የ1ኛ ቀን እርምጃ)፦</div>' +
        '<input class="input" id="wdm-from" value="' + esc(prog.startFrom || '') + '" placeholder="ትክክለኛ መነሻ" style="width:100%;margin-bottom:8px;box-sizing:border-box">' +
        '<div style="font-size:12px;font-weight:700;color:#0E6245;margin-bottom:5px">2. በየቀኑ መቼ እሠራበታለሁ?</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">' +
          DISCIPLINE_ANCHORS.map(a => '<button type="button" class="btn btn-sm" data-anc="' + esc(a) + '" style="font-size:11px;padding:4px 8px">' + esc(a) + '</button>').join('') +
        '</div>' +
        '<input class="input" id="wdm-anc" value="' + esc(prog.dailyAnchor || DISCIPLINE_ANCHORS[0]) + '" style="width:100%;margin-bottom:12px;box-sizing:border-box">' +
        '<div style="display:flex;gap:8px">' +
          (prog.currentCourse ? '<button type="button" class="btn btn-sm" id="wdm-back" style="flex:1">‹ ተመለስ</button>' : '') +
          '<button type="button" class="btn btn-primary btn-sm" id="wdm-save" style="flex:2">🔒 ለ30 ቀን ቆልፍና ጀምር</button>' +
        '</div>'
      )
      : (
        '<div style="background:#f7faf8;border:1px solid #dce5df;border-radius:12px;padding:12px;margin-bottom:12px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">' +
            '<div style="font-weight:800;font-size:14px;color:#12211a">' + esc(prog.currentCourse) + '</div>' +
            '<span style="font-weight:800;font-size:13px;color:#0E6245">' + cPct + '%</span>' +
          '</div>' +
          '<div style="height:7px;background:#dce5df;border-radius:99px;overflow:hidden;margin-bottom:8px">' +
            '<div style="height:100%;width:' + cPct + '%;background:#0E6245;border-radius:99px"></div>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;font-size:11.5px;margin-bottom:6px">' +
            '<span class="tag">🔥 ' + streak + ' ቀን ጽናት</span>' +
            (lockDays > 0 ? '<span class="tag" style="background:rgba(184,134,11,0.14);color:#8A6200">🔒 ' + lockDays + ' ቀን ቆልፍ</span>' : '') +
          '</div>' +
          (prog.startFrom ? '<div style="font-size:12px;color:#4f6359"><strong>ከየት፦</strong> ' + esc(prog.startFrom) + '</div>' : '') +
          (prog.dailyAnchor ? '<div style="font-size:12px;color:#4f6359;margin-top:2px"><strong>ቋሚ ሰዓት፦</strong> ' + esc(prog.dailyAnchor) + '</div>' : '') +
        '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">' +
          '<button type="button" class="btn ' + (__wkuFocusRunning ? 'btn-danger' : 'btn-primary') + ' btn-sm" id="wdm-tm" style="width:100%;justify-content:center">' +
            (__wkuFocusRunning ? ('⏸ ' + fmtMinSec(__wkuFocusSecLeft)) : '⏱️ 25 ደቂቃ ትኩረት') +
          '</button>' +
          '<button type="button" class="btn ' + (doneToday ? '' : 'btn-primary') + ' btn-sm" id="wdm-step" style="width:100%;justify-content:center">' +
            (doneToday ? '✓ ዛሬ ሠርቻለሁ (+5%)' : '✓ የዛሬውን ፈጸምኩ') +
          '</button>' +
        '</div>' +

        '<div style="font-size:12px;font-weight:700;color:#0E6245;margin-bottom:6px">4ቱ የማጠናቀቂያ ምዕራፎች (ንካና ምልክት አድርግ)፦</div>' +
        '<div style="display:flex;flex-direction:column;gap:5px;margin-bottom:12px">' +
          mList.map((ml, i) => {
            const doneM = i < mIdx;
            const curM = i === mIdx;
            return '<button type="button" data-ms="' + i + '" style="display:block;width:100%;text-align:left;padding:8px 10px;border-radius:9px;border:1px solid ' + (curM ? '#0E6245' : '#dce5df') + ';background:' + (doneM ? 'rgba(14,98,69,0.12)' : '#ffffff') + ';font-size:12px;color:#12211a;cursor:pointer">' +
              (doneM ? '✓ ' : (curM ? '▶ ' : '○ ')) + esc(ml) +
            '</button>';
          }).join('') +
        '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">' +
          '<button type="button" class="btn btn-sm" id="wdm-5min" style="width:100%;justify-content:center">⚡ ደከመኝ (5 ደቂቃ ሕግ)</button>' +
          '<button type="button" class="btn btn-sm" id="wdm-park" style="width:100%;justify-content:center">📦 ሐሳብ አስቀምጥ' + (parked.length ? (' (' + parked.length + ')') : '') + '</button>' +
        '</div>' +

        (parked.length
          ? '<div style="font-size:11.5px;color:#4f6359;background:#f7faf8;border-radius:9px;padding:7px 10px;margin-bottom:10px"><strong>ለቀጣይ ዙር የተቀመጡ፦</strong> ' + parked.map(x => esc(x)).join(' • ') + '</div>'
          : '') +

        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1px solid #e5ece8">' +
          '<button type="button" class="btn btn-sm" id="wdm-share" style="font-size:11.5px">' +
            (prog.shareWithLeader !== false ? '✓ ለቤተሰብ ማበረታቻ ይታይ' : '🔒 ለግሌ ብቻ') +
          '</button>' +
          '<button type="button" class="btn btn-sm" id="wdm-edit" style="font-size:11.5px">✎ ዕቅድ / ክህሎት ቀይር</button>' +
        '</div>'
      );

    modal.innerHTML =
      '<div style="width:100%;max-width:460px;max-height:88vh;overflow-y:auto;background:#ffffff;color:#12211a;border-radius:18px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,0.3)">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">' +
          '<div style="font-weight:800;font-size:15px;color:#0E6245">1 ክህሎት • 1 ትኩረት (30 ቀን)</div>' +
          '<button type="button" class="btn btn-sm" id="wdm-close">✕</button>' +
        '</div>' +
        bodyHtml +
      '</div>';

    modal.querySelector('#wdm-close')?.addEventListener('click', () => modal.remove());

    if (mode === 'pick') {
      modal.querySelector('#wdm-back')?.addEventListener('click', () => { mode = 'main'; draw(); });
      modal.querySelectorAll('[data-trk]').forEach(b => b.addEventListener('click', () => {
        const tr = FOCUS_TRACKS[Number(b.dataset.trk)];
        if (!tr) return;
        pickedType = tr.type;
        pickedMilestones = tr.milestones;
        modal.querySelector('#wdm-name').value = tr.name;
        modal.querySelector('#wdm-from').value = tr.startFrom;
      }));
      modal.querySelectorAll('[data-anc]').forEach(b => b.addEventListener('click', () => {
        modal.querySelector('#wdm-anc').value = b.dataset.anc;
      }));
      modal.querySelector('#wdm-save')?.addEventListener('click', () => {
        const name = (modal.querySelector('#wdm-name')?.value || '').trim();
        const from = (modal.querySelector('#wdm-from')?.value || '').trim();
        const anc = (modal.querySelector('#wdm-anc')?.value || '').trim();
        if (!name) return showToast('1 ክህሎት ወይም ኮርስ ጻፍ/ምረጥ');
        if (isLocked && name !== prog.currentCourse) {
          if (!window.confirm('«' + prog.currentCourse + '» ላይ ገና ' + lockDays + ' ቀን ቀረው! አሁንም መቀየር ትፈልጋለህ?')) return;
        }
        const lockUntil = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
        const isNew = name !== (prog.currentCourse || '');
        recordPersonalReadingAuto(name, true, {
          explicitChoice: true, trackType: pickedType, currentCourse: name, startFrom: from,
          dailyAnchor: anc, milestones: pickedMilestones, milestoneIdx: isNew ? 0 : Number(prog.milestoneIdx || 0),
          focusLockUntil: lockUntil, courseProgressPct: isNew ? 10 : Math.max(10, cPct), forceSync: true
        });
        showToast('🔒 «' + name + '» ለ30 ቀን ተቆልፏል!');
        mode = 'main';
        refreshCompactBanner();
        draw();
      });
    } else {
      modal.querySelector('#wdm-edit')?.addEventListener('click', () => { mode = 'pick'; draw(); });
      modal.querySelector('#wdm-step')?.addEventListener('click', () => {
        recordPersonalReadingAuto(prog.currentCourse, true, { pctStep: doneToday ? 5 : 10, forceSync: true });
        showToast('በርታ! የዛሬው ልምምድ ተመዝግቧል 🔥');
        refreshCompactBanner(); draw();
      });
      modal.querySelector('#wdm-5min')?.addEventListener('click', () => {
        recordPersonalReadingAuto(prog.currentCourse, true, { pctStep: 5, forceSync: true });
        showToast('ጎበዝ! 5 ደቂቃ መቀጠልህ ሰንሰለቱን አላስቆረጠውም!');
        refreshCompactBanner(); draw();
      });
      modal.querySelector('#wdm-park')?.addEventListener('click', () => {
        const idea = window.prompt('ሌላ አዲስ ክህሎት/ሐሳብ መጣ? 30 ቀን ሲያልቅ እንድታየው እዚህ አስቀምጠው፦');
        if (!idea || !idea.trim()) return;
        setStore('wku_my_daily_progress', { ...prog, parkingLot: [...parked, idea.trim()].slice(-8) });
        showToast('📦 ተቀምጧል! አሁን በያዝከው 1 ክህሎት ላይ አተኩር።');
        draw();
      });
      modal.querySelector('#wdm-share')?.addEventListener('click', async () => {
        setStore('wku_my_daily_progress', { ...prog, shareWithLeader: !(prog.shareWithLeader !== false), synced: false });
        await pushProgressToFamilyHub(null, false);
        draw();
      });
      modal.querySelectorAll('[data-ms]').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.ms);
        const nextIdx = idx < mIdx ? idx : (idx + 1);
        const nextPct = Math.min(100, nextIdx * 25);
        recordPersonalReadingAuto(prog.currentCourse, true, {
          explicitChoice: true, milestoneIdx: nextIdx, courseProgressPct: Math.max(10, nextPct), forceSync: true
        });
        showToast(nextIdx >= 4 ? '🎉 4ቱንም ምዕራፎች ጨረስክ!' : ('✓ ምዕራፍ ' + nextIdx + ' ተጠናቋል (' + nextPct + '%)'));
        refreshCompactBanner(); draw();
      }));
      modal.querySelector('#wdm-tm')?.addEventListener('click', () => {
        if (__wkuFocusRunning) {
          clearInterval(__wkuFocusTimerHandle); __wkuFocusTimerHandle = null; __wkuFocusRunning = false;
          showToast('ቆጣሪው ቆሟል'); refreshCompactBanner(); draw();
        } else {
          if (__wkuFocusSecLeft <= 0) __wkuFocusSecLeft = 25 * 60;
          __wkuFocusRunning = true;
          showToast('25 ደቂቃ ጥልቅ ትኩረት ተጀመረ!');
          refreshCompactBanner(); draw();
          __wkuFocusTimerHandle = setInterval(() => {
            __wkuFocusSecLeft--;
            const b1 = document.getElementById('wdm-tm');
            const b2 = document.getElementById('sp-open-btn');
            if (__wkuFocusSecLeft <= 0) {
              clearInterval(__wkuFocusTimerHandle); __wkuFocusTimerHandle = null; __wkuFocusRunning = false; __wkuFocusSecLeft = 25 * 60;
              recordPersonalReadingAuto(getMyDailyProgress().currentCourse, true, { pctStep: 10, forceSync: true });
              showToast('🔥 25 ደቂቃ ሙሉ በትኩረት ሠራህ!');
              refreshCompactBanner();
              if (document.getElementById('wku-disc-modal')) draw();
              return;
            }
            if (b1) b1.textContent = '⏸ ' + fmtMinSec(__wkuFocusSecLeft);
            if (b2) b2.textContent = '⏱️ ' + fmtMinSec(__wkuFocusSecLeft);
          }, 1000);
        }
      });
    }
  };

  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
  draw();
}

function findRoutineAnchorRow() {
  // Locate the 5th checklist row ("በጎ ሥራ ወይም ወንድምን/እኅትን መጠየቅ") inside "ዕለታዊ መንፈሳዊ ሥርዓት"
  const candidates = document.querySelectorAll('div, label, li, button, p, span');
  let leaf = null;
  for (const el of candidates) {
    if (el.children.length > 3) continue;
    const t = (el.textContent || '').trim();
    if (t.length > 80) continue;
    if (t.includes('በጎ ሥራ ወይም ወንድምን') || t.includes('የትምህርት ታማኝነት')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        leaf = el;
        if (t.includes('በጎ ሥራ ወይም ወንድምን')) break;
      }
    }
  }
  if (!leaf) return null;

  // Walk up to the exact checklist card whose parent holds the other routine items
  let row = leaf;
  for (let i = 0; i < 6 && row && row.parentElement && row.parentElement !== document.body; i++) {
    const parent = row.parentElement;
    const pt = parent.textContent || '';
    if (pt.includes('የጠዋት ጸሎት') && pt.includes('የማታ ጸሎት')) {
      return { parent, afterRow: row };
    }
    row = parent;
  }
  return null;
}

// SUPER-CLEAN 1-ROW CARD ALIGNED DIRECTLY UNDER THE 5 ROUTINE ITEMS
function renderPersonalJourneyCardNow() {
  const target = findRoutineAnchorRow();
  if (!target || !target.parent) return;
  if (target.parent.querySelector('#fs-progress-card')) return;
  const stale = document.getElementById('fs-progress-card');
  if (stale) stale.remove();

  const prog = typeof getMyDailyProgress === 'function' ? getMyDailyProgress() : {
    readDates: [], currentCourse: '', focusLockUntil: '', courseProgressPct: 0, streakDays: 0
  };
  const streak = Number(prog.streakDays || computeStreakDays(prog.readDates));
  const cPct = Number(prog.courseProgressPct || 0);
  const lockDays = daysUntilIsoDate(prog.focusLockUntil);
  const hasSkill = Boolean(prog.currentCourse);

  const el = document.createElement('div');
  el.id = 'fs-progress-card';
  el.style.cssText = 'display:block;width:100%;box-sizing:border-box;background:var(--surface,#ffffff);border:1px solid var(--border,#dce5df);border-left:4px solid var(--brand,#0E6245);border-radius:14px;padding:13px 16px;margin-top:10px;margin-bottom:8px;box-shadow:0 2px 10px rgba(7,59,41,0.04)';

  el.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
      '<div style="min-width:0;flex:1 1 180px">' +
        '<div style="font-size:11px;font-weight:700;color:var(--brand,#0E6245);margin-bottom:2px">የዕለቱ 1 ትኩረት (ክህሎት / ኮርስ)</div>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
          '<span style="font-weight:800;font-size:13.5px;color:var(--ink,#12211a)">' +
            (hasSkill ? esc(prog.currentCourse) : '1 ክህሎት • 1 ትኩረት (30 ቀን)') +
          '</span>' +
          (hasSkill ? '<span class="tag" style="font-size:11px;padding:2px 7px">' + cPct + '%</span>' : '') +
        '</div>' +
        '<div class="muted" style="font-size:11.5px;margin-top:2px">' +
          (hasSkill
            ? ('🔥 ' + streak + ' ቀን ጽናት' + (lockDays > 0 ? (' • 🔒 ' + lockDays + ' ቀን ቆልፍ') : ''))
            : '1 ክህሎት መርጠህ ከዕለታዊ ሥርዓትህ ጋር በጽናት ዝለቅ') +
        '</div>' +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-sm" id="sp-open-btn" style="flex-shrink:0">' +
        (__wkuFocusRunning ? ('⏱️ ' + fmtMinSec(__wkuFocusSecLeft)) : (hasSkill ? 'ክፈት' : '+ ጀምር')) +
      '</button>' +
    '</div>' +
    (hasSkill
      ? '<div style="height:5px;background:var(--border,#e2eae5);border-radius:99px;overflow:hidden;margin-top:9px">' +
          '<div style="height:100%;width:' + cPct + '%;background:var(--brand,#0E6245);border-radius:99px"></div>' +
        '</div>'
      : '');

  target.afterRow.insertAdjacentElement('afterend', el);
  el.querySelector('#sp-open-btn')?.addEventListener('click', () => openFocusWorkspaceModal(hasSkill ? 'main' : 'pick'));
}

(function initJourneyAutoMount() {
  if (typeof window === 'undefined' || window.__wkuJourneyObserver) return;
  window.__wkuJourneyObserver = true;
  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { renderPersonalJourneyCardNow(); } catch {}
    }, 120);
  };
  const mo = new MutationObserver(schedule);
  const start = () => {
    if (document.body) {
      mo.observe(document.body, { childList: true, subtree: true });
      schedule();
    } else {
      setTimeout(start, 100);
    }
  };
  start();
})();
// === END WKU AUTO-MOUNT ===



/* WKU_ONE_TIME_STUDENT_LOGIN */
function getLoggedStudent() {
  try {
    const raw = localStorage.getItem('wku_student_profile');
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

function showOneTimeStudentLogin() {
  if (getLoggedStudent() || localStorage.getItem('wku_student_guest') === '1') return;
  if (document.getElementById('wku-login-overlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'wku-login-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.72);display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px)';
  overlay.innerHTML =
    '<div style="background:var(--card,#fff);color:var(--text,#111);max-width:390px;width:100%;border-radius:16px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.28)">' +
      '<div style="font-size:12px;font-weight:700;color:var(--brand,#1d4ed8);margin-bottom:4px">WKU ግቢ ጉባኤ • አንድ ጊዜ ብቻ</div>' +
      '<h3 style="margin:0 0 8px;font-size:18px">የተማሪ መለያዎን ያገናኙ</h3>' +
      '<p style="margin:0 0 14px;font-size:13px;opacity:0.8;line-height:1.5">Portal IDዎን፣ ስልክ ቁጥርዎን ወይም ሙሉ ስምዎን አንድ ጊዜ ያስገቡ — ዳታቤዙ ከቤተሰብዎ ጋር በራሱ ያገናኝዎታል።</p>' +
      '<input id="wku-login-id" class="input" type="text" placeholder="ምሳሌ፦ WKUGG-19-0101 ወይም 09..." style="width:100%;margin-bottom:10px" />' +
      '<div id="wku-login-msg" style="font-size:12px;margin-bottom:10px;min-height:16px"></div>' +
      '<button id="wku-login-btn" class="btn btn-primary" type="button" style="width:100%;margin-bottom:8px">ግባ እና አገናኝ</button>' +
      '<button id="wku-login-guest" class="btn" type="button" style="width:100%;background:transparent;opacity:0.75;font-size:12.5px">ለጊዜው እንደ እንግዳ ቀጥል</button>' +
    '</div>';
  document.body.appendChild(overlay);

  const inp = document.getElementById('wku-login-id');
  const msg = document.getElementById('wku-login-msg');
  const btn = document.getElementById('wku-login-btn');
  const guestBtn = document.getElementById('wku-login-guest');

  guestBtn.addEventListener('click', () => {
    localStorage.setItem('wku_student_guest', '1');
    overlay.remove();
  });

  btn.addEventListener('click', async () => {
    const val = String(inp.value || '').trim();
    if (!val) {
      msg.style.color = '#dc2626';
      msg.textContent = 'እባክዎ Portal ID፣ ስልክ ወይም ሙሉ ስም ያስገቡ።';
      return;
    }
    btn.disabled = true;
    msg.style.color = 'inherit';
    msg.textContent = 'ከዳታቤዝ እየተፈለገ ነው...';
    try {
      const base = String(FAMILY_HUB_URL || 'https://wku-beteseb-hub.wkugbigubae.workers.dev').replace(/\/$/, '');
      const res = await fetch(base + '/api/public/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: val })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.student) {
        msg.style.color = '#dc2626';
        msg.textContent = '❌ ' + (data.error || 'ተማሪው አልተገኘም');
        btn.disabled = false;
        return;
      }
      localStorage.setItem('wku_student_profile', JSON.stringify(data.student));
      localStorage.removeItem('wku_student_guest');
      FSTATE.famCode = data.student.familyCode || FSTATE.famCode;
      msg.style.color = '#16a34a';
      msg.textContent = '✅ እንኳን ደህና መጡ ' + data.student.fullName + ' (' + data.student.familyCode + ')';
      setTimeout(() => {
        overlay.remove();
        try { showToast('ተገናኝቷል፦ ' + data.student.fullName); } catch (_) {}
      }, 700);
    } catch (e) {
      msg.style.color = '#dc2626';
      msg.textContent = '❌ የኔትወርክ ችግር አጋጥሟል። እንደገና ይሞክሩ ወይም እንደ እንግዳ ይቀጥሉ።';
      btn.disabled = false;
    }
  });
}

if (typeof window !== 'undefined') {
  setTimeout(showOneTimeStudentLogin, 600);
}
