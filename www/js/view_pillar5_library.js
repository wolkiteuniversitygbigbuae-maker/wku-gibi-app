/**
 * WKU GIBI GUBAE - PILLAR 5: LIBRARY, AMDE HAYMANOT & APOLOGETICS SHIELD
 * File: frontend/js/view_pillar5_library.js
 * Standalone Self-Contained Module (Zero External Import Errors)
 */

// 1. 7 WORLDVIEWS & SOCRATIC COUNTER-QUESTIONS
const WORLDVIEW_FOUNDERS_DB = [
  {
    name: 'ፕሮቴስታንት እና ተሐድሶ (Protestantism & Tehadiso)',
    founder: 'ማርቲን ሉተር (1517 ዓ.ም.)',
    creedStatement: '«መጽሐፍ ቅዱስ ብቻ (Sola Scriptura)» እና «በእምነት ብቻ»።',
    creedContradiction: '«መጽሐፍ ቅዱስ ብቻ» የሚለው መፈክር ራሱ በመጽሐፍ ቅዱስ ውስጥ የለም፤ ሉተርም የያዕቆብን መልእክት «የገለባ መልእክት» ብሎ ነቅፎታል።',
    questions: [
      '«"መጽሐፍ ቅዱስ ብቻ" የሚለው መግለጫችሁ በመጽሐፍ ቅዱስ ውስጥ የት ተጽፏል? 2ኛ ተሰ. 2፥15 ላይ "ትውፊት ያዙ" ያለውንስ ለምን ተቃወማችሁት?»',
      '«የሐዲስ ኪዳን መጻሕፍትን በ397 ዓ.ም. የወሰኑት የኦርቶዶክስ አባቶች ናቸው፤ የሰበሰበውን መጽሐፍ በምን ሥልጣን ትጠቀሙበታላችሁ?»'
    ],
    sword: 'ቤተክርስቲያን «የእውነት ዓምድና መሠረት» ናት (1ኛ ጢሞ. 3፥15)። መጽሐፍ ቅዱስ ከትውፊት ተነጥሎ በግል ስሜት አይተረጎምም (2ኛ ጴጥ. 1፥20)।'
  },
  {
    name: 'ኦንሊ ጂሰስ / ሰባልዮሳውያን (Oneness Pentecostals)',
    founder: 'ሰባልዮስ (260 ዓ.ም.) እና ቻርልስ ፓርሃም (1913 ዓ.ም.)',
    creedStatement: '«አብ፣ ወልድና መንፈስ ቅዱስ ሦስት አካላት አይደሉም፤ አንድ አካል ስሙን እየቀያየረ ተገለጠ» ይላሉ።',
    creedContradiction: 'ሦስቱ አካላት በአንድ ቅጽበት የተገለጡባቸውንና እርስ በርስ የተነጋገሩባቸውን የወንጌል ክፍሎች ያፈርሳል።',
    questions: [
      '«ኢየሱስ በዮርዳኖስ ሲጠመቅ፣ መንፈስ ቅዱስ በርግብ ሲወርድ፣ ከሰማይ "የምወደው ልጄ ይህ ነው" ያለው ማን ነው? ራሱን አሰማ ትላላችሁን?»',
      '«ዮሐንስ 17፥5 ላይ "ዓለም ሳይፈጠር በአንተ ዘንድ በነበረኝ ክብር አክብረኝ" ሲል ለማን ጸለየ?»'
    ],
    sword: 'ቅድስት ሥላሴ በአካል ሦስት፣ በባሕርይ አንድ አምላክ ናቸው (ማቴ. 28፥19)।'
  },
  {
    name: 'የይሖዋ ምስክሮች / አርዮሳውያን (Jehovah\'s Witnesses)',
    founder: 'አርዮስ (325 ዓ.ም.) እና ቻርልስ ራስል (1879 ዓ.ም.)',
    creedStatement: '«ኢየሱስ ሁሉን ቻይ አምላክ አይደለም፤ የመጀመሪያ ፍጡርና ሚካኤል ነው» ይላሉ።',
    creedContradiction: 'በ1950 ዓ.ም. በNWT ትርጉማቸው በቆላስይስ 1፥16 ላይ በግሪኩ የሌለውን «[ሌሎች]» የሚል ቃል ጨምረዋል።',
    questions: [
      '«በቆላስይስ 1፥16 ላይ በግሪኩ የሌለውን "[ሌሎች]" የሚል ቃል ለምን ጨመራችሁ? በኢሳይያስ 44፥24 ላይ እግዚአብሔር "ሰማያትን ለብቻዬ የዘረጋሁ እኔ ነኝ" ካለው ጋር አይጋጭምን?»',
      '«በዕብ. 1፥6 "የእግዚአብሔር መላእክት ሁሉ ለእርሱ ይስገዱ" ይላል፤ ኢየሱስ መልአክ ከሆነ መላእክት ለመልአክ ይሰግዳሉን?»'
    ],
    sword: 'በዮሐንስ 20፥28 ቶማስ «ጌታዬና አምላኬ!» ብሎ ሰገደለት፤ ኢየሱስም ተቀበለ।'
  },
  {
    name: 'ሰንበቴዎች / አድቬንቲስቶች (Adventists)',
    founder: 'ዊልያም ሚለር (1844 ዓ.ም.) እና ኤለን ኋይት',
    creedStatement: '«ነፍስ ከሥጋ ስትለይ ትተኛለች (Soul Sleep)፤ እሑድ የአውሬው ምልክት ነው» ይላሉ።',
    creedContradiction: 'ነፍስ ከሞት በኋላ ሕያው መሆኗን የሚያሳዩትን የወንጌል ክፍሎች ይቃወማል።',
    questions: [
      '«ሙሴ ከሞተ ከ1,400 ዓመታት በኋላ በደብረ ታቦር ከጌታ ጋር እንዴት ተነጋገረ (ማቴ. 17፥3)? ቅዱስ ጳውሎስስ በፊል. 1፥23 "ልሄድ ከክርስቶስ ጋር ልኖር እናፍቃለሁ" ያለው ለምንድን ነው?»'
    ],
    sword: 'እግዚአብሔር «የሕያዋን አምላክ ነው እንጂ የሙታን አይደለም» (ሉቃ. 20፥38)।'
  },
  {
    name: 'እስልምና / ንጽጽራዊ ጥያቄዎች (Comparative Theology)',
    founder: 'በ7ኛው መቶ ክፍለ ዘመን (610 ዓ.ም.) የተጀመረ',
    creedStatement: '«መጽሐፍ ቅዱስ ተበርዟል፤ ኢየሱስ ነቢይ ብቻ ነው፤ አልተሰቀለም» ይላሉ።',
    creedContradiction: 'ቁርአን ራሱ ክርስቲያኖች በእጃቸው ባለው ወንጌል እንዲፈርዱ ያዛል (ሱራ 5፥47)።',
    questions: [
      '«ቁርአን ሱራ 5፥47 ላይ "የወንጌል ባለቤቶች በውስጡ ባወረደው ይፍረዱ" ይላል። ወንጌል ተበርዞ ከነበረ እንዴት በተበረዘ መጽሐፍ ፍረዱ ይላል? የብራና ወንጌላት ዛሬ ካለው ጋር አንድ አይደሉምን?»'
    ],
    sword: 'የክርስቶስ ስቅለትና ትንሣኤ በነቢያት ትንቢትና በሐዋርያት የተረጋገጠ እውነት ነው።'
  }
];

