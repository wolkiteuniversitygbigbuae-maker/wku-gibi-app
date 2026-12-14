import { ICONS } from './v5_icons.js';
import { buildChatGptStudyUrl } from './v5_ai.js';
import { $, $$, esc, loadJson, getStore, setStore, showToast, pushSubpage, renderSubpageView, openSheet, closeSheet } from './v5_core.js';

const WEEKDAYS = [
  { id: 1, short: 'ሰኞ', full: 'ሰኞ (Mon)' },
  { id: 2, short: 'ማክሰኞ', full: 'ማክሰኞ (Tue)' },
  { id: 3, short: 'ረቡዕ', full: 'ረቡዕ (Wed)' },
  { id: 4, short: 'ሐሙስ', full: 'ሐሙስ (Thu)' },
  { id: 5, short: 'ዓርብ', full: 'ዓርብ (Fri)' },
  { id: 6, short: 'ቅዳሜ', full: 'ቅዳሜ (Sat)' }
];

const WKU_GRADES = [
  ['A+', 4.0, 90], ['A', 4.0, 85], ['A-', 3.75, 80],
  ['B+', 3.5, 75], ['B', 3.0, 70], ['B-', 2.75, 65],
  ['C+', 2.5, 60], ['C', 2.0, 50], ['C-', 1.75, 45],
  ['D', 1.0, 40], ['F', 0.0, 0]
];

const ASTATE = {
  loaded: false,
  sub: 'schedule', // 'schedule' | 'assess' | 'cgpa' | 'study' | 'vault'
  selDay: Math.min(6, Math.max(1, new Date().getDay() || 1)),
  starter: null,
  resources: null,
  tracks: null,
  // Study Lab Timer
  pomoTimer: null,
  pomoSec: 25 * 60,
  pomoPreset: 25,
  pomoRunning: false,
  pomoCourse: 'General Study',
  // Flashcards
  fcDeck: 'all',
  fcIdx: 0,
  fcFlipped: false
};

export async function initAcademicTab(targetSub = null) {
  if (targetSub) ASTATE.sub = targetSub;
  if (!ASTATE.loaded) {
    ASTATE.loaded = true;
    const [starter, resources] = await Promise.all([
      loadJson('data/academic/freshman_starter.json', { presets: {}, flashcards: [], quizzes: [] }),
      loadJson('data/academic/academic_guides.json', { prayersAndAnxiety: [], examVault: [], studyGuides: [] })
    ]);
    const tracks = null;
    ASTATE.starter = starter;
    ASTATE.resources = resources;
    ASTATE.tracks = tracks;
  }
  renderAcademicTab();
}

function getSemesters() {
  const existing = getStore('acad_semesters', null);
  if (existing && Array.isArray(existing) && existing.length) return existing;
  // Migrate any courses from old single-semester gpa_courses store seamlessly
  const old = getStore('gpa_courses', null);
  const initCourses = Array.isArray(old) && old.length
    ? old
    : [
        { name: 'Mathematics (Math 1011)', ects: 5, label: 'A-', grade: 3.75 },
        { name: 'Logic & Critical Thinking', ects: 5, label: 'A', grade: 4.0 },
        { name: 'General Psychology', ects: 5, label: 'B+', grade: 3.5 }
      ];
  const sems = [{ id: 'sem_1', name: '1ኛ ዓመት — ሴሚስተር 1', courses: initCourses }];
  setStore('acad_semesters', sems);
  return sems;
}

function computeCumulativeStats(semesters) {
  let totPts = 0, totEcts = 0;
  for (const s of semesters) {
    for (const c of (s.courses || [])) {
      totPts += Number(c.ects || 0) * Number(c.grade || 0);
      totEcts += Number(c.ects || 0);
    }
  }
  const cgpa = totEcts > 0 ? totPts / totEcts : 0;
  return { cgpa, totEcts, totPts };
}

function standingLabel(gpa) {
  if (gpa >= 3.75) return 'Great Distinction';
  if (gpa >= 3.50) return 'Distinction';
  if (gpa >= 3.25) return "Dean's List";
  if (gpa >= 2.00) return 'Good Standing';
  return gpa > 0 ? 'Academic Warning' : '—';
}

export function renderAcademicTab() {
  const sems = getSemesters();
  const { cgpa } = computeCumulativeStats(sems);
  const exams = getStore('acad_exams', []);
  const upcomingExams = exams.filter(e => Math.ceil((new Date(e.date + 'T23:59:00') - new Date()) / 86400000) >= 0).length;
  const studyLog = getStore('acad_study_mins', {});
  const totalStudyMins = Object.values(studyLog).reduce((a, b) => a + Number(b || 0), 0);

  const tabs = [
    ['schedule', 'ሰሌዳ እና ፈተና'],
    ['assess', '50% እና ፋይናል አስሊ'],
    ['cgpa', 'CGPA (' + cgpa.toFixed(2) + ')'],
    ['study', 'ጥናት & Flashcards'],
    ['vault', 'ቱቶሪያል እና ሙከራ']
  ];

  $('#view-academic').innerHTML =
    '<div class="hero-strip">' +
      '<div>' +
        '<div class="hero-date">WKU አካዳሚክ ማዕከል</div>' +
        '<div class="hero-sub">በትምህርት ታማኝነት እና በመንፈሳዊ ጥንካሬ የላቀ ውጤት</div>' +
      '</div>' +
      '<span class="fast-badge">' + standingLabel(cgpa) + '</span>' +
    '</div>' +

    (ASTATE.sub === 'cgpa' ? '' : '<div class="acad-kpi-grid">' +
      '<div class="acad-kpi"><div class="acad-kpi-val">' + cgpa.toFixed(2) + '</div><div class="acad-kpi-lb">CGPA ውጤት</div></div>' +
      '<div class="acad-kpi"><div class="acad-kpi-val">' + upcomingExams + '</div><div class="acad-kpi-lb">ቀጣይ ፈተናዎች</div></div>' +
      '<div class="acad-kpi"><div class="acad-kpi-val">' + (totalStudyMins >= 60 ? (totalStudyMins / 60).toFixed(1) + ' ሰ' : totalStudyMins + ' ደ') + '</div><div class="acad-kpi-lb">የጥናት ጊዜ</div></div>' +
    '</div>') +

    '<div class="shelf-bar">' +
      tabs.map(([k, lb]) => '<button class="pill ' + (ASTATE.sub === k ? 'active' : '') + '" data-asub="' + k + '">' + lb + '</button>').join('') +
    '</div>' +
    '<div id="acad-body"></div>';

  $$('[data-asub]').forEach(btn => btn.addEventListener('click', () => {
    ASTATE.sub = btn.dataset.asub;
    renderAcademicTab();
  }));

  const body = $('#acad-body');
  if (ASTATE.sub === 'schedule') renderScheduleAndExams(body);
  else if (ASTATE.sub === 'assess') renderAssessmentTargeter(body);
  else if (ASTATE.sub === 'cgpa') renderMultiSemCgpa(body);
  else if (ASTATE.sub === 'study') renderStudyLabAndFlashcards(body);
  else if (ASTATE.sub === 'vault') renderTutorialAndVault(body);
}

