/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - PILLAR 1 FRONTEND VIEW
 * File: frontend/js/view_pillar1_study.js
 * 
 * Tab 1: "5+2" Youth Bible Study, Daily Lectionary (Gitsawe),
 *        Morning "Mikre Abew", Prayer Studio & Buffered Audio Player.
 * 
 * STRICT LAWS: Zero Emojis, Pure Vector SVG Icons, Trilingual Support.
 */

import { getSvgIcon } from './core_icons_i18n.js';
import { APP_STATE, openModal, closeModal } from './core_router_audio.js';

let dailyData = null;
let syllabusData = null;

export async function initPillar1View() {
  const mount = document.getElementById('view-study');
  if (!mount) return;

  mount.innerHTML = `
    <!-- 1. Hero Launchpad Card -->
    <section class="hero-card" id="p1-hero-card">
      <div class="hero-badges-row">
        <span class="badge-item badge-gold">
          ${getSvgIcon('calendar')}
          <span id="p1-hero-season">ዘመነ ጽጌ • ሳምንት 8</span>
        </span>
        <span class="badge-item badge-green">
          ${getSvgIcon('book')}
          <span id="p1-hero-track">የ5+2 መደበኛ ጥናት</span>
        </span>
      </div>

      <div style="font-size:0.80rem; color:var(--gold); font-weight:700; margin-bottom:2px;" id="p1-hero-date">ጥቅምት 22 ቀን 2019 ዓ.ም.</div>
      <h1 class="hero-title" id="p1-hero-title">የማቴዎስ ወንጌል ምዕራፍ 10</h1>
      
      <div class="hero-meta">
        <span id="p1-hero-count">${getSvgIcon('clock')} 42 ጥቅሶች</span>
        <span>•</span>
        <span style="color:var(--emerald); font-weight:700; display:inline-flex; align-items:center; gap:4px;">
          ${getSvgIcon('audioWave')}
          <span id="p1-hero-audio-tag">የምዕራፉ የድምፅ ንባብ</span>
        </span>
        <span>•</span>
        <span id="p1-hero-fast">ጾም</span>
      </div>

      <div class="hero-quote-box" id="p1-hero-quote">«የእግዚአብሔር ቃል ለሕይወታችን መብራት ለመንገዳችንም ብርሃን ነው።»</div>
      
      <button class="btn-primary-cta" id="p1-btn-open-study">
        ${getSvgIcon('book')}
        <span>የዕለቱን ንባብና ጥናት ክፈት</span>
      </button>
    </section>

    <!-- 2. Morning Mikre Abew & Daily Scripture Vitamin Card -->
    <div class="card-box" style="border-left: 4px solid var(--gold);" id="p1-vitamin-card">
      <div class="card-header-title">
        ${getSvgIcon('sparkles')}
        <span>የማለዳ «ምክረ አበው» እና የዕለቱ ቃል</span>
      </div>
      <div style="font-size:0.90rem; font-weight:700; color:var(--text); margin-bottom:6px;" id="p1-vitamin-verse">...</div>
      <div style="font-size:0.86rem; color:var(--text-muted); font-style:italic;" id="p1-vitamin-patristic">...</div>
    </div>

    <!-- 3. Four Spiritual Life Module Tiles -->
    <div style="font-size:0.88rem; font-weight:800; color:var(--text-muted); margin:12px 0 8px 4px;">የመንፈሳዊ አገልግሎት ክፍሎች</div>
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:14px;">
      <div class="card-box" style="cursor:pointer; margin-bottom:0;" id="tile-prayer">
        <div style="color:var(--gold); margin-bottom:4px;">${getSvgIcon('prayer')}</div>
        <div style="font-weight:700; font-size:0.85rem;">የዕለቱ ጸሎትና ዳዊት</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">ውዳሴ ማርያምና መዝሙረ ዳዊት</div>
      </div>
      <div class="card-box" style="cursor:pointer; margin-bottom:0;" id="tile-syllabus">
        <div style="color:var(--emerald); margin-bottom:4px;">${getSvgIcon('calendar')}</div>
        <div style="font-weight:700; font-size:0.85rem;">የዓመቱ 6 ወቅቶች</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">52 ሳምንታት የተሟላ ሰሌዳ</div>
      </div>
      <div class="card-box" style="cursor:pointer; margin-bottom:0;" id="tile-apologetics">
        <div style="color:var(--blue); margin-bottom:4px;">${getSvgIcon('shield')}</div>
        <div style="font-weight:700; font-size:0.85rem;">እቅበተ እምነትና አበው</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">የቅዱሳን አበው ትምህርት</div>
      </div>
      <div class="card-box" style="cursor:pointer; margin-bottom:0;" id="tile-share">
        <div style="color:var(--gold); margin-bottom:4px;">${getSvgIcon('fileText')}</div>
        <div style="font-weight:700; font-size:0.85rem;">A4 PDF / አጋራ</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">በቴሌግራም አጋራ</div>
      </div>
    </div>

    <!-- MODAL 1: INTERACTIVE BIBLE STUDY READER -->
    <div class="modal-overlay" id="modal-study-reader">
      <div class="modal-sheet">
        <div class="modal-top-bar">
          <div class="modal-heading" id="reader-modal-title">የማቴዎስ ወንጌል ምዕራፍ 10</div>
          <button class="icon-btn-action" id="btn-close-reader">${getSvgIcon('arrowLeft')}</button>
        </div>

        <!-- Buffered Audio Player Card -->
        <div class="audio-player-card">
          <div class="audio-label">
            ${getSvgIcon('audioWave')}
            <span id="reader-audio-title">የምዕራፉ የድምፅ ንባብ</span>
          </div>
          <audio id="main-audio-player" controls preload="metadata"></audio>
        </div>

        <!-- Scripture Language Selector -->
        <div style="display:flex; gap:6px; overflow-x:auto; margin-bottom:12px; padding-bottom:4px;">
          <button class="subtab-btn active" data-scrip="am">አማርኛ</button>
          <button class="subtab-btn" data-scrip="gz">ግዕዝ</button>
          <button class="subtab-btn" data-scrip="or">Afaan Oromoo</button>
          <button class="subtab-btn" data-scrip="en">English</button>
          <button class="subtab-btn" data-scrip="parallel">ጎን ለጎን</button>
        </div>

        <!-- 5-Step Pedagogy Mount -->
        <div id="reader-pedagogy-mount">
          <div style="text-align:center; padding:20px; color:var(--text-muted);">የዕለቱ ቅዱስ ንባብ በመጫን ላይ ነው...</div>
        </div>

        <!-- Print & Share Buttons -->
        <div style="display:flex; gap:8px; margin-top:14px;">
          <button class="btn-secondary" id="btn-print-study" style="flex:1;">
            ${getSvgIcon('fileText')}
            <span>A4 ሰነድ አትም / PDF</span>
          </button>
          <button class="btn-primary-cta" id="btn-telegram-share" style="flex:1; background:#229ed9;">
            ${getSvgIcon('sparkles')}
            <span>በቴሌግራም ላክ</span>
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL 2: 52-WEEK SYLLABUS EXPLORER -->
    <div class="modal-overlay" id="modal-syllabus-explorer">
      <div class="modal-sheet">
        <div class="modal-top-bar">
          <div class="modal-heading">የዓመቱ 6 ወቅቶች (52 ሳምንታት የንባብ ሰሌዳ)</div>
          <button class="icon-btn-action" id="btn-close-syllabus">${getSvgIcon('arrowLeft')}</button>
        </div>
        <div id="syllabus-accordion-mount"></div>
      </div>
    </div>

    <!-- MODAL 3: PRAYER & DAWIT STUDIO -->
    <div class="modal-overlay" id="modal-prayer-studio">
      <div class="modal-sheet">
        <div class="modal-top-bar">
          <div class="modal-heading">የዕለቱ ጸሎትና ዳዊት ስቱዲዮ</div>
          <button class="icon-btn-action" id="btn-close-prayer">${getSvgIcon('arrowLeft')}</button>
        </div>
        <div class="subtabs-bar">
          <button class="subtab-btn active" data-prayer="zewetir">የዘወትር ጸሎት</button>
          <button class="subtab-btn" data-prayer="wudase">ውዳሴ ማርያም</button>
          <button class="subtab-btn" data-prayer="anqetse">አንቀጸ ብርሃን</button>
          <button class="subtab-btn" data-prayer="dawit">መዝሙረ ዳዊት</button>
        </div>
        <div id="prayer-content-mount" style="font-size:0.92rem; line-height:1.85;">
          <p>«በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ አሜን። አቤቱ እናመሰግንሃለን፥ ጌታ ሆይ እናከብርሃለን፤ ቅዱስ ስምህን እናመሰግናለን...»</p>
        </div>
      </div>
    </div>
  `;

  bindEvents();
  await loadDailyStudy();
}

