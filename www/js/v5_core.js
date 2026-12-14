import { ICONS } from './v5_icons.js';

export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
export const stripScripts = (h) => String(h ?? '').replace(/<script[\s\S]*?<\/script>/gi, '');

export function cleanBookTitle(t) {
  return String(t || '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
}

export function formatAndimtaHtml(raw) {
  let s = String(raw || '')
    .replace(/\s*፡\s*/g, '፡ ')
    .replace(/\s*።\s*/g, '። ')
    .replace(/\s*፤\s*/g, '፤ ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  s = s.replace(/\s+(አንድም|ወአንድም|ትርጓሜ|ሐተታ|መልስ)([፡:\s])/g, '\n$1$2');
  return s.split(/\n+/).map(x => x.trim()).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('');
}

const CACHE = {};
export async function loadJson(url, fallback = null) {
  if (CACHE[url]) return CACHE[url];
  try {
    const r = await fetch(url);
    if (!r.ok) return fallback;
    const d = await r.json();
    CACHE[url] = d;
    return d;
  } catch (_) { return fallback; }
}

export const getStore = (k, def) => { try { const v = localStorage.getItem('wkugg_v6_' + k); return v ? JSON.parse(v) : def; } catch { return def; } };
export const setStore = (k, val) => { try { localStorage.setItem('wkugg_v6_' + k, JSON.stringify(val)); } catch {} };

let toastTimer;
export function showToast(msg) {
  const el = $('#v5-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

// =========================================================================
// APPEARANCE (EMERALD GREEN DEFAULT + PARCHMENT + DEEP FOREST DARK)
// =========================================================================
export function applyAppearance() {
  const sz = Number(getStore('fontSize', 16.5));
  document.documentElement.setAttribute('data-theme', getStore('theme', 'emerald'));
  document.documentElement.setAttribute('data-font', getStore('font', 'noto'));
  document.documentElement.style.setProperty('--reader-size', sz + 'px');
}

export function openAppearanceSheet() {
  const curTheme = getStore('theme', 'emerald');
  const curFont = getStore('font', 'noto');
  let sz = Number(getStore('fontSize', 16.5));
  openSheet('የንባብ ገጽታ እና ፊደል',
    '<div class="muted" style="margin-bottom:7px;font-weight:700">የገጽታ ቀለም</div>' +
    '<div class="grid-3" style="margin-bottom:14px">' +
      '<button class="pill ' + (curTheme === 'emerald' ? 'active' : '') + '" data-st="emerald">አረንጓዴ ንጹሕ</button>' +
      '<button class="pill ' + (curTheme === 'parchment' ? 'active' : '') + '" data-st="parchment">ብራና</button>' +
      '<button class="pill ' + (curTheme === 'dark' ? 'active' : '') + '" data-st="dark">ጨለማ</button>' +
    '</div>' +
    '<div class="muted" style="margin-bottom:7px;font-weight:700">የኢትዮጵያ ፊደል</div>' +
    '<div class="grid-3" style="margin-bottom:14px">' +
      '<button class="pill ' + (curFont === 'noto' ? 'active' : '') + '" data-sf="noto">ኖቶ ሰሪፍ</button>' +
      '<button class="pill ' + (curFont === 'garima' ? 'active' : '') + '" data-sf="garima">አባ ገሪማ</button>' +
      '<button class="pill ' + (curFont === 'shiromeda' ? 'active' : '') + '" data-sf="shiromeda">ሽሮሜዳ</button>' +
    '</div>' +
    '<div class="muted" style="margin-bottom:7px;font-weight:700">የፊደል መጠን (' + sz.toFixed(1) + 'px)</div>' +
    '<div class="row">' +
      '<button class="btn" id="ap-dn" style="flex:1">አሳንስ (A-)</button>' +
      '<button class="btn btn-soft" id="ap-rst">መደበኛ</button>' +
      '<button class="btn" id="ap-up" style="flex:1">አጉላ (A+)</button>' +
    '</div>'
  );
  $$('[data-st]').forEach(b => b.addEventListener('click', () => { setStore('theme', b.dataset.st); applyAppearance(); openAppearanceSheet(); }));
  $$('[data-sf]').forEach(b => b.addEventListener('click', () => { setStore('font', b.dataset.sf); applyAppearance(); openAppearanceSheet(); }));
  $('#ap-dn')?.addEventListener('click', () => { sz = Math.max(13.5, sz - 1); setStore('fontSize', sz); applyAppearance(); openAppearanceSheet(); });
  $('#ap-up')?.addEventListener('click', () => { sz = Math.min(23, sz + 1); setStore('fontSize', sz); applyAppearance(); openAppearanceSheet(); });
  $('#ap-rst')?.addEventListener('click', () => { setStore('fontSize', 16.5); applyAppearance(); openAppearanceSheet(); });
}

// =========================================================================
// DAILY STUDY NOTIFICATION ENGINE (CAPACITOR ANDROID + WEB NOTIFICATIONS)
// =========================================================================
export async function scheduleDailyStudyNotification(enabled, timeStr, studySummary) {
  setStore('study_notif_on', Boolean(enabled));
  setStore('study_notif_time', timeStr || '06:30');
  const [hh, mm] = String(timeStr || '06:30').split(':').map(Number);

  // 1. Native Android/iOS Capacitor LocalNotifications if available
  const capNotif = window.Capacitor?.Plugins?.LocalNotifications;
  if (capNotif) {
    try {
      if (!enabled) {
        await capNotif.cancel({ notifications: [{ id: 1901 }] });
        return { ok: true, mode: 'native' };
      }
      const perm = await capNotif.requestPermissions();
      if (perm?.display === 'granted') {
        await capNotif.cancel({ notifications: [{ id: 1901 }] });
        await capNotif.schedule({
          notifications: [{
            id: 1901,
            title: 'የዕለቱ የመጽሐፍ ቅዱስ ጥናት',
            body: studySummary || 'የዛሬውን የግቢ ጉባኤ የመጽሐፍ ቅዱስ ጥናት ምዕራፍ ለማንበብ ሰዓቱ ደርሷል።',
            schedule: { on: { hour: hh || 6, minute: mm || 30 }, allowWhileIdle: true }
          }]
        });
        return { ok: true, mode: 'native' };
      }
    } catch (_) {}
  }

  // 2. Web Notification API permission request
  if (enabled && 'Notification' in window) {
    try {
      const p = await Notification.requestPermission();
      return { ok: p === 'granted', mode: 'web', permission: p };
    } catch (_) {}
  }
  return { ok: true, mode: 'inapp' };
}

export function triggerTestNotification(studySummary) {
  const title = 'ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ — የጥናት ማስታወሻ';
  const body = studySummary || 'የዛሬውን የመጽሐፍ ቅዱስ ጥናት ምዕራፍ ለማንበብ ዝግጁ ነህ።';
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body }); } catch (_) {}
  }
  showToast('ማስታወሻ፦ ' + body.slice(0, 68));
}

