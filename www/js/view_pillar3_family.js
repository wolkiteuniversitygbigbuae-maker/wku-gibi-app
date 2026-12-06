/**
 * WKU GIBI GUBAE - PILLAR 3: SPIRITUAL FAMILY VIEW (2026 UX EDITION)
 * File: frontend/js/view_pillar3_family.js
 * 
 * Design Philosophy:
 * - Warm Orthodox Christian Fellowship (No surveillance/police terminology)
 * - True 2-by-2 Buddy Pair visual cards
 * - Interactive Weekly Tea Spark & 1-Tap Fellowship Check-in
 * - Pure Vector SVG Icons, Zero Emojis
 */

export function renderPillar3Family(container, state, helpers) {
  const token = localStorage.getItem('wkugg_token');
  const storedUser = JSON.parse(localStorage.getItem('wkugg_user') || 'null');

  if (!token || !storedUser) {
    renderLoginGateway(container, state, helpers);
  } else {
    renderFamilyDashboard(container, storedUser, state, helpers);
  }
}

// ----------------------------------------------------------------------------
// 1. WELCOMING FELLOWSHIP GATEWAY
// ----------------------------------------------------------------------------
function renderLoginGateway(container, state, helpers) {
  container.innerHTML = `
    <div class="family-login-wrap">
      <div class="login-card">
        <div class="login-header">
          <div class="login-badge-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
          </div>
          <h2 class="login-title">የፍቅርና የኅብረት ማዕድ</h2>
          <p class="login-subtitle">የ10-አባላት መንፈሳዊ ቤተሰብዎን፣ የጥንድ ጓደኛዎን እና የሳምንቱን የሻይ ቀጠሮ ለመመልከት ይግቡ</p>
        </div>

        <form id="familyLoginForm" class="login-form">
          <div class="form-group">
            <label for="studentIdInput">የግቢ ጉባኤ መታወቂያ (WKUGG ID)</label>
            <input type="text" id="studentIdInput" class="form-input" placeholder="ምሳሌ፦ WKUGG 1085/19" required autocomplete="off">
          </div>

          <div class="form-group">
            <label for="studentPinInput">የይለፍ ቁጥር / PIN <span class="opt-label">(ካለዎት ብቻ)</span></label>
            <input type="password" id="studentPinInput" class="form-input" placeholder="••••" maxlength="6">
          </div>

          <div id="loginFeedback" class="form-feedback hidden"></div>

          <button type="submit" class="btn-primary-action" id="btnLoginSubmit">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
              <polyline points="10 17 15 12 10 7"></polyline>
              <line x1="15" y1="12" x2="3" y2="12"></line>
            </svg>
            ወደ ቤተሰቤ ግባ
          </button>
        </form>
      </div>
    </div>
  `;

  const form = container.querySelector('#familyLoginForm');
  const feedback = container.querySelector('#loginFeedback');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const studentId = container.querySelector('#studentIdInput').value.trim();
    const pin = container.querySelector('#studentPinInput').value.trim();

    feedback.className = 'form-feedback info';
    feedback.textContent = 'ቤተሰብዎን በመክፈት ላይ...';

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, pin })
      });
      const data = await res.json();

      if (!data.success) {
        feedback.className = 'form-feedback error';
        feedback.textContent = data.error || 'መግባት አልተቻለም';
        return;
      }

      localStorage.setItem('wkugg_token', data.token);
      localStorage.setItem('wkugg_user', JSON.stringify(data.student));
      renderFamilyDashboard(container, data.student, state, helpers);
    } catch (err) {
      feedback.className = 'form-feedback error';
      feedback.textContent = 'የሰርቨር ግንኙነት ችግር አጋጥሟል';
    }
  });
}

