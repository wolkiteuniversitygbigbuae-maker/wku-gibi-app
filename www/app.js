(function () {
  'use strict';

  const HUB_URL = 'https://wku-beteseb-hub.wkugbigubae.workers.dev';
  const ET_MONTHS = ['መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት', 'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜን'];
  const CACHE = {};

  function gregToEth(date) {
    const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    const a = Math.floor((14 - m) / 12);
    const y2 = y + 4800 - a;
    const m2 = m + 12 * a - 3;
    const jdn = d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
    const r = (jdn - 1723856) % 1461;
    const n = (r % 365) + 365 * Math.floor(r / 1460);
    const year = 4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
    const month = Math.floor(n / 30) + 1;
    const day = (n % 30) + 1;
    return { year, month, day, monthName: ET_MONTHS[month - 1], dayOfYear: (month - 1) * 30 + day };
  }

  const todayEth = gregToEth(new Date());

  const S = {
    tab: 'daily',
    fontSize: Number(localStorage.getItem('wku_font') || 16),
    bookmarks: JSON.parse(localStorage.getItem('wku_bm') || '[]'),
    // Daily
    dailyMonth: todayEth.month,
    dailyDay: todayEth.day,
    dailyView: 'syn', // 'syn' | 'git'
    // Bible
    bibleFilter: 'ALL',
    bibleSearch: '',
    activeBook: null,
    activeChapter: 0,
    // Library (Q&A + Amde + Quiz)
    libSub: 'qa', // 'qa' | 'amde' | 'quiz'
    qaSearch: '',
    activeTopic: null,
    amdeCat: 'ALL',
    amdeSearch: '',
    activeArticle: null,
    quizIdx: 0,
    quizScore: 0,
    quizPicked: null,
    // Books
    activeBookItem: null,
    activeBookChap: 0
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg; el.style.display = 'block';
    clearTimeout(window._t);
    window._t = setTimeout(() => { el.style.display = 'none'; }, 2800);
  }

  async function loadJson(path) {
    if (CACHE[path]) return CACHE[path];
    const res = await fetch(path);
    if (!res.ok) throw new Error('ፋይሉ አልተገኘም: ' + path);
    const data = await res.json();
    CACHE[path] = data;
    return data;
  }

  function renderGitsaweValue(val, depth = 0) {
    if (val == null || val === '') return '';
    if (typeof val === 'string' || typeof val === 'number') return esc(val);
    if (Array.isArray(val)) {
      return val.map(item => `<div style="margin-bottom:5px">${renderGitsaweValue(item, depth + 1)}</div>`).join('');
    }
    if (typeof val === 'object') {
      const labels = {
        date: 'ቀን', day: 'ቀን', feast: 'በዓል', commemoration: 'ዝክረ ቅዱሳን', title: 'ርዕስ',
        paul: 'የቅዱስ ጳውሎስ መልእክት', pauline: 'የቅዱስ ጳውሎስ መልእክት',
        catholic: 'የሐዋርያት መልእክት', epistle: 'መልእክት',
        acts: 'የሐዋርያት ሥራ', misbak: 'ምስባክ', psalm: 'ምስባክ',
        gospel: 'ወንጌል', liturgy: 'ቅዳሴ', anaphora: 'ቅዳሴ',
        morning: 'የነግህ', evening: 'የሰርክ', mass: 'የቅዳሴ',
        reference: 'ጥቅስ', text: 'ምንባብ', geez: 'ግዕዝ', amharic: 'አማርኛ', english: 'English'
      };
      return Object.entries(val)
        .filter(([k, v]) => v != null && v !== '' && !['id', 'monthIndex', 'dayIndex'].includes(k))
        .map(([k, v]) => {
          const lbl = labels[k.toLowerCase()] || k;
          const inner = renderGitsaweValue(v, depth + 1);
          if (!inner) return '';
          return depth === 0
            ? `<div class="gitsawe-block"><b>${esc(lbl)}፦</b><div style="margin-top:3px">${inner}</div></div>`
            : `<div><b>${esc(lbl)}፦</b> ${inner}</div>`;
        }).join('');
    }
    return '';
  }

  // ==================== 1. DAILY (Synaxarium + Gitsawe) ====================
  async function renderDaily() {
    const app = document.getElementById('app');
    const doy = (S.dailyMonth - 1) * 30 + S.dailyDay;
    const maxDay = S.dailyMonth === 13 ? 6 : 30;
    if (S.dailyDay > maxDay) S.dailyDay = maxDay;

    let contentHtml = '<div class="card"><p class="muted">በመጫን ላይ...</p></div>';
    if (S.dailyView === 'syn') {
      try {
        const list = await loadJson(`./data/synaxarium/${doy}.json`);
        const sorted = [...(list || [])].sort((a, b) => (a.order || 99) - (b.order || 99));
        contentHtml = sorted.length ? sorted.map(it => `
          <div class="card">
            <div class="row" style="justify-content:space-between;margin-bottom:6px">
              <span class="badge gold">${esc(it.type || 'ስንክሳር')}</span>
              <span class="muted">${ET_MONTHS[S.dailyMonth - 1]} ${S.dailyDay}</span>
            </div>
            <h3>${esc(it.title)}</h3>
            <div class="reader">${String(it.story || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</div>
          </div>`).join('') : '<div class="card"><p class="muted">ለዚህ ቀን ስንክሳር አልተገኘም።</p></div>';
      } catch (e) {
        contentHtml = `<div class="card"><p class="muted">ለዚህ ቀን ስንክሳር አልተገኘም (${doy})።</p></div>`;
      }
    } else {
      try {
        const idx = await loadJson('./data/gitsawe/index.json');
        const prefix = String(S.dailyMonth).padStart(2, '0') + '-';
        const file = idx.find(f => f.startsWith(prefix)) || idx[S.dailyMonth - 1];
        const mData = await loadJson(`./data/gitsawe/${file}`);
        let dayObj = null;
        if (Array.isArray(mData.days)) {
          dayObj = mData.days.find(d => Number(d.day || d.dayNumber || d.date) === S.dailyDay) || mData.days[S.dailyDay - 1];
        } else if (mData.days && typeof mData.days === 'object') {
          dayObj = mData.days[S.dailyDay] || mData.days[String(S.dailyDay)];
        }
        contentHtml = `
          <div class="card">
            <div class="row" style="justify-content:space-between;margin-bottom:8px">
              <span class="badge ok">📜 ግጻዌ — ${esc(mData.month || ET_MONTHS[S.dailyMonth - 1])} ${S.dailyDay}</span>
              ${mData.season ? `<span class="badge gold">${esc(mData.season)}</span>` : ''}
            </div>
            ${dayObj ? renderGitsaweValue(dayObj, 0) : '<p class="muted">ለዚህ ቀን ግጻዌ አልተገኘም።</p>'}
          </div>`;
      } catch (e) {
        contentHtml = `<div class="card"><p class="muted">ግጻዌን መጫን አልተቻለም።</p></div>`;
      }
    }

    app.innerHTML = `
      <div class="hero">
        <div class="sub">እንኳን በሰላም መጡ — ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ</div>
        <h2>☀️ ${todayEth.monthName} ${todayEth.day} ቀን ${todayEth.year} ዓ.ም.</h2>
        <div class="row" style="margin-top:10px">
          <button class="btn sm" style="background:#fff;color:#1e3a8a" onclick="APP.go('bible')">📖 81 መጽሐፍ ቅዱስ</button>
          <button class="btn sm" style="background:rgba(255,255,255,.2);color:#fff" onclick="APP.go('library')">🛡️ 285 ጥያቄና መልስ</button>
          <button class="btn sm" style="background:#f59e0b;color:#fff" onclick="APP.go('family')">🏠 ቤተሰብ Hub</button>
        </div>
      </div>

      <div class="card">
        <div class="grid-2">
          <div>
            <select onchange="APP.setDailyDate(Number(this.value), null)">
              ${ET_MONTHS.map((m, i) => `<option value="${i + 1}" ${S.dailyMonth === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </div>
          <div>
            <select onchange="APP.setDailyDate(null, Number(this.value))">
              ${Array.from({ length: maxDay }, (_, i) => `<option value="${i + 1}" ${S.dailyDay === i + 1 ? 'selected' : ''}>ቀን ${i + 1}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="chips" style="margin-top:10px;margin-bottom:0">
          <button class="chip ${S.dailyView === 'syn' ? 'active' : ''}" onclick="APP.setDailyView('syn')">🕊️ የዕለቱ ስንክሳር (366 ቀናት)</button>
          <button class="chip ${S.dailyView === 'git' ? 'active' : ''}" onclick="APP.setDailyView('git')">📜 የዕለቱ ግጻዌ (13 ወራት)</button>
        </div>
      </div>
      ${contentHtml}`;
  }

  // ==================== 2. FULL 81-BOOK BIBLE ====================
  async function renderBible() {
    const app = document.getElementById('app');
    const idx = await loadJson('./data/bible/index.json');

    if (S.activeBook) {
      const b = await loadJson(`./data/bible/book_${S.activeBook}.json`);
      const chapters = b.chapters || [];
      if (S.activeChapter >= chapters.length) S.activeChapter = 0;
      const ch = chapters[S.activeChapter] || { chapter: 1, verses: [] };
      const verses = ch.verses || [];
      const bmSet = new Set(S.bookmarks.map(x => x.key));

      app.innerHTML = `
        <div class="card">
          <div class="row" style="justify-content:space-between;margin-bottom:8px">
            <button class="btn sm sec" onclick="APP.closeBibleBook()">◀ መጻሕፍት</button>
            <span class="badge gold">${esc(b.abbv || b.englishTitle)}</span>
          </div>
          <h2>${esc(b.title)} — ምዕራፍ ${ch.chapter || (S.activeChapter + 1)}</h2>
          <div class="row" style="margin-top:8px">
            <button class="btn sm sec" ${S.activeChapter <= 0 ? 'disabled' : ''} onclick="APP.setChapter(${S.activeChapter - 1})">◀ ቀዳሚ</button>
            <select style="flex:1" onchange="APP.setChapter(Number(this.value))">
              ${chapters.map((c, i) => `<option value="${i}" ${i === S.activeChapter ? 'selected' : ''}>ምዕራፍ ${c.chapter || (i + 1)}</option>`).join('')}
            </select>
            <button class="btn sm sec" ${S.activeChapter >= chapters.length - 1 ? 'disabled' : ''} onclick="APP.setChapter(${S.activeChapter + 1})">ቀጣይ ▶</button>
          </div>
          <p class="muted" style="margin:6px 0 0;font-size:11.5px">ጥቅስን ለማስቀመጥ (Bookmark) በጥቅሱ ላይ ንኩ።</p>
        </div>
        <div class="card">
          ${verses.map((v, i) => {
            const txt = typeof v === 'string' ? v : (v.text || v.verse || '');
            const num = typeof v === 'object' && v.verse_number ? v.verse_number : (i + 1);
            const key = `${b.id}:${ch.chapter || (S.activeChapter + 1)}:${num}`;
            return `<div class="verse ${bmSet.has(key) ? 'bookmarked' : ''}" onclick="APP.toggleBookmark('${key}','${esc(b.title)} ${ch.chapter || (S.activeChapter + 1)}፥${num}','${esc(txt).slice(0, 140)}')">
              <span class="vnum">${num}</span>${esc(txt)}
            </div>`;
          }).join('')}
        </div>`;
      return;
    }

    const q = S.bibleSearch.trim().toLowerCase();
    const books = (idx.books || []).filter(b => {
      const isNT = String(b.testament || '').toUpperCase().includes('NEW') || String(b.testament || '').toUpperCase() === 'NT' || b.id >= 55;
      if (S.bibleFilter === 'OT' && isNT) return false;
      if (S.bibleFilter === 'NT' && !isNT) return false;
      if (q && !(b.title + ' ' + b.englishTitle + ' ' + b.abbv).toLowerCase().includes(q)) return false;
      return true;
    });

    app.innerHTML = `
      <div class="card">
        <h2>📖 81ዱ መጽሐፍ ቅዱስ (${idx.totalBooks} መጻሕፍት — Offline)</h2>
        <input value="${esc(S.bibleSearch)}" placeholder="መጽሐፍ ፈልግ (ምሳሌ ዘፍጥረት፣ ሄኖክ፣ ዮሐንስ)..." oninput="APP.setBibleSearch(this.value)" />
        <div class="chips" style="margin-top:10px;margin-bottom:0">
          <button class="chip ${S.bibleFilter === 'ALL' ? 'active' : ''}" onclick="APP.setBibleFilter('ALL')">ሁሉም (${idx.totalBooks})</button>
          <button class="chip ${S.bibleFilter === 'OT' ? 'active' : ''}" onclick="APP.setBibleFilter('OT')">ብሉይ ኪዳን</button>
          <button class="chip ${S.bibleFilter === 'NT' ? 'active' : ''}" onclick="APP.setBibleFilter('NT')">ሐዲስ ኪዳን</button>
          <button class="chip ${S.bibleFilter === 'BM' ? 'active' : ''}" onclick="APP.setBibleFilter('BM')">⭐ የተመረጡ (${S.bookmarks.length})</button>
        </div>
      </div>
      ${S.bibleFilter === 'BM' ? (
        S.bookmarks.length ? S.bookmarks.map(bm => `
          <div class="card" style="border-left:4px solid var(--gold)">
            <b>⭐ ${esc(bm.ref)}</b>
            <p style="margin:4px 0 0;font-size:14px">${esc(bm.text)}...</p>
          </div>`).join('') : '<div class="card"><p class="muted">ገና ምንም ጥቅስ አልመረጡም።</p></div>'
      ) : books.map(b => `
        <div class="list-item" onclick="APP.openBibleBook(${b.id})">
          <div>
            <b>${b.bookNumber}. ${esc(b.title)}</b>
            <div class="muted">${esc(b.englishTitle)} • ${b.chaptersCount} ምዕራፎች</div>
          </div>
          <span class="badge">${esc(b.abbv || 'ክፈት')}</span>
        </div>`).join('')}`;
  }

  // ==================== 3. APOLOGETICS (Q&A 285 + AMDE 165 + QUIZ 27) ====================
  async function renderLibrary() {
    const app = document.getElementById('app');

    // Reader view for single Amde article
    if (S.libSub === 'amde' && S.activeArticle) {
      const art = await loadJson(`./data/articles/${S.activeArticle}.json`);
      app.innerHTML = `
        <div class="card">
          <button class="btn sm sec" onclick="APP.closeArticle()">◀ ወደ ዝርዝር ተመለስ</button>
          <span class="badge gold" style="margin-left:6px">${esc(art.category)}</span>
          <h2 style="margin-top:10px">${esc(art.title)}</h2>
          <div class="reader">${art.html}</div>
        </div>`;
      return;
    }

    // Topic view for Q&A
    if (S.libSub === 'qa' && S.activeTopic) {
      const topic = await loadJson(`./data/qanda/topic_${S.activeTopic}.json`);
      app.innerHTML = `
        <div class="card">
          <button class="btn sm sec" onclick="APP.closeTopic()">◀ ወደ 16ቱ ርዕሶች ተመለስ</button>
          <h2 style="margin-top:10px">🛡️ ${esc(topic.title)}</h2>
          <p class="muted">${topic.items.length} ጥያቄዎችና ሙሉ ኦርቶዶክሳዊ መልሶች</p>
        </div>
        ${topic.items.map((it, i) => `
          <details class="card" style="padding:12px">
            <summary style="font-weight:800;cursor:pointer;font-size:14.5px">${i + 1}. ${esc(it.q)}</summary>
            <div class="reader" style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px">${it.html}</div>
          </details>`).join('')}`;
      return;
    }

    const headerTabs = `
      <div class="card">
        <h2>🛡️ ጋሻና ሰይፍ — እቅበተ እምነት እና ትምህርተ ሃይማኖት</h2>
        <div class="chips" style="margin-bottom:0">
          <button class="chip ${S.libSub === 'qa' ? 'active' : ''}" onclick="APP.setLibSub('qa')">❓ ጥያቄና መልስ (285)</button>
          <button class="chip ${S.libSub === 'amde' ? 'active' : ''}" onclick="APP.setLibSub('amde')">📜 ዓምደ ሃይማኖት (165)</button>
          <button class="chip ${S.libSub === 'quiz' ? 'active' : ''}" onclick="APP.setLibSub('quiz')">🏆 ኩዊዝ (27)</button>
        </div>
      </div>`;

    if (S.libSub === 'qa') {
      const qaIdx = await loadJson('./data/qanda/index.json');
      const q = S.qaSearch.trim().toLowerCase();
      let bodyHtml = '';
      if (q.length >= 2) {
        const hits = [];
        for (const tp of qaIdx) {
          for (const qu of (tp.questions || [])) {
            if (qu.toLowerCase().includes(q) || tp.title.toLowerCase().includes(q)) {
              hits.push({ topicId: tp.id, topicTitle: tp.title, q: qu });
            }
          }
        }
        bodyHtml = hits.length ? hits.slice(0, 40).map(h => `
          <div class="list-item" onclick="APP.openTopic(${h.topicId})">
            <div><b>${esc(h.q)}</b><div class="muted">${esc(h.topicTitle)}</div></div>
            <span class="badge">መልስ</span>
          </div>`).join('') : '<div class="card"><p class="muted">ምንም የሚመሳሰል ጥያቄ አልተገኘም።</p></div>';
      } else {
        bodyHtml = qaIdx.map(tp => `
          <div class="list-item" onclick="APP.openTopic(${tp.id})">
            <div><b>${tp.id}. ${esc(tp.title)}</b><div class="muted">${tp.count} ጥያቄዎችና ሙሉ መልሶች</div></div>
            <span class="badge gold">${tp.count}</span>
          </div>`).join('');
      }
      app.innerHTML = headerTabs + `
        <div class="card" style="padding:10px">
          <input value="${esc(S.qaSearch)}" placeholder="በ285ቱ ጥያቄዎች ውስጥ ፈልግ (ምሳሌ ድኅነት፣ ማርያም፣ ታቦት፣ ስግደት)..." oninput="APP.setQaSearch(this.value)" />
        </div>` + bodyHtml;
      return;
    }

    if (S.libSub === 'amde') {
      const arts = await loadJson('./data/articles/index.json');
      const cats = ['ALL', ...new Set(arts.map(a => a.category))];
      const q = S.amdeSearch.trim().toLowerCase();
      const filtered = arts.filter(a => (S.amdeCat === 'ALL' || a.category === S.amdeCat) && (!q || (a.title + ' ' + a.category).toLowerCase().includes(q)));
      app.innerHTML = headerTabs + `
        <div class="card">
          <input value="${esc(S.amdeSearch)}" placeholder="በ165ቱ የዓምደ ሃይማኖት ድርሳናት ውስጥ ፈልግ..." oninput="APP.setAmdeSearch(this.value)" />
          <div class="chips" style="margin-top:10px;margin-bottom:0">
            ${cats.map(c => `<button class="chip ${S.amdeCat === c ? 'active' : ''}" onclick="APP.setAmdeCat('${esc(c)}')">${c === 'ALL' ? 'ሁሉም (' + arts.length + ')' : esc(c)}</button>`).join('')}
          </div>
        </div>
        ${filtered.map(a => `
          <div class="list-item" onclick="APP.openArticle('${esc(a.id)}')">
            <div><b>${esc(a.title)}</b><div class="muted">${esc(a.category)} • ${a.sizeKB} KB</div></div>
            <span class="badge">አንብብ</span>
          </div>`).join('')}`;
      return;
    }

    // Quiz
    const quiz = await loadJson('./data/qanda/quiz.json');
    if (S.quizIdx >= quiz.length) {
      app.innerHTML = headerTabs + `
        <div class="card" style="text-align:center">
          <h2>🏆 ኩዊዙ ተጠናቋል!</h2>
          <p style="font-size:24px;font-weight:900;color:var(--ok)">${S.quizScore} / ${quiz.length}</p>
          <button class="btn ok" onclick="APP.resetQuiz()">↺ እንደገና ተለማመድ</button>
        </div>`;
      return;
    }
    const cur = quiz[S.quizIdx];
    app.innerHTML = headerTabs + `
      <div class="card">
        <div class="row" style="justify-content:space-between;margin-bottom:8px">
          <span class="badge">ጥያቄ ${S.quizIdx + 1} / ${quiz.length}</span>
          <span class="badge ok">ነጥብ: ${S.quizScore}</span>
        </div>
        <h3 style="margin-bottom:12px">${esc(cur.question)}</h3>
        ${(cur.options || []).map((opt, idx) => {
          let cls = 'quiz-opt';
          if (S.quizPicked !== null) {
            if (opt === cur.answer || idx === cur.answer) cls += ' correct';
            else if (S.quizPicked === idx) cls += ' wrong';
          }
          return `<button class="${cls}" ${S.quizPicked !== null ? 'disabled' : ''} onclick="APP.pickQuiz(${idx})">${esc(opt)}</button>`;
        }).join('')}
        ${S.quizPicked !== null ? `
          <div class="gitsawe-block" style="margin-top:10px">
            <b>ማብራሪያ፦</b> ${esc(cur.description || cur.answer)}
          </div>
          <button class="btn" style="margin-top:8px" onclick="APP.nextQuiz()">ቀጣይ ጥያቄ ▶</button>` : ''}
      </div>`;
  }

  // ==================== 4. POPE SHENOUDA 15 FULL BOOKS ====================
  async function renderBooks() {
    const app = document.getElementById('app');
    const idx = await loadJson('./data/books/index.json');

    if (S.activeBookItem) {
      const book = await loadJson(`./data/books/${S.activeBookItem}`);
      const chs = book.chapters || [];
      if (S.activeBookChap >= chs.length) S.activeBookChap = 0;
      const ch = chs[S.activeBookChap] || { title: '', html: '' };
      app.innerHTML = `
        <div class="card">
          <button class="btn sm sec" onclick="APP.closeBookItem()">◀ ወደ 15ቱ መጻሕፍት</button>
          <h2 style="margin-top:10px">📚 ${esc(book.title)}</h2>
          <div class="muted" style="margin-bottom:8px">${esc(book.author)}</div>
          <div class="row">
            <button class="btn sm sec" ${S.activeBookChap <= 0 ? 'disabled' : ''} onclick="APP.setBookChap(${S.activeBookChap - 1})">◀</button>
            <select style="flex:1" onchange="APP.setBookChap(Number(this.value))">
              ${chs.map((c, i) => `<option value="${i}" ${i === S.activeBookChap ? 'selected' : ''}>${i + 1}. ${esc(c.title)}</option>`).join('')}
            </select>
            <button class="btn sm sec" ${S.activeBookChap >= chs.length - 1 ? 'disabled' : ''} onclick="APP.setBookChap(${S.activeBookChap + 1})">▶</button>
          </div>
        </div>
        <div class="card reader">${ch.html || ''}</div>`;
      return;
    }

    app.innerHTML = `
      <div class="card">
        <h2>📚 የቅዱስ አባታችን አቡነ ሺኖዳ 3ኛ መጻሕፍት (${idx.length} ሙሉ መጻሕፍት)</h2>
        <p class="muted">ሁሉም ምዕራፎች ሙሉ በሙሉ ያለ ዳታ (Offline) ይነበባሉ።</p>
      </div>
      ${idx.map((b, i) => `
        <div class="list-item" onclick="APP.openBookItem('${esc(b.file)}')">
          <div>
            <b>${i + 1}. ${esc(b.title)}</b>
            <div class="muted">${esc(b.author)} • ${b.chaptersCount} ምዕራፎች</div>
          </div>
          <span class="badge gold">አንብብ</span>
        </div>`).join('')}`;
  }

  // ==================== 5. WKU ቤተሰብ Hub (UNIFIED PORTAL) ====================
  function renderFamily() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="card" style="padding:12px">
        <div class="row" style="justify-content:space-between">
          <div>
            <h2 style="margin:0">🏠 WKU ቤተሰብ Hub</h2>
            <div class="muted">የወላጆች፣ ተወካዮች፣ አባላት እና አባሪ 2–10 ሥርዓት</div>
          </div>
          <a class="btn sm ok" href="${HUB_URL}" target="_blank" rel="noopener">↗ በሙሉ ስክሪን</a>
        </div>
      </div>
      <iframe class="hub-frame" src="${HUB_URL}" title="WKU ቤተሰብ Hub"></iframe>
      <div class="card" style="margin-top:10px">
        <h3>🚨 አስቸኳይ የአባላት ጉዳይ ስልኮች (Offline)</h3>
        <div class="row" style="margin-top:8px">
          <a class="btn sm" style="background:var(--danger)" href="tel:0949103078">📞 0949103078</a>
          <a class="btn sm" style="background:var(--danger)" href="tel:0988363026">📞 0988363026</a>
          <a class="btn sm" style="background:var(--danger)" href="tel:0919965565">📞 0919965565</a>
        </div>
      </div>`;
  }

  async function render() {
    document.querySelectorAll('#bnav button').forEach(b => b.classList.toggle('active', b.dataset.tab === S.tab));
    try {
      if (S.tab === 'daily') await renderDaily();
      else if (S.tab === 'bible') await renderBible();
      else if (S.tab === 'library') await renderLibrary();
      else if (S.tab === 'books') await renderBooks();
      else if (S.tab === 'family') renderFamily();
    } catch (e) {
      document.getElementById('app').innerHTML = `<div class="card"><h3>ስህተት</h3><p class="muted">${esc(e.message)}</p></div>`;
    }
  }

  window.APP = {
    go(tab) { S.tab = tab; render(); window.scrollTo(0, 0); },
    toggleTheme() {
      const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', cur);
      localStorage.setItem('wku_theme', cur);
      document.getElementById('theme-btn').textContent = cur === 'dark' ? '☀️' : '🌙';
    },
    adjustFont(delta) {
      S.fontSize = Math.min(24, Math.max(13, S.fontSize + delta));
      document.documentElement.style.setProperty('--reader-size', S.fontSize + 'px');
      localStorage.setItem('wku_font', S.fontSize);
      toast(`የፊደል መጠን: ${S.fontSize}px`);
    },
    setDailyDate(m, d) { if (m) S.dailyMonth = m; if (d) S.dailyDay = d; render(); },
    setDailyView(v) { S.dailyView = v; render(); },
    setBibleFilter(f) { S.bibleFilter = f; render(); },
    setBibleSearch(v) { S.bibleSearch = v; render(); },
    openBibleBook(id) { S.activeBook = id; S.activeChapter = 0; render(); window.scrollTo(0, 0); },
    closeBibleBook() { S.activeBook = null; render(); },
    setChapter(i) { S.activeChapter = i; render(); window.scrollTo(0, 0); },
    toggleBookmark(key, ref, text) {
      const idx = S.bookmarks.findIndex(x => x.key === key);
      if (idx >= 0) { S.bookmarks.splice(idx, 1); toast('ከተመረጡት ተነስቷል።'); }
      else { S.bookmarks.unshift({ key, ref, text }); toast('⭐ ጥቅሱ ተቀምጧል!'); }
      localStorage.setItem('wku_bm', JSON.stringify(S.bookmarks));
      render();
    },
    setLibSub(sub) { S.libSub = sub; S.activeTopic = null; S.activeArticle = null; render(); },
    setQaSearch(v) { S.qaSearch = v; render(); },
    openTopic(id) { S.activeTopic = id; render(); window.scrollTo(0, 0); },
    closeTopic() { S.activeTopic = null; render(); },
    setAmdeCat(c) { S.amdeCat = c; render(); },
    setAmdeSearch(v) { S.amdeSearch = v; render(); },
    openArticle(id) { S.activeArticle = id; render(); window.scrollTo(0, 0); },
    closeArticle() { S.activeArticle = null; render(); },
    async pickQuiz(idx) {
      const quiz = await loadJson('./data/qanda/quiz.json');
      const cur = quiz[S.quizIdx];
      S.quizPicked = idx;
      if (cur.options[idx] === cur.answer || idx === cur.answer) S.quizScore++;
      render();
    },
    nextQuiz() { S.quizIdx++; S.quizPicked = null; render(); },
    resetQuiz() { S.quizIdx = 0; S.quizScore = 0; S.quizPicked = null; render(); },
    openBookItem(file) { S.activeBookItem = file; S.activeBookChap = 0; render(); window.scrollTo(0, 0); },
    closeBookItem() { S.activeBookItem = null; render(); },
    setBookChap(i) { S.activeBookChap = i; render(); window.scrollTo(0, 0); }
  };

  // Init
  if (localStorage.getItem('wku_theme') === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.getElementById('theme-btn').textContent = '☀️';
  }
  document.documentElement.style.setProperty('--reader-size', S.fontSize + 'px');
  document.getElementById('eth-date-bar').textContent = `${todayEth.monthName} ${todayEth.day} ቀን ${todayEth.year} ዓ.ም.`;
  render();
})();