function bindEvents() {
  document.getElementById('p1-btn-open-study')?.addEventListener('click', () => openModal('modal-study-reader'));
  document.getElementById('btn-close-reader')?.addEventListener('click', () => closeModal('modal-study-reader'));

  document.getElementById('tile-prayer')?.addEventListener('click', () => openModal('modal-prayer-studio'));
  document.getElementById('btn-close-prayer')?.addEventListener('click', () => closeModal('modal-prayer-studio'));

  document.getElementById('tile-syllabus')?.addEventListener('click', () => {
    openModal('modal-syllabus-explorer');
    loadSyllabus();
  });
  document.getElementById('btn-close-syllabus')?.addEventListener('click', () => closeModal('modal-syllabus-explorer'));

  document.getElementById('tile-apologetics')?.addEventListener('click', () => openModal('modal-study-reader'));
  document.getElementById('tile-share')?.addEventListener('click', () => shareTelegram());

  document.getElementById('btn-print-study')?.addEventListener('click', () => window.print());
  document.getElementById('btn-telegram-share')?.addEventListener('click', () => shareTelegram());

  // Scripture language switcher inside reader
  document.querySelectorAll('#modal-study-reader .subtab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('#modal-study-reader .subtab-btn').forEach(b => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      APP_STATE.scripLang = e.currentTarget.getAttribute('data-scrip');
      if (dailyData) renderPedagogy(dailyData);
    });
  });
}