export function startInAppReminderClock(getSummaryFn) {
  setInterval(() => {
    if (!getStore('study_notif_on', false)) return;
    const target = getStore('study_notif_time', '06:30');
    const now = new Date();
    const curHM = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const todayKey = now.toISOString().slice(0, 10) + '_' + curHM;
    if (curHM === target && getStore('last_fired_notif', '') !== todayKey) {
      setStore('last_fired_notif', todayKey);
      triggerTestNotification(getSummaryFn ? getSummaryFn() : '');
    }
  }, 30000);
}

// =========================================================================
// WAKE LOCK (KEEP SCREEN AWAKE DURING PRAYERS & QIDASE)
// =========================================================================
let wakeLockSentinel = null;
export async function setWakeLock(enable) {
  try {
    if (enable && 'wakeLock' in navigator) {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      showToast('ስክሪኑ እንዳይጠፋ ተቆልፏል');
      return true;
    } else if (!enable && wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
      showToast('የስክሪን መቆለፊያ ተነሥቷል');
    }
  } catch (_) {}
  return false;
}
export function isWakeLockActive() { return Boolean(wakeLockSentinel); }

// =========================================================================
// TRUE HISTORY BACK STACK + EDGE-SCROLLBAR SUB-PAGE RENDERER
// =========================================================================
const PAGE_STACK = [];
let sheetOpen = false;
let sheetPushed = false;
let ignorePopCount = 0;