// =========================================================================
// MODULE 1: WEEKLY TIMETABLE + EXAM COUNTDOWN + PRE-EXAM PRAYERS/ANXIETY KIT
// =========================================================================
function renderScheduleAndExams(wrap) {
  const classes = getStore('acad_classes', []);
  const exams = getStore('acad_exams', []);
  const dayClasses = classes
    .filter(c => Number(c.day) === ASTATE.selDay)
    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));

  const sortedExams = [...exams].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  wrap.innerHTML =
    '<div class="card card-elev">' +
      '<div class="card-head">' +
        '<h3 class="card-title">' + ICONS.calendar + ' የሳምንቱ የክፍለ ጊዜ ሰሌዳ</h3>' +
        '<button class="btn btn-primary btn-sm" id="add-cls-btn">' + ICONS.plus + ' ክላስ ጨምር</button>' +
      '</div>' +
      '<div class="shelf-bar" style="margin-bottom:8px;padding-bottom:4px">' +
        WEEKDAYS.map(d => '<button class="pill ' + (ASTATE.selDay === d.id ? 'active' : '') + '" data-wday="' + d.id + '">' + d.short + '</button>').join('') +
      '</div>' +
      (dayClasses.length
        ? dayClasses.map(c =>
            '<div class="class-card">' +
              '<div style="min-width:0;flex:1">' +
                '<div class="list-title">' + esc(c.course) + '</div>' +
                '<div class="list-sub">' + esc(c.room || 'ብሎክ/ክፍል አልተገለጸም') + (c.type ? ' • ' + esc(c.type) : '') + '</div>' +
              '</div>' +
              '<div class="row" style="flex-wrap:nowrap;gap:6px">' +
                '<span class="class-time">' + esc(c.time || '08:30') + '</span>' +
                '<button class="icon-btn" style="height:30px;min-width:30px;padding:0" data-del-cls="' + esc(c.id) + '">' + ICONS.trash + '</button>' +
              '</div>' +
            '</div>'
          ).join('')
        : '<div class="muted" style="padding:10px 4px">ለ' + WEEKDAYS.find(w => w.id === ASTATE.selDay)?.short + ' የተመዘገበ ክፍለ ጊዜ የለም። «+ ክላስ ጨምር» ብለህ ፕሮግራምህን አስገባ።</div>') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head">' +
        '<h3 class="card-title">' + ICONS.clock + ' የፈተና ቀን ቆጣሪ (Mid / Final)</h3>' +
        '<button class="btn btn-sm" id="add-exam-btn">' + ICONS.plus + ' ፈተና ጨምር</button>' +
      '</div>' +
      (sortedExams.length
        ? sortedExams.map(ex => {
            const diff = Math.ceil((new Date(ex.date + 'T23:59:00') - new Date()) / 86400000);
            const badgeTxt = diff < 0 ? 'አልፏል' : (diff === 0 ? 'ዛሬ ነው!' : (diff === 1 ? 'ነገ ነው!' : diff + ' ቀን ቀረው'));
            const cls = diff < 0 ? 'done' : (diff <= 3 ? 'urgent' : '');
            return '<div class="list-row" style="cursor:default">' +
              '<div style="min-width:0;flex:1"><div class="list-title">' + esc(ex.course) + '</div><div class="list-sub">' + esc(ex.kind || 'Exam') + ' • ' + esc(ex.date) + (ex.room ? ' • ' + esc(ex.room) : '') + '</div></div>' +
              '<div class="row" style="flex-wrap:nowrap;gap:6px">' +
                '<span class="exam-pill ' + cls + '">' + badgeTxt + '</span>' +
                '<button class="icon-btn" style="height:30px;min-width:30px;padding:0" data-del-ex="' + esc(ex.id) + '">' + ICONS.trash + '</button>' +
              '</div>' +
            '</div>';
          }).join('')
        : '<div class="muted">ቀጣይ Quiz፣ Mid ወይም Final ፈተናዎችህን እዚህ መዝግብና ስንት ቀን እንደቀረህ በየቀኑ ተከታተል።</div>') +
    '</div>' +

    '<div class="card" style="border-left:3.5px solid var(--gold)">' +
      '<div class="row between">' +
        '<div><div class="card-title">ከፈተና በፊት ጸሎት እና የጭንቀት ማርገቢያ</div><div class="muted">በፈተና ወቅት ልብን የሚያረጋጋ ኦርቶዶክሳዊ ጸሎት እና የዝግጅት መመሪያ</div></div>' +
        '<button class="btn btn-sm" id="open-exam-kit">ክፈት</button>' +
      '</div>' +
    '</div>';

  $$('[data-wday]').forEach(b => b.addEventListener('click', () => { ASTATE.selDay = Number(b.dataset.wday); renderScheduleAndExams(wrap); }));
  $$('[data-del-cls]').forEach(b => b.addEventListener('click', () => {
    setStore('acad_classes', classes.filter(c => c.id !== b.dataset.delCls));
    renderScheduleAndExams(wrap);
  }));
  $$('[data-del-ex]').forEach(b => b.addEventListener('click', () => {
    setStore('acad_exams', exams.filter(e => e.id !== b.dataset.delEx));
    renderAcademicTab();
  }));

  $('#add-cls-btn')?.addEventListener('click', () => {
    let pickDay = ASTATE.selDay;
    openSheet('አዲስ ክፍለ ጊዜ ጨምር',
      '<div class="muted" style="font-weight:700;margin-bottom:6px">ቀን ምረጥ</div>' +
      '<div class="shelf-bar" style="margin-bottom:10px">' +
        WEEKDAYS.map(d => '<button class="pill ' + (d.id === pickDay ? 'active' : '') + '" data-cd="' + d.id + '">' + d.short + '</button>').join('') +
      '</div>' +
      '<input class="input" id="nc-course" placeholder="የኮርሱ ስም (ለምሳሌ፦ General Physics)" style="margin-bottom:8px">' +
      '<div class="grid-2" style="margin-bottom:8px">' +
        '<input class="input" id="nc-time" type="time" value="08:30">' +
        '<input class="input" id="nc-room" placeholder="ብሎክ/ክፍል (ለምሳሌ፦ B-52 R-204)">' +
      '</div>' +
      '<input class="input" id="nc-type" placeholder="ዓይነት (Lecture / Lab / Tutorial)" style="margin-bottom:12px">' +
      '<button class="btn btn-primary" id="nc-save" style="width:100%">አስቀምጥ</button>'
    );
    $$('[data-cd]').forEach(b => b.addEventListener('click', () => {
      pickDay = Number(b.dataset.cd);
      $$('[data-cd]').forEach(x => x.classList.toggle('active', x === b));
    }));
    $('#nc-save')?.addEventListener('click', () => {
      const course = ($('#nc-course').value || '').trim();
      if (!course) { showToast('የኮርሱን ስም አስገባ'); return; }
      classes.push({ id: 'c_' + Date.now(), day: pickDay, course, time: $('#nc-time').value || '08:30', room: ($('#nc-room').value || '').trim(), type: ($('#nc-type').value || '').trim() });
      setStore('acad_classes', classes);
      ASTATE.selDay = pickDay;
      closeSheet();
      showToast('ክፍለ ጊዜው ተመዝግቧል');
      renderScheduleAndExams(wrap);
    });
  });

  $('#add-exam-btn')?.addEventListener('click', () => {
    const defDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    openSheet('አዲስ ፈተና መዝግብ',
      '<input class="input" id="ne-course" placeholder="የኮርሱ ስም (ለምሳሌ፦ Logic Mid Exam)" style="margin-bottom:8px">' +
      '<div class="grid-2" style="margin-bottom:8px">' +
        '<input class="input" id="ne-date" type="date" value="' + defDate + '">' +
        '<input class="input" id="ne-kind" placeholder="Mid / Final / Quiz" value="Mid Exam">' +
      '</div>' +
      '<input class="input" id="ne-room" placeholder="የፈተና ክፍል (አማራጭ)" style="margin-bottom:12px">' +
      '<button class="btn btn-primary" id="ne-save" style="width:100%">ፈተናውን መዝግብ</button>'
    );
    $('#ne-save')?.addEventListener('click', () => {
      const course = ($('#ne-course').value || '').trim();
      const date = $('#ne-date').value || defDate;
      if (!course) { showToast('የኮርሱን ስም አስገባ'); return; }
      exams.push({ id: 'ex_' + Date.now(), course, date, kind: ($('#ne-kind').value || 'Exam').trim(), room: ($('#ne-room').value || '').trim() });
      setStore('acad_exams', exams);
      closeSheet();
      showToast('ፈተናው ተመዝግቧል');
      renderAcademicTab();
    });
  });

  $('#open-exam-kit')?.addEventListener('click', openExamPrayerAndAnxietyPage);
}