export async function loadDailyStudy(book, chapter) {
  try {
    let url = '/api/daily-engine';
    if (book && chapter) url += `?book=${encodeURIComponent(book)}&chapter=${chapter}`;
    const res = await fetch(url);
    const data = await res.json();
    dailyData = data;
    renderDailyStudy(data);
  } catch (err) {
    console.error('Failed to load daily study:', err);
  }
}

function renderDailyStudy(data) {
  const cal = data.calendarMeta || {};
  const study = data.autoDailyBibleStudy || {};
  const vit = data.morningVitamin || {};
  const verses = study.steps?.step2?.verses || [];

  let title = study.assignedCitation || "የማቴዎስ ወንጌል ምዕራፍ 10";
  if (APP_STATE.currentLang === 'or' && study.bookNameOromo) {
    title = `${study.bookNameOromo} Boqonnaa ${study.chapterNumber}`;
  } else if (APP_STATE.currentLang === 'en' && study.bookNameEnglish) {
    title = `${study.bookNameEnglish} Chapter ${study.chapterNumber}`;
  }

  // Hero Card update
  const heroSeason = document.getElementById('p1-hero-season');
  if (heroSeason) heroSeason.textContent = `${cal.seasonAm || 'ዘመነ ጽጌ'} • ሳምንት ${cal.weekNumber || 8}`;
  const heroDate = document.getElementById('p1-hero-date');
  if (heroDate) heroDate.textContent = `${cal.formattedDate || ''} (${cal.weekday || ''})`;
  const heroTitle = document.getElementById('p1-hero-title');
  if (heroTitle) heroTitle.textContent = title;
  const heroCount = document.getElementById('p1-hero-count');
  if (heroCount) heroCount.innerHTML = `${getSvgIcon('clock')} ${verses.length} ጥቅሶች`;
  const heroFast = document.getElementById('p1-hero-fast');
  if (heroFast) heroFast.textContent = cal.isFasting ? 'ጾም' : 'ፍስክ';

  if (verses[0]?.amharic) {
    const q = document.getElementById('p1-hero-quote');
    if (q) q.textContent = `«${verses[0].amharic}»`;
  }

  // Morning Vitamin
  const vVerse = document.getElementById('p1-vitamin-verse');
  const vPat = document.getElementById('p1-vitamin-patristic');
  if (vVerse && vit.verseAm) {
    let verseText = vit.verseAm;
    let patText = vit.mikreAbewAm;
    if (APP_STATE.currentLang === 'or') {
      verseText = vit.verseOr || verseText;
      patText = vit.mikreAbewOr || patText;
    } else if (APP_STATE.currentLang === 'en') {
      verseText = vit.verseEn || verseText;
      patText = vit.mikreAbewEn || patText;
    }
    vVerse.textContent = verseText;
    vPat.textContent = patText;
  }

  // Setup Buffered Audio Player URL
  const b = study.bookNumber || 55;
  const c = study.chapterNumber || 10;
  const player = document.getElementById('main-audio-player');
  if (player) {
    const audioUrl = `/api/audio/${b}/${c}`;
    if (player.src !== window.location.origin + audioUrl) {
      player.src = audioUrl;
    }
  }

  const modalHeading = document.getElementById('reader-modal-title');
  if (modalHeading) modalHeading.textContent = title;

  renderPedagogy(data);
}