export function renderSubpageView({ title, subtitle = '', bodyHtml = '', toolbarHtml = '', footerHtml = '', rightHtml = '' }) {
  if (title === 'የቤተሰብ መገናኛ ውይይት' || String(bodyHtml || '').includes('የቤተሰብ መገናኛ ዝግጅት')) { import('./v5_family.js').then(mod => mod.renderWeeklyFamilyGuideIntoSubpage()).catch(console.error); return; }

  $('#sp-title').textContent = title;
  $('#sp-sub').textContent = subtitle;
  $('#sp-inner').innerHTML = bodyHtml;
  $('#sp-right').innerHTML = rightHtml;

  const tb = $('#sp-toolbar');
  if (toolbarHtml) { $('#sp-toolbar-inner').innerHTML = toolbarHtml; tb.style.display = 'block'; }
  else { $('#sp-toolbar-inner').innerHTML = ''; tb.style.display = 'none'; }

  const ft = $('#sp-footer');
  if (footerHtml) { $('#sp-footer-inner').innerHTML = footerHtml; ft.style.display = 'block'; }
  else { $('#sp-footer-inner').innerHTML = ''; ft.style.display = 'none'; }

  $('#sp-progress').style.width = '0%';
  $('#subpage').classList.add('open');
  $('#sp-body').scrollTop = 0;
}

export function pushSubpage(renderFn) {
  PAGE_STACK.push(renderFn);
  try { history.pushState({ wku: 'page', d: PAGE_STACK.length }, ''); } catch (_) {}
  renderFn();
}

export function replaceSubpage(renderFn) {
  if (PAGE_STACK.length === 0) { pushSubpage(renderFn); return; }
  PAGE_STACK[PAGE_STACK.length - 1] = renderFn;
  renderFn();
}

export function popSubpage(fromPop = false) {
  if (PAGE_STACK.length === 0) return;
  PAGE_STACK.pop();
  if (PAGE_STACK.length > 0) PAGE_STACK[PAGE_STACK.length - 1]();
  else {
    $('#subpage').classList.remove('open');
    if (wakeLockSentinel) setWakeLock(false);
  }
  if (!fromPop) {
    ignorePopCount++;
    try { history.back(); } catch (_) { ignorePopCount = Math.max(0, ignorePopCount - 1); }
  }
}

export function clearSubpages() {
  const n = PAGE_STACK.length;
  PAGE_STACK.length = 0;
  $('#subpage').classList.remove('open');
  if (wakeLockSentinel) setWakeLock(false);
  if (n > 0) {
    ignorePopCount++;
    try { history.go(-n); } catch (_) { ignorePopCount = 0; }
  }
}

export function openSheet(title, bodyHtml) {
  $('#sheet-title').textContent = title || '';
  $('#sheet-body').innerHTML = bodyHtml;
  $('#sheet-backdrop').classList.add('open');
  $('#sheet-body').scrollTop = 0;
  sheetOpen = true;
  if (!sheetPushed) {
    sheetPushed = true;
    try { history.pushState({ wku: 'sheet' }, ''); } catch (_) {}
  }
}

