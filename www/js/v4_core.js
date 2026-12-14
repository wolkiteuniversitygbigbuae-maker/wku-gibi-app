import { ICONS } from './v4_icons.js';

export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
export const stripScripts = (h) => String(h ?? '').replace(/<script[\s\S]*?<\/script>/gi, '');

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

export const getStore = (k, def) => { try { const v = localStorage.getItem('wkugg_v4_' + k); return v ? JSON.parse(v) : def; } catch { return def; } };
export const setStore = (k, val) => { try { localStorage.setItem('wkugg_v4_' + k, JSON.stringify(val)); } catch {} };

let toastTimer;
export function showToast(msg) {
  const el = $('#v4-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// Appearance (Parchment / Paper / Dark + 3 Ethiopic Fonts + Size)
export function applyAppearance() {
  const sz = Number(getStore('fontSize', 16.5));
  document.documentElement.setAttribute('data-theme', getStore('theme', 'parchment'));
  document.documentElement.setAttribute('data-font', getStore('font', 'noto'));
  document.documentElement.style.setProperty('--reader-size', sz + 'px');
}

export function openAppearanceSheet() {
  const curTheme = getStore('theme', 'parchment');
  const curFont = getStore('font', 'noto');
  let sz = Number(getStore('fontSize', 16.5));
  openSheet(
    '<div class="card-head"><h3 class="card-title">የንባብ ገጽታ እና ፊደል</h3><button class="icon-btn" id="sh-x">' + ICONS.close + '</button></div>' +
    '<div class="muted" style="margin-bottom:6px">የገጽታ ቀለም</div>' +
    '<div class="grid-3" style="margin-bottom:12px">' +
      '<button class="pill ' + (curTheme === 'parchment' ? 'active' : '') + '" data-st="parchment">ብራና</button>' +
      '<button class="pill ' + (curTheme === 'paper' ? 'active' : '') + '" data-st="paper">ነጭ ወረቀት</button>' +
      '<button class="pill ' + (curTheme === 'dark' ? 'active' : '') + '" data-st="dark">ጨለማ</button>' +
    '</div>' +
    '<div class="muted" style="margin-bottom:6px">የኢትዮጵያ ፊደል</div>' +
    '<div class="grid-3" style="margin-bottom:12px">' +
      '<button class="pill ' + (curFont === 'noto' ? 'active' : '') + '" data-sf="noto">ኖቶ ሰሪፍ</button>' +
      '<button class="pill ' + (curFont === 'garima' ? 'active' : '') + '" data-sf="garima">አባ ገሪማ</button>' +
      '<button class="pill ' + (curFont === 'shiromeda' ? 'active' : '') + '" data-sf="shiromeda">ሽሮሜዳ</button>' +
    '</div>' +
    '<div class="muted" style="margin-bottom:6px">የፊደል መጠን (' + sz.toFixed(1) + 'px)</div>' +
    '<div class="row">' +
      '<button class="btn" id="ap-dn" style="flex:1">አሳንስ (A-)</button>' +
      '<button class="btn" id="ap-rst">መደበኛ</button>' +
      '<button class="btn" id="ap-up" style="flex:1">አጉላ (A+)</button>' +
    '</div>'
  );
  $('#sh-x')?.addEventListener('click', closeSheet);
  $$('[data-st]').forEach(b => b.addEventListener('click', () => { setStore('theme', b.dataset.st); applyAppearance(); openAppearanceSheet(); }));
  $$('[data-sf]').forEach(b => b.addEventListener('click', () => { setStore('font', b.dataset.sf); applyAppearance(); openAppearanceSheet(); }));
  $('#ap-dn')?.addEventListener('click', () => { sz = Math.max(13.5, sz - 1); setStore('fontSize', sz); applyAppearance(); openAppearanceSheet(); });
  $('#ap-up')?.addEventListener('click', () => { sz = Math.min(23, sz + 1); setStore('fontSize', sz); applyAppearance(); openAppearanceSheet(); });
  $('#ap-rst')?.addEventListener('click', () => { setStore('fontSize', 16.5); applyAppearance(); openAppearanceSheet(); });
}

// Wake-Lock (Keep phone screen awake during Qidase & Wudasie Maryam)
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

// Sub-Page Stack (Zero-Scroll Dedicated Pages)
export function openSubpage({ title, subtitle = '', bodyHtml = '', toolbarHtml = '', rightHtml = '' }) {
  $('#sp-title').textContent = title;
  $('#sp-sub').textContent = subtitle;
  $('#sp-body').innerHTML = bodyHtml;
  $('#sp-right').innerHTML = rightHtml;
  const tb = $('#sp-toolbar');
  if (toolbarHtml) { tb.innerHTML = toolbarHtml; tb.style.display = 'flex'; }
  else { tb.innerHTML = ''; tb.style.display = 'none'; }
  $('#sp-progress').style.width = '0%';
  $('#subpage').classList.add('open');
  $('#sp-body').scrollTop = 0;
}

export function closeSubpage() {
  $('#subpage').classList.remove('open');
  if (wakeLockSentinel) setWakeLock(false);
}

export function openSheet(html) { $('#sheet-content').innerHTML = html; $('#sheet-backdrop').classList.add('open'); }
export function closeSheet() { $('#sheet-backdrop').classList.remove('open'); }

// HTML5 Canvas Parchment Verse Card Generator (PNG Download & Share)
export function openVerseCardSheet(ref, text) {
  openSheet(
    '<div class="card-head"><h3 class="card-title">የጥቅስ ብራና ካርድ</h3><button class="icon-btn" id="sh-x">' + ICONS.close + '</button></div>' +
    '<canvas id="vc-canvas" width="900" height="900" style="width:100%;border-radius:12px;border:1px solid var(--border)"></canvas>' +
    '<div class="row between mt-12">' +
      '<button class="btn btn-primary" id="vc-dl" style="flex:1">ምስሉን አውርድ (PNG)</button>' +
      '<button class="btn" id="vc-cp">' + ICONS.copy + ' ጽሑፍ ቅዳ</button>' +
    '</div>'
  );
  $('#sh-x')?.addEventListener('click', closeSheet);

  const canvas = $('#vc-canvas');
  const ctx = canvas.getContext('2d');
  // Parchment background
  const grad = ctx.createLinearGradient(0, 0, 900, 900);
  grad.addColorStop(0, '#0F1D3A');
  grad.addColorStop(1, '#2D1220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 900);

  // Double gold manuscript border
  ctx.strokeStyle = '#E5C167';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 828, 828);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(50, 50, 800, 800);

  // Top header
  ctx.fillStyle = '#E5C167';
  ctx.textAlign = 'center';
  ctx.font = '700 26px "Noto Serif Ethiopic", serif';
  ctx.fillText('ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ', 450, 125);

  // Thin divider
  ctx.beginPath(); ctx.moveTo(310, 152); ctx.lineTo(590, 152); ctx.stroke();

  // Wrap verse text neatly
  ctx.fillStyle = '#FAF6EE';
  ctx.font = '600 36px "Noto Serif Ethiopic", serif';
  const words = ('«' + text + '»').split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > 710 && cur) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  const lineH = 58;
  const startY = Math.max(250, 450 - (lines.length * lineH) / 2);
  lines.slice(0, 9).forEach((ln, i) => ctx.fillText(ln, 450, startY + i * lineH));

  // Reference
  ctx.fillStyle = '#E5C167';
  ctx.font = '700 28px "Noto Serif Ethiopic", serif';
  ctx.fillText('— ' + ref, 450, Math.min(758, startY + shown.length * lineH + 44));

  // Footer
  ctx.fillStyle = 'rgba(247, 242, 232, 0.65)';
  ctx.font = '400 20px "Noto Serif Ethiopic", serif';
  ctx.fillText('@WKUGG_19_Bot • የዕለቱ መንፈሳዊ ቃል', 450, 822);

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
