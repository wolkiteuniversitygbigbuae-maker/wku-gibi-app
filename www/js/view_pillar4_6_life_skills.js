/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - PILLAR 4 & 6 FRONTEND VIEW
 * File: frontend/js/view_pillar4_6_life_skills.js
 * 
 * Tab 4: Economic Empowerment, 50-20-20-10 Pocket CFO, 6 Digital Skills Tracks,
 *        Startup Break-Even Simulator, Marketplace, Dorm Agreement & Peer Language Club.
 * 
 * STRICT LAWS: Zero Emojis, Pure SVG Icons, High Practical & Vocational Utility.
 */

import { getSvgIcon } from './core_icons_i18n.js';
import { openModal, closeModal } from './core_router_audio.js';

let skillsData = null;

export async function initPillar4_6View() {
  const mount = document.getElementById('view-skills');
  if (!mount) return;

  mount.innerHTML = `
    <!-- Top Hero: Economic & Skill Empowerment -->
    <div class="hero-card" style="border-color:var(--emerald);">
      <div class="hero-badges-row">
        <span class="badge-item badge-green">
          ${getSvgIcon('dollarSign')}
          <span>የኢኮኖሚ አቅምና የዲጂታል ክህሎት</span>
        </span>
        <span class="badge-item badge-gold">
          ${getSvgIcon('cpu')}
          <span>6ቱ የገቢ መስመሮች</span>
        </span>
      </div>

      <h1 class="hero-title">የተማሪው የኢኮኖሚና የክህሎት ማዕከል</h1>
      <div class="hero-meta">
        <span>${getSvgIcon('database')} 50-20-20-10 በጀት</span>
        <span>•</span>
        <span>${getSvgIcon('code')} 6 የ2026 ክህሎቶች</span>
        <span>•</span>
        <span>${getSvgIcon('shoppingBag')} የተማሪዎች ገበያ</span>
      </div>

      <div class="hero-quote-box">
        «ሥራን የሚሠራ ሰው በልቡናው ሰላም አለው፤ የተማረውን ወደ ተግባር የቀየረ ተማሪ ራሱንና ማኅበረሰቡን ይደግፋል።»
      </div>
    </div>

    <!-- 4 Sub-Tabs: 50-20-20-10 CFO, 6 Skill Tracks, Break-Even Sim, Dorm Agreement & Language -->
    <div class="subtabs-bar">
      <button class="subtab-btn active" data-p4tab="budget">50-20-20-10 በጀት</button>
      <button class="subtab-btn" data-p4tab="tracks">6ቱ የክህሎት መስመሮች</button>
      <button class="subtab-btn" data-p4tab="business">የቢዝነስ ትርፍ ማስያ</button>
      <button class="subtab-btn" data-p4tab="dorm">የዶርም ስምምነትና ቋንቋ</button>
    </div>

    <!-- Panel 1: 50-20-20-10 Pocket CFO -->
    <div id="p4-pane-budget" class="p4-pane">
      <div class="card-box">
        <div class="card-header-title">
          ${getSvgIcon('dollarSign')} <span>የተማሪው ኪስ CFO (50-20-20-10 የበጀት ቀመር)</span>
        </div>
        <div style="font-size:0.80rem; color:var(--text-muted); margin-bottom:10px;">
          ወርሃዊ የገንዘብ መጠንህን (Allowance) አስገባ፤ ሲስተሙ በሳይንሳዊና ክርስቲያናዊ የበጀት ቀመር ይከፍለዋል፦
        </div>

        <div class="form-group">
          <label class="form-label">ወርሃዊ ገቢህ (በብር)፦</label>
          <input type="number" class="form-control" id="input-monthly-allowance" value="2000" step="100">
        </div>

        <button class="btn-primary-cta" id="btn-calc-budget">
          ${getSvgIcon('dollarSign')} <span>በጀቴን ከፋፍል</span>
        </button>

        <div id="budget-results-mount" style="margin-top:12px;"></div>
      </div>
    </div>

    <!-- Panel 2: 6 High-Income Digital Skill Tracks -->
    <div id="p4-pane-tracks" class="p4-pane" style="display:none;">
      <div style="font-size:0.86rem; font-weight:800; color:var(--text-muted); margin-bottom:8px;">
        የ2026 ተፈላጊ 6 የገቢ ማስገኛ ክህሎቶች፦
      </div>
      <div id="skill-tracks-mount" style="display:flex; flex-direction:column; gap:8px;">
        <div style="text-align:center; padding:20px; color:var(--text-muted);">ክህሎቶች በመጫን ላይ...</div>
      </div>
    </div>

    <!-- Panel 3: Startup Profit & Break-Even Simulator -->
    <div id="p4-pane-business" class="p4-pane" style="display:none;">
      <div class="card-box">
        <div class="card-header-title">
          ${getSvgIcon('database')} <span>የሥራ ፈጠራና የትርፍ ማስያ (Break-Even Simulator)</span>
        </div>
        <div style="font-size:0.80rem; color:var(--text-muted); margin-bottom:10px;">
          ዕቃ አምርተህ ወይም ገዝተህ በትርፍ ለመሸጥ ወጪህንና ትርፍህን በቀመር አስላ፦
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <div class="form-group">
            <label class="form-label">ቋሚ ወጪ (Fixed Cost)፦</label>
            <input type="number" class="form-control" id="biz-fc" value="1200" placeholder="Birr">
          </div>
          <div class="form-group">
            <label class="form-label">የአንድ ዕቃ ወጪ (Unit Cost)፦</label>
            <input type="number" class="form-control" id="biz-vc" value="30" placeholder="Birr">
          </div>
          <div class="form-group">
            <label class="form-label">የመሸጫ ዋጋ (Price/Unit)፦</label>
            <input type="number" class="form-control" id="biz-price" value="60" placeholder="Birr">
          </div>
          <div class="form-group">
            <label class="form-label">የሚሸጥ ብዛት (Units)፦</label>
            <input type="number" class="form-control" id="biz-units" value="100" placeholder="Qty">
          </div>
        </div>

        <button class="btn-primary-cta" id="btn-calc-breakeven">
          ${getSvgIcon('sparkles')} <span>ትርፍና Break-Even አስላ</span>
        </button>

        <div id="breakeven-results-mount" style="margin-top:12px;"></div>
      </div>
    </div>

    <!-- Panel 4: Dormmate Agreement & Peer Language Exchange -->
    <div id="p4-pane-dorm" class="p4-pane" style="display:none;">
      <!-- Dormmate Agreement -->
      <div class="card-box" style="border-left:4px solid var(--blue);">
        <div class="card-header-title" style="color:var(--blue);">
          ${getSvgIcon('fileText')} <span>የ1-ጠቅታ የዶርም አብሮ መኖር ስምምነት</span>
        </div>
        <div style="font-size:0.80rem; color:var(--text-muted); margin-bottom:10px;">
          በዶርም ውስጥ የጸሎት፣ የእንቅልፍና የንጽሕና ሰላም እንዲሰፍን የጋራ ስምምነት ሰነድ አውጣ፦
        </div>
        <button class="btn-secondary" id="btn-generate-dorm-agreement">
          ${getSvgIcon('fileText')} <span>የዶርም ስምምነት አውርድ / አሳይ</span>
        </button>
        <div id="dorm-agreement-results" style="margin-top:10px;"></div>
      </div>

      <!-- 3-Language Peer Exchange Club -->
      <div class="card-box" style="border-left:4px solid var(--gold);">
        <div class="card-header-title">
          ${getSvgIcon('users')} <span>የ3-ቋንቋ የእርስ በርስ መማማሪያ (Peer Language Exchange)</span>
        </div>
        <div style="font-size:0.80rem; color:var(--text-muted); margin-bottom:10px;">
          አማርኛ፣ Afaan Oromoo፣ ልሳነ ግዕዝና English እርስ በርስ እንማማር፦
        </div>
        <div id="language-exchange-mount" style="display:flex; flex-direction:column; gap:8px;"></div>
      </div>
    </div>
  `;

  bindLifeEvents();
  loadDigitalSkills();
  loadLanguagePhrases();
  calculateBudget(2000);
}