export function closeSheet(fromPop = false) {
  if (!sheetOpen) return;
  sheetOpen = false;
  $('#sheet-backdrop').classList.remove('open');
  if (!fromPop && sheetPushed) {
    sheetPushed = false;
    ignorePopCount++;
    try { history.back(); } catch (_) { ignorePopCount = Math.max(0, ignorePopCount - 1); }
  } else {
    sheetPushed = false;
  }
}

export function initHistoryStack() {
  window.addEventListener('popstate', () => {
    if (ignorePopCount > 0) { ignorePopCount--; return; }
    if (sheetOpen) { closeSheet(true); return; }
    if (PAGE_STACK.length > 0) { popSubpage(true); return; }
  });
  $('#sp-back')?.addEventListener('click', () => popSubpage(false));
  $('#sheet-close')?.addEventListener('click', () => closeSheet(false));
  $('#sheet-backdrop')?.addEventListener('click', (e) => { if (e.target.id === 'sheet-backdrop') closeSheet(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (sheetOpen) closeSheet(false);
      else if (PAGE_STACK.length > 0) popSubpage(false);
    }
  });
}

// =========================================================================
// EMERALD & GOLD CANVAS VERSE CARD (FITS WITHOUT CLIPPING BUTTONS!)
// =========================================================================
export function openVerseCardSheet(ref, text) {
  openSheet('የጥቅስ ካርድ (ለማጋራት)',
    '<div style="display:flex;justify-content:center">' +
      '<canvas id="vc-canvas" width="900" height="900" style="max-height:50vh;width:auto;max-width:100%;aspect-ratio:1/1;border-radius:14px;border:1px solid var(--border);display:block"></canvas>' +
    '</div>' +
    '<div class="row between mt-12">' +
      '<button class="btn btn-primary" id="vc-dl" style="flex:1">ምስሉን አውርድ (PNG)</button>' +
      '<button class="btn" id="vc-cp">' + ICONS.copy + ' ጽሑፍ ቅዳ</button>' +
    '</div>'
  );

  const canvas = $('#vc-canvas');
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 900, 900);
  grad.addColorStop(0, '#073827');
  grad.addColorStop(0.55, '#0E6245');
  grad.addColorStop(1, '#083626');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 900);

  ctx.strokeStyle = '#F2D483';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 828, 828);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(50, 50, 800, 800);

  ctx.fillStyle = '#F2D483';
  ctx.textAlign = 'center';
  ctx.font = '700 25px "Noto Serif Ethiopic", serif';
  ctx.fillText('ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ', 450, 118);
  ctx.beginPath(); ctx.moveTo(310, 144); ctx.lineTo(590, 144); ctx.stroke();

  const clipped = text.length > 235 ? text.slice(0, 232).trim() + '...' : text;
  const fSize = clipped.length > 165 ? 27 : (clipped.length > 95 ? 31 : 36);
  const lineH = Math.round(fSize * 1.56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 ' + fSize + 'px "Noto Serif Ethiopic", serif';

  const words = ('«' + clipped + '»').split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > 690 && cur) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 9);
  const blockH = shown.length * lineH;
  const startY = Math.max(220, Math.min(350, 425 - blockH / 2));
  shown.forEach((ln, i) => ctx.fillText(ln, 450, startY + i * lineH));

  const refText = '— ' + (ref.length > 46 ? ref.slice(0, 44) + '...' : ref);
  ctx.fillStyle = '#F2D483';
  ctx.font = '700 24px "Noto Serif Ethiopic", serif';
  ctx.fillText(refText, 450, Math.min(735, startY + blockH + 48));

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = '400 19px "Noto Serif Ethiopic", serif';
  ctx.fillText('@WKUGG_19_Bot • የዕለቱ መንፈሳዊ ቃል', 450, 824);

  $('#vc-dl')?.addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = 'wku-verse-card.png';
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast('የጥቅስ ካርዱ ወርዷል');
  });
  $('#vc-cp')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('«' + text + '»\n— ' + ref); showToast('ጥቅሱ ተቀድቷል'); } catch {}
  });
}