// ----------------------------------------------------------------------------
// 2. ENGAGING FELLOWSHIP DASHBOARD
// ----------------------------------------------------------------------------
async function renderFamilyDashboard(container, user, state, helpers) {
  container.innerHTML = `
    <div class="family-login-wrap">
      <div class="login-card" style="text-align: center;">
        <p style="color: var(--text-muted); font-size: 0.9rem;">የቤተሰብዎን ማዕድ በማሰናዳት ላይ...</p>
      </div>
    </div>
  `;

  try {
    const token = localStorage.getItem('wkugg_token');
    const res = await fetch('/api/family/my-family', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();

    if (!data.success || !data.family) {
      container.innerHTML = `
        <div class="family-login-wrap">
          <div class="login-card" style="text-align: center;">
            <p style="color: var(--burgundy); font-weight: 700; margin-bottom: 12px;">የቤተሰብ መረጃ ማግኘት አልተቻለም።</p>
            <button class="btn-primary-action" id="btnLogoutRetry">በድጋሚ ይግቡ</button>
          </div>
        </div>
      `;
      container.querySelector('#btnLogoutRetry').onclick = () => {
        localStorage.removeItem('wkugg_token');
        localStorage.removeItem('wkugg_user');
        renderPillar3Family(container, state, helpers);
      };
      return;
    }

    const fam = data.family;
    const isLeader = (user.role === 'family_leader' || user.role === 'executive');
    const logs = data.leaderLogs || {};
    const teaSched = logs.teaSchedule || {
      day: 'እሑድ (Sunday)',
      time: '10:30 - 11:30',
      place: 'የግቢ ጉባኤ መሰብሰቢያ አዳራሽ አጠገብ',
      sparkQuestion: 'በዚህ ሳምንት በትምህርትና በመንፈሳዊ ሕይወታችን መካከል ያለውን ሚዛን እንዴት ጠበቅን? አንዳችን ለአንዳችን በምን እንጸልይ?'
    };

    container.innerHTML = `
      <div class="family-view-container">
        
        <!-- 1. Top Family Identity Banner -->
        <header class="family-hero-card">
          <div class="family-hero-meta">
            <div class="family-badges-inline">
              <span class="family-id-pill">${fam.family_id || user.family_id || 'FAM-0005'}</span>
              <span class="family-branch-pill">ወልቂጤ ግቢ ጉባኤ</span>
            </div>
            <h2 class="family-name-heading">${fam.name || user.family_name || 'ቅዱስ ገብርኤል መንፈሳዊ ቤተሰብ'}</h2>
            <p class="family-patron">«እርስ በርሳችሁ ክብር ለመስጠት ተሽቀዳደሙ» (ሮሜ ፲፪፥፲)</p>
          </div>

          <div class="family-user-bar">
            <div class="user-chip-info">
              <span class="user-chip-avatar">${(user.full_name || 'አ')[0]}</span>
              <div>
                <span class="user-chip-name">${user.full_name}</span>
                <span class="user-chip-role">${isLeader ? 'የቤተሰብ አገልጋይ' : 'የቤተሰብ አባል'}</span>
              </div>
            </div>
            <button class="btn-logout" id="btnFamilyLogout" title="ከቤተሰብ ውጣ">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
            </button>
          </div>
        </header>

        <!-- 2. Quick 1-Tap Fellowship Pulse (Anti-Sloth / Engagement) -->
        <section class="pulse-strip-card">
          <div class="pulse-strip-header">
            <span class="pulse-title">የዕለቱ የኅብረት ሰላምታ</span>
            <span class="pulse-sub" id="pulseStatusText">ዛሬ ሁኔታዎ እንዴት ነው?</span>
          </div>
          <div class="pulse-actions-row">
            <button class="pulse-btn" data-pulse="peace">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
              ሰላም ነኝ
            </button>
            <button class="pulse-btn" data-pulse="study">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
              በጥናት ላይ
            </button>
            <button class="pulse-btn" data-pulse="prayer">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
              በጸሎት አስቡኝ
            </button>
          </div>
        </section>

        <!-- 3. Sunday Tea Fellowship & Weekly Spark -->
        <section class="tea-fellowship-card">
          <div class="tea-top-row">
            <div class="tea-icon-badge">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 8h1a4 4 0 0 1 0 8h-1"></path>
                <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path>
                <line x1="6" y1="1" x2="6" y2="4"></line>
                <line x1="10" y1="1" x2="10" y2="4"></line>
                <line x1="14" y1="1" x2="14" y2="4"></line>
              </svg>
            </div>
            <div class="tea-info-col">
              <h4 class="tea-title">የእሑድ የፍቅር ሻይ ቀጠሮ</h4>
              <p class="tea-meta" id="teaScheduleDisplay">${teaSched.day} • ${teaSched.time}</p>
            </div>
            ${isLeader ? `<button class="btn-action-sm" id="btnEditTea">ሰዓት ቀይር</button>` : ''}
          </div>
          <div class="tea-spark-box">
            <span class="spark-label">የሳምንቱ የጥንድ መወያያ ርዕስ፦</span>
            <p class="spark-text">«${teaSched.sparkQuestion || 'በዚህ ሳምንት በትምህርትና በመንፈሳዊ ሕይወታችን መካከል ያለውን ሚዛን እንዴት ጠበቅን?'}»</p>
          </div>
        </section>

        <!-- 4. Spiritual Parents (Abat & Enat) -->
        <section class="family-section">
          <div class="section-header-split">
            <h3 class="section-title">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--emerald)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
              የቤተሰብ አባትና እናት
            </h3>
          </div>
          <div class="parents-grid">
            <div class="parent-card">
              <div class="parent-avatar father">አባት</div>
              <div class="parent-info">
                <span class="parent-label">የቤተሰብ አባት</span>
                <strong class="parent-name">${fam.parents?.father || 'ያሬድ ተክለማርያም'}</strong>
                <span class="parent-dept">4th Year • Civil Eng</span>
              </div>
            </div>
            <div class="parent-card">
              <div class="parent-avatar mother">እናት</div>
              <div class="parent-info">
                <span class="parent-label">የቤተሰብ እናት</span>
                <strong class="parent-name">${fam.parents?.mother || 'ማርታ ኃይለሚካኤል'}</strong>
                <span class="parent-dept">3rd Year • Medicine</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 5. 8 Spiritual Children grouped in 4 True 2-by-2 Buddy Pairs -->
        <section class="family-section">
          <div class="section-header-split">
            <h3 class="section-title">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
              የ2-በ-2 የወንድማማችነት ጥንዶች
            </h3>
            <span class="pair-count-badge">4 ጥንዶች (8 አባላት)</span>
          </div>

          <div class="buddy-pairs-wrapper" id="childrenList"></div>
        </section>

        <!-- 6. Gentle Pastoral Care Modal (Visible only when Father/Mother clicks icon) -->
        <div id="leaderUpdateModal" class="leader-modal-overlay hidden">
          <div class="leader-modal-box">
            <div class="modal-header">
              <h3 id="modalChildName">የአባትነት / የእናትነት ማስታወሻ</h3>
              <button class="btn-close-modal" id="btnCloseModal" aria-label="ዝጋ">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <form id="leaderUpdateForm" class="modal-form">
              <input type="hidden" id="modalChildId">
              
              <div class="form-group">
                <label>የኅብረትና የድጋፍ ሁኔታ</label>
                <div class="status-radio-group">
                  <label class="radio-label"><input type="radio" name="statusColor" value="green" checked> <span class="status-dot green"></span> በሰላምና በንቃት ላይ</label>
                  <label class="radio-label"><input type="radio" name="statusColor" value="yellow"> <span class="status-dot yellow"></span> የወንድማዊ ድጋፍና ጥየቃ ይሻል</label>
                  <label class="radio-label"><input type="radio" name="statusColor" value="red"> <span class="status-dot red"></span> በጸሎትና በቅርብ አብሮነት የሚታገዝ</label>
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label for="childBirthday">የልደት ቀን (ለመታሰቢያ)</label>
                  <input type="text" id="childBirthday" class="form-input" placeholder="ምሳሌ፦ ኅዳር 12">
                </div>
                <div class="form-group">
                  <label for="childPatronSaint">የክርስትና ስም</label>
                  <input type="text" id="childPatronSaint" class="form-input" placeholder="ምሳሌ፦ ገብረ ሚካኤል">
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label for="childNextExamDate">የፈተና ቀን (ለጸሎት)</label>
                  <input type="date" id="childNextExamDate" class="form-input">
                </div>
                <div class="form-group">
                  <label for="childNextExamCourse">የኮርሱ ስም</label>
                  <input type="text" id="childNextExamCourse" class="form-input" placeholder="ምሳሌ፦ Algorithms">
                </div>
              </div>

              <div class="form-group">
                <label for="childPastoralNote">የፍቅርና የድጋፍ ማስታወሻ (ለወላጆች ብቻ የሚታይ)</label>
                <textarea id="childPastoralNote" class="form-input" rows="3" placeholder="የተማሪውን የጥናት ወይም የሕይወት ድጋፍ ማስታወሻ እዚህ ያስፍሩ..."></textarea>
              </div>

              <div id="modalSubmitFeedback" class="form-feedback hidden"></div>

              <button type="submit" class="btn-primary-action">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                  <polyline points="17 21 17 13 7 13 7 21"></polyline>
                  <polyline points="7 3 7 8 15 8"></polyline>
                </svg>
                ማስታወሻውን አስቀምጥ
              </button>
            </form>
          </div>
        </div>

      </div>
    `;

    renderBuddyPairsRoster(fam, logs, isLeader, user, container);
    setupPulseButtons(container, token);

    container.querySelector('#btnFamilyLogout').onclick = () => {
      localStorage.removeItem('wkugg_token');
      localStorage.removeItem('wkugg_user');
      renderPillar3Family(container, state, helpers);
    };

    if (isLeader) {
      setupLeaderModalEvents(container, fam, user, token);
      setupTeaScheduleEdit(container, token);
    }
  } catch (err) {
    console.error(err);
    container.innerHTML = `<p class="form-feedback error" style="margin: 20px;">ዳታውን ማንበብ አልተቻለም። እባክዎ ሰርቨሩን ያረጋግጡ።</p>`;
  }
}

// ----------------------------------------------------------------------------
// 3. TRUE 2-BY-2 BUDDY PAIRS BUILDER
// ----------------------------------------------------------------------------
function renderBuddyPairsRoster(fam, logs, isLeader, currentUser, container) {
  const listWrap = container.querySelector('#childrenList');
  const members = fam.members || [
    { id: 'WKUGG-001', name: 'ዳግም ሲሳይ', dept: 'Computer Science', year: '3rd' },
    { id: 'WKUGG-002', name: 'ኤርሚያስ ከበደ', dept: 'Computer Science', year: '3rd' },
    { id: 'WKUGG-003', name: 'ዮናስ ታደሰ', dept: 'Electrical Eng', year: '2nd' },
    { id: 'WKUGG-004', name: 'አማኑኤል ግርማ', dept: 'Mechanical Eng', year: '2nd' },
    { id: 'WKUGG-005', name: 'ሄለን ገብሬ', dept: 'Medicine', year: '1st' },
    { id: 'WKUGG-006', name: 'ራሔል ሰለሞን', dept: 'Pharmacy', year: '1st' },
    { id: 'WKUGG-007', name: 'ኪሩቤል ወርቁ', dept: 'Civil Eng', year: '4th' },
    { id: 'WKUGG-008', name: 'ቢኒያም ደስታ', dept: 'Economics', year: '2nd' }
  ];

  const ethNums = ['፩', '፪', '፫', '፬'];
  const childLogs = logs.childrenStatus || {};
  let html = '';

  for (let i = 0; i < members.length; i += 2) {
    const pairIndex = Math.floor(i / 2);
    const pairMembers = [members[i], members[i + 1]].filter(Boolean);

    html += `
      <div class="buddy-pair-group">
        <div class="buddy-pair-header">
          <span class="pair-badge-pill">ጥንድ ${ethNums[pairIndex] || (pairIndex + 1)}</span>
          <span class="pair-bond-label">የጸሎትና የጥናት ጓደኛሞች</span>
        </div>
        <div class="buddy-pair-cards">
          ${pairMembers.map(m => {
            const status = childLogs[m.id] || { statusColor: 'green', pastoralNote: '', nextExamDate: '', patronSaint: '' };
            const colorClass = status.statusColor === 'red' ? 'red' : (status.statusColor === 'yellow' ? 'yellow' : 'green');
            const mName = m.name || m.full_name;
            const isMe = currentUser && (currentUser.full_name === mName || currentUser.id_number === m.id);

            return `
              <div class="child-card ${isMe ? 'is-current-user' : ''}" data-child-id="${m.id}">
                <div class="child-header">
                  <div class="child-meta">
                    <span class="status-dot ${colorClass}"></span>
                    <div>
                      <strong class="child-name">${mName} ${isMe ? '<span class="me-tag">(እርስዎ)</span>' : ''}</strong>
                      <span class="child-dept">${m.dept || m.department || 'WKU'} • ${m.year || '3rd'}</span>
                    </div>
                  </div>
                  ${isLeader ? `
                    <button class="btn-icon-note" data-edit-id="${m.id}" data-name="${mName}" title="የአባት/እናት ማስታወሻ">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 20h9"></path>
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                      </svg>
                    </button>
                  ` : ''}
                </div>

                ${(status.nextExamDate || status.patronSaint || status.birthday) ? `
                  <div class="child-milestones">
                    ${status.nextExamDate ? `
                      <span class="milestone-chip exam">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                        ፈተና፦ ${status.nextExamCourse ? status.nextExamCourse + ' (' + status.nextExamDate + ')' : status.nextExamDate}
                      </span>
                    ` : ''}
                    ${status.patronSaint ? `
                      <span class="milestone-chip">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5"></path><path d="M2 12l10 5 10-5"></path></svg>
                        ${status.patronSaint}
                      </span>
                    ` : ''}
                    ${status.birthday ? `
                      <span class="milestone-chip">
                        ልደት፦ ${status.birthday}
                      </span>
                    ` : ''}
                  </div>
                ` : ''}

                ${(isLeader && status.pastoralNote) ? `
                  <div class="child-note-bubble">
                    <small>ማስታወሻ፦</small> ${status.pastoralNote}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  listWrap.innerHTML = html;
}

// ----------------------------------------------------------------------------
// 4. FELLOWSHIP PULSE INTERACTION
// ----------------------------------------------------------------------------
function setupPulseButtons(container, token) {
  const buttons = container.querySelectorAll('.pulse-btn');
  const statusText = container.querySelector('#pulseStatusText');

  buttons.forEach(btn => {
    btn.onclick = async () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.pulse;

      const messages = {
        peace: 'እግዚአብሔር ይመስገን! ሰላምታዎ ለቤተሰቡ ተመዝግቧል።',
        study: 'ብርታቱን ይስጥዎት! ጥንድዎ በጸሎት ያስብዎታል።',
        prayer: 'አይዞዎት! የቤተሰብ አባትና እናት በጸሎት ከጎንዎ ናቸው።'
      };
      statusText.textContent = messages[mode] || 'ተመዝግቧል';
      statusText.style.color = 'var(--emerald-text)';

      try {
        await fetch('/api/family/daily-pulse', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ pulseType: mode })
        });
      } catch (e) {}
    };
  });
}

// ----------------------------------------------------------------------------
// 5. PASTORAL CARE MODAL CONTROLLER
// ----------------------------------------------------------------------------
function setupLeaderModalEvents(container, fam, currentUser, token) {
  const modal = container.querySelector('#leaderUpdateModal');
  const form = container.querySelector('#leaderUpdateForm');
  const closeBtn = container.querySelector('#btnCloseModal');
  const modalFeedback = container.querySelector('#modalSubmitFeedback');

  closeBtn.onclick = () => modal.classList.add('hidden');

  const attachEditListeners = () => {
    container.querySelectorAll('[data-edit-id]').forEach(btn => {
      btn.onclick = () => {
        const childId = btn.dataset.editId;
        const childName = btn.dataset.name;
        container.querySelector('#modalChildId').value = childId;
        container.querySelector('#modalChildName').textContent = `${childName} — የድጋፍ ማስታወሻ`;
        modalFeedback.className = 'form-feedback hidden';
        modal.classList.remove('hidden');
      };
    });
  };

  attachEditListeners();

  form.onsubmit = async (e) => {
    e.preventDefault();
    const childId = container.querySelector('#modalChildId').value;
    const statusColor = form.querySelector('input[name="statusColor"]:checked').value;
    const birthday = container.querySelector('#childBirthday').value.trim();
    const patronSaint = container.querySelector('#childPatronSaint').value.trim();
    const nextExamDate = container.querySelector('#childNextExamDate').value;
    const nextExamCourse = container.querySelector('#childNextExamCourse').value.trim();
    const pastoralNote = container.querySelector('#childPastoralNote').value.trim();

    modalFeedback.className = 'form-feedback info';
    modalFeedback.textContent = 'በማስቀመጥ ላይ...';

    try {
      const res = await fetch('/api/family/leader-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          childId, statusColor, birthday, patronSaint,
          nextExamDate, nextExamCourse, pastoralNote
        })
      });
      const data = await res.json();

      if (data.success) {
        modalFeedback.className = 'form-feedback success';
        modalFeedback.textContent = 'ማስታወሻው በትክክል ተቀምጧል!';
        setTimeout(() => {
          modal.classList.add('hidden');
          renderBuddyPairsRoster(fam, data.familyLogs, true, currentUser, container);
          attachEditListeners();
        }, 500);
      } else {
        modalFeedback.className = 'form-feedback error';
        modalFeedback.textContent = 'ማስቀመጥ አልተቻለም';
      }
    } catch (err) {
      modalFeedback.className = 'form-feedback error';
      modalFeedback.textContent = 'የሰርቨር ግንኙነት ችግር ተፈጥሯል';
    }
  };
}

// ----------------------------------------------------------------------------
// 6. TEA SCHEDULE EDIT CONTROLLER
// ----------------------------------------------------------------------------
function setupTeaScheduleEdit(container, token) {
  const btn = container.querySelector('#btnEditTea');
  if (!btn) return;

  btn.onclick = async () => {
    const newDay = prompt('የሻይ ቀጠሮ ቀን፦', 'እሑድ (Sunday)');
    if (!newDay) return;
    const newTime = prompt('የሻይ ቀጠሮ ሰዓት፦', '10:30 - 11:30');
    if (!newTime) return;

    try {
      const res = await fetch('/api/family/leader-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ teaDay: newDay, teaTime: newTime })
      });
      const data = await res.json();
      if (data.success) {
        container.querySelector('#teaScheduleDisplay').textContent = `${newDay} • ${newTime}`;
      }
    } catch (e) {
      alert('የቀጠሮ ለውጡ አልተመዘገበም');
    }
  };
}

export const initPillar3View = renderPillar3Family;