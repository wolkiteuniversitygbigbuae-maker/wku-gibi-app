import { ICONS } from './v5_icons.js';
import { $, $$, esc, loadJson, getStore, setStore, showToast, pushSubpage, renderSubpageView, openSheet, closeSheet } from './v5_core.js';
import { openGlobalSearchPage } from './v5_library.js';
import { openAiAssistantPage } from './v5_ai.js';
import { renderFamilyFellowshipTab } from './v5_family.js';

const HSTATE = {
  loaded: false,
  data: null,
  langData: null,
  onlineHub: null,
  track: getStore('gubae_track', 'adam'),
  sub: 'family', // 'challenge' | 'program' | 'skills' | 'care' | 'campus'
  skillTab: 'articles', // 'articles' | 'tracks' | 'dir'
  artFilter: 'ሁሉም',
  dirFilter: 'all',
  selDay: 1,
  onJumpRoute: null
};

export async function initHubTab(onJumpRoute = null) {
  if (onJumpRoute) HSTATE.onJumpRoute = onJumpRoute;
  if (!HSTATE.loaded) {
    HSTATE.loaded = true;
    const [fd, ld, oh] = await Promise.all([
      loadJson('data/fellowship/gubae_adam_anist.json', null),
      loadJson('data/api/language-exchange.json', null),
      loadJson('data/fellowship/skills_online_hub.json', null)
    ]);
    HSTATE.data = fd;
    HSTATE.langData = ld;
    HSTATE.onlineHub = oh;
  }
  renderHubTab();
}

function getChallengeLog(track) {
  return getStore('gubae_14d_' + track, {});
}

export function renderHubTab() {
  const wrap = $('#view-hub');
  if (!wrap || !HSTATE.data) return;

  const cur = HSTATE.data[HSTATE.track] || HSTATE.data.adam;
  const log = getChallengeLog(cur.id);
  let completedDays = 0;
  for (let d = 1; d <= 14; d++) {
    const rec = log[d] || {};
    if (rec.r1 && rec.r2 && rec.r3) completedDays++;
  }

  const tabs = [
    ['family', 'ቤተሰብ'],
    ['challenge', '14 ቀን ፈተና (' + completedDays + '/14)'],
    ['program', 'ጉባኤ & ብሎክ'],
    ['skills', 'ክህሎት & ዕድገት'],
    ['care', 'ምክክር & ድጋፍ'],
    ['campus', 'በጀት & ቋንቋ']
  ];

  const showAdamAnistHeader = (HSTATE.sub === 'challenge' || HSTATE.sub === 'program' || HSTATE.sub === 'care');
  const adamAnistHeaderHtml = showAdamAnistHeader
    ? ('<div class="track-switch">' +
        '<button class="track-btn ' + (HSTATE.track === 'adam' ? 'active' : '') + '" data-gtrack="adam">' +
          '<div class="tb-title">ጉባኤ አዳም</div>' +
          '<div class="tb-sub">ሁሉም የወንዶች ብሎኮች</div>' +
        '</button>' +
        '<button class="track-btn ' + (HSTATE.track === 'anist' ? 'active' : '') + '" data-gtrack="anist">' +
          '<div class="tb-title">ጉባኤ አንስት (ሔዋን)</div>' +
          '<div class="tb-sub">ሁሉም የሴቶች ብሎኮች</div>' +
        '</button>' +
      '</div>' +
      '<div class="hero-strip">' +
        '<div>' +
          '<div class="hero-date">' + esc(cur.name) + ' • 2019 ዓ.ም.</div>' +
          '<div class="hero-sub">' + esc(cur.verse) + '</div>' +
        '</div>' +
        '<span class="fast-badge">' + completedDays + '/14 ቀን</span>' +
      '</div>')
    : '';

  wrap.innerHTML =
    '<div class="shelf-bar">' +
      tabs.map(([k, lb]) => '<button class="pill ' + (HSTATE.sub === k ? 'active' : '') + '" data-hsub="' + k + '">' + lb + '</button>').join('') +
    '</div>' +
    adamAnistHeaderHtml +

    '<div id="hub-body"></div>' +

    '<div class="grid-2 mt-12">' +
      '<button class="btn btn-primary" id="hub-ai">' + ICONS.sparkles + ' የጥናት ረዳት (AI)</button>' +
      '<button class="btn" id="hub-gsearch">' + ICONS.search + ' ዓለም-አቀፍ ፍለጋ</button>' +
    '</div>';

  $$('[data-gtrack]').forEach(b => b.addEventListener('click', () => {
    HSTATE.track = b.dataset.gtrack;
    setStore('gubae_track', HSTATE.track);
    renderHubTab();
  }));
  $$('[data-hsub]').forEach(b => b.addEventListener('click', () => {
    HSTATE.sub = b.dataset.hsub;
    renderHubTab();
  }));
  $('#hub-ai')?.addEventListener('click', () => openAiAssistantPage(''));
  $('#hub-gsearch')?.addEventListener('click', () => openGlobalSearchPage(''));

  const body = $('#hub-body');
  if (HSTATE.sub === 'family') renderFamilyFellowshipTab(body);
  else if (HSTATE.sub === 'challenge') renderChallengeTab(body, cur);
  else if (HSTATE.sub === 'program') renderProgramTab(body, cur);
  else if (HSTATE.sub === 'skills') renderSkillsGrowthTab(body);
  else if (HSTATE.sub === 'care') renderCareAndSupportTab(body, cur);
  else renderCampusLifeTab(body);
}