function openExamPrayerAndAnxietyPage() {
  const items = ASTATE.resources?.prayersAndAnxiety || [];
  const bodyHtml =
    '<div class="reader-sheet manuscript">' +
      '<div class="reader-meta-bar"><span class="tag">የፈተና ዝግጅት</span><span class="muted">ጸሎት እና የጭንቀት ማርገቢያ</span></div>' +
      items.map(it =>
        '<div class="sec-block">' +
          '<h2>' + esc(it.title) + '</h2>' +
          (it.paragraphs || []).map(p => '<p>' + esc(p) + '</p>').join('') +
        '</div>'
      ).join('') +
    '</div>';
  pushSubpage(() => renderSubpageView({ title: 'የፈተና ጸሎት እና ሰላም', subtitle: 'ከፈተና በፊት ዝግጅት', bodyHtml }));
}

// =========================================================================
// MODULE 2: 50% CONTINUOUS ASSESSMENT + LIVE FINAL EXAM SCORE TARGETER
// =========================================================================
function renderAssessmentTargeter(wrap) {
  const list = getStore('acad_assessments', [
    { id: 'as_1', course: 'General Physics', current: 36, outOf: 50, finalMax: 50 },
    { id: 'as_2', course: 'Applied Mathematics', current: 32, outOf: 50, finalMax: 50 }
  ]);

  const targets = [
    { grade: 'A+', min: 90 },
    { grade: 'A',  min: 85 },
    { grade: 'A-', min: 80 },
    { grade: 'B+', min: 75 },
    { grade: 'B',  min: 70 },
    { grade: 'C',  min: 50 }
  ];

  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="row between">' +
        '<div><div class="card-title">' + ICONS.target + ' የ50% አሰስመንት እና ፋይናል አስሊ</div>' +
        '<div class="muted">Quiz + Mid + Assignment ድምርህን አስገብተህ ለA/B+/C ፋይናል ላይ ስንት እንደሚያስፈልግህ ወዲያውኑ እወቅ።</div></div>' +
        '<button class="btn btn-primary btn-sm" id="add-as-btn">' + ICONS.plus + ' ኮርስ</button>' +
      '</div>' +
    '</div>' +

    list.map((c, idx) => {
      const cur = Number(c.current || 0);
      const outOf = Number(c.outOf || 50);
      const finalMax = Number(c.finalMax || (100 - outOf));
      const pct = Math.min(100, Math.round((cur / Math.max(1, outOf)) * 100));

      return '<div class="card">' +
        '<div class="row between" style="margin-bottom:8px">' +
          '<div style="min-width:0;flex:1"><div class="list-title">' + esc(c.course) + '</div><div class="list-sub">አሁን ያለህ ውጤት፦ ' + cur + ' / ' + outOf + ' (' + pct + '%) • ፋይናል ከ' + finalMax + '</div></div>' +
          '<div class="row" style="gap:5px">' +
            '<button class="btn btn-sm" data-edit-as="' + idx + '">አርም</button>' +
            '<button class="icon-btn" style="height:31px;min-width:31px;padding:0" data-del-as="' + idx + '">' + ICONS.trash + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="target-grid">' +
          targets.map(t => {
            const need = Math.max(0, t.min - cur);
            const impossible = need > finalMax;
            const statusCls = impossible ? 'no' : (need <= finalMax * 0.72 ? 'ok' : 'hard');
            return '<div class="target-box ' + statusCls + '">' +
              '<div class="target-grade">' + t.grade + ' (' + t.min + '%)</div>' +
              '<div class="target-need">' + (impossible ? 'አይቻልም' : (need === 0 ? 'ተሳክቷል!' : need.toFixed(1) + ' / ' + finalMax)) + '</div>' +
              '<div class="target-sub">' + (impossible ? ('ከ' + finalMax + ' በላይ') : 'ፋይናል ላይ') + '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';
    }).join('');

  const openAssessEditor = (editIdx = null) => {
    const item = editIdx !== null ? list[editIdx] : { course: '', current: 35, outOf: 50, finalMax: 50 };
    openSheet(editIdx !== null ? 'ውጤት አስተካክል' : 'አዲስ ኮርስ አሰስመንት ጨምር',
      '<input class="input" id="as-name" value="' + esc(item.course) + '" placeholder="የኮርሱ ስም (ለምሳሌ፦ DSA)" style="margin-bottom:10px">' +
      '<div class="grid-2" style="margin-bottom:10px">' +
        '<div><div class="muted" style="font-weight:700;margin-bottom:4px">ያገኘኸው ድምር (Quiz+Mid)</div><input class="input" id="as-cur" type="number" step="0.5" min="0" max="100" value="' + item.current + '"></div>' +
        '<div><div class="muted" style="font-weight:700;margin-bottom:4px">ከስንት? (ብዙውን ጊዜ 50)</div><input class="input" id="as-out" type="number" min="10" max="80" value="' + item.outOf + '"></div>' +
      '</div>' +
      '<button class="btn btn-primary" id="as-save" style="width:100%">አስቀምጥ እና አስላ</button>'
    );
    $('#as-save')?.addEventListener('click', () => {
      const course = ($('#as-name').value || '').trim();
      const outOf = Math.max(10, Math.min(80, Number($('#as-out').value) || 50));
      const current = Math.max(0, Math.min(outOf, Number($('#as-cur').value) || 0));
      const finalMax = 100 - outOf;
      if (!course) { showToast('የኮርሱን ስም አስገባ'); return; }
      if (editIdx !== null) list[editIdx] = { ...list[editIdx], course, current, outOf, finalMax };
      else list.push({ id: 'as_' + Date.now(), course, current, outOf, finalMax });
      setStore('acad_assessments', list);
      closeSheet();
      renderAssessmentTargeter(wrap);
    });
  };

  $('#add-as-btn')?.addEventListener('click', () => openAssessEditor(null));
  $$('[data-edit-as]').forEach(b => b.addEventListener('click', () => openAssessEditor(Number(b.dataset.editAs))));
  $$('[data-del-as]').forEach(b => b.addEventListener('click', () => {
    list.splice(Number(b.dataset.delAs), 1);
    setStore('acad_assessments', list);
    renderAssessmentTargeter(wrap);
  }));
}

// =========================================================================
// MODULE 3: MULTI-SEMESTER WKU CGPA + TARGET SGPA PLANNER + FRESHMAN PRESETS
// =========================================================================
function renderMultiSemCgpa(wrap) {
  const sems = getSemesters();
  const { cgpa, totEcts, totPts } = computeCumulativeStats(sems);
  const targetGoal = Number(getStore('acad_cgpa_goal', 3.50));
  const nextEcts = Number(getStore('acad_next_ects', 30));
  const neededSgpa = nextEcts > 0 ? ((targetGoal * (totEcts + nextEcts)) - totPts) / nextEcts : 0;

  wrap.innerHTML =
    '<div class="card card-elev">' +
      '<div class="row between">' +
        '<div><span class="tag">' + standingLabel(cgpa) + '</span>' +
        '<div style="font-size:34px;font-weight:700;color:var(--brand);line-height:1.2;margin-top:4px">' + cgpa.toFixed(2) + ' <span style="font-size:14px;color:var(--ink-soft)">CGPA</span></div>' +
        '<div class="muted">ጠቅላላ ECTS፦ ' + totEcts + ' • ሴሚስተሮች፦ ' + sems.length + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:6px">' +
          '<button class="btn btn-primary btn-sm" id="sem-add">' + ICONS.plus + ' ሴሚስተር</button>' +
          '<button class="btn btn-sm" id="sem-preset">Freshman ሙላ</button>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="card" style="border-left:3.5px solid var(--gold)">' +
      '<div class="card-title" style="margin-bottom:8px">የCGPA ግብ ተንባይ (Target Simulator)</div>' +
      '<div class="grid-2">' +
        '<div><div class="muted" style="font-size:11px;margin-bottom:3px">የምትፈልገው CGPA ግብ</div><input class="input" id="cg-goal" type="number" step="0.05" min="2.0" max="4.0" value="' + targetGoal.toFixed(2) + '" style="padding:7px 10px"></div>' +
        '<div><div class="muted" style="font-size:11px;margin-bottom:3px">የቀጣዩ ሴሚስተር ECTS</div><input class="input" id="cg-ects" type="number" min="5" max="45" value="' + nextEcts + '" style="padding:7px 10px"></div>' +
      '</div>' +
      '<div class="stat-tile mt-8">' +
        (neededSgpa > 4.0
          ? '<div style="color:var(--crimson);font-weight:700;font-size:13px">በአንድ ሴሚስተር ብቻ ' + targetGoal.toFixed(2) + ' ለመድረስ SGPA ' + neededSgpa.toFixed(2) + ' (>4.00) ይጠይቃል፤ በ2 ሴሚስተር ቀስ በቀስ አሳድገው።</div>'
          : '<div style="color:var(--brand);font-weight:700;font-size:13.5px">CGPA ' + targetGoal.toFixed(2) + ' ለመድረስ በቀጣዩ ሴሚስተር ቢያንስ <strong>SGPA ' + Math.max(0, neededSgpa).toFixed(2) + '</strong> ያስፈልግሃል።</div>') +
      '</div>' +
    '</div>' +

    sems.map((s, si) => {
      let sp = 0, sc = 0;
      (s.courses || []).forEach(c => { sp += Number(c.ects || 0) * Number(c.grade || 0); sc += Number(c.ects || 0); });
      const sgpa = sc ? (sp / sc).toFixed(2) : '0.00';
      return '<div class="card">' +
        '<div class="row between" style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border)">' +
          '<div><div class="list-title">' + esc(s.name) + '</div><div class="list-sub">SGPA: ' + sgpa + ' • ' + sc + ' ECTS</div></div>' +
          '<div class="row" style="gap:5px">' +
            '<button class="btn btn-sm" data-sadd="' + si + '">' + ICONS.plus + ' ኮርስ</button>' +
            (sems.length > 1 ? '<button class="icon-btn" style="height:30px;min-width:30px;padding:0" data-sdel="' + si + '">' + ICONS.trash + '</button>' : '') +
          '</div>' +
        '</div>' +
        (s.courses || []).map((c, ci) =>
          '<div class="gpa-row">' +
            '<input class="input" style="padding:7px 9px;font-size:12.5px" value="' + esc(c.name) + '" data-cn="' + si + ':' + ci + '">' +
            '<input class="input" style="padding:7px 4px;text-align:center;font-size:12.5px" type="number" min="1" max="15" value="' + c.ects + '" data-ce="' + si + ':' + ci + '">' +
            '<button class="picker-trigger" style="justify-content:center;padding:7px 5px;font-size:12.5px" data-cg="' + si + ':' + ci + '">' + esc(c.label || 'B+') + '</button>' +
            '<button class="icon-btn" style="height:34px;min-width:32px;padding:0" data-cdel="' + si + ':' + ci + '">' + ICONS.close + '</button>' +
          '</div>'
        ).join('') +
      '</div>';
    }).join('');

  const saveAll = () => { setStore('acad_semesters', sems); renderAcademicTab(); };

  $('#cg-goal')?.addEventListener('change', () => { setStore('acad_cgpa_goal', Math.min(4, Math.max(1, Number($('#cg-goal').value) || 3.5))); renderMultiSemCgpa(wrap); });
  $('#cg-ects')?.addEventListener('change', () => { setStore('acad_next_ects', Math.min(45, Math.max(5, Number($('#cg-ects').value) || 30))); renderMultiSemCgpa(wrap); });

  $('#sem-add')?.addEventListener('click', () => {
    sems.push({ id: 'sem_' + Date.now(), name: 'ሴሚስተር ' + (sems.length + 1), courses: [{ name: 'Course 1', ects: 5, label: 'A', grade: 4.0 }] });
    saveAll();
  });

  $('#sem-preset')?.addEventListener('click', () => {
    const presets = ASTATE.starter?.presets || {};
    openSheet('የWKU Freshman ኮርሶችን በ1 ንክኪ ሙላ',
      Object.entries(presets).map(([k, p]) =>
        '<div class="list-row" data-prk="' + esc(k) + '"><div><div class="list-title">' + esc(p.label) + '</div><div class="list-sub">' + p.courses.length + ' ኮርሶች • ' + p.courses.reduce((a, b) => a + b.ects, 0) + ' ECTS</div></div><span class="tag">ጨምር</span></div>'
      ).join('')
    );
    $$('[data-prk]').forEach(el => el.addEventListener('click', () => {
      const p = presets[el.dataset.prk];
      if (p) {
        sems.push({ id: 'sem_' + Date.now(), name: p.label, courses: p.courses.map(x => ({ ...x })) });
        closeSheet();
        showToast(p.label + ' ተጨምሯል');
        saveAll();
      }
    }));
  });

  $$('[data-sadd]').forEach(b => b.addEventListener('click', () => {
    const s = sems[Number(b.dataset.sadd)];
    s.courses.push({ name: 'Course ' + (s.courses.length + 1), ects: 5, label: 'A', grade: 4.0 });
    saveAll();
  }));
  $$('[data-sdel]').forEach(b => b.addEventListener('click', () => { sems.splice(Number(b.dataset.sdel), 1); saveAll(); }));
  $$('[data-cn]').forEach(el => el.addEventListener('change', () => { const [si, ci] = el.dataset.cn.split(':').map(Number); sems[si].courses[ci].name = el.value; setStore('acad_semesters', sems); }));
  $$('[data-ce]').forEach(el => el.addEventListener('change', () => { const [si, ci] = el.dataset.ce.split(':').map(Number); sems[si].courses[ci].ects = Math.max(1, Number(el.value) || 1); saveAll(); }));
  $$('[data-cdel]').forEach(el => el.addEventListener('click', () => { const [si, ci] = el.dataset.cdel.split(':').map(Number); sems[si].courses.splice(ci, 1); saveAll(); }));
  $$('[data-cg]').forEach(btn => btn.addEventListener('click', () => {
    const [si, ci] = btn.dataset.cg.split(':').map(Number);
    const course = sems[si].courses[ci];
    openSheet('ውጤት ምረጥ — ' + course.name,
      '<div class="grid-3">' +
        WKU_GRADES.map(([lb, val, minP]) => '<button class="num-btn ' + (course.label === lb ? 'active' : '') + '" data-gpick="' + lb + ':' + val + '">' + lb + ' (' + val + ')</button>').join('') +
      '</div>'
    );
    $$('[data-gpick]').forEach(g => g.addEventListener('click', () => {
      const [lb, val] = g.dataset.gpick.split(':');
      course.label = lb; course.grade = Number(val);
      closeSheet(); saveAll();
    }));
  }));
}

// =========================================================================
// MODULE 4: COURSE-LINKED DEEP WORK TIMER + SPACED-REPETITION FLASHCARDS
// =========================================================================
function getAllFlashcards() {
  const custom = getStore('acad_custom_fc', []);
  return [...(ASTATE.starter?.flashcards || []), ...custom];
}

function renderStudyLabAndFlashcards(wrap) {
  const mm = String(Math.floor(ASTATE.pomoSec / 60)).padStart(2, '0');
  const ss = String(ASTATE.pomoSec % 60).padStart(2, '0');
  const studyLog = getStore('acad_study_mins', {});
  const entries = Object.entries(studyLog).sort((a, b) => b[1] - a[1]);
  const maxMins = Math.max(25, ...entries.map(x => Number(x[1])));

  const allCards = getAllFlashcards();
  const decks = [...new Set(allCards.map(c => c.deck))];
  const masterMap = getStore('acad_fc_mastered', {});
  const deckCards = ASTATE.fcDeck === 'all' ? allCards : allCards.filter(c => c.deck === ASTATE.fcDeck);
  const cardIdx = deckCards.length ? (ASTATE.fcIdx % deckCards.length) : 0;
  const curCard = deckCards[cardIdx] || null;
  const masteredCount = allCards.filter(c => masterMap[c.id]).length;

  wrap.innerHTML =
    '<div class="card card-elev" style="text-align:center">' +
      '<div class="row between" style="margin-bottom:8px">' +
        '<span class="tag">' + ICONS.clock + ' Deep Work የጥናት ቆጣሪ</span>' +
        '<button class="picker-trigger" id="st-course-btn" style="padding:5px 10px;font-size:12px"><span>' + esc(ASTATE.pomoCourse) + '</span></button>' +
      '</div>' +
      '<div class="row" style="justify-content:center;margin-bottom:6px">' +
        [25, 50, 5].map(m => '<button class="pill ' + (ASTATE.pomoPreset === m ? 'active' : '') + '" data-stmin="' + m + '">' + (m === 5 ? '5 ደቂቃ ዕረፍት' : m + ' ደቂቃ') + '</button>').join('') +
      '</div>' +
      '<div class="pomo-ring">' +
        '<div class="pomo-time" id="st-time">' + mm + ':' + ss + '</div>' +
        '<div class="muted">' + (ASTATE.pomoRunning ? 'ትኩረት ላይ ነህ...' : 'ለመጀመር ዝግጁ') + '</div>' +
      '</div>' +
      '<div class="row" style="justify-content:center">' +
        '<button class="btn btn-primary" id="st-toggle" style="min-width:130px">' + (ASTATE.pomoRunning ? 'አቁም' : 'ጀምር') + '</button>' +
        '<button class="btn" id="st-reset">እንደገና</button>' +
      '</div>' +
      (entries.length
        ? '<div style="text-align:left;margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">' +
            '<div class="muted" style="font-weight:700;margin-bottom:8px">በኮርስ ያጠናኸው ጊዜ</div>' +
            entries.slice(0, 5).map(([cn, mins]) =>
              '<div class="study-bar-row"><div class="study-bar-top"><span>' + esc(cn) + '</span><span style="color:var(--brand)">' + mins + ' ደቂቃ</span></div>' +
              '<div class="prog-track"><div class="prog-fill" style="width:' + Math.min(100, Math.round((mins / maxMins) * 100)) + '%"></div></div></div>'
            ).join('') +
          '</div>'
        : '') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head">' +
        '<h3 class="card-title">' + ICONS.cards + ' Spaced-Repetition Flashcards (' + masteredCount + '/' + allCards.length + ')</h3>' +
        '<button class="btn btn-sm" id="fc-add">' + ICONS.plus + ' ካርድ ሥራ</button>' +
      '</div>' +
      '<div class="shelf-bar" style="margin-bottom:10px;padding-bottom:4px">' +
        '<button class="pill ' + (ASTATE.fcDeck === 'all' ? 'active' : '') + '" data-fcd="all">ሁሉም (' + allCards.length + ')</button>' +
        decks.map(d => '<button class="pill ' + (ASTATE.fcDeck === d ? 'active' : '') + '" data-fcd="' + esc(d) + '">' + esc(d) + '</button>').join('') +
      '</div>' +
      (curCard
        ? '<div class="fc-stage ' + (ASTATE.fcFlipped ? 'is-back' : '') + '" id="fc-flip">' +
            '<div class="row between"><span class="tag ' + (ASTATE.fcFlipped ? 'gold' : '') + '">' + esc(curCard.deck) + ' • ' + (ASTATE.fcFlipped ? 'መልስ' : 'ጥያቄ') + '</span><span class="muted">' + (cardIdx + 1) + ' / ' + deckCards.length + '</span></div>' +
            '<div class="fc-text">' + esc(ASTATE.fcFlipped ? curCard.back : curCard.front) + '</div>' +
            '<div class="muted" style="text-align:center;font-size:11.5px">' + (ASTATE.fcFlipped ? 'ጥያቄውን ለማየት ዳግም ንካ' : 'መልሱን ለማየት ካርዱን ንካ') + '</div>' +
          '</div>' +
          '<div class="grid-2 mt-12">' +
            '<button class="btn" id="fc-again">ደግሜ ልየው</button>' +
            '<button class="btn btn-primary" id="fc-know">' + ICONS.check + ' አውቄዋለሁ</button>' +
          '</div>'
        : '<div class="muted">ምንም ካርድ የለም።</div>') +
    '</div>';

  // Timer bindings
  $('#st-course-btn')?.addEventListener('click', () => {
    const sems = getSemesters();
    const courseNames = [...new Set(['General Study', ...sems.flatMap(s => (s.courses || []).map(c => c.name))])];
    openSheet('የምታጠናውን ኮርስ ምረጥ',
      courseNames.map(cn => '<div class="list-row" data-stcp="' + esc(cn) + '"><div class="list-title">' + esc(cn) + '</div>' + (cn === ASTATE.pomoCourse ? '<span class="tag">ንቁ</span>' : ICONS.chevronRight) + '</div>').join('')
    );
    $$('[data-stcp]').forEach(el => el.addEventListener('click', () => { ASTATE.pomoCourse = el.dataset.stcp; closeSheet(); renderStudyLabAndFlashcards(wrap); }));
  });

  $$('[data-stmin]').forEach(b => b.addEventListener('click', () => {
    clearInterval(ASTATE.pomoTimer); ASTATE.pomoRunning = false;
    ASTATE.pomoPreset = Number(b.dataset.stmin); ASTATE.pomoSec = ASTATE.pomoPreset * 60;
    renderStudyLabAndFlashcards(wrap);
  }));

  $('#st-toggle')?.addEventListener('click', () => {
    if (ASTATE.pomoRunning) {
      clearInterval(ASTATE.pomoTimer); ASTATE.pomoRunning = false;
      renderStudyLabAndFlashcards(wrap);
    } else {
      ASTATE.pomoRunning = true;
      ASTATE.pomoTimer = setInterval(() => {
        if (ASTATE.pomoSec > 0) {
          ASTATE.pomoSec--;
          const el = $('#st-time');
          if (el) el.textContent = String(Math.floor(ASTATE.pomoSec / 60)).padStart(2, '0') + ':' + String(ASTATE.pomoSec % 60).padStart(2, '0');
        } else {
          clearInterval(ASTATE.pomoTimer); ASTATE.pomoRunning = false;
          if (ASTATE.pomoPreset >= 25) {
            const log = getStore('acad_study_mins', {});
            log[ASTATE.pomoCourse] = Number(log[ASTATE.pomoCourse] || 0) + ASTATE.pomoPreset;
            setStore('acad_study_mins', log);
            setStore('pomo_done_count', Number(getStore('pomo_done_count', 0)) + 1);
          }
          showToast(ASTATE.pomoCourse + ' — የጥናት ዙርህ ተመዝግቧል!');
          ASTATE.pomoSec = ASTATE.pomoPreset * 60;
          renderAcademicTab();
        }
      }, 1000);
      renderStudyLabAndFlashcards(wrap);
    }
  });
  $('#st-reset')?.addEventListener('click', () => { clearInterval(ASTATE.pomoTimer); ASTATE.pomoRunning = false; ASTATE.pomoSec = ASTATE.pomoPreset * 60; renderStudyLabAndFlashcards(wrap); });

  // Flashcard bindings
  $$('[data-fcd]').forEach(b => b.addEventListener('click', () => { ASTATE.fcDeck = b.dataset.fcd; ASTATE.fcIdx = 0; ASTATE.fcFlipped = false; renderStudyLabAndFlashcards(wrap); }));
  $('#fc-flip')?.addEventListener('click', () => { ASTATE.fcFlipped = !ASTATE.fcFlipped; renderStudyLabAndFlashcards(wrap); });
  $('#fc-again')?.addEventListener('click', () => {
    if (curCard) { delete masterMap[curCard.id]; setStore('acad_fc_mastered', masterMap); }
    ASTATE.fcIdx++; ASTATE.fcFlipped = false; renderStudyLabAndFlashcards(wrap);
  });
  $('#fc-know')?.addEventListener('click', () => {
    if (curCard) { masterMap[curCard.id] = true; setStore('acad_fc_mastered', masterMap); }
    ASTATE.fcIdx++; ASTATE.fcFlipped = false; renderStudyLabAndFlashcards(wrap);
  });
  $('#fc-add')?.addEventListener('click', () => {
    openSheet('አዲስ Flashcard ፍጠር',
      '<input class="input" id="nfc-deck" placeholder="የኮርሱ ስም (ለምሳሌ፦ DSA / Physics / Biology)" style="margin-bottom:8px">' +
      '<textarea class="textarea" id="nfc-front" rows="2" placeholder="ጥያቄ / ቃል / ፎርሙላ..." style="margin-bottom:8px"></textarea>' +
      '<textarea class="textarea" id="nfc-back" rows="3" placeholder="መልሱ / ማብራሪያው..." style="margin-bottom:12px"></textarea>' +
      '<button class="btn btn-primary" id="nfc-save" style="width:100%">ካርዱን አስቀምጥ</button>'
    );
    $('#nfc-save')?.addEventListener('click', () => {
      const deck = ($('#nfc-deck').value || 'My Course').trim();
      const front = ($('#nfc-front').value || '').trim();
      const back = ($('#nfc-back').value || '').trim();
      if (!front || !back) { showToast('ጥያቄውንም መልሱንም አስገባ'); return; }
      const custom = getStore('acad_custom_fc', []);
      custom.push({ id: 'cfc_' + Date.now(), deck, front, back });
      setStore('acad_custom_fc', custom);
      ASTATE.fcDeck = deck; ASTATE.fcIdx = 0; ASTATE.fcFlipped = false;
      closeSheet(); showToast('አዲስ Flashcard ተጨምሯል'); renderStudyLabAndFlashcards(wrap);
    });
  });
}

// =========================================================================
// MODULE 5: WKU GIBI GUBAE TUTORIALS, FRESHMAN PRACTICE QUIZ & EXAM VAULT
// =========================================================================
function renderTutorialAndVault(wrap) {
  const quizzes = ASTATE.starter?.quizzes || [];
  const best = getStore('acad_quiz_best', { score: 0, total: 0 });
  const vaultItems = ASTATE.resources?.examVault || [];
  const studyGuides = ASTATE.resources?.studyGuides || [];

  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="row between"><span class="tag">' + ICONS.award + ' Freshman መለማመጃ ፈተና</span>' +
      (best.total ? '<span class="tag gold">ከፍተኛ፦ ' + best.score + '/' + best.total + '</span>' : '') + '</div>' +
      '<h3 style="margin:8px 0 4px">የFreshman ኮርሶች ፈጣን ፈተና (' + quizzes.length + ' ጥያቄ)</h3>' +
      '<div class="muted">Logic, Psychology, Physics, Math, Emerging Tech እና Communicative English ፈጣን መለማመጃ ከማብራሪያ ጋር።</div>' +
      '<button class="btn btn-primary mt-12" id="aq-start" style="width:100%">የFreshman ፈተና ጀምር</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የፈተና ዝግጅት ካዝና (በትምህርት ዘርፍ)</h3><span class="tag">' + vaultItems.length + '</span></div>' +
      vaultItems.map((v, i) =>
        '<div class="list-row" data-ev="' + i + '">' +
          '<div style="min-width:0"><div class="list-title">' + esc(v.title) + '</div><div class="list-sub">' + esc(v.subtitle) + '</div></div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የውጤት ማሻሻያ እና የጥናት መመሪያዎች</h3><span class="tag gold">' + studyGuides.length + '</span></div>' +
      studyGuides.map((g, i) =>
        '<div class="list-row" data-sg="' + i + '">' +
          '<div style="min-width:0"><div class="list-title">' + esc(g.title) + '</div><div class="list-sub">' + esc(g.subtitle) + '</div></div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የWKU ግቢ ጉባኤ የቱቶሪያል ድጋፍ</h3><span class="tag">WKU</span></div>' +
      '<div class="muted" style="margin-bottom:10px">ለ1ኛ ዓመት (Natural & Social Science) እና ለዲፓርትመንት ተማሪዎች የሚሰጡ የቱቶሪያል ፕሮግራሞችና የጥናት ቡድኖች።</div>' +
      '<a class="btn btn-primary btn-sm" style="width:100%" href="https://t.me/WKUGG_19_Bot?start=tutorial" target="_blank" rel="noopener">በ@WKUGG_19_Bot ቱቶሪያል ጠይቅ ' + ICONS.external + '</a>' +
    '</div>';

  $('#aq-start')?.addEventListener('click', () => startFreshmanQuiz([...quizzes].sort(() => Math.random() - 0.5)));

  $$('[data-ev]').forEach(el => el.addEventListener('click', () => {
    const v = vaultItems[Number(el.dataset.ev)];
    if (!v) return;
    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag">የፈተና ዝግጅት ካዝና</span><span class="muted">WKU Academic</span></div>' +
        '<h1>' + esc(v.title) + '</h1>' +
        (v.sections || []).map(sec =>
          '<div class="sec-block"><h2>' + esc(sec.heading) + '</h2>' +
          (sec.points || []).map(pt => '<div class="qna-point">' + esc(pt) + '</div>').join('') +
          '</div>'
        ).join('') +
      '</div>';
    pushSubpage(() => renderSubpageView({ title: v.title, subtitle: v.subtitle, bodyHtml }));
  }));

  $$('[data-sg]').forEach(el => el.addEventListener('click', () => {
    const g = studyGuides[Number(el.dataset.sg)];
    if (!g) return;
    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag gold">የጥናት መመሪያ</span><span class="muted">WKU Campus</span></div>' +
        '<h1>' + esc(g.title) + '</h1>' +
        '<p class="muted">' + esc(g.subtitle) + '</p>' +
        (g.steps || []).map((st, idx) => '<div class="qna-point"><strong>' + (idx + 1) + '.</strong> ' + esc(st) + '</div>').join('') +
      '</div>';
    pushSubpage(() => renderSubpageView({ title: g.title, subtitle: 'የጥናት መመሪያ', bodyHtml }));
  }));
}

function startFreshmanQuiz(questions) {
  if (!questions.length) return;
  let idx = 0, score = 0, picked = null;
  const letters = ['A', 'B', 'C', 'D'];
  const renderStep = () => {
    if (idx >= questions.length) {
      const pct = Math.round((score / questions.length) * 100);
      const best = getStore('acad_quiz_best', { score: 0, total: 0 });
      if (score > best.score) setStore('acad_quiz_best', { score, total: questions.length });
      renderSubpageView({
        title: 'የFreshman ፈተና ውጤት', subtitle: score + ' / ' + questions.length,
        bodyHtml:
          '<div class="reader-sheet" style="text-align:center">' +
            '<div style="font-size:36px;font-weight:700;color:var(--brand)">' + score + ' / ' + questions.length + '</div>' +
            '<div class="tag gold mt-8">' + pct + '% ትክክለኛ መልስ</div>' +
            '<button class="btn btn-primary mt-12" id="aq-retry" style="width:100%">እንደገና ሞክር</button>' +
          '</div>'
      });
      $('#aq-retry')?.addEventListener('click', () => { idx = 0; score = 0; picked = null; renderStep(); });
      renderAcademicTab();
      return;
    }
    const q = questions[idx];
    const bodyHtml =
      '<div class="reader-sheet">' +
        '<div class="row between"><span class="tag">' + esc(q.category) + '</span><span class="tag gold">Score: ' + score + '/' + idx + '</span></div>' +
        '<h3 style="margin:14px 0;font-size:16px;line-height:1.55">' + (idx + 1) + '. ' + esc(q.question) + '</h3>' +
        q.options.map((o, oi) => {
          let cls = '';
          if (picked !== null) { if (oi === q.answerIdx) cls = 'correct'; else if (oi === picked) cls = 'wrong'; }
          return '<button class="quiz-opt ' + cls + '" data-aqo="' + oi + '"' + (picked !== null ? ' disabled' : '') + '><span class="quiz-letter">' + letters[oi] + '</span><span>' + esc(o) + '</span></button>';
        }).join('') +
        (picked !== null ? '<div class="card mt-12" style="background:var(--surface-2);border-left:3.5px solid ' + (picked === q.answerIdx ? 'var(--brand)' : 'var(--crimson)') + ';margin-bottom:0"><strong>' + (picked === q.answerIdx ? 'Correct!' : 'Answer: ' + esc(q.options[q.answerIdx])) + '</strong><div class="muted mt-8">' + esc(q.explanation) + '</div></div>' : '') +
      '</div>';
    const footerHtml = picked !== null
      ? '<span class="muted">Q ' + (idx + 1) + ' / ' + questions.length + '</span><button class="btn btn-primary" id="aq-next">' + (idx + 1 < questions.length ? 'Next Question' : 'See Result') + '</button>'
      : '';
    renderSubpageView({ title: 'Freshman Practice Quiz', subtitle: 'Q ' + (idx + 1) + ' of ' + questions.length, bodyHtml, footerHtml });
    $$('[data-aqo]').forEach(b => b.addEventListener('click', () => { picked = Number(b.dataset.aqo); if (picked === q.answerIdx) score++; renderStep(); }));
    $('#aq-next')?.addEventListener('click', () => { idx++; picked = null; renderStep(); });
  };
  pushSubpage(renderStep);
}