function renderPedagogy(data) {
  const mount = document.getElementById('reader-pedagogy-mount');
  if (!mount) return;

  const study = data.autoDailyBibleStudy || {};
  const hook = study.campusLifeHook || {};
  const sections = study.guidedSections || [];
  const verses = study.steps?.step2?.verses || [];
  const patristics = study.steps?.step3?.patristicQuotes || [];
  const shield = study.steps?.bonus1?.shields?.[0] || null;

  let hookScenario = hook.scenario || "በዩኒቨርሲቲ ካምፓስ ውስጥ በእምነት የመጽናት መንፈሳዊ ተጋድሎ።";
  let hookQuestion = hook.question || "ይህ ቃል በዛሬው የግቢ ቆይታዬ ምን እንዳደርግ ያበረታታኛል?";
  if (APP_STATE.currentLang === 'or') {
    hookScenario = hook.scenarioOr || hookScenario;
    hookQuestion = hook.questionOr || hookQuestion;
  } else if (APP_STATE.currentLang === 'en') {
    hookScenario = hook.scenarioEn || hookScenario;
    hookQuestion = hook.questionEn || hookQuestion;
  }

  const renderVerse = (v) => {
    let prim = v.amharic || "";
    let sec = v.geez || "";
    if (APP_STATE.scripLang === 'gz') { prim = v.geez || v.amharic; sec = ""; }
    else if (APP_STATE.scripLang === 'or') { prim = v.oromo || v.amharic; sec = ""; }
    else if (APP_STATE.scripLang === 'en') { prim = v.english || v.amharic; sec = ""; }
    else if (APP_STATE.scripLang === 'am') { prim = v.amharic; sec = ""; }
    else if (APP_STATE.scripLang === 'parallel') {
      if (APP_STATE.currentLang === 'or' && v.oromo) { prim = v.oromo; sec = v.geez || v.amharic; }
      else if (APP_STATE.currentLang === 'en' && v.english) { prim = v.english; sec = v.geez || v.amharic; }
      else { prim = v.amharic; sec = v.geez; }
    }

    return `
      <div style="margin-bottom:10px; line-height:1.8;">
        <span style="font-weight:800; font-size:0.78rem; color:var(--gold); margin-right:6px; background:var(--gold-subtle); padding:1px 6px; border-radius:4px;">ቁ·${v.verseNumber}</span>
        <span style="font-size:0.98rem; color:var(--text);">${prim}</span>
        ${sec ? `<div style="font-size:0.86rem; color:var(--emerald); opacity:0.9; margin-top:2px; font-style:italic;">${sec}</div>` : ''}
      </div>
    `;
  };

  const half = Math.max(1, Math.floor(verses.length / 2));
  const sec1Verses = verses.slice(0, half);
  const sec2Verses = verses.slice(half);

  mount.innerHTML = `
    <!-- Step 1: Campus Life Hook -->
    <div class="card-box" style="border-left:4px solid var(--blue); background:var(--surface-subtle);">
      <div style="font-size:0.75rem; font-weight:800; color:var(--blue); text-transform:uppercase; margin-bottom:4px;">
        ${getSvgIcon('academic')} የግቢ ሕይወት መነሻ ጥያቄ (Campus Life Hook)
      </div>
      <div style="font-size:0.90rem; line-height:1.7; margin-bottom:8px;">${hookScenario}</div>
      <div style="font-size:0.86rem; font-weight:700; color:var(--gold-text); background:var(--surface-card); padding:8px 10px; border-radius:8px;">
        ${hookQuestion}
      </div>
    </div>

    <!-- Step 2: Section 1 Verses & Guided Application -->
    <div style="margin-bottom:18px;">
      <div style="font-weight:800; font-size:0.92rem; color:var(--gold); border-left:3px solid var(--gold); padding-left:8px; margin:14px 0 10px 0;">
        ${sections[0]?.title || `ክፍል ፩ (ቁ 1–${half})`}
      </div>
      ${sec1Verses.map(renderVerse).join('')}
      <div class="card-box" style="background:var(--surface-subtle); margin-top:10px;">
        <div style="font-size:0.84rem; font-weight:800; color:var(--gold); margin-bottom:3px;">
          ${getSvgIcon('book')} ንባቡና አንድምታው
        </div>
        <div style="font-size:0.88rem; line-height:1.7; margin-bottom:8px;">${sections[0]?.andimta || 'የዚህ ክፍል ኦርቶዶክሳዊ ትምህርት የክርስቶስን አዳኝነት ይመሰክራል።'}</div>
        <div style="font-size:0.84rem; font-weight:800; color:var(--emerald); margin-bottom:3px;">
          ${getSvgIcon('shield')} ለግቢ ተማሪው ምን ማለት ነው?
        </div>
        <div style="font-size:0.88rem; line-height:1.7; color:var(--emerald);">${sections[0]?.campusApplication || 'በካምፓስ ሕይወትህ በጸሎትና በትጋት ቅድስናህን ጠብቅ።'}</div>
      </div>
    </div>

    <!-- Step 2: Section 2 Verses & Guided Application -->
    <div style="margin-bottom:18px;">
      <div style="font-weight:800; font-size:0.92rem; color:var(--gold); border-left:3px solid var(--gold); padding-left:8px; margin:14px 0 10px 0;">
        ${sections[1]?.title || `ክፍል ፪ (ቁ ${half + 1}–${verses.length})`}
      </div>
      ${sec2Verses.map(renderVerse).join('')}
      <div class="card-box" style="background:var(--surface-subtle); margin-top:10px;">
        <div style="font-size:0.84rem; font-weight:800; color:var(--gold); margin-bottom:3px;">
          ${getSvgIcon('book')} ንባቡና አንድምታው
        </div>
        <div style="font-size:0.88rem; line-height:1.7; margin-bottom:8px;">${sections[1]?.andimta || 'በፈተና ወቅት ክርስቲያን በጸሎትና በትዕግሥት እንደሚጸና ያሳያል።'}</div>
        <div style="font-size:0.84rem; font-weight:800; color:var(--emerald); margin-bottom:3px;">
          ${getSvgIcon('shield')} ለግቢ ተማሪው ምን ማለት ነው?
        </div>
        <div style="font-size:0.88rem; line-height:1.7; color:var(--emerald);">${sections[1]?.campusApplication || 'በፈተና ወቅት ክርስቶስ ከአንተ ጋር እንዳለ አትዘንጋ።'}</div>
      </div>
    </div>

    <!-- Step 3: Patristics & Apologetic Shield -->
    <div class="card-box" style="border-left:4px solid var(--blue); margin-top:14px;">
      <div class="card-header-title" style="color:var(--blue);">
        ${getSvgIcon('prayer')} <span>ትምህርተ አበው (Patristic Voices)</span>
      </div>
      ${patristics.map(p => `
        <div style="background:var(--surface-subtle); border-left:3px solid var(--blue); padding:8px 10px; border-radius:6px; margin-bottom:8px;">
          <div style="font-weight:800; font-size:0.82rem; color:var(--blue-text);">${p.father}</div>
          <div style="font-size:0.86rem; line-height:1.65; margin:3px 0;">«${p.quote}»</div>
          <div style="font-size:0.72rem; color:var(--text-muted); text-align:right;">ምንጭ፦ ${p.source}</div>
        </div>
      `).join('')}
    </div>

    ${shield ? `
      <div class="card-box" style="border-left:4px solid var(--gold);">
        <div class="card-header-title">
          ${getSvgIcon('shield')} <span>የእቅበተ እምነት ጋሻ</span>
        </div>
        <div style="font-weight:700; color:var(--gold); margin-bottom:4px; font-size:0.86rem;">ተቃውሞ፦ ${shield.objection}</div>
        <div style="font-size:0.88rem; line-height:1.7; margin-bottom:4px;">የቤተክርስቲያን መልስ፦ ${shield.defense}</div>
        <div style="font-size:0.78rem; color:var(--gold); text-align:right;">የመጽሐፍ ቅዱስ ምስክርነት፦ ${shield.citation}</div>
      </div>
    ` : ''}
  `;
}

