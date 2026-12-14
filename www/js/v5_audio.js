import { ICONS } from './v5_icons.js';
import { $, esc, loadJson, getStore, setStore, showToast } from './v5_core.js';

let AUDIO_MAP = null;
const SPEEDS = [1.0, 1.25, 1.5, 0.75];

const PLAYER = {
  el: null,
  url: '',
  title: '',
  speed: Number(getStore('mp3_speed', 1.0)),
  autoNext: Boolean(getStore('mp3_autonext', true)),
  onEndedNext: null,
  retryCount: 0
};

export async function ensureAudioMap() {
  if (!AUDIO_MAP) AUDIO_MAP = await loadJson('data/bible/audio_map.json', { baseUrl: 'https://www.wordproaudio.net/bibles/app/audio/17', bookToWp: {} });
  return AUDIO_MAP;
}

// Convert EOTC/Septuagint Psalm chapter to WordProject/Hebrew Psalm chapter when needed
function lxxToHebrewPsalm(ch) {
  const n = Number(ch);
  if (n <= 8 || n >= 148) return n;
  if (n >= 10 && n <= 112) return n + 1;
  if (n === 113) return 114;
  if (n === 114 || n === 115) return 116;
  if (n >= 116 && n <= 145) return n + 1;
  if (n === 146 || n === 147) return 147;
  return n;
}

export async function resolveBibleAudioUrl(bookId, chNum) {
  const map = await ensureAudioMap();
  const wpBook = map.bookToWp?.[String(bookId)];
  if (!wpBook) return null;
  let wpCh = Number(chNum) || 1;
  if (wpBook === 19 && map.biblePsalmLxx) wpCh = lxxToHebrewPsalm(wpCh);
  return map.baseUrl + '/' + wpBook + '/' + wpCh + '.mp3';
}

export async function resolvePsalmAudioUrl(chNum) {
  const map = await ensureAudioMap();
  let wpCh = Number(chNum) || 1;
  if (map.mezmureLxx) wpCh = lxxToHebrewPsalm(wpCh);
  return map.baseUrl + '/19/' + wpCh + '.mp3';
}