function bindLifeEvents() {
  // Sub-Tab Switcher
  document.querySelectorAll('[data-p4tab]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('[data-p4tab]').forEach(b => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      const target = e.currentTarget.getAttribute('data-p4tab');
      document.querySelectorAll('.p4-pane').forEach(p => p.style.display = 'none');
      const pane = document.getElementById(`p4-pane-${target}`);
      if (pane) pane.style.display = 'block';
    });
  });

  // Calculate Budget
  document.getElementById('btn-calc-budget')?.addEventListener('click', () => {
    const val = document.getElementById('input-monthly-allowance')?.value || 2000;
    calculateBudget(val);
  });

  // Calculate Break-Even
  document.getElementById('btn-calc-breakeven')?.addEventListener('click', async () => {
    const fc = document.getElementById('biz-fc')?.value || 1200;
    const vc = document.getElementById('biz-vc')?.value || 30;
    const p = document.getElementById('biz-price')?.value || 60;
    const u = document.getElementById('biz-units')?.value || 100;

    try {
      const res = await fetch('/api/economy/break-even', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fixedCosts: fc, variableCostPerUnit: vc, pricePerUnit: p, estimatedSalesUnits: u })
      });
      const data = await res.json();
      const mount = document.getElementById('breakeven-results-mount');
      if (mount && data.success) {
        mount.innerHTML = `
          <div style="background:var(--surface-subtle); padding:10px; border-radius:8px;">
            <div style="display:flex; justify-content:space-between; font-weight:800; color:var(--gold); margin-bottom:4px;">
              <span>ወጪን ለመሸፈን የሚያስፈልግ ሽያጭ፦</span>
              <span>${data.breakEvenUnits} እቃዎች</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-weight:800; color:var(--emerald); margin-bottom:6px;">
              <span>በ${data.projectedSales?.unitsSold} ሽያጭ የሚገኝ የተጣራ ትርፍ፦</span>
              <span>${data.projectedSales?.netProfitBirr} ብር (${data.projectedSales?.profitMarginPercent}%)</span>
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); line-height:1.5;">${data.pastoralBusinessAdviceAm}</div>
          </div>
        `;
      }
    } catch (e) {
      console.error(e);
    }
  });

  // Generate Dorm Agreement
  document.getElementById('btn-generate-dorm-agreement')?.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/social/dorm-agreement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dormNo: "218", blockNo: "Block 42" })
      });
      const data = await res.json();
      const mount = document.getElementById('dorm-agreement-results');
      if (mount && data.principles) {
        mount.innerHTML = `
          <div style="background:var(--surface-subtle); padding:10px; border-radius:8px;">
            <div style="font-weight:800; font-size:0.86rem; color:var(--gold); margin-bottom:6px;">${data.documentTitleAm}</div>
            ${data.principles.map(p => `
              <div style="margin-bottom:6px; font-size:0.80rem;">
                <span style="font-weight:700; color:var(--emerald);">${p.no}. ${p.titleAm}፦</span>
                <span style="color:var(--text);">${p.descAm}</span>
              </div>
            `).join('')}
            <div style="font-size:0.74rem; color:var(--text-muted); font-style:italic; margin-top:6px;">${data.commitTextAm}</div>
          </div>
        `;
      }
    } catch (e) {
      console.error(e);
    }
  });
}