// =========================================================================
// SUB 1: 14-DAY CHALLENGE TRACKER
// =========================================================================
function renderChallengeTab(wrap, cur) {
  const log = getChallengeLog(cur.id);
  const dayRec = log[HSTATE.selDay] || {};
  const partner = getStore('gubae_partner_' + cur.id, { block: 'ብሎክ 1', name: '' });

  let fullDays = 0;
  for (let d = 1; d <= 14; d++) {
    const r = log[d] || {};
    if (r.r1 && r.r2 && r.r3) fullDays++;
  }
  const pct = Math.round((fullDays / 14) * 100);

  wrap.innerHTML =
    '<div class="card card-elev">' +
      '<div class="row between">' +
        '<div><span class="tag">' + ICONS.award + ' ' + esc(cur.challengeTitle) + '</span>' +
        '<h3 style="margin:7px 0 3px">ቀን ' + HSTATE.selDay + ' ከ14</h3></div>' +
        '<span class="tag gold">' + pct + '% ተጠናቋል</span>' +
      '</div>' +
      '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +

      '<div class="day-grid-14">' +
        Array.from({ length: 14 }, (_, i) => {
          const d = i + 1;
          const r = log[d] || {};
          const cnt = (r.r1 ? 1 : 0) + (r.r2 ? 1 : 0) + (r.r3 ? 1 : 0);
          const cls = (cnt === 3 ? 'done' : (cnt > 0 ? 'part' : '')) + (HSTATE.selDay === d ? ' active' : '');
          return '<button class="day-dot ' + cls + '" data-cd14="' + d + '">' + d + '</button>';
        }).join('') +
      '</div>' +

      cur.challengeRules.map(rule => {
        const checked = Boolean(dayRec[rule.id]);
        return '<button class="rule-check ' + (checked ? 'checked' : '') + '" data-rchk="' + rule.id + '">' +
          '<div class="rule-box">' + (checked ? ICONS.check : '') + '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="list-title">' + esc(rule.title) + '</div>' +
            '<div class="list-sub" style="margin-top:2px">' + esc(rule.desc) + '</div>' +
          '</div>' +
        '</button>';
      }).join('') +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የ2-በ-2 ተጠያቂነት እና የብሎክ መለያ</h3><button class="btn btn-sm" id="edit-partner">አስተካክል</button></div>' +
      '<div class="grid-2">' +
        '<div class="stat-tile"><div class="muted">የእኔ ብሎክ</div><div style="font-weight:700;color:var(--brand);margin-top:2px">' + esc(partner.block || 'አልተመረጠም') + '</div></div>' +
        '<div class="stat-tile"><div class="muted">የ2-በ-2 ጓደኛ</div><div style="font-weight:700;color:var(--brand);margin-top:2px">' + esc(partner.name || 'ገና አልተጻፈም') + '</div></div>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">ቀጥታ መገናኛዎች</h3></div>' +
      '<div class="grid-2">' +
        '<a class="btn btn-primary btn-sm" href="https://t.me/WKUGG_19_Bot" target="_blank" rel="noopener">@WKUGG_19_Bot ' + ICONS.external + '</a>' +
        '<a class="btn btn-sm" href="https://wolkiteuniversitygbigbuae-maker.github.io/wkugg-portal/" target="_blank" rel="noopener">የግቢ ጉባኤ ፖርታል ' + ICONS.external + '</a>' +
      '</div>' +
    '</div>';

  $$('[data-cd14]').forEach(b => b.addEventListener('click', () => {
    HSTATE.selDay = Number(b.dataset.cd14);
    renderChallengeTab(wrap, cur);
  }));
  $$('[data-rchk]').forEach(b => b.addEventListener('click', () => {
    const rid = b.dataset.rchk;
    const curLog = getChallengeLog(cur.id);
    curLog[HSTATE.selDay] = curLog[HSTATE.selDay] || {};
    curLog[HSTATE.selDay][rid] = !curLog[HSTATE.selDay][rid];
    setStore('gubae_14d_' + cur.id, curLog);
    const dRec = curLog[HSTATE.selDay];
    if (dRec.r1 && dRec.r2 && dRec.r3) showToast('ቀን ' + HSTATE.selDay + ' ሙሉ በሙሉ ተጠናቋል!');
    renderHubTab();
  }));
  $('#edit-partner')?.addEventListener('click', () => {
    let pickB = partner.block || 'ብሎክ 1';
    openSheet('የብሎክ እና የ2-በ-2 ጓደኛ መረጃ',
      '<div class="muted" style="font-weight:700;margin-bottom:6px">ብሎክህን/ሽን ምረጥ (ሁሉም ብሎኮች)</div>' +
      '<div class="grid-3" style="margin-bottom:10px">' +
        Array.from({ length: 8 }, (_, i) => 'ብሎክ ' + (i + 1)).map(bl =>
          '<button class="num-btn ' + (pickB === bl ? 'active' : '') + '" data-bpk="' + bl + '">' + bl + '</button>'
        ).join('') +
      '</div>' +
      '<input class="input" id="np-name" value="' + esc(partner.name || '') + '" placeholder="የ2-በ-2 ጓደኛ ስም (በፈተናው የምትጠያየቁ)" style="margin-bottom:12px">' +
      '<button class="btn btn-primary" id="np-save" style="width:100%">አስቀምጥ</button>'
    );
    $$('[data-bpk]').forEach(b => b.addEventListener('click', () => {
      pickB = b.dataset.bpk;
      $$('[data-bpk]').forEach(x => x.classList.toggle('active', x === b));
    }));
    $('#np-save')?.addEventListener('click', () => {
      setStore('gubae_partner_' + cur.id, { block: pickB, name: ($('#np-name').value || '').trim() });
      closeSheet();
      showToast('ተቀምጧል');
      renderChallengeTab(wrap, cur);
    });
  });
}

