/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - CORE ROUTER & AUDIO ENGINE
 * File: frontend/js/core_router_audio.js
 * 
 * Manages:
 * 1. 5-Tab Navigation Switching (Native Android Flow)
 * 2. 3 High-Contrast Themes (Dark, Sepia Parchment, Light)
 * 3. Trilingual State Management (Amharic, Afaan Oromoo, English)
 * 4. Buffered Audio Player with Auto-Recovery
 */
import { renderPillar3Family, initPillar3View } from './view_pillar3_family.js';
import { t } from './core_icons_i18n.js';

// አንድ ጊዜ ብቻ የተጻፈ የተስተካከለ APP_STATE
export const APP_STATE = {
  activeTab: 'study',
  currentTab: 'viewFamily', // ከታች የነበረችው እዚህ ተካታለች
  currentTheme: localStorage.getItem('wku_theme') || 'dark',
  currentLang: localStorage.getItem('wku_lang') || 'am',
  scripLang: localStorage.getItem('wku_scrip_lang') || 'parallel',
  portalAuth: null,
  activeAudioUrl: null
};

// Switch Tab
export function switchTab(tabId) {
  APP_STATE.activeTab = tabId;
  APP_STATE.currentTab = tabId;

  // Update Bottom Nav Tab Styles
  document.querySelectorAll('.nav-tab-item').forEach(btn => {
    if (btn.getAttribute('data-tab') === tabId) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Update View Panels
  document.querySelectorAll('.view-panel').forEach(panel => {
    if (panel.id === `view-${tabId}`) {
      panel.classList.add('active');
    } else {
      panel.classList.remove('active');
    }
  });

  // ልዩ ማስተካከያ፡ ቤተሰብ ታብ ከተነካ ዳሽቦርዱን ይሥራው
  if (tabId === 'family' || tabId === 'viewFamily') {
     const vp = document.getElementById('mainViewport') || document.querySelector('.view-panel.active');
     if (vp) renderPillar3Family(vp, APP_STATE, {});
  }

  window.scrollTo(0, 0);

  // Dispatch custom event for views to refresh if needed
  window.dispatchEvent(new CustomEvent('tabChanged', { detail: { tabId } }));
}

// Toggle Theme (Dark -> Sepia -> Light -> Dark)
export function toggleTheme() {
  const themes = ['dark', 'sepia', 'light'];
  const cur = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = themes[(themes.indexOf(cur) + 1) % themes.length];
  
  document.documentElement.setAttribute('data-theme', next);
  APP_STATE.currentTheme = next;
  localStorage.setItem('wku_theme', next);
}

// Set Trilingual Language
export function setLanguage(lang) {
  APP_STATE.currentLang = lang;
  localStorage.setItem('wku_lang', lang);

  // Update Top Bar Pills
  document.querySelectorAll('.lang-btn').forEach(btn => {
    if (btn.getAttribute('data-lang') === lang) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Update Static Elements with data-i18n
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key, lang);
  });

  // Re-render views
  window.dispatchEvent(new CustomEvent('langChanged', { detail: { lang } }));
}

// Modals Management
export function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('active');
}

export function closeModal(modalId) {
  // ሁለት ዓይነት መዝጊያ መንገድ (ለአዲሱም ለድሮውም)
  if (typeof modalId === 'string') {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  } else {
    const modal = document.querySelector('.modal-overlay:not(.hidden)');
    if (modal) modal.classList.add('hidden');
  }
}

// Buffered Audio Engine with Auto-Resume
export class AudioEngine {
  constructor(audioElementId) {
    this.audio = document.getElementById(audioElementId);
    this.setupListeners();
  }

  setupListeners() {
    if (!this.audio) return;

    this.audio.addEventListener('error', () => {
      const cur = this.audio.currentTime;
      if (this.audio.duration && cur < this.audio.duration - 2) {
        setTimeout(() => {
          this.audio.load();
          this.audio.currentTime = cur;
          this.audio.play().catch(() => {});
        }, 1200);
      }
    });

    this.audio.addEventListener('stalled', () => {
      const cur = this.audio.currentTime;
      if (this.audio.duration && cur < this.audio.duration - 2) {
        setTimeout(() => {
          if (this.audio.paused) {
            this.audio.load();
            this.audio.currentTime = cur;
            this.audio.play().catch(() => {});
          }
        }, 1500);
      }
    });
  }

  playChapterAudio(bookNum, chNum) {
    if (!this.audio) return;
    const url = `/api/audio/${bookNum}/${chNum}`;
    if (this.audio.src !== window.location.origin + url) {
      this.audio.src = url;
    }
    this.audio.play().catch(() => {});
  }
}

export { renderPillar3Family, initPillar3View };

// ገጹ ሲነሳ ቤተሰብ ታብ ላይ ይጀምር
window.addEventListener('DOMContentLoaded', () => {
    switchTab('family');
});