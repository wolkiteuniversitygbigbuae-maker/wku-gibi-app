/**
 * WKU Gibi Gubae — Offline-First Android API Bridge (v2.0)
 * Intercepts /api/* calls from all 7 Pillars so the APK works 100% offline without server.js
 */
(function () {
  'use strict';

  // Lightweight localStorage-backed fs/path shim so your real Pillar 2 & 4/6 calculators run natively in Android WebView
  const VFS_PREFIX = 'wku_vfs_v2:';
  const memFs = {};
  const pathShim = {
    join: (...a) => a.filter(Boolean).join('/').replace(/\/+/g, '/'),
    resolve: (...a) => a.filter(Boolean).join('/').replace(/\/+/g, '/'),
    dirname: (p) => String(p || '').split('/').slice(0, -1).join('/') || '/',
    basename: (p) => String(p || '').split('/').pop() || ''
  };
  const fsShim = {
    existsSync: (p) => {
      try { return localStorage.getItem(VFS_PREFIX + p) !== null || p in memFs; } catch (_) { return p in memFs; }
    },
    readFileSync: (p) => {
      try {
        const v = localStorage.getItem(VFS_PREFIX + p);
        if (v !== null) return v;
      } catch (_) {}
      return memFs[p] || '[]';
    },
    writeFileSync: (p, data) => {
      const s = String(data);
      memFs[p] = s;
      try { localStorage.setItem(VFS_PREFIX + p, s); } catch (_) {}
    },
    mkdirSync: () => {},
    readdirSync: () => []
  };
  const reqShim = (id) => {
    if (id === 'fs') return fsShim;
    if (id === 'path') return pathShim;
    return {};
  };
  const loadMod = (factory) => {
    try {
      const m = { exports: {} };
      factory(reqShim, m, m.exports, '/app/scripts', '/app/scripts/service.js');
      return m.exports;
    } catch (e) {
      console.warn('[OfflineBridge] Module init warning:', e);
      return null;
    }
  };

  const p2 = loadMod(function (require, module, exports, __dirname, __filename) {
/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - PILLAR 2 BACKEND SERVICE
 * File: scripts/pillar2_academic_service.js
 * 
 * Pillar 2: University Academic Excellence, ECTS/GPA Math Simulator,
 *           Pre-Study Prayer & Deep Work, Flashcards, Feynman Lab,
 *           1-3-7-21 Spaced Repetition & 1-Click Tutor SOS
 * 
 * STRICT LAWS: Zero Emojis, Pure SVG Vectors, High Academic & Theological Rigor.
 */

const fs = require('fs');
const path = require('path');

// Prayers for study
const ACADEMIC_PRAYERS = {
  preStudy: {
    titleAm: "ጸሎት ቅድመ ትምህርት (ከጥናት በፊት የሚጸለይ)",
    titleOr: "Kadhannaa Qo'annaa Duraa",
    titleEn: "Prayer Before Studying",
    prayerAm: "አቤቱ ጌታዬ አምላኬ ኢየሱስ ክርስቶስ ሆይ፤ ጥበብንና ማስተዋልን ለባሪያዎችህ የምትሰጥ አንተ ነህ። አሁንም ለትምህርቴ ማስተዋልን፣ ለአእምሮዬ ብሩህነትን፣ ለልቤም ትጋትን ስጠኝ። የምማረው እውቀት አንተን እንዳከብርበትና ለወገኖቼ በቅንነት እንዳገለግልበት ይሁን። አሜን።",
    prayerOr: "Yaa Gooftaa koo fi Waaqa koo Yesuus Kiristoos, kan beekumsa fi hubannaa tajaajiltoota keetiif kennitu si'i. Ammas qo'annaa kootiif hubannaa, sammuu kootiif ifina, garaa kootiif cimina naaf kenni. Beekumsi ani baradhu maqaa keetiif ulfina, uummata kootiif tajaajila qajeelaa akka ta'u na gargaari. Ameen.",
    prayerEn: "O Lord my God Jesus Christ, giver of wisdom and understanding: illuminate my mind, grant clarity to my thoughts, and grant diligence to my spirit. May the knowledge I acquire glorify Your holy name and serve my community with integrity. Amen."
  },
  postStudy: {
    titleAm: "ጸሎት ድኅረ ትምህርት (ከጥናት በኋላ የሚጸለይ)",
    titleOr: "Kadhannaa Qo'annaa Boodaa",
    titleEn: "Prayer After Studying",
    prayerAm: "ጥበብንና እውቀትን የሰጠኸኝ አምላኬ ሆይ፤ የተማርኩትን እንዳላረሳ በልቦናዬ ጽላት ላይ ጻፍልኝ። በትምህርቴ ሁሉ አንተን አክብሬ፣ ለሀገሬና ለቅድስት ቤተክርስቲያኔ የበረከት ፍሬ እንድሆን እርዳኝ። አሜን።",
    prayerOr: "Yaa Waaqa koo kan beekumsa naaf laatte, waan ani qo'adhe akka hin irraanfanneef qalbii koo keessatti naaf qabi. Barumsa koo hunda keessatti si kabajee, biyya koo fi Mana Kiristaanaa qulqulluudhaaf bu'aa gaarii akka ta'u na gargaari. Ameen.",
    prayerEn: "O God, giver of all wisdom: engrave what I have learned upon the tablet of my heart so that I may not forget. Guide me to bear righteous fruit for my community and Holy Church through this education. Amen."
  }
};

// Exam Anxiety Kit Content
const EXAM_ANXIETY_KIT = {
  titleAm: "የፈተና ሰሞን መንፈሳዊና ሥነ-ልቦናዊ ማረጋጊያ",
  titleOr: "Mootummaa Qormaataa fi Tasgabbi Sammuu",
  titleEn: "Exam Anxiety Kit & Spiritual Calming",
  scriptureVerses: [
    { ref: "ፊልጵስዩስ ፬፥፮–፯", text: "በነገር ሁሉ በጸሎትና በምልጃ ከምስጋና ጋር በእግዚአብሔር ዘንድ ልመናችሁ ትገለጥ እንጂ በአንዳች አትጨነቁ። አእምሮንም ሁሉ የሚያልፍ የእግዚአብሔር ሰላም ልባችሁንና አሳባችሁን በክርስቶስ ኢየሱስ ይጠብቃል።" },
    { ref: "መዝሙር ፵፮፥፩", text: "እግዚአብሔር መጠጊያችንና ኃይላችን፥ ባገኘን በታላቅ መከራም ረዳታችን ነው።" },
    { ref: "ኢሳይያስ ፵፩፥፲", text: "እኔ ከአንተ ጋር ነኝና አትፍራ፤ እኔ አምላክህ ነኝና አትደንግጥ፤ አበረታሃለሁ፥ እረዳህማለሁ፥ በጽድቄም ቀኝ ደግፌ እይዝሃለሁ።" }
  ],
  breathingGuide: {
    step1: "በአፍንጫህ ወደ ውስጥ ለ4 ሰከንድ አየር ሳብ (Inhale for 4 seconds)",
    step2: "አየሩን ለ7 ሰከንድ በውስጥህ ያዝ (Hold for 7 seconds)",
    step3: "በአፍህ በኩል በቀስታ ለ8 ሰከንድ አስወጣ (Exhale gently for 8 seconds)",
    prayerRepetition: "«አቤቱ ጌታዬ ኢየሱስ ክርስቶስ ሆይ ማረኝ» እያልክ 3 ጊዜ ድገመው።"
  }
};

// Model Sample Past Exams Database
const EXAM_VAULT = [
  {
    id: "cs201",
    department: "Computer Science",
    courseCode: "CoSc 2041",
    courseTitle: "Data Structures & Algorithms",
    year: "2018 E.C.",
    type: "Final Exam + Solutions",
    availableMentor: "ተ/ቴዎድሮስ ገ/እግዚአብሔር (GC - CGPA 3.88)"
  },
  {
    id: "eng101",
    department: "Freshman Engineering",
    courseCode: "Engg 1011",
    courseTitle: "Applied Mathematics I (Calculus)",
    year: "2018 E.C.",
    type: "Mid Exam + Model Solutions",
    availableMentor: "ተ/ሰሎሞን ካሣሁን (4th Year Civil - CGPA 3.79)"
  },
  {
    id: "med201",
    department: "Medicine & Health",
    courseCode: "Anat 2012",
    courseTitle: "Human Gross Anatomy",
    year: "2017 E.C.",
    type: "Solved Spotting & Short Notes",
    availableMentor: "ተ/ዮሐንስ ወልደሥላሴ (5th Year Medicine)"
  }
];

class Pillar2AcademicService {
  constructor() {
    this.spacedRepetitionStore = path.join(__dirname, '..', 'data', 'academic_spaced_repetition.json');
    this.flashcardsStore = path.join(__dirname, '..', 'data', 'academic_flashcards.json');
  }

  // Calculate ECTS study hour allocation
  calculateEctsAllocation(courses, totalWeeklyStudyHours = 25) {
    if (!courses || !Array.isArray(courses) || courses.length === 0) {
      return { success: false, message: "No courses provided" };
    }

    let weightedSum = 0;
    const items = courses.map(c => {
      const ects = parseFloat(c.ects || 5);
      const diff = parseFloat(c.difficulty || 1.5); // 1.0 (Normal), 1.5 (Challenging), 2.0 (Hard)
      const weight = ects * diff;
      weightedSum += weight;
      return {
        code: c.code || 'CRS',
        title: c.title || 'Course',
        ects,
        difficulty: diff,
        weight
      };
    });

    const allocated = items.map(item => {
      const ratio = item.weight / (weightedSum || 1);
      const weeklyHours = Math.round((ratio * totalWeeklyStudyHours) * 10) / 10;
      const dailyHours = Math.round((weeklyHours / 6) * 10) / 10; // 6 study days
      return {
        ...item,
        allocatedWeeklyHours: weeklyHours,
        allocatedDailyHours: dailyHours,
        recommendedSessionMinutes: Math.round(dailyHours * 60)
      };
    });

    return {
      success: true,
      totalWeeklyStudyHours,
      weightedSum,
      courses: allocated
    };
  }

  // GPA and Target Final Exam Simulator
  simulateGradeTargets(courseData) {
    // continuousAssessment: score out of 50 or 60
    // totalContinuousWeight: 50 or 60
    // finalWeight: 50 or 40
    // targetGrade: A (85), A+ (90), B+ (75), B (70), C (50)
    const cur = parseFloat(courseData.continuousScore || 0);
    const maxCur = parseFloat(courseData.continuousMax || 50);
    const finalWeight = 100 - maxCur;

    const targets = [
      { grade: 'A+', cutoff: 90 },
      { grade: 'A', cutoff: 85 },
      { grade: 'B+', cutoff: 75 },
      { grade: 'B', cutoff: 70 },
      { grade: 'C+', cutoff: 60 }
    ];

    const results = targets.map(t => {
      const neededTotal = t.cutoff - cur;
      let neededOnFinal = (neededTotal / finalWeight) * 100;
      let achievable = true;
      let advice = "";

      if (neededOnFinal <= 0) {
        neededOnFinal = 0;
        advice = `ቀደም ሲል ያገኘኸው ውጤት ለ${t.grade} በቂ ነው፤ በፈተናው መጠነኛ ትጋት ይበቃል!`;
      } else if (neededOnFinal > 100) {
        achievable = false;
        advice = `የተከታታይ ግምገማ ውጤትህ አነስተኛ በመሆኑ ለ${t.grade} ከ100% በላይ ያስፈልጋል። ወደ ቀጣይ ደረጃ አተኩር።`;
      } else {
        advice = `በቀረው የ${finalWeight}% ፈተና ላይ ቢያንስ ${Math.ceil(neededOnFinal)}% ማምጣት አለብህ።`;
      }

      return {
        targetGrade: t.grade,
        cutoff: t.cutoff,
        neededScoreOnFinalPercent: Math.round(neededOnFinal * 10) / 10,
        neededRawScore: Math.round((neededOnFinal * (finalWeight / 100)) * 10) / 10,
        outOf: finalWeight,
        achievable,
        advice
      };
    });

    return {
      success: true,
      currentContinuousScore: cur,
      continuousOutOf: maxCur,
      finalExamWeight: finalWeight,
      targets: results
    };
  }

  // Calculate Cumulative GPA
  calculateGpa(semesters) {
    // semesters = [ { credits: 20, gpa: 3.65 }, { credits: 18, gpa: 3.42 } ]
    if (!semesters || !Array.isArray(semesters) || semesters.length === 0) {
      return { success: false, message: "No semester data" };
    }

    let totalPoints = 0;
    let totalCredits = 0;

    semesters.forEach(s => {
      const cr = parseFloat(s.credits || 0);
      const g = parseFloat(s.gpa || 0);
      totalPoints += (cr * g);
      totalCredits += cr;
    });

    const cgpa = totalCredits > 0 ? (totalPoints / totalCredits) : 0;
    return {
      success: true,
      totalCredits,
      cgpa: Math.round(cgpa * 100) / 100
    };
  }

  // Generate Flashcards & Feynman prompt from notes
  generateStudyLabContent(notesText, topicTitle = "General Topic") {
    if (!notesText || notesText.trim().length === 0) {
      return {
        success: false,
        message: "Please provide notes or concept text."
      };
    }

    // Deterministic parsing into 5-point summary & interactive flashcards
    const paragraphs = notesText.split(/\n+/).filter(p => p.trim().length > 15);
    const summaryPoints = paragraphs.slice(0, 5).map((p, idx) => {
      return `${idx + 1}. ${p.trim()}`;
    });

    // Create 3 question flashcards
    const flashcards = [
      {
        id: 1,
        question: `${topicTitle} ምንድን ነው? ዋና ሐሳቡን በራስህ አባባል ግለጽ።`,
        answer: paragraphs[0] ? paragraphs[0].trim() : "ዋናው ጽንሰ-ሐሳብ በግልጽ መረዳት አለበት።",
        hint: "የመጀመሪያውን መሠረታዊ ፍቺ አስታውስ።"
      },
      {
        id: 2,
        question: `የ${topicTitle} ቁልፍ መርሆዎች ወይም ተግባራዊ ጥቅሞች ምንድን ናቸው?`,
        answer: paragraphs[1] ? paragraphs[1].trim() : "ለችግር አፈታትና ለተግባራዊ ትግበራ ይጠቅማል።",
        hint: "ከተግባራዊ አሠራር ጋር አዛምድ።"
      },
      {
        id: 3,
        question: `በዚህ ርዕስ ላይ በፈተና ሊመጣ የሚችል ወሳኝ ማብራሪያ ምንድን ነው?`,
        answer: paragraphs[2] ? paragraphs[2].trim() : "ማጠቃለያውንና የመጨረሻውን ውጤት አብራራ።",
        hint: "ምሳሌዎችን ጨምረህ መልስ።"
      }
    ];

    // Feynman 2-minute test prompt
    const feynmanPrompt = {
      topic: topicTitle,
      instructionAm: "መጽሐፍህን ዝጋ፤ ይህንን ርዕስ ለ10 ዓመት ልጅ ወይም አንዳች ለማያውቅ ጀማሪ ጓደኛህ በ2 ደቂቃ ውስጥ በግልጽ እንደምታስረዳ ሆነህ ድምፅህን ቅረጽ። ቃላትን ሳታወሳስብ በቀላል ቋንቋ ማስረዳት ከቻልክ ርዕሱን በእውነት ተረድተኸዋል!",
      instructionOr: "Kitaaba kee cufi; mata-duree kana daa'ima waggaa 10tiif ykn nama duraan hin beekneef akka ibsitutti daqiiqaa 2 keessatti sagalee kee waraabi. Jechoota walxaxaa malee ibsuu yoo dandeesse dhuguma hubatteetta!",
      instructionEn: "Close your books; record your voice for 2 minutes explaining this concept as simply as possible to a child or beginner without using technical jargon. If you can explain it simply, you truly understand it."
    };

    return {
      success: true,
      topicTitle,
      summaryPoints,
      flashcards,
      feynmanPrompt
    };
  }

  // 1-3-7-21 Spaced Repetition Scheduler
  scheduleSpacedRepetition(topic, dateStudied = new Date()) {
    const base = new Date(dateStudied);
    const addDays = (d, n) => {
      const res = new Date(d);
      res.setDate(res.getDate() + n);
      return res.toISOString().split('T')[0];
    };

    return {
      success: true,
      topic,
      dateStudied: base.toISOString().split('T')[0],
      schedule: [
        { interval: "Day 1 (24 ሰዓት)", date: addDays(base, 1), status: "Pending", focus: "ፈጣን የ10 ደቂቃ ፍላሽ ካርድ ክለሳ" },
        { interval: "Day 3 (3ኛው ቀን)", date: addDays(base, 3), status: "Pending", focus: "ያልተረዱ ነጥቦችን በፋይንማን ዘዴ መፈተሽ" },
        { interval: "Day 7 (1 ሳምንት)", date: addDays(base, 7), status: "Pending", focus: "ያለ መጽሐፍ በባዶ ወረቀት ላይ ማጠቃለያ መጻፍ" },
        { interval: "Day 21 (3 ሳምንት)", date: addDays(base, 21), status: "Pending", focus: "የነባር ፈተናዎች ጥያቄዎችን በሰዓት ሠርቶ ማጠናቀቅ" }
      ]
    };
  }

  // Get Tutor SOS list and Exam Vault
  getAcademicResources() {
    return {
      success: true,
      prayers: ACADEMIC_PRAYERS,
      examAnxietyKit: EXAM_ANXIETY_KIT,
      examVault: EXAM_VAULT
    };
  }
}

module.exports = new Pillar2AcademicService();

  });

  const p46 = loadMod(function (require, module, exports, __dirname, __filename) {
/**
 * WKU GIBI GUBAE DIGITAL ECOSYSTEM - PILLAR 4 & 6 BACKEND SERVICE
 * File: scripts/pillar4_6_life_service.js
 * 
 * Pillar 4: Economic Empowerment, 50-20-20-10 Budget CFO, 6 Digital Skills Tracks,
 *           Startup Profit/Break-Even Simulator & Student Marketplace.
 * Pillar 6: University Social Life, 1-Tap Dormmate Agreement, 3-Language Peer Exchange,
 *           Accessible Charity, Sports, and Christian/Digital Etiquette.
 * 
 * STRICT LAWS: Zero Emojis, Pure SVG Vectors, High Practical Value & Christian Integrity.
 */

const fs = require('fs');
const path = require('path');

// 6 High-Income Digital Skill Tracks
const DIGITAL_SKILL_TRACKS = [
  {
    id: "track1",
    trackNumber: 1,
    titleAm: "የንግድና የአስተዳደር ዳታ ሲስተም ግንባታ (Advanced Sheets & Data Systems)",
    titleOr: "Sistama Daataa Daldalaa fi Bulchiinsaa (Sheets & Forms)",
    titleEn: "Business & Administrative Data Systems (Advanced Sheets, AppSheet & Kobo)",
    icon: "database",
    estimatedWeeks: 4,
    skills: ["Google Sheets / Excel Functions", "Google Forms & Data Validation", "KoboToolbox Field Surveys", "AppSheet No-Code Mobile Apps"],
    descriptionAm: "ለድርጅቶች፣ ለንግድ ቤቶችና ለማኅበራት የሂሳብና የሰው ኃይል ዳታቤዝ በመገንባት ከፍተኛ ገቢ የሚያስገኝ ተግባራዊ ክህሎት።",
    capstoneProjectAm: "ለአነስተኛ ንግድ ወይም ለማኅበር ሙሉ የገቢና ወጪ፣ የክምችት (Inventory) እና የሠራተኞች ቁጥጥር ሲስተም መሥራት።"
  },
  {
    id: "track2",
    trackNumber: 2,
    titleAm: "የAI አጠቃቀም፣ አውቶሜሽንና የቴሌግራም ቦት ልማት (AI & Telegram Bots)",
    titleOr: "Fayyadama AI fi Hojii Boottii Telegiraamii",
    titleEn: "AI Automation, Prompt Engineering & Telegram Bot Development",
    icon: "cpu",
    estimatedWeeks: 4,
    skills: ["Gemini API & Advanced Prompting", "Python / Node.js Telegram Bot", "Automated Customer Service", "Workflow Automation (n8n)"],
    descriptionAm: "የAI ሞዴሎችን ለጥናት፣ ለጽሑፍ ዝግጅትና ንግዶችን በቴሌግራም ቦት በኩል አውቶሜት ለማድረግ የሚያስችል ዘመናዊ ክህሎት።",
    capstoneProjectAm: "የደንበኞችን ጥያቄ የሚመልስና ምርቶችን በቴሌግራም የሚያስተዋውቅ በራሱ የሚሠራ ቦት ማልማት።"
  },
  {
    id: "track3",
    trackNumber: 3,
    titleAm: "ድረ-ገጽ፣ ሞባይልና ዳታቤዝ ልማት (Web & Mobile Development)",
    titleOr: "Misoosa Weebsaayitii, Mobaayilaa fi Daataa-beezii",
    titleEn: "Full-Stack Web, Mobile & SQLite Database Engineering",
    icon: "code",
    estimatedWeeks: 6,
    skills: ["HTML5 / Modern CSS / Vanilla JS", "Node.js & Express API", "SQLite / Supabase Database", "Android Web View / PWA Packaging"],
    descriptionAm: "ተቋማዊ ድረ-ገጾችንና የአንድሮይድ መተግበሪያዎችን ከባዶ ገንብቶ ለተጠቃሚዎች ማቅረብ የሚያስችል የኮዲንግ ሙያ።",
    capstoneProjectAm: "ለተማሪዎች አገልግሎት የሚውል የሞባይልና የድረ-ገጽ አፕሊኬሽን አዘጋጅቶ ማቅረብ።"
  },
  {
    id: "track4",
    trackNumber: 4,
    titleAm: "ዲጂታል ሚዲያ፣ ግራፊክ ዲዛይንና የE-Book ዝግጅት (Digital Media & Publishing)",
    titleOr: "Miidiyaa Dijitaalaa, Dizaayinii fi Qophii E-Book",
    titleEn: "Digital Media, Brand Identity & E-Book/PDF Publication",
    icon: "pen-tool",
    estimatedWeeks: 3,
    skills: ["Canva / Figma Graphic Design", "A4 PDF / E-Book Formatting", "Typography & Layout Principles", "Social Media Poster Creation"],
    descriptionAm: "መጻሕፍትን፣ የጥናት ሰነዶችንና የንግድ ማስታወቂያዎችን በከፍተኛ ጥራት በዲጂታል መንገድ የማዘጋጀት ጥበብ።",
    capstoneProjectAm: "የተሟላ የ30 ገጽ የጥናት ማጠቃለያ E-Book በፒዲኤፍ ቅርጸት አዘጋጅቶ በገበያ ላይ ማቅረብ።"
  },
  {
    id: "track5",
    trackNumber: 5,
    titleAm: "ኢ-ኮሜርስና ከAlibaba እቃዎችን የማፈላለግ ጥበብ (E-Commerce & Global Sourcing)",
    titleOr: "Daldala Dijitaalaa fi Dhiyeessii Meeshaalee Alibaba",
    titleEn: "E-Commerce, Alibaba Global Sourcing & Digital Marketing",
    icon: "shopping-bag",
    estimatedWeeks: 4,
    skills: ["Alibaba Supplier Verification", "RFQ & Price Negotiation", "Import Logistics & Customs Basics", "Telebirr / Social Commerce Sales"],
    descriptionAm: "አነስተኛ መነሻ ካፒታልን በመጠቀም ተፈላጊ የቴክኖሎጂና የትምህርት መገልገያ እቃዎችን በቀጥታ አስመጥቶ በትርፍ የመሸጥ ጥበብ።",
    capstoneProjectAm: "ለዩኒቨርሲቲ ተማሪዎች ተፈላጊ የሆኑ 3 ምርቶችን ነጥሎ የዋጋና የትርፍ ትንተና ሠርቶ ማጠናቀቅ።"
  },
  {
    id: "track6",
    trackNumber: 6,
    titleAm: "ዘመናዊ ግብርና፣ የቡና ንግድ ሰንሰለትና የእንስሳት ማድለብ (Agri-Business & Crafts)",
    titleOr: "Qonna Ammayyaa, Daldala Bunaa fi Horsiisa Beeyladaa",
    titleEn: "Modern Agribusiness, Coffee Value Chain & Artisan Upgrades",
    icon: "feather",
    estimatedWeeks: 4,
    skills: ["Coffee Quality Grading & Trading", "Holiday Livestock Fattening", "Poultry / Urban Agriculture", "Welding & Woodwork Design Upgrades"],
    descriptionAm: "በኢትዮጵያ እምቅ የተፈጥሮ ሀብት ላይ የተመሠረቱ የግብርና፣ የእንስሳትና የእደ-ጥበብ ሥራዎችን በዘመናዊ እውቀት በማቀናጀት ትርፋማ መሆን።",
    capstoneProjectAm: "የበዓል ወቅት የእንስሳት ማድለብ ወይም የቡና ንግድ የ100,000 ብር መነሻ የቢዝነስ ዕቅድ ማዘጋጀት።"
  }
];

// Student Marketplace Model Offerings
const MARKETPLACE_ITEMS = [
  {
    id: "item1",
    title: "የApplied Mathematics I (Calculus) የተሟላ አጫጭር ማስታወሻና የተፈቱ ፈተናዎች",
    author: "ተ/ሰሎሞን ካሣሁን (GC - Civil Engg)",
    priceBirr: 50,
    category: "Academic E-Book",
    pages: 48,
    charityShareBirr: 10 // 20% to Gibi Gubae Charity
  },
  {
    id: "item2",
    title: "ለጀማሪዎች የሚሆን የGoogle Sheets እና የExcel አሠራር ተግባራዊ መመሪያ (PDF)",
    author: "ተ/ማርቆስ ተክሌ (Computer Science)",
    priceBirr: 70,
    category: "Digital Skill Course",
    pages: 62,
    charityShareBirr: 14
  },
  {
    id: "item3",
    title: "የHuman Anatomy ምስላዊ ማጠቃለያና የSpotting ፈተናዎች ጥያቄና መልስ",
    author: "ተ/ዮሐንስ ወልደሥላሴ (Medicine)",
    priceBirr: 80,
    category: "Academic E-Book",
    pages: 55,
    charityShareBirr: 16
  }
];

// 3-Language Peer Exchange Conversational Phrases
const PEER_LANGUAGE_CLUB = [
  {
    categoryAm: "ሰላምታና ክርስቲያናዊ አክብሮት",
    amharic: "እንደምን አደርክ / አደርሽ? እግዚአብሔር ይመስገን።",
    oromo: "Akkam bulte? Waaqayyo haa galatoomu.",
    geez: "እፎ፡ሐደርክሙ፧እግዚአብሔር፡ይትባረክ።",
    english: "Good morning! God be praised."
  },
  {
    categoryAm: "የጥናትና የቤተሰብ ጥሪ",
    amharic: "የቤተሰብ የሻይ ፕሮግራማችን እሑድ ከቀኑ 10:30 ይጀምራል።",
    oromo: "Sagantaan shaayii maatii keenyaa Dilbata sa'aatii 10:30 irratti jalqaba.",
    geez: "ማኅበረ፡ተጋብኦነ፡ይከውን፡በዕለተ፡እሑድ።",
    english: "Our spiritual family tea gathering starts on Sunday at 4:30 PM."
  },
  {
    categoryAm: "የፈተናና የትምህርት ማበረታቻ",
    amharic: "በረድኤተ እግዚአብሔር ፈተናህን በትጋት ትወጣዋለህ፤ በጸሎት እናስብሃለን።",
    oromo: "Gargaarsa Waaqayyootiin qormaata kee ciminaan ni dabarta; kadhannaadhaan si yaadanna.",
    geez: "በኀይለ፡እግዚአብሔር፡ትትፌሣሕ፡ወይትፌጸም፡ኵሉ፡ተስፋከ።",
    english: "Through the grace of God you will conquer your exam; you are in our prayers."
  }
];

class Pillar4_6LifeService {
  constructor() {
    this.budgetStoreFile = path.join(__dirname, '..', 'data', 'student_budgets.json');
  }

  // 50-20-20-10 Student Pocket CFO Budget Calculator
  calculateStudentBudget(monthlyIncomeBirr = 2000) {
    const total = parseFloat(monthlyIncomeBirr) || 2000;
    
    // 50-20-20-10 Rule
    const titheAlms = Math.round(total * 0.10);     // 10%
    const basicNeeds = Math.round(total * 0.50);    // 50%
    const savingsEmergency = Math.round(total * 0.20); // 20%
    const skillsSocial = Math.round(total * 0.20);  // 20%

    return {
      success: true,
      totalIncomeBirr: total,
      breakdown: {
        titheAlms: {
          category: "ዐሥራትና ምጽዋት (10%)",
          amountBirr: titheAlms,
          purposeAm: "ለእግዚአብሔር ቤት ዐሥራትና ለተቸገሩ የግቢ ወገኖች ምጽዋት",
          purposeOr: "Kurnoo Mana Waaqayyoo fi gargaarsa warra rakkateef"
        },
        basicNeeds: {
          category: "መሠረታዊ ወጪዎች (50%)",
          amountBirr: basicNeeds,
          purposeAm: "የዶርም መገልገያ፣ ሻይ፣ የትምህርት ደብተርና የንጽሕና እቃዎች",
          purposeOr: "Baasii qophii mooraa, shaayii, waraqaa fi meeshaalee qulqullinaa"
        },
        savingsEmergency: {
          category: "ቁጠባና የአደጋ ጊዜ (20%)",
          amountBirr: savingsEmergency,
          purposeAm: "ድንገተኛ ሕመም ወይም ያልታሰበ የትምህርት ወጪ ሲያጋጥም መከታ",
          purposeOr: "Qusannaa fi yeroo balaa tasaa dhibeen qabu"
        },
        skillsSocial: {
          category: "ክህሎትና ማኅበራዊ ሕይወት (20%)",
          amountBirr: skillsSocial,
          purposeAm: "የክህሎት መጻሕፍት መግዣ፣ የቤተሰብ የሻይ ተሳትፎና የትምህርት ኢንቨስትመንት",
          purposeOr: "Kitaabota dandeettii, shaayii maatii fi gabbina beekumsaa"
        }
      },
      budgetRuleNoteAm: "የ50-20-20-10 የበጀት ቀመር የዩኒቨርሲቲ ተማሪዎችን ከብክነትና ከእጅ አጠርነት የሚጠብቅ የፋይናንስ ጥበብ ነው።"
    };
  }

  // Startup Profit & Break-Even Simulator
  calculateStartupBreakEven(fixedCosts, variableCostPerUnit, pricePerUnit, estimatedSalesUnits = 100) {
    const fc = parseFloat(fixedCosts) || 1000;
    const vc = parseFloat(variableCostPerUnit) || 20;
    const p = parseFloat(pricePerUnit) || 50;
    const units = parseInt(estimatedSalesUnits, 10) || 100;

    const contributionMargin = p - vc;
    if (contributionMargin <= 0) {
      return {
        success: false,
        message: "የመሸጫ ዋጋህ ከተለዋዋጭ ወጪህ (Unit Cost) ያነሰ ወይም እኩል በመሆኑ ኪሳራ ያጋጥማል! እባክህ የመሸጫ ዋጋህን አስተካክል።"
      };
    }

    const breakEvenUnits = Math.ceil(fc / contributionMargin);
    const breakEvenRevenue = breakEvenUnits * p;

    // Projected Profit at Estimated Sales Units
    const totalRevenue = units * p;
    const totalVariableCost = units * vc;
    const totalCost = fc + totalVariableCost;
    const netProfit = totalRevenue - totalCost;
    const profitMarginPercent = Math.round((netProfit / (totalRevenue || 1)) * 100 * 10) / 10;

    return {
      success: true,
      inputs: { fixedCosts: fc, variableCostPerUnit: vc, pricePerUnit: p, estimatedUnits: units },
      contributionMarginPerUnit: contributionMargin,
      breakEvenUnits,
      breakEvenRevenueBirr: breakEvenRevenue,
      projectedSales: {
        unitsSold: units,
        totalRevenueBirr: totalRevenue,
        totalCostBirr: totalCost,
        netProfitBirr: netProfit,
        profitMarginPercent: profitMarginPercent,
        isProfitable: netProfit > 0
      },
      pastoralBusinessAdviceAm: netProfit > 0 
        ? `በ${units} ሽያጭ ${netProfit} ብር ትርፍ ይገኛል፤ ዐሥራትህን ሳትረሳ በታማኝነት ንግድህን ጀምር!` 
        : `ቢያንስ ${breakEvenUnits} እቃዎችን እስክትሸጥ ድረስ ወጪህን አትሸፍንም፤ ተጨማሪ ገዢዎችን ማፈላለግ አለብህ።`
    };
  }

  // Get Digital Skill Tracks
  getDigitalSkillTracks() {
    return {
      success: true,
      tracks: DIGITAL_SKILL_TRACKS
    };
  }

  // Get Student Marketplace Items
  getMarketplace() {
    return {
      success: true,
      items: MARKETPLACE_ITEMS
    };
  }

  // 1-Tap Dormmate Agreement Generator (Pillar 6)
  generateDormAgreement(params = {}) {
    const dormNo = params.dormNo || "218";
    const blockNo = params.blockNo || "Block 42";
    const roommates = params.roommates || ["ተ/ኪዳነ ማርያም", "ተ/ሰሎሞን", "ተ/ዳዊት", "ተ/ዮሐንስ"];

    return {
      success: true,
      documentTitleAm: `የዶርም ${dormNo} (${blockNo}) የወንድማማችነትና የጋራ አብሮ መኖር ስምምነት`,
      roommates,
      principles: [
        {
          no: 1,
          titleAm: "የጸሎትና የጽሞና ሰዓት አክብሮት",
          descAm: "በማለዳና በማታ የጸሎት ወቅት ድምፅን ዝቅ ማድረግ፤ እርስ በርስ የጸሎት ጊዜን ማክበር።"
        },
        {
          no: 2,
          titleAm: "የእንቅልፍና የጥናት ሰዓት (Quiet Hours)",
          descAm: "ከምሽቱ 5:00 (11:00 PM) በኋላ ዋናው መብራት ይጠፋል፤ የሚያጠና ተማሪ የጠረጴዛ መብራት (Desk Light) ይጠቀማል።"
        },
        {
          no: 3,
          titleAm: "የዶርም ንጽሕናና የቆሻሻ ማውጣት ተራ",
          descAm: "በየቀኑ ጠዋት አልጋ ይነጠፋል፤ የዶርም ወለል ማጠብና ቆሻሻ መጣል በ4ቱ ተማሪዎች በየተራ ይከናወናል።"
        },
        {
          no: 4,
          titleAm: "የእንግዳና የእቃ አጠቃቀም ሥነ-ምግባር",
          descAm: "የሌላውን እቃ ያለ ፈቃድ አለመንካት፤ እንግዳ ከመምጣቱ በፊት አብረው ለሚኖሩ ጓደኞች ማሳወቅ።"
        },
        {
          no: 5,
          titleAm: "የግጭት አፈታት በክርስቲያናዊ ፍቅር",
          descAm: "ቅሬታ ሲፈጠር ወዲያውኑ በግል ተነጋግሮ ይቅር መባባል፤ ካልተፈታ የቤተሰብ መሪን በሽምግልና ማሳወቅ።"
        }
      ],
      commitTextAm: "እኛ ከላይ ስማችን የተጠቀሰው የዶርም ጓደኛሞች ይህንን ስምምነት በፍቅርና በክርስቲያናዊ ታማኝነት ተግባራዊ ለማድረግ ተስማምተናል።"
    };
  }

  // 3-Language Peer Exchange Data
  getPeerLanguageExchange() {
    return {
      success: true,
      phrases: PEER_LANGUAGE_CLUB
    };
  }
}

module.exports = new Pillar4_6LifeService();

  });

  const origFetch = window.fetch.bind(window);
  const SNAP_CACHE = {};

  async function loadSnap(name, fallback = {}) {
    if (SNAP_CACHE[name]) return SNAP_CACHE[name];
    try {
      const r = await origFetch('/data/api/' + name);
      if (r.ok) {
        const d = await r.json();
        SNAP_CACHE[name] = d;
        return d;
      }
    } catch (_) {}
    return fallback;
  }

  function jsonRes(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  function getSavedUser() {
    try { return JSON.parse(localStorage.getItem('wku_offline_user') || 'null'); } catch (_) { return null; }
  }
  function getLocalLogs(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) { return []; }
  }
  function pushLocalLog(key, item) {
    const arr = getLocalLogs(key);
    arr.unshift({ ...item, timestamp: new Date().toISOString() });
    try { localStorage.setItem(key, JSON.stringify(arr.slice(0, 50))); } catch (_) {}
    return arr;
  }

  window.fetch = async function (input, init) {
    const rawUrl = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    let url;
    try { url = new URL(rawUrl, window.location.origin); } catch (_) { return origFetch(input, init); }

    if (!url.pathname.startsWith('/api/')) {
      return origFetch(input, init);
    }

    const p = url.pathname;
    const method = ((init && init.method) || 'GET').toUpperCase();
    let body = {};
    if (init && init.body && typeof init.body === 'string') {
      try { body = JSON.parse(init.body); } catch (_) {}
    }

    try {
      // --- PILLAR 1: DAILY STUDY & SYLLABUS ---
      if (p === '/api/daily-engine' || p === '/api/daily') {
        return jsonRes(await loadSnap('daily-engine.json', { success: true }));
      }
      if (p === '/api/annual-syllabus') {
        return jsonRes(await loadSnap('annual-syllabus.json', { success: true, weeks: [] }));
      }
      if (p.startsWith('/api/audio/')) {
        return new Response(null, { status: 404, statusText: 'Offline Audio Unavailable' });
      }

      // --- PILLAR 2: ACADEMIC ENGINE (LIVE OFFLINE CALCULATIONS) ---
      if (p === '/api/academic/ects-calculator' && p2) {
        return jsonRes(p2.calculateEctsAllocation(body.courses || [], Number(body.totalStudyHours) || 35));
      }
      if (p === '/api/academic/grade-targets' && p2) {
        return jsonRes(p2.simulateGradeTargets(body));
      }
      if (p === '/api/academic/cgpa-calculator' && p2) {
        return jsonRes(p2.calculateGpa(body.semesters || []));
      }
      if (p === '/api/academic/studylab' && p2) {
        return jsonRes(p2.generateStudyLabContent(body.notesText || '', body.topicTitle || 'Study Topic'));
      }
      if (p === '/api/academic/spaced-repetition' && p2) {
        return jsonRes(p2.scheduleSpacedRepetition(body.topic || 'Topic', body.dateStudied));
      }
      if (p === '/api/academic/resources') {
        return jsonRes(await loadSnap('academic-resources.json', { success: true, resources: [] }));
      }

      // --- PILLAR 4 & 6: ECONOMY, SKILLS & SOCIAL ---
      if (p === '/api/economy/budget') {
        const inc = Number(url.searchParams.get('income')) || 1500;
        if (p46 && typeof p46.calculateStudentBudget === 'function') {
          return jsonRes(p46.calculateStudentBudget(inc));
        }
        return jsonRes(await loadSnap('budget-default.json', {}));
      }
      if (p === '/api/economy/break-even' && p46) {
        const fc = Number(body.fixedCosts ?? body.fixedCost ?? 0);
        const vc = Number(body.variableCostPerUnit ?? body.variableCost ?? body.unitCost ?? 0);
        const sp = Number(body.sellingPricePerUnit ?? body.sellingPrice ?? body.unitPrice ?? 0);
        const res = p46.calculateStartupBreakEven.length === 1
          ? p46.calculateStartupBreakEven(body)
          : p46.calculateStartupBreakEven(fc, vc, sp, body.productName || body.ideaName);
        return jsonRes(res);
      }
      if (p === '/api/social/dorm-agreement' && p46) {
        return jsonRes(p46.generateDormAgreement(body));
      }
      if (p === '/api/skills/tracks') {
        return jsonRes(await loadSnap('skills-tracks.json', { success: true, tracks: [] }));
      }
      if (p === '/api/social/language-exchange') {
        return jsonRes(await loadSnap('language-exchange.json', { success: true }));
      }
      if (p === '/api/marketplace') {
        return jsonRes(await loadSnap('marketplace.json', { success: true, items: [] }));
      }

      // --- PILLAR 3 & 7: FAMILY & PORTALS (OFFLINE + LOCAL STORAGE) ---
      if (p === '/api/auth/login') {
        const fam = await loadSnap('family-fam1.json', { id: 'FAM-1', name: 'ቤተሰብ 1' });
        const user = {
          id: body.studentId || body.id || 'WKU-2018-001',
          studentId: body.studentId || body.id || 'WKU-2018-001',
          fullName: body.fullName || body.name || 'የWKU ግቢ ጉባኤ ተማሪ',
          name: body.fullName || body.name || 'የWKU ግቢ ጉባኤ ተማሪ',
          phone: body.phone || '',
          familyId: fam.id || 'FAM-1',
          role: body.role || 'student'
        };
        try { localStorage.setItem('wku_offline_user', JSON.stringify(user)); } catch (_) {}
        return jsonRes({ success: true, token: 'offline-wku-token', user, student: user, family: fam });
      }
      if (p === '/api/auth/me') {
        const user = getSavedUser();
        return jsonRes(user ? { success: true, user } : { success: false }, user ? 200 : 401);
      }
      if (p === '/api/auth/logout') {
        try { localStorage.removeItem('wku_offline_user'); } catch (_) {}
        return jsonRes({ success: true });
      }
      if (p === '/api/auth/portal-login') {
        const pin = String(body.pin || '').trim();
        if (pin.length < 4) return jsonRes({ success: false, error: 'እባክዎ 4 አሃዝ ፒን ያስገቡ።' }, 401);
        return jsonRes({
          success: true,
          authenticated: true,
          token: 'offline-portal-token',
          portal: body.portalKey || body.portal || 'executive',
          role: body.portalKey || body.portal || 'leader'
        });
      }
      if (p === '/api/family/my-family') {
        const fam = await loadSnap('family-fam1.json', { id: 'FAM-1', members: [] });
        const user = getSavedUser() || { fullName: 'የWKU ተማሪ', familyId: 'FAM-1', role: 'student' };
        return jsonRes({
          success: true,
          user,
          family: fam,
          ...fam,
          leaderLogs: getLocalLogs('wku_leader_logs'),
          pulses: getLocalLogs('wku_daily_pulses')
        });
      }
      if (p.startsWith('/api/family/priority-radar/')) {
        return jsonRes(await loadSnap('family-radar-fam1.json', { success: true, alerts: [] }));
      }
      if (p.startsWith('/api/family/milestones/')) {
        return jsonRes(await loadSnap('family-milestones-fam1.json', { success: true, milestones: [] }));
      }
      if (p === '/api/family/daily-pulse' && method === 'POST') {
        pushLocalLog('wku_daily_pulses', body);
        return jsonRes({ success: true, savedOffline: true, message: 'ዕለታዊ ክትትልዎ በስልኩ ውስጥ ተቀምጧል!', data: body });
      }
      if (p === '/api/family/leader-update' && method === 'POST') {
        const logs = pushLocalLog('wku_leader_logs', body);
        return jsonRes({ success: true, savedOffline: true, message: 'የመሪ ሪፖርት ተቀምጧል!', leaderLogs: logs });
      }
      if (p.startsWith('/api/family/')) {
        const fam = await loadSnap('family-fam1.json', { id: 'FAM-1', members: [] });
        return jsonRes({ ...fam, leaderLogs: getLocalLogs('wku_leader_logs') });
      }
      if (p === '/api/family-list') {
        return jsonRes(await loadSnap('family-list.json', { success: true, families: [] }));
      }
      if (p === '/api/family-tea-discussion') {
        return jsonRes(await loadSnap('family-tea.json', { success: true }));
      }
      if (p === '/api/admin/executive-audit') {
        return jsonRes(await loadSnap('executive-audit.json', { success: true }));
      }
      if (p === '/api/library/canon81') return jsonRes(await loadSnap('canon81-meta.json', {}));
      if (p === '/api/library/collections') return jsonRes(await loadSnap('collections.json', {}));
      if (p === '/api/library/spiritual-first-aid') return jsonRes(await loadSnap('first-aid.json', {}));
      if (p === '/api/health') return jsonRes({ status: 'ok', mode: 'offline-apk-v2' });

      return jsonRes({ success: true, offline: true, endpoint: p });
    } catch (err) {
      console.error('[OfflineBridge] Error on', p, err);
      return jsonRes({ success: false, error: err.message }, 500);
    }
  };
  console.log('✅ WKU Offline API Bridge v2.0 active (Pillar 2:', !!p2, '| Pillar 4/6:', !!p46, ')');
})();