// 2. 8 AMDE HAYMANOT PILLARS
const AMDE_PILLARS = [
  { id: 'trinity', title: '፩. ምሥጢረ ሥላሴ', subtitle: 'የአንድነትና የሦስትነት ትምህርት' },
  { id: 'christology', title: '፪. ምሥጢረ ሥጋዌ', subtitle: 'ነገረ ክርስቶስና ተዋሕዶ' },
  { id: 'mariology', title: '፫. ነገረ ማርያም', subtitle: 'የእመቤታችን ክብርና ቃል ኪዳን' },
  { id: 'saints', title: '፬. ነገረ ቅዱሳንና ሥዕላት', subtitle: 'ምልጃ፣ መላእክትና ታቦት' },
  { id: 'sacraments', title: '፭. ምሥጢራተ ቤተክርስቲያን', subtitle: 'ጥምቀት፣ ቁርባንና ንስሐ' },
  { id: 'canon', title: '፮. ቀኖናና ቅዱስ ትውፊት', subtitle: '81ዱ መጻሕፍትና ሥርዓት' }
];

// 3. 13 SPIRITUAL BOOKS
const SPIRITUAL_BOOKS = [
  { title: 'ንጽጽራዊ ነገረ መለኮት (Comparative Theology)', author: 'አቡነ ሺኖዳ ሣልሳዊ', pages: 169 },
  { title: 'ሕይወተ ንስሐና ቅድስና (The Life of Repentance)', author: 'አቡነ ሺኖዳ ሣልሳዊ', pages: 145 },
  { title: 'የመንፈስ ነጻነት (The Release of the Spirit)', author: 'አቡነ ሺኖዳ ሣልሳዊ', pages: 120 },
  { title: 'መንፈሳዊ ውጊያ (Spiritual Warfare)', author: 'አቡነ ሺኖዳ ሣልሳዊ', pages: 150 },
  { title: 'ዜና አበው — የበረሃ አባቶች ሕይወት', author: 'ቅዱሳን አበው', pages: 140 }
];