// =========================================================================
// SUB 2: 4 ASSEMBLIES, 8 BLOCK DISCUSSIONS, DORM CASES & 1-MONTH CALENDAR
// =========================================================================
function renderProgramTab(wrap, cur) {
  const shared = HSTATE.data.shared;
  wrap.innerHTML =
    '<div class="card card-elev">' +
      '<div class="card-head"><h3 class="card-title">' + ICONS.calendar + ' የ2019 ዓ.ም. 4ቱ ዋና ጉባኤዎች እና 8ቱ ዓመታዊ የብሎክ ውይይቶች</h3></div>' +
      cur.assemblies.map((a, i) =>
        '<div class="list-row" data-asm="' + i + '">' +
          '<div style="min-width:0;flex:1">' +
            '<div class="row" style="gap:6px;margin-bottom:3px"><span class="tag">' + esc(a.num) + '</span><span class="tag gold">' + esc(a.month) + '</span></div>' +
            '<div class="list-title">' + esc(a.title) + '</div>' +
            '<div class="list-sub">' + esc(a.discussions.join(' • ')) + '</div>' +
          '</div>' +
          ICONS.chevronRight +
        '</div>'
      ).join('') +
      '<button class="btn btn-sm mt-8" id="open-sched-2h" style="width:100%">የ2 ሰዓት ተኩል የጉባኤ መደበኛ መርሃ ግብር እይ</button>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የ1 ወር የሁሉም ብሎኮች ካላንደር</h3></div>' +
      cur.calendar.map(c =>
        '<div class="tier-card" style="background:var(--surface-2)">' +
          '<div style="font-weight:700;color:var(--brand);font-size:13px">' + esc(c.week) + '</div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:3px"><strong>ሰኞ–ዓርብ፦</strong> ' + esc(c.weekday) + '</div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:2px"><strong>ዓርብ/ቅዳሜ፦</strong> ' + esc(c.weekend) + '</div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:2px"><strong>እሑድ ጠዋት፦</strong> ' + esc(c.sunday) + '</div>' +
        '</div>'
      ).join('') +
      '<div class="tier-card t2" style="margin-bottom:0"><div style="font-size:12.5px;font-weight:600">' + esc(shared.examRule) + '</div></div>' +
    '</div>';

  $('[data-asm]').forEach(el => el.addEventListener('click', () => {
    const a = cur.assemblies[Number(el.dataset.asm)];
    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag">' + esc(cur.name) + ' • ' + esc(a.num) + '</span><span class="tag gold">' + esc(a.month) + '</span></div>' +
        '<h1>' + esc(a.title) + '</h1>' +
        '<p>' + esc(a.summary) + '</p>' +
        '<h2>የብሎክ ውይይቶች</h2>' +
        a.discussions.map(d => '<div class="qna-point">' + esc(d) + '</div>').join('') +
        '<h2>ተጓዳኝ የህብረት ተግባር</h2>' +
        '<p>' + esc(a.action) + '</p>' +
        (a.points ? '<h2>ዋና የትምህርት ነጥቦች</h2>' + a.points.map(p => '<div class="qna-point">' + esc(p) + '</div>').join('') : '') +
      '</div>';
    pushSubpage(() => renderSubpageView({ title: a.num + ' — ' + a.month, subtitle: cur.name, bodyHtml }));
  }));

  $('#open-sched-2h')?.addEventListener('click', () => {
    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<h1>መደበኛው የ2 ሰዓት ተኩል የጉባኤ መርሃ ግብር</h1>' +
        '<p class="muted">1 ሰዓት ቀጥተኛ ትምህርትና ጥያቄና መልስ + 1 ሰዓት ከ30 ደቂቃ ህብረት፣ ተሞክሮ፣ ውይይት፣ ማዕድና ጸሎት</p>' +
        shared.assemblySchedule.map(([tm, desc]) => '<div class="qna-point"><strong>' + esc(tm) + '</strong> — ' + esc(desc) + '</div>').join('') +
      '</div>';
    pushSubpage(() => renderSubpageView({ title: 'የ2:30 ጉባኤ መርሃ ግብር', subtitle: cur.name, bodyHtml }));
  });
}