async function calculateBudget(val) {
  try {
    const res = await fetch(`/api/economy/budget?income=${val}`);
    const data = await res.json();
    const mount = document.getElementById('budget-results-mount');
    if (mount && data.breakdown) {
      const b = data.breakdown;
      mount.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; padding:8px 10px; background:var(--surface-subtle); border-radius:6px; border-left:3px solid var(--gold);">
            <div>
              <div style="font-weight:700; font-size:0.82rem;">${b.titheAlms.category}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${b.titheAlms.purposeAm}</div>
            </div>
            <div style="font-weight:800; font-size:0.95rem; color:var(--gold);">${b.titheAlms.amountBirr} ብር</div>
          </div>

          <div style="display:flex; justify-content:space-between; padding:8px 10px; background:var(--surface-subtle); border-radius:6px; border-left:3px solid var(--emerald);">
            <div>
              <div style="font-weight:700; font-size:0.82rem;">${b.basicNeeds.category}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${b.basicNeeds.purposeAm}</div>
            </div>
            <div style="font-weight:800; font-size:0.95rem; color:var(--emerald);">${b.basicNeeds.amountBirr} ብር</div>
          </div>

          <div style="display:flex; justify-content:space-between; padding:8px 10px; background:var(--surface-subtle); border-radius:6px; border-left:3px solid var(--blue);">
            <div>
              <div style="font-weight:700; font-size:0.82rem;">${b.savingsEmergency.category}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${b.savingsEmergency.purposeAm}</div>
            </div>
            <div style="font-weight:800; font-size:0.95rem; color:var(--blue);">${b.savingsEmergency.amountBirr} ብር</div>
          </div>

          <div style="display:flex; justify-content:space-between; padding:8px 10px; background:var(--surface-subtle); border-radius:6px; border-left:3px solid var(--purple-text);">
            <div>
              <div style="font-weight:700; font-size:0.82rem;">${b.skillsSocial.category}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${b.skillsSocial.purposeAm}</div>
            </div>
            <div style="font-weight:800; font-size:0.95rem; color:var(--purple-text);">${b.skillsSocial.amountBirr} ብር</div>
          </div>
        </div>
      `;
    }
  } catch (e) {
    console.error(e);
  }
}

async function loadDigitalSkills() {
  const mount = document.getElementById('skill-tracks-mount');
  if (!mount) return;
  try {
    const res = await fetch('/api/skills/tracks');
    const data = await res.json();
    const tracks = data.tracks || [];
    mount.innerHTML = tracks.map(t => `
      <div class="card-box" style="margin-bottom:0; padding:10px;">
        <div style="font-weight:800; font-size:0.86rem; color:var(--gold); margin-bottom:2px;">
          ${t.trackNumber}. ${t.titleAm}
        </div>
        <div style="font-size:0.78rem; color:var(--text); line-height:1.5; margin-bottom:4px;">${t.descriptionAm}</div>
        <div style="font-size:0.72rem; color:var(--emerald); font-weight:700;">የፕሮጀክት ውጤት፦ ${t.capstoneProjectAm}</div>
      </div>
    `).join('');
  } catch (e) {
    console.error(e);
  }
}

async function loadLanguagePhrases() {
  const mount = document.getElementById('language-exchange-mount');
  if (!mount) return;
  try {
    const res = await fetch('/api/social/language-exchange');
    const data = await res.json();
    const phrases = data.phrases || [];
    mount.innerHTML = phrases.map(p => `
      <div style="background:var(--surface-subtle); padding:8px 10px; border-radius:6px;">
        <div style="font-size:0.75rem; font-weight:800; color:var(--gold); margin-bottom:2px;">${p.categoryAm}</div>
        <div style="font-size:0.80rem; color:var(--text);"><strong style="color:var(--emerald);">አማርኛ፦</strong> ${p.amharic}</div>
        <div style="font-size:0.80rem; color:var(--text);"><strong style="color:var(--blue);">Afaan Oromoo፦</strong> ${p.oromo}</div>
        <div style="font-size:0.80rem; color:var(--text);"><strong style="color:var(--purple-text);">ልሳነ ግዕዝ፦</strong> ${p.geez}</div>
        <div style="font-size:0.78rem; color:var(--text-muted);"><strong style="color:var(--text-muted);">English:</strong> ${p.english}</div>
      </div>
    `).join('');
  } catch (e) {
    console.error(e);
  }
}
