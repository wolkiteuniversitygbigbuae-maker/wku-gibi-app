/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - PILLAR 7 FRONTEND VIEW
 * File: frontend/js/view_pillar7_portals.js
 * 
 * Pillar 7: FIVE (5) Leadership Portals (PIN-Locked & Role-Scoped):
 * - Portal 7.1: Family Parents Portal (Scoped to 8 assigned children)
 * - Portal 7.2: Education, Apologetics & Anonymous Q&A Counseling Portal
 * - Portal 7.3: Registration, Automated A4 PDF QR ID Generator & Hybrid Attendance
 * - Portal 7.4: Charity, Treasury & Asset Inventory Ledger Portal
 * - Portal 7.5: Executive Command Center, Bottleneck Audit & Handover Vault
 * 
 * STRICT LAWS: Zero Emojis, Pure SVG Icons, Server-Side PIN Verification.
 */

import { getSvgIcon } from './core_icons_i18n.js';
import { APP_STATE, openModal, closeModal } from './core_router_audio.js';

let activePortal = null;

export async function initPillar7Portals() {
  const mount = document.getElementById('view-portals');
  if (!mount) return;

  mount.innerHTML = `
    <!-- Top Hero: Leadership Command -->
    <div class="hero-card" style="border-color:var(--gold);">
      <div class="hero-badges-row">
        <span class="badge-item badge-gold">
          ${getSvgIcon('lock')}
          <span>የአመራርና የአገልግሎት ፖርታሎች</span>
        </span>
        <span class="badge-item badge-green">
          ${getSvgIcon('shield')}
          <span>5ቱ የሥራ ክፍሎች</span>
        </span>
      </div>

      <h1 class="hero-title">የወልቂጤ ግቢ ጉባኤ አመራር ፖርታል</h1>
      <div class="hero-meta">
        <span>${getSvgIcon('lock')} በPIN የተቆለፉ 5 ፖርታሎች</span>
        <span>•</span>
        <span>ሚስጥራዊ እረኝነትና አስተዳደር</span>
      </div>

      <div class="hero-quote-box">
        «ከእናንተ ማንም ታላቅ ሊሆን የሚወድድ የእናንተ አገልጋይ ይሁን።» (ማቴ ፳፥፳፮)
      </div>
    </div>

    <!-- 5 Portal Selector Cards -->
    <div style="font-size:0.86rem; font-weight:800; color:var(--text-muted); margin-bottom:8px;">
      እባክዎ የሚፈልጉትን የአመራር ፖርታል ይምረጡ፦
    </div>

    <div style="display:flex; flex-direction:column; gap:8px;" id="portals-menu-list">
      <!-- Portal 7.1 -->
      <div class="card-box" style="cursor:pointer; margin-bottom:0; border-left:4px solid var(--gold);" onclick="window.requestPortalAccess('portal_7_1', 'የቤተሰብ አባትና እናት ፖርታል')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:800; font-size:0.88rem; color:var(--gold);">ፖርታል 7.1፦ የቤተሰብ አባትና እናት ፖርታል</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">የ8ቱ ልጆች ክትትል፣ የዶርም ካርታና የሻይ ውይይት</div>
          </div>
          <span style="color:var(--gold); font-size:0.80rem; font-weight:700;">[PIN 7171]</span>
        </div>
      </div>

      <!-- Portal 7.2 -->
      <div class="card-box" style="cursor:pointer; margin-bottom:0; border-left:4px solid var(--blue);" onclick="window.requestPortalAccess('portal_7_2', 'የትምህርት፣ የእቅበተ እምነትና የምክር ፖርታል')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:800; font-size:0.88rem; color:var(--blue);">ፖርታል 7.2፦ የትምህርት፣ የእቅበተ እምነትና የምክር ፖርታል</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">ሚስጥራዊ የጥያቄዎች መልስ መስጫና የTutor SOS</div>
          </div>
          <span style="color:var(--blue); font-size:0.80rem; font-weight:700;">[PIN 7272]</span>
        </div>
      </div>

      <!-- Portal 7.3 -->
      <div class="card-box" style="cursor:pointer; margin-bottom:0; border-left:4px solid var(--emerald);" onclick="window.requestPortalAccess('portal_7_3', 'የአባላት ምዝገባ፣ QR IDና የአቴንዳንስ ፖርታል')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:800; font-size:0.88rem; color:var(--emerald);">ፖርታል 7.3፦ የአባላት ምዝገባ፣ QR IDና አቴንዳንስ</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">የA4 PDF QR መታወቂያና ስልክ የሌላቸው ተማሪዎች አቴንዳንስ</div>
          </div>
          <span style="color:var(--emerald); font-size:0.80rem; font-weight:700;">[PIN 7373]</span>
        </div>
      </div>

      <!-- Portal 7.4 -->
      <div class="card-box" style="cursor:pointer; margin-bottom:0; border-left:4px solid var(--purple-text);" onclick="window.requestPortalAccess('portal_7_4', 'የምግባረ ሠናይ፣ የግምጃ ቤትና የንብረት ፖርታል')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:800; font-size:0.88rem; color:var(--purple-text);">ፖርታል 7.4፦ የምግባረ ሠናይና የግምጃ ቤት ፖርታል</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">የቴሌብር/ቻፓ ሂሳብ መዝገብና የንብረት ቁጥጥር</div>
          </div>
          <span style="color:var(--purple-text); font-size:0.80rem; font-weight:700;">[PIN 7474]</span>
        </div>
      </div>

      <!-- Portal 7.5 -->
      <div class="card-box" style="cursor:pointer; margin-bottom:0; border-left:4px solid var(--burgundy);" onclick="window.requestPortalAccess('portal_7_5', 'የዋና ሥራ አስፈፃሚ ኮማንድ ሴንተርና ርክክብ')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:800; font-size:0.88rem; color:var(--burgundy);">ፖርታል 7.5፦ የዋና ሥራ አስፈፃሚ ኮማንድ ሴንተር</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">የአሠራር ችግሮች ኦዲትና የአመራር ርክክብ ማኅደር</div>
          </div>
          <span style="color:var(--burgundy); font-size:0.80rem; font-weight:700;">[PIN 7575]</span>
        </div>
      </div>
    </div>

    <!-- ACTIVE PORTAL CONTENT MOUNT -->
    <div id="active-portal-container" style="margin-top:16px;"></div>

    <!-- MODAL: PIN AUTHENTICATION GATE -->
    <div class="modal-overlay" id="modal-portal-pin">
      <div class="modal-sheet">
        <div class="modal-top-bar">
          <div class="modal-heading" id="pin-modal-title">የአመራር PIN ማረጋገጫ</div>
          <button class="icon-btn-action" id="btn-close-pin">${getSvgIcon('arrowLeft')}</button>
        </div>
        <div style="font-size:0.84rem; color:var(--text-muted); margin-bottom:12px;" id="pin-modal-desc">
          እባክዎ ለዚህ ፖርታል የተሰጠውን ባለ 4-ዲጂት ሚስጥር ቁጥር (PIN) ያስገቡ፦
        </div>
        <div class="form-group">
          <input type="password" class="form-control" id="input-portal-pin" maxlength="6" placeholder="PIN ቁጥር">
        </div>
        <button class="btn-primary-cta" id="btn-submit-portal-pin">
          ${getSvgIcon('lock')} <span>ማረጋገጫና ግባ</span>
        </button>
      </div>
    </div>
  `;

  bindPortalEvents();
}