// =========================================================================
// SUB 3: SKILLS & PERSONAL GROWTH HUB (12 DEEP ARTICLES + 4 COMPLEMENTARY TRACKS + RESOURCES)
// =========================================================================
function renderSkillsGrowthTab(wrap) {
  const oh = HSTATE.onlineHub;
  if (!oh) {
    wrap.innerHTML = '<div class="card"><div class="muted">የዕድገት መረጃ በመጫን ላይ...</div></div>';
    return;
  }

  const readMap = getStore('wku_articles_read', {});
  const readCount = (oh.articles || []).filter(a => readMap[a.id]).length;
  const totalArts = (oh.articles || []).length;

  const subPills = [
    ['articles', 'ጽሑፎች (' + totalArts + ' ሙሉ መመሪያ)'],
    ['tracks', 'የዕድገት መንገዶች (4)'],
    ['dir', 'ነጻ ኮርሶች & YouTube']
  ];

  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="row between"><span class="tag">' + ICONS.briefcase + ' የክህሎት እና የዕድገት ማዕከል</span><span class="tag gold">' + readCount + '/' + totalArts + ' ተነቧል</span></div>' +
      '<h3 style="margin:8px 0 4px">ለዛሬም ለነገም ብቁ የሆነ ተማሪ</h3>' +
      '<div class="muted" style="font-size:12.5px">የግቢ ጉባኤው ለመንፈሳዊ ሕይወትህ ብቻ ሳይሆን ለኢኮኖሚ ብቃትህ፣ ለእንግሊዝኛህ፣ ለሥራ ዝግጁነትህና ለወደፊት ስኬትህ ያስባል።</div>' +
    '</div>' +

    '<div class="skill-subbar">' +
      subPills.map(([k, lb]) => '<button class="pill ' + (HSTATE.skillTab === k ? 'active' : '') + '" data-sksub="' + k + '">' + lb + '</button>').join('') +
    '</div>' +
    '<div id="skills-inner"></div>';

  $$('[data-sksub]').forEach(b => b.addEventListener('click', () => {
    HSTATE.skillTab = b.dataset.sksub;
    renderSkillsGrowthTab(wrap);
  }));

  const inner = $('#skills-inner');
  if (HSTATE.skillTab === 'articles') renderSkillArticles(inner, oh, wrap);
  else if (HSTATE.skillTab === 'tracks') renderOnlineSkillTracks(inner, oh, wrap);
  else renderCoursesAndYoutubeDir(inner, oh);
}

