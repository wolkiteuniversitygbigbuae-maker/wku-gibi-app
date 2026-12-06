/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - CORE ICONS & I18N
 * File: frontend/js/core_icons_i18n.js
 * 
 * Strict Laws:
 * 1. Pure Vector SVG Icons (Zero Emojis!)
 * 2. Trilingual Dictionary (Amharic, Afaan Oromoo, English)
 */

export const SVG_ICONS = {
  cross: `<svg viewBox="0 0 24 24"><path d="M11 2h2v4h4v2h-4v3h5v2h-5v7h3v2H8v-2h3v-7H6v-2h5v-3H7V6h4V2z"/></svg>`,
  book: `<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  bible: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="7" y1="3" x2="7" y2="21"/><line x1="12" y1="8" x2="16" y2="8"/><line x1="14" y1="6" x2="14" y2="12"/></svg>`,
  audioWave: `<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  shield: `<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  prayer: `<svg viewBox="0 0 24 24"><path d="M12 2c1.5 2.5 3 4.5 3 7a3 3 0 0 1-6 0c0-2.5 1.5-4.5 3-7z"/><path d="M7 14v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6"/></svg>`,
  academic: `<svg viewBox="0 0 24 24"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
  users: `<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  heart: `<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  cpu: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>`,
  database: `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
  code: `<svg viewBox="0 0 24 24"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  shoppingBag: `<svg viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  dollarSign: `<svg viewBox="0 0 24 24"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
  lock: `<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>`,
  arrowLeft: `<svg viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
  search: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  clock: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  fileText: `<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  checkCircle: `<svg viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  play: `<svg viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
  pause: `<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  sparkles: `<svg viewBox="0 0 24 24"><path d="M12 2L15 8L21 11L15 14L12 20L9 14L3 11L9 8L12 2Z"/></svg>`
};

export function getSvgIcon(iconName, isStroke = true) {
  const svg = SVG_ICONS[iconName] || SVG_ICONS.book;
  const strokeClass = isStroke ? 'stroke' : '';
  return `<span class="svg-icon ${strokeClass}">${svg}</span>`;
}

// Trilingual Dictionary
export const I18N = {
  am: {
    appTitle: "ወልቂጤ ግቢ ጉባኤ",
    appSub: "የ2026 ዲጂታል ሥነ-ምኅዳር",
    tabStudy: "ማዕድ",
    tabAcademic: "አካዳሚክ",
    tabFamily: "ቤተሰብ",
    tabSkills: "ክህሎት",
    tabLibrary: "መጻሕፍት",
    btnOpenStudy: "የዕለቱን ንባብና ጥናት ክፈት",
    audioLabel: "የምዕራፉ የድምፅ ንባብ",
    scripLangLabel: "የንባብ ቋንቋ፦",
    btnBack: "ተመለስ",
    pinTitle: "የአመራር ፖርታሎች (PIN Lock)",
    pinPrompt: "ሚስጥር ቁጥርዎን (PIN) ያስገቡ፦",
    pinSubmit: "ግባ",
    pinCancel: "ሰርዝ"
  },
  or: {
    appTitle: "WKU Gibi Gubae",
    appSub: "Ikootoota Dijitaalaa 2026",
    tabStudy: "Maaddii",
    tabAcademic: "Barnoota",
    tabFamily: "Maatii",
    tabSkills: "Dandeettii",
    tabLibrary: "Kitaaba",
    btnOpenStudy: "Dubbisa fi Qo'annaa Har'aa Bani",
    audioLabel: "Sagalee Boqonnaa",
    scripLangLabel: "Afaan Dubbisaa:",
    btnBack: "Deebi'i",
    pinTitle: "Poortaalota Geggeessummaa (PIN Lock)",
    pinPrompt: "Koodii Iccitii (PIN) keessan galchaa:",
    pinSubmit: "Seeni",
    pinCancel: "Dhiisi"
  },
  en: {
    appTitle: "WKU Gibi Gubae",
    appSub: "2026 Digital Ecosystem",
    tabStudy: "Study",
    tabAcademic: "Academic",
    tabFamily: "Family",
    tabSkills: "Skills",
    tabLibrary: "Library",
    btnOpenStudy: "Open Today's Study & Scripture",
    audioLabel: "Chapter Audio Narration",
    scripLangLabel: "Scripture Language:",
    btnBack: "Back",
    pinTitle: "Leadership Portals (PIN Lock)",
    pinPrompt: "Enter your Portal PIN:",
    pinSubmit: "Login",
    pinCancel: "Cancel"
  }
};

export function t(key, lang = 'am') {
  const dict = I18N[lang] || I18N.am;
  return dict[key] || I18N.am[key] || key;
}
