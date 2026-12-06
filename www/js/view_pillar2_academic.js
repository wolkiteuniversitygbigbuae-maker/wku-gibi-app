/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - PILLAR 2 FRONTEND VIEW
 * File: frontend/js/view_pillar2_academic.js
 * 
 * Tab 2: University Academic Excellence, Pre-Study Prayer, Deep Work Timer,
 *        ECTS/GPA Simulator, Flashcards & 2-Minute Feynman Lab,
 *        1-3-7-21 Spaced Repetition & Tutor SOS.
 * 
 * STRICT LAWS: Zero Emojis, Pure SVG Icons, High Academic Precision.
 */

import { getSvgIcon } from './core_icons_i18n.js';
import { openModal, closeModal } from './core_router_audio.js';

let timerInterval = null;
let timerSeconds = 50 * 60; // default 50 minutes
let isTimerRunning = false;

export async function initPillar2View() {
  const mount = document.getElementById('view-academic');
  if (!mount) return;

  mount.innerHTML = `
    <!-- Top Hero: Pre-Study Prayer & Deep Work Timer -->
    <div class="hero-card" style="border-color: var(--blue);">
      <div class="hero-badges-row">
        <span class="badge-item badge-gold">
          ${getSvgIcon('academic')}
          <span>አካዳሚያዊ ልህቀት (Academic Hub)</span>
        </span>
        <span class="badge-item badge-green">
          ${getSvgIcon('prayer')}
          <span>ጸሎተ ትምህርት</span>
        </span>
      </div>

      <div style="font-size:0.86rem; color:var(--text); line-height:1.6; margin-bottom:10px; background:var(--surface-subtle); padding:10px; border-radius:8px; border-left:3px solid var(--blue);">
        «አቤቱ ጌታዬ አምላኬ ኢየሱስ ክርስቶስ ሆይ፤ ጥበብንና ማስተዋልን ለባሪያዎችህ የምትሰጥ አንተ ነህ። አሁንም ለትምህርቴ ማስተዋልን ለአእምሮዬ ብሩህነትን ስጠኝ። አሜን።»
      </div>

      <!-- Deep Work Focus Timer -->
      <div style="text-align:center; padding:10px 0;">
        <div style="font-size:0.75rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:4px;">Deep Work የትኩረት ሰዓት ቆጣሪ</div>
        <div style="font-size:2.4rem; font-weight:800; font-family:var(--font-sans); color:var(--gold); letter-spacing:2px;" id="timer-display">50:00</div>
        
        <div style="display:flex; justify-content:center; gap:8px; margin-top:10px;">
          <button class="btn-secondary" style="width:auto; padding:6px 14px;" id="btn-timer-mode-25">25 ደ</button>
          <button class="btn-secondary active" style="width:auto; padding:6px 14px;" id="btn-timer-mode-50">50 ደ</button>
          <button class="btn-secondary" style="width:auto; padding:6px 14px;" id="btn-timer-mode-90">90 ደ</button>
        </div>

        <div style="display:flex; justify-content:center; gap:10px; margin-top:12px;">
          <button class="btn-primary-cta" style="width:140px; min-height:40px;" id="btn-timer-toggle">
            ${getSvgIcon('play')} <span id="timer-btn-text">ጀምር</span>
          </button>
          <button class="btn-secondary" style="width:80px; min-height:40px;" id="btn-timer-reset">አድስ</button>
        </div>
      </div>
    </div>

    <!-- 4 Sub-Tabs: ECTS/GPA Math, Flashcards/Feynman, 1-3-7-21, Tutor SOS -->
    <div class="subtabs-bar">
      <button class="subtab-btn active" data-p2tab="ects">ECTS / GPA ቀመር</button>
      <button class="subtab-btn" data-p2tab="feynman">AI ፍላሽ ካርድና ፋይንማን</button>
      <button class="subtab-btn" data-p2tab="repetition">1-3-7-21 ክለሳ</button>
      <button class="subtab-btn" data-p2tab="tutor">Tutor SOS & ፈተናዎች</button>
    </div>

    <!-- Panel 1: ECTS & GPA Simulator -->
    <div id="p2-pane-ects" class="p2-pane">
      <div class="card-box">
        <div class="card-header-title">
          ${getSvgIcon('academic')} <span>የሳምንታዊ የጥናት ሰዓት ድልድል (ECTS Allocator)</span>
        </div>
        <div style="font-size:0.80rem; color:var(--text-muted); margin-bottom:10px;">
          የኮርሶችህን የECTS ክብደትና የከባድነት ደረጃ አስገባ፤ ሲስተሙ ለእያንዳንዱ ኮርስ ተመጣጣኝ ሰዓት ያሰላል።
        </div>

        <div class="form-group">
          <label class="form-label">በሳምንት የምታጠናው ጠቅላላ ሰዓት፦</label>
          <input type="number" class="form-control" id="input-total-study-hours" value="25" min="10" max="60">
        </div>

        <div id="courses-input-list">
          <div style="display:grid; grid-template-columns: 2fr 1fr 1fr; gap:6px; margin-bottom:8px;">
            <input type="text" class="form-control" value="Applied Maths I" placeholder="Course">
            <input type="number" class="form-control" value="5" placeholder="ECTS">
            <select class="form-control">
              <option value="1.0">ቀላል</option>
              <option value="1.5" selected>መካከለኛ</option>
              <option value="2.0">ከባድ</option>
            </select>
          </div>
          <div style="display:grid; grid-template-columns: 2fr 1fr 1fr; gap:6px; margin-bottom:8px;">
            <input type="text" class="form-control" value="Data Structures" placeholder="Course">
            <input type="number" class="form-control" value="7" placeholder="ECTS">
            <select class="form-control">
              <option value="1.0">ቀላል</option>
              <option value="1.5">መካከለኛ</option>
              <option value="2.0" selected>ከባድ</option>
            </select>
          </div>
        </div>

        <button class="btn-primary-cta" id="btn-calc-ects" style="margin-top:6px;">
          ${getSvgIcon('academic')} <span>ሰዓት ድልድልን አስላ</span>
        </button>

        <div id="ects-results-mount" style="margin-top:12px;"></div>
      </div>

      <!-- Target Final Exam Score Calculator -->
      <div class="card-box" style="border-left:4px solid var(--emerald);">
        <div class="card-header-title" style="color:var(--emerald);">
          ${getSvgIcon('checkCircle')} <span>የTarget Grade የፈተና ውጤት ማስያ</span>
        </div>
        <div style="font-size:0.80rem; color:var(--text-muted); margin-bottom:8px;">
          እስካሁን ያገኘኸውን የተከታታይ ግምገማ (Continuous Assessment) ውጤት አስገባ፤ ለA ወይም A+ በFinal ስንት እንደሚያስፈልግህ ያሰላል።
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <div class="form-group">
            <label class="form-label">ያገኘኸው ውጤት፦</label>
            <input type="number" class="form-control" id="input-cur-score" value="41">
          </div>
          <div class="form-group">
            <label class="form-label">ከስንት (Max)፦</label>
            <input type="number" class="form-control" id="input-max-score" value="50">
          </div>
        </div>

        <button class="btn-secondary" id="btn-calc-target-grade">
          <span>የሚያስፈልገኝን Final አስላ</span>
        </button>

        <div id="target-grade-results" style="margin-top:10px;"></div>
      </div>
    </div>

    <!-- Panel 2: Flashcards & Feynman Lab -->
    <div id="p2-pane-feynman" class="p2-pane" style="display:none;">
      <div class="card-box">
        <div class="card-header-title">
          ${getSvgIcon('cpu')} <span>AI ፍላሽ ካርድና የ2-ደቂቃ የፋይንማን ላብ</span>
        </div>
        <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:8px;">
          የጥናት ማስታወሻህን እዚህ ለጥፍ፤ ሲስተሙ ወደ 5 ዋና ዋና ነጥቦችና ወደ ገልበጥ ፍላሽ ካርዶች ይቀይረዋል።
        </div>

        <div class="form-group">
          <input type="text" class="form-control" id="feynman-topic-input" placeholder="የርዕሱ ስም (ምሳሌ፦ Binary Search Tree)">
        </div>
        <div class="form-group">
          <textarea class="form-control" id="feynman-notes-input" rows="4" placeholder="የማስታወሻህን ጽሑፍ እዚህ ለጥፍ..."></textarea>
        </div>

        <button class="btn-primary-cta" id="btn-generate-studylab">
          ${getSvgIcon('sparkles')} <span>ፍላሽ ካርዶችን አዘጋጅ</span>
        </button>

        <div id="studylab-results-mount" style="margin-top:14px;"></div>
      </div>
    </div>

    <!-- Panel 3: 1-3-7-21 Spaced Repetition -->
    <div id="p2-pane-repetition" class="p2-pane" style="display:none;">
      <div class="card-box">
        <div class="card-header-title">
          ${getSvgIcon('clock')} <span>«1-3-7-21» የኤቢንግሀውስ የክለሳ ሰሌዳ</span>
        </div>
        <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:10px;">
          ዛሬ ያጠናኸውን ርዕስ አስመዝግብ፤ ሲስተሙ በ1ኛው፣ በ3ኛው፣ በ7ኛውና በ21ኛው ቀን እንድትከልስ ቀጠሮ ይይዝልሃል።
        </div>

        <div class="form-group">
          <input type="text" class="form-control" id="repetition-topic-input" placeholder="ዛሬ ያጠናኸው ርዕስ (ምሳሌ፦ Calculus Integration)">
        </div>
        <button class="btn-secondary" id="btn-schedule-repetition">
          ${getSvgIcon('calendar')} <span>የክለሳ ቀጠሮ ያዝ</span>
        </button>

        <div id="repetition-schedule-mount" style="margin-top:12px;"></div>
      </div>
    </div>

    <!-- Panel 4: Tutor SOS & Exam Vault -->
    <div id="p2-pane-tutor" class="p2-pane" style="display:none;">
      <div class="card-box">
        <div class="card-header-title">
          ${getSvgIcon('users')} <span>«1-Click Tutor SOS» የአቻ ለአቻ ማስተማር</span>
        </div>
        <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:10px;">
          ከባድ ኮርስ ሲያጋጥምህ በዚያ ትምህርት A ያመጡ ሲኒየር ተማሪዎችን በነፃ ያገናኝሃል።
        </div>

        <div style="display:flex; flex-direction:column; gap:8px;" id="tutor-list-mount">
          <div style="background:var(--surface-subtle); padding:10px; border-radius:8px;">
            <div style="font-weight:700; font-size:0.88rem;">Applied Mathematics I (Calculus)</div>
            <div style="font-size:0.78rem; color:var(--text-muted);">ሞግዚት፦ ተ/ሰሎሞን ካሣሁን (4th Year Civil Engg - CGPA 3.79)</div>
            <button class="btn-secondary" style="width:auto; margin-top:6px; padding:4px 10px; font-size:0.75rem;" onclick="alert('የTutor ጥሪ ተልኳል፤ ሞግዚቱ በቴሌግራም ያገኝሃል!')">
              ${getSvgIcon('sparkles')} Tutor SOS ጥሪ ላክ
            </button>
          </div>
          <div style="background:var(--surface-subtle); padding:10px; border-radius:8px;">
            <div style="font-weight:700; font-size:0.88rem;">Data Structures & Algorithms</div>
            <div style="font-size:0.78rem; color:var(--text-muted);">ሞግዚት፦ ተ/ቴዎድሮስ ገ/እግዚአብሔር (GC - CGPA 3.88)</div>
            <button class="btn-secondary" style="width:auto; margin-top:6px; padding:4px 10px; font-size:0.75rem;" onclick="alert('የTutor ጥሪ ተልኳል፤ ሞግዚቱ በቴሌግራም ያገኝሃል!')">
              ${getSvgIcon('sparkles')} Tutor SOS ጥሪ ላክ
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  bindAcademicEvents();
}

function bindAcademicEvents() {
  // Timer setup
  const timerDisplay = document.getElementById('timer-display');
  const btnToggle = document.getElementById('btn-timer-toggle');
  const btnReset = document.getElementById('btn-timer-reset');
  const btnText = document.getElementById('timer-btn-text');

  function updateTimerDisplay() {
    const m = Math.floor(timerSeconds / 60);
    const s = timerSeconds % 60;
    if (timerDisplay) {
      timerDisplay.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
  }

  btnToggle?.addEventListener('click', () => {
    if (isTimerRunning) {
      clearInterval(timerInterval);
      isTimerRunning = false;
      if (btnText) btnText.textContent = "ቀጥል";
    } else {
      isTimerRunning = true;
      if (btnText) btnText.textContent = "አቁም";
      timerInterval = setInterval(() => {
        if (timerSeconds > 0) {
          timerSeconds--;
          updateTimerDisplay();
        } else {
          clearInterval(timerInterval);
          isTimerRunning = false;
          alert("የDeep Work የትኩረት ሰዓት ተጠናቋል! አሁን የ30 ሰከንድ ጸሎተ ድኅረ ትምህርት አድርግ።");
        }
      }, 1000);
    }
  });

  btnReset?.addEventListener('click', () => {
    clearInterval(timerInterval);
    isTimerRunning = false;
    timerSeconds = 50 * 60;
    updateTimerDisplay();
    if (btnText) btnText.textContent = "ጀምር";
  });

  document.getElementById('btn-timer-mode-25')?.addEventListener('click', () => {
    timerSeconds = 25 * 60;
    updateTimerDisplay();
  });
  document.getElementById('btn-timer-mode-50')?.addEventListener('click', () => {
    timerSeconds = 50 * 60;
    updateTimerDisplay();
  });
  document.getElementById('btn-timer-mode-90')?.addEventListener('click', () => {
    timerSeconds = 90 * 60;
    updateTimerDisplay();
  });

  // Sub-Tab Switcher
  document.querySelectorAll('[data-p2tab]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('[data-p2tab]').forEach(b => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      const target = e.currentTarget.getAttribute('data-p2tab');
      document.querySelectorAll('.p2-pane').forEach(p => p.style.display = 'none');
      const pane = document.getElementById(`p2-pane-${target}`);
      if (pane) pane.style.display = 'block';
    });
  });

  // Calculate ECTS
  document.getElementById('btn-calc-ects')?.addEventListener('click', async () => {
    const totalHours = document.getElementById('input-total-study-hours')?.value || 25;
    const courses = [
      { code: "MATH101", title: "Applied Maths I", ects: 5, difficulty: 1.5 },
      { code: "COSC204", title: "Data Structures", ects: 7, difficulty: 2.0 },
      { code: "ENGL101", title: "Communicative English", ects: 3, difficulty: 1.0 }
    ];

    try {
      const res = await fetch('/api/academic/ects-calculator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courses, totalStudyHours: totalHours })
      });
      const data = await res.json();
      const mount = document.getElementById('ects-results-mount');
      if (mount && data.courses) {
        mount.innerHTML = `
          <div style="font-weight:700; font-size:0.86rem; color:var(--emerald); margin-bottom:6px;">የተመደበው ሳምንታዊ ሰዓት፦</div>
          ${data.courses.map(c => `
            <div style="display:flex; justify-content:space-between; padding:6px 8px; background:var(--surface-subtle); border-radius:6px; margin-bottom:4px; font-size:0.82rem;">
              <span>${c.title} (${c.ects} ECTS)</span>
              <span style="font-weight:800; color:var(--gold);">${c.allocatedWeeklyHours} በሳምንት (${c.allocatedDailyHours} ሰ/ቀን)</span>
            </div>
          `).join('')}
        `;
      }
    } catch (e) {
      console.error(e);
    }
  });

  // Calculate Target Grade
  document.getElementById('btn-calc-target-grade')?.addEventListener('click', async () => {
    const cur = document.getElementById('input-cur-score')?.value || 41;
    const max = document.getElementById('input-max-score')?.value || 50;

    try {
      const res = await fetch('/api/academic/grade-targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ continuousScore: cur, continuousMax: max })
      });
      const data = await res.json();
      const mount = document.getElementById('target-grade-results');
      if (mount && data.targets) {
        mount.innerHTML = data.targets.slice(0, 3).map(t => `
          <div style="background:var(--surface-subtle); padding:8px 10px; border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
            <div style="display:flex; justify-content:space-between; font-weight:800; color:var(--gold);">
              <span>ደረጃ ${t.targetGrade} (ለ${t.cutoff}%)</span>
              <span>በFinal፦ ${t.achievable ? Math.ceil(t.neededScoreOnFinalPercent) + '%' : 'አይቻልም'}</span>
            </div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${t.advice}</div>
          </div>
        `).join('');
      }
    } catch (e) {
      console.error(e);
    }
  });

  // AI Flashcards & Feynman Lab
  document.getElementById('btn-generate-studylab')?.addEventListener('click', async () => {
    const topic = document.getElementById('feynman-topic-input')?.value || "Binary Search Tree";
    const notes = document.getElementById('feynman-notes-input')?.value || "A binary search tree is a rooted binary tree data structure where internal nodes store a key greater than all keys in the left subtree and less than all keys in the right subtree.";

    try {
      const res = await fetch('/api/academic/studylab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notesText: notes, topicTitle: topic })
      });
      const data = await res.json();
      const mount = document.getElementById('studylab-results-mount');
      if (mount && data.flashcards) {
        mount.innerHTML = `
          <div style="font-weight:800; font-size:0.88rem; color:var(--gold); margin-bottom:8px;">የተዘጋጁ ፍላሽ ካርዶች፦</div>
          ${data.flashcards.map((f, i) => `
            <div style="background:var(--surface-subtle); padding:10px; border-radius:8px; margin-bottom:8px; cursor:pointer;" onclick="this.querySelector('.f-ans').style.display = this.querySelector('.f-ans').style.display === 'none' ? 'block' : 'none'">
              <div style="font-weight:700; font-size:0.84rem;">ጥያቄ ${i + 1}፦ ${f.question}</div>
              <div style="font-size:0.74rem; color:var(--emerald); margin-top:4px;">(መልሱን ለማየት ጠቅ አድርግ)</div>
              <div class="f-ans" style="display:none; font-size:0.82rem; color:var(--text); margin-top:6px; border-top:1px dashed var(--border); padding-top:4px;">
                ${f.answer}
              </div>
            </div>
          `).join('')}

          <div class="card-box" style="border-left:4px solid var(--blue); margin-top:10px; background:var(--surface-subtle);">
            <div style="font-weight:800; font-size:0.84rem; color:var(--blue); margin-bottom:4px;">የ2-ደቂቃ የፋይንማን የድምፅ ፈተና፦</div>
            <div style="font-size:0.80rem; line-height:1.6;">${data.feynmanPrompt?.instructionAm}</div>
          </div>
        `;
      }
    } catch (e) {
      console.error(e);
    }
  });

  // 1-3-7-21 Spaced Repetition
  document.getElementById('btn-schedule-repetition')?.addEventListener('click', async () => {
    const topic = document.getElementById('repetition-topic-input')?.value || "Calculus Integration";
    try {
      const res = await fetch('/api/academic/spaced-repetition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic })
      });
      const data = await res.json();
      const mount = document.getElementById('repetition-schedule-mount');
      if (mount && data.schedule) {
        mount.innerHTML = `
          <div style="font-weight:800; font-size:0.86rem; color:var(--emerald); margin-bottom:6px;">«${topic}» የክለሳ ቀጠሮዎች፦</div>
          ${data.schedule.map(s => `
            <div style="display:flex; justify-content:space-between; padding:6px 10px; background:var(--surface-subtle); border-radius:6px; margin-bottom:4px; font-size:0.80rem;">
              <span>${s.interval} (${s.date})</span>
              <span style="color:var(--gold); font-weight:700;">${s.focus}</span>
            </div>
          `).join('')}
        `;
      }
    } catch (e) {
      console.error(e);
    }
  });
}