function renderSkillArticles(wrap, oh, outerWrap) {
  const arts = oh.articles || [];
  const readMap = getStore('wku_articles_read', {});
  const cats = ['ሁሉም', ...new Set(arts.map(a => a.cat))];
  const filtered = HSTATE.artFilter === 'ሁሉም' ? arts : arts.filter(a => a.cat === HSTATE.artFilter);

  wrap.innerHTML =
    '<div class="skill-subbar">' +
      cats.map(c => '<button class="pill ' + (HSTATE.artFilter === c ? 'active' : '') + '" data-artcat="' + esc(c) + '">' + esc(c) + '</button>').join('') +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">' + ICONS.bookOpen + ' ጥልቅ የዕድገትና የኢኮኖሚ መመሪያዎች</h3><span class="tag">100% Offline</span></div>' +
      filtered.map(a => {
        const isRead = Boolean(readMap[a.id]);
        return '<div class="list-row" data-sartid="' + esc(a.id) + '">' +
          '<div style="min-width:0;flex:1">' +
            '<div class="row" style="gap:6px;margin-bottom:3px">' +
              '<span class="tag">' + esc(a.cat) + '</span>' +
              '<span class="muted" style="font-size:11px">' + esc(a.readTime) + '</span>' +
              (isRead ? '<span class="tag gold">ተነቧል</span>' : '') +
            '</div>' +
            '<div class="list-title">' + esc(a.title) + '</div>' +
            '<div class="list-sub">' + esc(a.subtitle) + '</div>' +
          '</div>' +
          ICONS.chevronRight +
        '</div>';
      }).join('') +
    '</div>';

  $$('[data-artcat]').forEach(b => b.addEventListener('click', () => {
    HSTATE.artFilter = b.dataset.artcat;
    renderSkillArticles(wrap, oh, outerWrap);
  }));

  $$('[data-sartid]').forEach(el => el.addEventListener('click', () => {
    const a = arts.find(x => x.id === el.dataset.sartid);
    if (!a) return;
    const m = getStore('wku_articles_read', {});
    m[a.id] = true;
    setStore('wku_articles_read', m);

    const bodyHtml =
      '<div class="reader-sheet manuscript">' +
        '<div class="reader-meta-bar"><span class="tag">' + esc(a.cat) + '</span><span class="muted">' + esc(a.readTime) + ' • Offline መመሪያ</span></div>' +
        '<h1>' + esc(a.title) + '</h1>' +
        '<p class="muted">' + esc(a.subtitle) + '</p>' +
        (a.sections || []).map(sec => '<div class="sec-block"><h2>' + esc(sec.heading) + '</h2><p>' + esc(sec.body) + '</p></div>').join('') +
        '<div class="mt-12" style="padding-top:12px;border-top:1px solid var(--border)">' +
          '<button class="btn btn-sm" id="art-ask-ai" style="width:100%">' + ICONS.sparkles + ' ስለዚህ ርዕስ ተጨማሪ ተግባራዊ ምሳሌ በAI ጠይቅ</button>' +
        '</div>' +
      '</div>';

    pushSubpage(() => {
      renderSubpageView({ title: a.title, subtitle: a.cat, bodyHtml });
      $('#art-ask-ai')?.addEventListener('click', () => {
        openAiAssistantPage('ለወልቂጤ ዩኒቨርሲቲ ተማሪ በዚህ ርዕስ ላይ ተጨማሪ 3 ተግባራዊ ምሳሌዎችንና ሳምንታዊ የትግበራ ዕቅድ በአማርኛ ስጥ፦ ' + a.title, 'academic');
      });
    });
    renderSkillsGrowthTab(outerWrap);
  }));
}

function renderOnlineSkillTracks(wrap, oh, outerWrap) {
  const stepMap = getStore('wku_online_steps', {});
  const myFocus = getStore('wku_my_skill_focus', '');

  wrap.innerHTML =
    (myFocus
      ? '<div class="tier-card" style="margin-bottom:10px"><div class="row between"><span style="font-size:12.5px;font-weight:700;color:var(--brand)">የእኔ የተመረጠ ዘርፍ፦ ' + esc(myFocus) + '</span><span class="tag">ንቁ</span></div></div>'
      : '') +
    (oh.tracks || []).map((tr, i) => {
      const tot = (tr.steps || []).length || 1;
      const dn = (tr.steps || []).filter(s => stepMap[s.id]).length;
      const pct = Math.round((dn / tot) * 100);
      return '<div class="card" style="cursor:pointer;margin-bottom:10px" data-otrk="' + i + '">' +
        '<div class="row between" style="margin-bottom:5px">' +
          '<div class="row" style="gap:6px"><span class="tag">' + esc(tr.cat) + '</span><span class="tag gold">' + esc(tr.level) + '</span></div>' +
          '<span class="muted" style="font-size:11.5px;font-weight:700">' + dn + '/' + tot + '</span>' +
        '</div>' +
        '<div class="list-title" style="font-size:15px">' + esc(tr.title) + '</div>' +
        '<div class="list-sub" style="margin-top:3px">' + esc(tr.subtitle) + '</div>' +
        '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
      '</div>';
    }).join('');

  $$('[data-otrk]').forEach(el => el.addEventListener('click', () => {
    const tr = oh.tracks[Number(el.dataset.otrk)];
    if (!tr) return;
    openSkillTrackDetail(tr, () => renderSkillsGrowthTab(outerWrap));
  }));
}