// 4. MAIN RENDER FUNCTION
export function renderPillar5Library(containerEl) {
  const container = containerEl || document.getElementById('view-library');
  if (!container) return;

  container.innerHTML = `
    <div class="hero-card">
      <div class="hero-badges-row">
        <span class="badge-item badge-gold">81 መጻሕፍት • ዓምደ ሃይማኖት • ጋሻና ሰይፍ</span>
        <span class="badge-item badge-green">2026 ቀኖናዊ ማዕድ</span>
      </div>
      <h2 class="hero-title">81ዱ መጻሕፍትና የዓምደ ሃይማኖት ቤት</h2>
      <p class="hero-meta">ጋሻና ሰይፍ (ጠይቃቸው) • ዓምደ ሃይማኖት • 13 መጻሕፍት</p>
      <div class="hero-quote-box">«በውስጣችሁ ስላለ ተስፋ ምክንያትን ለሚጠይቋችሁ ሁሉ መልስ ለመስጠት ዝግጁ ሁኑ» (1ኛ ጴጥ. 3፥15)</div>
    </div>

    <div class="subtabs-bar" id="p5SubtabsBar">
      <button class="subtab-btn active" data-p5tab="gasha">ጋሻና ሰይፍ (ጠይቃቸው)</button>
      <button class="subtab-btn" data-p5tab="amde">ዓምደ ሃይማኖት አዕማድ</button>
      <button class="subtab-btn" data-p5tab="books">13ቱ መንፈሳዊ መጻሕፍት</button>
      <button class="subtab-btn" data-p5tab="bahire">ባሕረ ሐሳብ & ሚንቶርሺፕ</button>
    </div>

    <div id="p5SubpanelViewport"></div>
  `;

  const subtabBtns = container.querySelectorAll('#p5SubtabsBar .subtab-btn');
  subtabBtns.forEach(btn => {
    btn.onclick = () => {
      subtabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderSubpanel(container, btn.dataset.p5tab);
    };
  });

  renderSubpanel(container, 'gasha');
}