async function loadSyllabus() {
  const mount = document.getElementById('syllabus-accordion-mount');
  if (!mount) return;
  try {
    if (!syllabusData) {
      const res = await fetch('/api/annual-syllabus');
      syllabusData = await res.json();
    }
    const seasons = syllabusData.seasons || [];
    const weeks = syllabusData.weeks || [];

    mount.innerHTML = seasons.map((s, idx) => `
      <div class="card-box" style="margin-bottom:8px; padding:10px;">
        <div style="font-weight:800; font-size:0.88rem; color:var(--gold); margin-bottom:6px;">
          ${idx + 1}. ${s.nameAm}
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          ${weeks.filter(w => w.seasonId === s.id).map(w => `
            <div style="background:var(--surface-subtle); padding:6px 10px; border-radius:6px;">
              <div style="font-size:0.78rem; font-weight:700; color:var(--emerald);">ሳምንት ${w.weekNumber}፦ ${w.weeklyTheme}</div>
              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
                ${(w.days || []).map(d => `
                  <button class="btn-secondary" style="width:auto; min-height:28px; padding:2px 8px; font-size:0.72rem;" onclick="window.pickSyllabusChapter('${d.bookName}', ${d.chapter})">
                    ${d.weekday} • ${d.citation}
                  </button>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Error loading syllabus:', err);
  }
}

window.pickSyllabusChapter = (book, ch) => {
  closeModal('modal-syllabus-explorer');
  openModal('modal-study-reader');
  loadDailyStudy(book, ch);
};

function shareTelegram() {
  if (!dailyData) return;
  const study = dailyData.autoDailyBibleStudy || {};
  const cal = dailyData.calendarMeta || {};
  const text = `ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ • የዕለቱ 5+2 ጥናት\nቀን፦ ${cal.formattedDate || ''}\nምንባብ፦ ${study.assignedCitation || ''}\nጭብጥ፦ ${study.keyTheme || ''}\n\nየተዘጋጀው በወልቂጤ ግቢ ጉባኤ ማስተባበሪያ`;
  window.open(`https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(text)}`, '_blank');
}