function openSkillTrackDetail(tr, onUpdated) {
  const render = () => {
    const stepMap = getStore('wku_online_steps', {});
    const isFocus = getStore('wku_my_skill_focus', '') === tr.title;
    const tot = (tr.steps || []).length || 1;
    const dn = (tr.steps || []).filter(s => stepMap[s.id]).length;
    const pct = Math.round((dn / tot) * 100);

    const bodyHtml =
      '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
        '<div class="row between"><span class="tag">' + esc(tr.cat) + ' • ' + esc(tr.level) + '</span><span class="tag gold">' + pct + '%</span></div>' +
        '<h3 style="margin:8px 0 4px">' + esc(tr.title) + '</h3>' +
        '<div class="muted">' + esc(tr.outcome) + '</div>' +
        '<div class="row mt-12">' +
          '<button class="btn ' + (isFocus ? 'btn-primary' : '') + ' btn-sm" id="trk-focus-btn">' + (isFocus ? (ICONS.check + ' የእኔ ዋና የዕድገት መንገድ ነው') : (ICONS.plus + ' ይህንን እንደ ዋና መንገዴ ምረጥ')) + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">የ4 እርምጃ የመማሪያ መንገድ (Roadmap)</h3><span class="tag">' + dn + '/' + tot + '</span></div>' +
        (tr.steps || []).map(st => {
          const chk = Boolean(stepMap[st.id]);
          return '<button class="rule-check ' + (chk ? 'checked' : '') + '" data-ostep="' + esc(st.id) + '">' +
            '<div class="rule-box">' + (chk ? ICONS.check : '') + '</div>' +
            '<div class="list-title" style="font-size:13px">' + esc(st.text) + '</div>' +
          '</button>';
        }).join('') +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">' + ICONS.globe + ' ነጻ የኦንላይን ኮርሶች እና ሰርተፊኬቶች</h3></div>' +
        (tr.courses || []).map(c =>
          '<a class="res-card" href="' + esc(c.url) + '" target="_blank" rel="noopener">' +
            '<div class="res-ic">' + ICONS.globe + '</div>' +
            '<div style="flex:1;min-width:0"><div class="list-title">' + esc(c.name) + '</div><div class="list-sub">' + esc(c.url.replace(/^https?:\/\//, '')) + '</div></div>' +
            '<span class="tag">' + esc(c.badge) + ' ' + ICONS.external + '</span>' +
          '</a>'
        ).join('') +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">' + ICONS.play + ' የተመረጡ የYouTube ቪዲዮ ቻናሎች</h3></div>' +
        (tr.videos || []).map(v =>
          '<a class="res-card" href="' + esc(v.url) + '" target="_blank" rel="noopener">' +
            '<div class="res-ic yt">' + ICONS.play + '</div>' +
            '<div style="flex:1;min-width:0"><div class="list-title">' + esc(v.name) + '</div><div class="list-sub">YouTube • ቋንቋ፦ ' + esc(v.lang) + '</div></div>' +
            ICONS.external +
          '</a>'
        ).join('') +
      '</div>' +

      '<div class="card" style="border-left:3.5px solid var(--gold)">' +
        '<div class="card-title">የተግባር ልምምድ</div>' +
        '<div class="muted mt-8" style="font-size:13px;line-height:1.7">' + esc(tr.project) + '</div>' +
        '<button class="btn btn-sm mt-12" id="trk-ask-ai" style="width:100%">' + ICONS.sparkles + ' ለዚህ ዘርፍ ባለ 4 ሳምንት የጥናት ዕቅድ በAI አዘጋጅልኝ</button>' +
      '</div>';

    renderSubpageView({ title: tr.title, subtitle: tr.cat + ' • ' + tr.level, bodyHtml });

    $('#trk-focus-btn')?.addEventListener('click', () => {
      setStore('wku_my_skill_focus', tr.title);
      showToast('«' + tr.title + '» የእርስዎ ዋና መንገድ ሆኗል');
      if (onUpdated) onUpdated();
      render();
    });
    $$('[data-ostep]').forEach(b => b.addEventListener('click', () => {
      const m = getStore('wku_online_steps', {});
      m[b.dataset.ostep] = !m[b.dataset.ostep];
      setStore('wku_online_steps', m);
      if (onUpdated) onUpdated();
      render();
    }));
    $('#trk-ask-ai')?.addEventListener('click', () => {
      openAiAssistantPage('ለወልቂጤ ዩኒቨርሲቲ ተማሪ በዚህ ርዕስ ላይ ብቻ የተወሰነ ባለ 4 ሳምንት ተግባራዊ የጥናት ዕቅድ (4-Week Study Plan) በግልጽ አማርኛ አዘጋጅ፦ ' + tr.title, 'academic');
    });
  };
  pushSubpage(render);
}

function renderCoursesAndYoutubeDir(wrap, oh) {
  const list = oh.directory || [];
  const filters = [
    ['all', 'ሁሉም (' + list.length + ')'],
    ['web', 'ነጻ ኮርስ ድረ-ገጾች'],
    ['yt', 'YouTube ቻናሎች']
  ];
  const filtered = HSTATE.dirFilter === 'all' ? list : list.filter(x => x.type === HSTATE.dirFilter);

  wrap.innerHTML =
    '<div class="skill-subbar">' +
      filters.map(([k, lb]) => '<button class="pill ' + (HSTATE.dirFilter === k ? 'active' : '') + '" data-df="' + k + '">' + lb + '</button>').join('') +
    '</div>' +
    filtered.map(item =>
      '<a class="res-card" href="' + esc(item.url) + '" target="_blank" rel="noopener">' +
        '<div class="res-ic ' + (item.type === 'yt' ? 'yt' : '') + '">' + (item.type === 'yt' ? ICONS.play : ICONS.globe) + '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<div class="row between" style="gap:6px"><div class="list-title">' + esc(item.name) + '</div><span class="tag ' + (item.type === 'yt' ? 'gold' : '') + '">' + esc(item.badge) + '</span></div>' +
          '<div class="list-sub" style="margin-top:3px;line-height:1.55">' + esc(item.desc) + '</div>' +
        '</div>' +
      '</a>'
    ).join('');

  $$('[data-df]').forEach(b => b.addEventListener('click', () => {
    HSTATE.dirFilter = b.dataset.df;
    renderCoursesAndYoutubeDir(wrap, oh);
  }));
}

// =========================================================================
// SUB 4: CONFIDENTIAL SUPPORT (CLEAN PUBLIC VIEW + COLLAPSED BLOCK REP FORM)
// =========================================================================
function renderCareAndSupportTab(wrap, cur) {
  wrap.innerHTML =
    '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
      '<div class="card-title">ምስጢራዊ የምክርና የድጋፍ አገልግሎት</div>' +
      '<div class="muted mt-8" style="margin-bottom:10px">የግል ፈተና፣ ጭንቀት ወይም የደህንነት ሥጋት ሲገጥምህ/ሽ ብቻህን/ሽ አትጨነቅ/ቂ — በሙሉ ክብርና ምስጢር ድጋፍ ይሰጣል።</div>' +
      cur.tiers.map((t, i) =>
        '<div class="tier-card ' + (i === 1 ? 't2' : (i === 2 ? 't3' : '')) + '">' +
          '<div style="font-weight:700;font-size:13px">' + esc(t.level) + '</div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:3px">' + esc(t.desc) + '</div>' +
        '</div>'
      ).join('') +
      '<a class="btn btn-primary mt-8" style="width:100%" href="https://t.me/WKUGG_19_Bot?start=counseling" target="_blank" rel="noopener">' + ICONS.send + ' በምስጢር ምክክር / ጥያቄ ላክ (@WKUGG_19_Bot)</a>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የማይጣሱ የምስጢርና የደህንነት ሕግጋት</h3></div>' +
      cur.rules.map(r => '<div class="qna-point" style="font-size:13px;padding:9px 12px">' + esc(r) + '</div>').join('') +
    '</div>';
}

// =========================================================================
// SUB 5: OFFLINE STUDENT BUDGET TRACKER + COMPLETE 3-LANG CAMPUS EXCHANGE
// =========================================================================
function renderCampusLifeTab(wrap) {
  const budget = getStore('wku_budget', { income: 2500, items: [] });
  const spent = (budget.items || []).reduce((a, b) => a + Number(b.amount || 0), 0);
  const rem = Number(budget.income || 0) - spent;
  const pct = budget.income > 0 ? Math.min(100, Math.round((spent / budget.income) * 100)) : 0;

  const corePhrases = [
    { am: 'ሰላም ነህ / ነሽ?', om: 'Akkam jirta?', gu: 'ወኸ ዋርኸ / ሽ?' },
    { am: 'እንደምን አደርክ / አደርሽ?', om: 'Akkam bulte?', gu: 'ወኸ አደርኸ / ሽ?' },
    { am: 'አመሰግናለሁ', om: 'Galatoomi', gu: 'እግዜር ያብህ' },
    { am: 'ስምህ / ስምሽ ማን ነው?', om: 'Maqaan kee eenyu?', gu: 'ሽምኸ / ሽ ማን ው?' },
    { am: 'ዋጋው ስንት ነው?', om: 'Gatiin isaa meeqa?', gu: 'ዋጋታ ሚስት ው?' },
    { am: 'እግዚአብሔር ይመስገን', om: "Waaqayyoof galanni haa ta'u", gu: 'እግዜር ይመስገን' }
  ];
  const extraPhrases = Array.isArray(HSTATE.langData?.phrases) ? HSTATE.langData.phrases.slice(0, 6) : [];
  const allPhrases = [...corePhrases, ...extraPhrases];

  wrap.innerHTML =
    '<div class="card card-elev">' +
      '<div class="row between">' +
        '<div><span class="tag">የተማሪ ወርሃዊ በጀት</span>' +
        '<div style="font-size:28px;font-weight:700;color:' + (rem < 0 ? 'var(--crimson)' : 'var(--brand)') + ';margin-top:4px">' + rem.toLocaleString() + ' ብር <span style="font-size:12.5px;color:var(--ink-soft)">ቀሪ</span></div>' +
        '<div class="muted">ወርሃዊ ገቢ፦ ' + Number(budget.income || 0).toLocaleString() + ' ብር • የወጣ፦ ' + spent.toLocaleString() + ' ብር</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:6px">' +
          '<button class="btn btn-primary btn-sm" id="bg-add">' + ICONS.plus + ' ወጪ</button>' +
          '<button class="btn btn-sm" id="bg-inc">ገቢ አስተካክል</button>' +
        '</div>' +
      '</div>' +
      '<div class="prog-track mt-8"><div class="prog-fill" style="width:' + pct + '%;background:' + (pct > 85 ? 'var(--crimson)' : 'var(--brand)') + '"></div></div>' +
      '<div class="mt-12">' +
        (budget.items?.length
          ? budget.items.slice(0, 8).map((it, idx) =>
              '<div class="list-row" style="cursor:default">' +
                '<div><div class="list-title">' + esc(it.title) + '</div><div class="list-sub">' + esc(it.cat || 'ወጪ') + ' • ' + esc(it.date || '') + '</div></div>' +
                '<div class="row" style="gap:6px"><strong style="color:var(--crimson)">-' + Number(it.amount).toLocaleString() + ' ብር</strong>' +
                '<button class="icon-btn" style="height:28px;min-width:28px;padding:0" data-bdel="' + idx + '">' + ICONS.trash + '</button></div>' +
              '</div>'
            ).join('')
          : '<div class="muted">የምግብ/ሻይ፣ የኮፒ/ወረቀት፣ የካርድ/ዳታ እና የአሥራት ወጪዎችህን እዚህ መዝግብ።</div>') +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">የወልቂጤ/ጉብሬ ካምፓስ ቋንቋ መለዋወጫ</h3><span class="tag gold">አማ • ኦሮ • ጉራ</span></div>' +
      allPhrases.map(p => {
        const am = p.am || p.amharic || p.en || '';
        const om = p.om || p.oromo || '';
        const gu = p.gu || p.gurage || p.guragigna || '';
        const langs = [];
        if (om) langs.push('<strong>አፋን ኦሮሞ፦</strong> ' + esc(om));
        if (gu) langs.push('<strong>ጉራጊኛ፦</strong> ' + esc(gu));
        return '<div class="tier-card" style="background:var(--surface-2)">' +
          '<div style="font-weight:700;font-size:13.5px">' + esc(am) + '</div>' +
          (langs.length ? '<div class="muted" style="font-size:12.5px;margin-top:3px">' + langs.join(' &nbsp;|&nbsp; ') + '</div>' : '') +
        '</div>';
      }).join('') +
    '</div>';

  $('#bg-inc')?.addEventListener('click', () => {
    openSheet('ወርሃዊ የኪስ ገንዘብ / ገቢ',
      '<input class="input" id="bi-val" type="number" value="' + Number(budget.income || 2500) + '" placeholder="በብር (ለምሳሌ 2500)" style="margin-bottom:12px">' +
      '<button class="btn btn-primary" id="bi-save" style="width:100%">አስቀምጥ</button>'
    );
    $('#bi-save')?.addEventListener('click', () => {
      budget.income = Math.max(0, Number($('#bi-val').value) || 0);
      setStore('wku_budget', budget);
      closeSheet(); renderCampusLifeTab(wrap);
    });
  });

  $('#bg-add')?.addEventListener('click', () => {
    const cats = ['ምግብ / ሻይ', 'ኮፒ / ትምህርት', 'ካርድ / ዳታ', 'አሥራት / ምጽዋት', 'ቁጠባ', 'ሌላ'];
    let pickCat = cats[0];
    openSheet('አዲስ ወጪ መዝግብ',
      '<div class="shelf-bar" style="margin-bottom:8px">' +
        cats.map(c => '<button class="pill ' + (c === pickCat ? 'active' : '') + '" data-bcat="' + c + '">' + c + '</button>').join('') +
      '</div>' +
      '<input class="input" id="be-title" placeholder="ዝርዝር (ለምሳሌ፦ ፎቶኮፒ)" style="margin-bottom:8px">' +
      '<input class="input" id="be-amt" type="number" placeholder="መጠን በብር (ለምሳሌ 120)" style="margin-bottom:12px">' +
      '<button class="btn btn-primary" id="be-save" style="width:100%">ወጪውን መዝግብ</button>'
    );
    $$('[data-bcat]').forEach(b => b.addEventListener('click', () => {
      pickCat = b.dataset.bcat;
      $$('[data-bcat]').forEach(x => x.classList.toggle('active', x === b));
    }));
    $('#be-save')?.addEventListener('click', () => {
      const amount = Number($('#be-amt').value) || 0;
      const title = ($('#be-title').value || pickCat).trim();
      if (amount <= 0) { showToast('ትክክለኛ የብር መጠን አስገባ'); return; }
      budget.items = [{ title, amount, cat: pickCat, date: new Date().toISOString().slice(0, 10) }, ...(budget.items || [])];
      setStore('wku_budget', budget);
      closeSheet(); renderCampusLifeTab(wrap);
    });
  });

  $$('[data-bdel]').forEach(b => b.addEventListener('click', () => {
    budget.items.splice(Number(b.dataset.bdel), 1);
    setStore('wku_budget', budget);
    renderCampusLifeTab(wrap);
  }));
}