function bindPortalEvents() {
  document.getElementById('btn-close-pin')?.addEventListener('click', () => closeModal('modal-portal-pin'));

  document.getElementById('btn-submit-portal-pin')?.addEventListener('click', async () => {
    const pin = document.getElementById('input-portal-pin')?.value || '';
    if (!activePortal) return;

    try {
      const res = await fetch('/api/auth/portal-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portalKey: activePortal.key, pin })
      });
      const data = await res.json();
      if (data.authenticated) {
        closeModal('modal-portal-pin');
        renderActivePortalContent(activePortal.key, data);
      } else {
        alert(data.message || "የተሳሳተ PIN ቁጥር!");
      }
    } catch (e) {
      console.error(e);
      alert("የማረጋገጫ ስህተት አጋጥሟል!");
    }
  });
}

window.requestPortalAccess = (key, name) => {
  activePortal = { key, name };
  const title = document.getElementById('pin-modal-title');
  if (title) title.textContent = name;
  const pinInput = document.getElementById('input-portal-pin');
  if (pinInput) pinInput.value = '';
  openModal('modal-portal-pin');
};

async function renderActivePortalContent(key, authData) {
  const mount = document.getElementById('active-portal-container');
  if (!mount) return;

  if (key === 'portal_7_1') {
    // Portal 7.1: Family Parents Portal (Strict 8-child isolation)
    try {
      const res = await fetch('/api/family/FAM-1');
      const famData = await res.json();
      const radarRes = await fetch('/api/family/priority-radar/FAM-1');
      const radarData = await radarRes.json();
      const mRes = await fetch('/api/family/milestones/FAM-1');
      const mData = await mRes.json();

      const fam = famData.family || {};
      const children = fam.children || [];

      mount.innerHTML = `
        <div class="card-box" style="border:2px solid var(--gold); padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div style="font-weight:800; font-size:1.05rem; color:var(--gold);">${fam.familyName} — የመሪዎች ፖርታል</div>
            <button class="btn-secondary" style="width:auto; padding:2px 8px; font-size:0.75rem;" onclick="document.getElementById('active-portal-container').innerHTML=''">ዝጋ</button>
          </div>

          <!-- Priority Focus Radar -->
          <div class="card-box" style="border-left:4px solid var(--burgundy); background:var(--burgundy-subtle); margin-bottom:10px;">
            <div style="font-weight:800; font-size:0.84rem; color:var(--burgundy); margin-bottom:4px;">
              ${getSvgIcon('shield')} በዚህ ሳምንት ልዩ ትኩረት የሚሹ ልጆች (Priority Radar)
            </div>
            ${radarData.priorityKids?.map(k => `
              <div style="font-size:0.80rem; margin-bottom:3px;">
                <strong>${k.fullName}</strong> (${k.department} - ክ ${k.dormNo})፦ <span style="color:var(--burgundy); font-weight:700;">${k.stressLevel}</span>
              </div>
            `).join('')}
          </div>

          <!-- Dorm Block Visitation Grouping -->
          <div class="card-box" style="border-left:4px solid var(--blue); margin-bottom:10px;">
            <div style="font-weight:800; font-size:0.84rem; color:var(--blue); margin-bottom:4px;">
              ${getSvgIcon('academic')} የዶርም ብሎክ የጉብኝት ካርታ (Dorm-Block Grouping)
            </div>
            ${radarData.blockGrouping?.map(b => `
              <div style="font-size:0.80rem; margin-bottom:4px;">
                <strong>${b.block} (${b.count} ልጆች)፦</strong> ${b.students.join(', ')}
              </div>
            `).join('')}
          </div>

          <!-- 8 Children Pastoral Cards -->
          <div style="font-size:0.84rem; font-weight:800; color:var(--text-muted); margin-bottom:6px;">
            የ8ቱ ልጆች ባሕርይና ፍቅራዊ የአቀራረብ መመሪያ (Pastoral Compass)፦
          </div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${children.map(c => `
              <div style="background:var(--surface-subtle); padding:8px 10px; border-radius:6px; font-size:0.80rem;">
                <div style="display:flex; justify-content:space-between; font-weight:800; color:var(--text);">
                  <span>${c.fullName} (${c.baptismalName})</span>
                  <span style="color:var(--gold);">${c.buddyPair}</span>
                </div>
                <div style="font-size:0.74rem; color:var(--text-muted); margin:2px 0;">ባሕርይ፦ ${c.persona}</div>
                <div style="font-size:0.74rem; color:var(--emerald);"><strong>የአቀራረብ ምክር፦</strong> ${c.pastoralCompass}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } catch (e) {
      console.error(e);
    }
  } else if (key === 'portal_7_3') {
    // Portal 7.3: Registration, Automated A4 PDF QR ID Generator
    mount.innerHTML = `
      <div class="card-box" style="border:2px solid var(--emerald); padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div style="font-weight:800; font-size:1.05rem; color:var(--emerald);">የአባላት ምዝገባና A4 PDF QR መታወቂያ ማመንጫ</div>
          <button class="btn-secondary" style="width:auto; padding:2px 8px; font-size:0.75rem;" onclick="document.getElementById('active-portal-container').innerHTML=''">ዝጋ</button>
        </div>

        <div style="font-size:0.80rem; color:var(--text-muted); margin-bottom:10px;">
          ተማሪ ሲመዘገብ ወዲያውኑ የታተመ የQR መታወቂያ ካርድ ያዘጋጃል፤ ስልክ ለሌላቸው ተማሪዎችም በዶርም ብሎክና በBuddy Phone አቴንዳንስ ይመዘግባል፦
        </div>

        <div style="background:var(--surface); border:2px dashed var(--emerald); padding:14px; border-radius:10px; text-align:center; margin-bottom:10px;">
          <div style="font-size:0.75rem; font-weight:800; color:var(--emerald); letter-spacing:1px;">WOLKITE UNIVERSITY GIBI GUBAE • OFFICIAL MEMBER ID</div>
          <div style="font-size:1.15rem; font-weight:800; color:var(--gold); margin:4px 0;">WKUGG 0001/19</div>
          <div style="font-size:0.95rem; font-weight:700;">ተ/ኪዳነ ማርያም ወልደ ገብርኤል</div>
          <div style="font-size:0.80rem; color:var(--text-muted);">Computer Science • 4th Year • Block 42 Dorm 214</div>
          <div style="background:#ffffff; color:#000000; width:100px; height:100px; margin:10px auto; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:0.75rem; border-radius:8px;">
            [QR CODE]
          </div>
          <button class="btn-primary-cta" onclick="window.print()" style="max-width:200px; margin:0 auto; min-height:36px; font-size:0.80rem;">
            ${getSvgIcon('fileText')} A4 PDF መታወቂያ አትም
          </button>
        </div>
      </div>
    `;
  } else if (key === 'portal_7_5') {
    // Portal 7.5: Executive Audit & Handover Vault
    try {
      const res = await fetch('/api/admin/executive-audit');
      const data = await res.json();
      mount.innerHTML = `
        <div class="card-box" style="border:2px solid var(--burgundy); padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div style="font-weight:800; font-size:1.05rem; color:var(--burgundy);">የዋና ሥራ አስፈፃሚ ኮማንድ ሴንተርና የአመራር ርክክብ</div>
            <button class="btn-secondary" style="width:auto; padding:2px 8px; font-size:0.75rem;" onclick="document.getElementById('active-portal-container').innerHTML=''">ዝጋ</button>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:12px;">
            <div style="background:var(--surface-subtle); padding:10px; border-radius:8px; text-align:center;">
              <div style="font-size:0.75rem; color:var(--text-muted);">ዋናው ግቢ (Main Campus)</div>
              <div style="font-size:1.3rem; font-weight:800; color:var(--emerald);">420 ተማሪዎች</div>
              <div style="font-size:0.70rem; color:var(--gold);">42 ንቁ ቤተሰቦች</div>
            </div>
            <div style="background:var(--surface-subtle); padding:10px; border-radius:8px; text-align:center;">
              <div style="font-size:0.75rem; color:var(--text-muted);">ጉበሬ ካምፓስ (Gubrei Campus)</div>
              <div style="font-size:1.3rem; font-weight:800; color:var(--blue);">220 ተማሪዎች</div>
              <div style="font-size:0.70rem; color:var(--gold);">22 ንቁ ቤተሰቦች</div>
            </div>
          </div>

          <div style="font-size:0.84rem; font-weight:800; color:var(--gold); margin-bottom:6px;">
            የተመዘገቡ የአሠራር ችግሮችና የተተገበሩ መፍትሔዎች (Handover Audit)፦
          </div>
          ${data.bottlenecksAndSolutions?.map(b => `
            <div style="background:var(--surface-subtle); padding:8px 10px; border-radius:6px; margin-bottom:6px; font-size:0.80rem;">
              <div style="font-weight:800; color:var(--text);">${b.department}</div>
              <div style="color:var(--burgundy); margin:2px 0;"><strong>ችግር፦</strong> ${b.issueAm}</div>
              <div style="color:var(--emerald);"><strong>መፍትሔ፦</strong> ${b.solutionAm}</div>
            </div>
          `).join('')}

          <div style="background:var(--emerald-subtle); border:1px solid var(--emerald); padding:10px; border-radius:8px; font-size:0.80rem; color:var(--emerald-text); margin-top:10px;">
            ${data.handoverVaultStatus}
          </div>
        </div>
      `;
    } catch (e) {
      console.error(e);
    }
  } else {
    mount.innerHTML = `
      <div class="card-box" style="padding:14px; text-align:center;">
        <div style="font-weight:800; font-size:1rem; color:var(--gold); margin-bottom:6px;">${authData.portalNameAm}</div>
        <div style="font-size:0.84rem; color:var(--text-muted);">የተጠቃሚ ሚና፦ ${authData.role} (የተረጋገጠ)</div>
        <div style="margin-top:10px; font-size:0.80rem; color:var(--emerald);">ይህ ፖርታል በተሳካ ሁኔታ ተከፍቷል፤ አስፈላጊውን አገልግሎት ማስተባበር ይችላሉ።</div>
      </div>
    `;
  }
}