export function formatSec(s) {
  if (!s || isNaN(s) || !isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return m + ':' + (r < 10 ? '0' : '') + r;
}

function getAudioEl() {
  if (!PLAYER.el) {
    let el = document.getElementById('wku-human-audio');
    if (!el) {
      el = document.createElement('audio');
      el.id = 'wku-human-audio';
      el.preload = 'metadata';
      el.setAttribute('playsinline', '');
      document.body.appendChild(el);
    }
    PLAYER.el = el;

    // Auto-Resume on network stall/error (ported from core_router_audio.js)
    const recover = () => {
      if (!el.src || el.paused || PLAYER.retryCount >= 2) return;
      const cur = el.currentTime;
      if (el.duration && cur > 1 && cur < el.duration - 2) {
        PLAYER.retryCount++;
        setTimeout(() => {
          el.load();
          el.currentTime = cur;
          el.playbackRate = PLAYER.speed;
          el.play().catch(() => {});
        }, 1400);
      }
    };
    el.addEventListener('stalled', recover);
    el.addEventListener('error', () => {
      const st = $('#aud-state');
      if (st) st.textContent = navigator.onLine ? 'ድምጹን መጫን አልተቻለም — ዳግም ሞክር' : 'የተቀዳ ድምጽ ለመስማት ኢንተርኔት ያስፈልጋል';
      syncPlayBtn();
    });
    el.addEventListener('waiting', () => {
      const st = $('#aud-state');
      if (st) st.textContent = 'በመጫን ላይ...';
    });
    el.addEventListener('playing', () => {
      PLAYER.retryCount = 0;
      const st = $('#aud-state');
      if (st) st.textContent = 'የሰው ድምጽ • በመጫወት ላይ';
      syncPlayBtn();
    });
    el.addEventListener('pause', () => {
      const st = $('#aud-state');
      if (st && el.currentTime > 0 && el.duration && el.currentTime < el.duration) st.textContent = 'ቆሟል';
      syncPlayBtn();
    });
    el.addEventListener('loadedmetadata', () => {
      const dur = $('#aud-dur');
      if (dur) dur.textContent = formatSec(el.duration);
    });
    el.addEventListener('timeupdate', () => {
      const cur = $('#aud-cur');
      const dur = $('#aud-dur');
      const range = $('#aud-range');
      if (cur) cur.textContent = formatSec(el.currentTime);
      if (dur && el.duration) dur.textContent = formatSec(el.duration);
      if (range && el.duration && !range.dataset.dragging) {
        range.value = String((el.currentTime / el.duration) * 100);
      }
    });
    el.addEventListener('ended', () => {
      syncPlayBtn();
      if (PLAYER.autoNext && typeof PLAYER.onEndedNext === 'function') {
        showToast('ወደ ቀጣዩ ምዕራፍ እየተሸጋገረ ነው...');
        PLAYER.onEndedNext();
      }
    });
  }
  return PLAYER.el;
}

function syncPlayBtn() {
  const el = PLAYER.el;
  const btn = $('#aud-play');
  if (!btn) return;
  const isPlaying = Boolean(el && !el.paused && !el.ended);
  btn.innerHTML = isPlaying ? ICONS.pause : ICONS.play;
  btn.setAttribute('aria-label', isPlaying ? 'አቁም' : 'አጫውት');
}

export function stopHumanAudio() {
  if (!PLAYER.el) return;
  try { PLAYER.el.pause(); } catch (_) {}
  syncPlayBtn();
}

export function renderHumanAudioBar(container, { url, title, autoPlay = false, onEndedNext = null }) {
  if (!container) return;
  if (!url) {
    container.innerHTML =
      '<div class="mp3-card"><div class="muted" style="font-size:12px">ለዚህ የቀኖና መጽሐፍ የተቀዳ የአማርኛ ድምጽ አልተዘጋጀም፤ 66ቱ መጻሕፍት እና 150 መዝሙረ ዳዊት ሙሉ የተቀዳ የሰው ድምጽ አላቸው።</div></div>';
    return;
  }

  const el = getAudioEl();
  PLAYER.onEndedNext = onEndedNext;
  const isSame = PLAYER.url === url && el.src === url;
  if (!isSame) {
    PLAYER.url = url;
    PLAYER.title = title;
    PLAYER.retryCount = 0;
    el.src = url;
    el.playbackRate = PLAYER.speed;
    el.load();
  }

  const isPlaying = !el.paused && !el.ended && isSame;
  const pct = (isSame && el.duration) ? ((el.currentTime / el.duration) * 100) : 0;

  container.innerHTML =
    '<div class="mp3-card">' +
      '<div class="row between" style="margin-bottom:8px">' +
        '<div style="min-width:0;flex:1">' +
          '<div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(title) + '</div>' +
          '<div style="font-size:11px;color:var(--brand);font-weight:700" id="aud-state">' + (isPlaying ? 'የሰው ድምጽ • በመጫወት ላይ' : 'የተቀዳ የአማርኛ ድምጽ (MP3)') + '</div>' +
        '</div>' +
        '<div class="row" style="gap:5px">' +
          '<button class="btn btn-sm" id="aud-speed" title="ፍጥነት">' + PLAYER.speed + 'x</button>' +
          (onEndedNext ? '<button class="btn btn-sm ' + (PLAYER.autoNext ? 'btn-primary' : '') + '" id="aud-auto" title="ቀጣይ ምዕራፍ ራሱ ይቀጥል">ቀጣይ</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="mp3-controls">' +
        '<button class="mp3-skip" id="aud-back10" title="10 ሰከንድ ወደ ኋላ">-10</button>' +
        '<button class="mp3-play" id="aud-play">' + (isPlaying ? ICONS.pause : ICONS.play) + '</button>' +
        '<button class="mp3-skip" id="aud-fwd10" title="10 ሰከንድ ወደ ፊት">+10</button>' +
        '<div class="mp3-track-wrap">' +
          '<input type="range" class="mp3-range" id="aud-range" min="0" max="100" step="0.2" value="' + pct.toFixed(1) + '">' +
          '<div class="row between" style="font-size:10.5px;color:var(--ink-soft);margin-top:2px">' +
            '<span id="aud-cur">' + formatSec(isSame ? el.currentTime : 0) + '</span>' +
            '<span id="aud-dur">' + formatSec(isSame ? el.duration : 0) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

  $('#aud-play')?.addEventListener('click', () => {
    if (el.paused) {
      el.playbackRate = PLAYER.speed;
      const st = $('#aud-state');
      if (st) st.textContent = 'በመጫን ላይ...';
      el.play().then(syncPlayBtn).catch(() => {
        if (st) st.textContent = navigator.onLine ? 'ድምጹን መጀመር አልተቻለም' : 'ኢንተርኔት የለም — ለድምጽ ኔትወርክ ያስፈልጋል';
      });
    } else {
      el.pause();
      syncPlayBtn();
    }
  });
  $('#aud-back10')?.addEventListener('click', () => { el.currentTime = Math.max(0, (el.currentTime || 0) - 10); });
  $('#aud-fwd10')?.addEventListener('click', () => { el.currentTime = Math.min(el.duration || 9999, (el.currentTime || 0) + 10); });
  $('#aud-speed')?.addEventListener('click', () => {
    const next = SPEEDS[(SPEEDS.indexOf(PLAYER.speed) + 1) % SPEEDS.length];
    PLAYER.speed = next;
    setStore('mp3_speed', next);
    el.playbackRate = next;
    const sb = $('#aud-speed');
    if (sb) sb.textContent = next + 'x';
  });
  $('#aud-auto')?.addEventListener('click', () => {
    PLAYER.autoNext = !PLAYER.autoNext;
    setStore('mp3_autonext', PLAYER.autoNext);
    const ab = $('#aud-auto');
    if (ab) ab.classList.toggle('btn-primary', PLAYER.autoNext);
    showToast(PLAYER.autoNext ? 'ምዕራፉ ሲያልቅ ቀጣዩ ራሱ ይቀጥላል' : 'ራስ-ሰር መቀጠል ጠፍቷል');
  });

  const range = $('#aud-range');
  if (range) {
    range.addEventListener('pointerdown', () => { range.dataset.dragging = '1'; });
    range.addEventListener('pointerup', () => { delete range.dataset.dragging; });
    range.addEventListener('input', () => {
      if (el.duration && isFinite(el.duration)) {
        el.currentTime = (Number(range.value) / 100) * el.duration;
      }
    });
  }

  if (autoPlay) {
    el.playbackRate = PLAYER.speed;
    el.play().then(syncPlayBtn).catch(() => {});
  }
}