function renderSubpanel(container, tabKey) {
  const vp = container.querySelector('#p5SubpanelViewport');
  if (!vp) return;

  if (tabKey === 'gasha') {
    vp.innerHTML = `
      <div class="card-box" style="border-color: var(--gold);">
        <div class="card-header-title">ጋሻና ሰይፍ — መከላከያና መልሶ መጠየቂያ ማዕከል</div>
        <p style="font-size:0.83rem; color:var(--text-muted); margin-bottom:8px;">
          ተማሪው ለሚነሱበት ጥያቄዎች መልስ መስጠት ብቻ ሳይሆን፣ የእያንዳንዱን እምነት ጀማሪዎች እና የእምነት መግለጫቸውን ቅራኔ በመጠቆም እዛው መልሶ የሚጠይቅበት መሣሪያ፦
        </p>
      </div>
      ${WORLDVIEW_FOUNDERS_DB.map((w, i) => `
        <div class="card-box">
          <div class="gasha-card-top">
            <span class="badge-item badge-gold">የእምነት ምርመራ ${i + 1}</span>
            <h3 class="gasha-card-title">${w.name}</h3>
          </div>
          <div class="gasha-meta-item" style="margin-bottom:8px;">
            <span class="gasha-meta-label">ጀማሪዎቹ፦</span>
            <p class="gasha-meta-val"><strong>${w.founder}</strong> — ${w.yearPlace}</p>
          </div>
          <div class="gasha-meta-item" style="margin-bottom:8px;">
            <span class="gasha-meta-label">የእምነት መግለጫና ቅራኔ፦</span>
            <p class="gasha-meta-val">${w.creedStatement}<br><span style="color:var(--gold-text); font-weight:700;">ቅራኔው፦</span> ${w.creedContradiction}</p>
          </div>
          <div class="socratic-questions-box">
            <div class="socratic-box-header">እነሱን የምትጠይቃቸው ጥያቄዎች፦</div>
            ${w.questions.map(q => `<div class="manuscript-bullet-card">${q}</div>`).join('')}
          </div>
          <div class="orthodox-sword-footer" style="margin-top:8px;"><strong>የተዋሕዶ ቀኖናዊ ሰይፍ፦</strong> ${w.sword}</div>
        </div>
      `).join('')}
    `;
  } else if (tabKey === 'amde') {
    vp.innerHTML = `
      <div class="card-box">
        <div class="card-header-title">ዓምደ ሃይማኖት — በ8 አዕማድ የተከፋፈሉ 169 ድርሳናት</div>
      </div>
      <div class="amde-pillars-grid">
        ${AMDE_PILLARS.map(p => `
          <div class="amde-pillar-box" onclick="alert('${p.title} ተመረጠ!')">
            <h4 class="amde-pillar-title">${p.title}</h4>
            <p class="amde-pillar-sub">${p.subtitle}</p>
            <span class="amde-pillar-enter">ክፈት →</span>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tabKey === 'books') {
    vp.innerHTML = `
      <div class="card-box">
        <div class="card-header-title">13ቱ መንፈሳዊ ቤተ-መጻሕፍት ክምችት</div>
      </div>
      <div style="display:flex; flex-direction:column; gap:9px;">
        ${SPIRITUAL_BOOKS.map((b, i) => `
          <div class="amde-article-card" onclick="alert('${b.title} ተከፈተ!')">
            <div class="amde-art-left">
              <span class="amde-art-num">${i + 1}</span>
              <div>
                <h4 class="amde-art-title">${b.title}</h4>
                <p class="amde-art-preview">${b.author}</p>
              </div>
            </div>
            <span class="amde-open-pill">${b.pages} ገጽ</span>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tabKey === 'bahire') {
    vp.innerHTML = `
      <div class="card-box">
        <div class="card-header-title">የባሕረ ሐሳብ ቀመር ማስሊያ</div>
        <div style="display:flex; gap:8px; margin-top:8px;">
          <input type="number" id="bhYear" class="form-control" value="2019">
          <button class="btn-primary-cta" onclick="alert('ዓመተ ዓለም: ' + (5500 + Number(document.getElementById('bhYear').value)))" style="width:120px;">አስላ</button>
        </div>
      </div>
    `;
  }
}

export {
  renderPillar5Library as initPillar5Library,
  renderPillar5Library as initPillar5View,
  renderPillar5Library as renderLibraryView,
  renderPillar5Library as initLibraryView,
  renderPillar5Library as initPillar5
};
export default renderPillar5Library;

window.addEventListener('DOMContentLoaded', () => {
  const libSection = document.getElementById('view-library');
  if (libSection) renderPillar5Library(libSection);
});