import { ICONS } from './v5_icons.js';
import { $, $$, esc, cleanBookTitle, loadJson, getStore, setStore, showToast, pushSubpage, renderSubpageView, openSheet, closeSheet } from './v5_core.js';
import { ensureLibraryData, openQnaSubpage, openArticleSubpage, openTheologyBookPage, openAmdeSubpage } from './v5_library.js';

const DEFAULT_WORKER_URL = 'https://wku-gibi-ai.wkugbigubae.workers.dev';
const STOP_WORDS = new Set(['ምንድን','ነው','ናቸው','እንዴት','ለምን','ስለ','ላይ','ውስጥ','ወይም','እና','ግን','በ','የ','ለ','ከ','ወደ','እኔ','አለ','ይሆናል','አስረዳኝ','ንገረኝ','መልስ','ባይሆን','ቢሆን','ጥያቄ','ጽሑፍ','what','is','the','how','explain','me','about','in','of','to','a','an']);

// Related Amharic root/concept expansions so approximate questions still match verified vault items
const RELATED_CONCEPTS = {
  'ጸሎት': ['ጸሎት', 'ስግደት', 'ልመና', 'መዝሙር', 'ቅዳሴ'],
  'ንስሐ': ['ንስሐ', 'ኃጢአት', 'ይቅርታ', 'ምሕረት', 'ንስሐ አባት'],
  'ጭንቀት': ['ጭንቀት', 'ተስፋ', 'ሰላም', 'ፍርሃት', 'ዕረፍተ ኅሊና', 'ራስን መግዛት'],
  'ሥላሴ': ['ሥላሴ', 'አብ', 'ወልድ', 'መንፈስ ቅዱስ', 'ምሥጢረ ሥላሴ', 'አንድነት', 'ሦስትነት'],
  'ቍርባን': ['ቍርባን', 'ቅዱስ ቍርባን', 'ሥጋና ደም', 'ምሥጢረ ቍርባን', 'ቅዳሴ'],
  'ጾም': ['ጾም', 'አጽዋማት', 'ሱባኤ', 'ነነዌ', 'ዓቢይ ጾም'],
  'ድንግል': ['ድንግል ማርያም', 'እመቤታችን', 'ወላዲተ አምላክ', 'ምልጃ'],
  'ሱስ': ['ሱስ', 'ራስን መግዛት', 'ፈተና', 'ድክመት', 'ፈቃድ'],
  'ግቢ': ['ግቢ', 'ወጣትነት', 'ፈተና', 'ሕይወት', 'አገልግሎት']
};

const ACAD_DETECT_RE = /(physics|ፊዚክስ|math|maths|ሂሳብ|calculus|derivative|matrix|vector|newton|force|energy|kinematics|logic|ሎጂክ|fallacy|deductive|inductive|psychology|ሳይኮሎጂ|conditioning|memory|maslow|english|scanning|skimming|emerging|cloud|saas|iot|blockchain|dsa|oop|database|sql|algorithm|programming|coding|c\+\+|java|python|gpa|cgpa|ects|freshman|mid exam|final exam|anatomy|physiology|chemistry|biology|economics|accounting|engineering|ምሳሌ|ፈተና|ፎቶ)/i;

const AI_STATE = {
  mode: 'auto', // 'auto' | 'faith' | 'academic'
  messages: [],
  busy: false,
  acadCache: null,
  pendingImg: null
};

export function buildChatGptStudyUrl(question) {
  const prompt = 'You are a helpful Ethiopian university (Wolkite University) academic tutor. Explain clearly in Amharic (keeping key scientific/technical terms and formulas in English) step-by-step, with 1 worked exam example:\n\n' + question;
  return 'https://chatgpt.com/?q=' + encodeURIComponent(prompt);
}

function compressImageFile(file, maxDim = 1024, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ dataUrl, base64, mime: 'image/jpeg', name: file.name || 'exam-photo.jpg' });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function ensureAcademicVault() {
  if (AI_STATE.acadCache) return AI_STATE.acadCache;
  const [starter, guides] = await Promise.all([
    loadJson('data/academic/freshman_starter.json', { flashcards: [], quizzes: [] }),
    loadJson('data/academic/academic_guides.json', { examVault: [], studyGuides: [], prayersAndAnxiety: [] })
  ]);
  AI_STATE.acadCache = { starter, guides };
  return AI_STATE.acadCache;
}

function tokenizeQuery(text) {
  const baseTokens = String(text || '')
    .toLowerCase()
    .split(/[\s\.,?!:;()«»‹›"'“”’\-–—፡።፣፤]+/)
    .map(w => w.trim())
    .filter(w => w.length >= 2 && !STOP_WORDS.has(w));

  const expanded = new Set(baseTokens);
  for (const tok of baseTokens) {
    for (const [key, syns] of Object.entries(RELATED_CONCEPTS)) {
      if (tok.includes(key) || syns.some(s => tok.includes(s) || s.includes(tok))) {
        syns.forEach(s => expanded.add(s.toLowerCase()));
      }
    }
  }
  return [...expanded];
}

function scoreText(haystack, tokens, fullQueryLower) {
  if (!haystack) return 0;
  const low = String(haystack).toLowerCase();
  let score = 0;
  if (fullQueryLower.length >= 3 && low.includes(fullQueryLower)) score += 12;
  for (const tok of tokens) {
    if (low.includes(tok)) score += 3;
    else if (tok.length >= 4 && low.includes(tok.slice(1))) score += 1.5;
  }
  return score;
}

function detectMode(question, hasImage) {
  if (AI_STATE.mode === 'faith' || AI_STATE.mode === 'academic') return AI_STATE.mode;
  if (hasImage) return 'academic';
  if (ACAD_DETECT_RE.test(question)) return 'academic';
  const lastBot = [...AI_STATE.messages].reverse().find(m => m.role === 'bot');
  if (lastBot && lastBot.isAcademic && question.length < 36) return 'academic';
  return 'faith';
}

async function retrieveAcademicSources(question) {
  if (!question) return [];
  const isRoadmapQuery = /(ዕቅድ|roadmap|study plan|cv|interview|scholarship|entrepreneur|finance)/i.test(question);
  if (isRoadmapQuery) return [];
  const { starter, guides } = await ensureAcademicVault();
  const qLow = question.trim().toLowerCase();
  const tokens = tokenizeQuery(question);
  const candidates = [];

  for (const v of (guides.examVault || [])) {
    const fullText = (v.sections || []).map(s => s.heading + '\n' + (s.points || []).join('\n')).join('\n\n');
    const sc = scoreText(v.title + ' ' + v.subtitle, tokens, qLow) * 2.2 + scoreText(fullText, tokens, qLow) * 0.8;
    if (sc >= 2.5) candidates.push({ score: sc, kind: 'acad_vault', title: v.title, category: 'አካዳሚክ ካዝና', snippet: fullText.slice(0, 1100), payload: v });
  }
  for (const g of (guides.studyGuides || [])) {
    const fullText = (g.steps || []).join('\n');
    const sc = scoreText(g.title + ' ' + g.subtitle, tokens, qLow) * 2 + scoreText(fullText, tokens, qLow) * 0.7;
    if (sc >= 2.5) candidates.push({ score: sc, kind: 'acad_guide', title: g.title, category: 'የጥናት መመሪያ', snippet: fullText.slice(0, 1100), payload: g });
  }
  const customFc = getStore('acad_custom_fc', []);
  for (const fc of [...(starter.flashcards || []), ...customFc]) {
    const sc = scoreText(fc.deck + ' ' + fc.front, tokens, qLow) * 2.4 + scoreText(fc.back, tokens, qLow) * 0.9;
    if (sc >= 2.5) candidates.push({ score: sc, kind: 'acad_fc', title: fc.deck + ' — ' + fc.front, category: 'Flashcard • ' + fc.deck, snippet: 'ጥያቄ፦ ' + fc.front + '\nመልስ፦ ' + fc.back, payload: fc });
  }
  for (const qz of (starter.quizzes || [])) {
    const sc = scoreText(qz.category + ' ' + qz.question, tokens, qLow) * 2 + scoreText(qz.explanation, tokens, qLow);
    if (sc >= 2.5) candidates.push({ score: sc, kind: 'acad_quiz', title: qz.category + ' — ' + qz.question, category: 'Freshman Quiz • ' + qz.category, snippet: 'ጥያቄ፦ ' + qz.question + '\nመልስ፦ ' + (qz.options?.[qz.answerIdx] || '') + '\nማብራሪያ፦ ' + qz.explanation, payload: qz });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 4);
}

// Strictly searches ONLY inside verified EOTC vault data (zero external LLM, zero repetitive dump)
async function retrieveFaithSources(question) {
  if (!question) return [];
  const lib = await ensureLibraryData();
  const qLow = question.trim().toLowerCase();
  const rawTokens = String(question || '')
    .toLowerCase()
    .split(/[\s\.,?!:;()«»‹›"'“”’\-–—፡።፣፤]+/)
    .map(w => w.trim())
    .filter(w => w.length >= 2 && !STOP_WORDS.has(w));

  const tokens = [...new Set(rawTokens)];
  const candidates = [];

  for (const item of (lib.qna || [])) {
    const qMatch = scoreText(item.q, tokens, qLow) * 2.6;
    const catMatch = scoreText(item.catTitle, tokens, qLow) * 1.4;
    const aMatch = scoreText(item.a.slice(0, 400), tokens, qLow) * 0.4;
    const sc = qMatch + catMatch + aMatch;
    if (sc >= 3.5) {
      // Store ONLY the answer (item.a) as snippet so question is never duplicated
      candidates.push({
        score: sc,
        kind: 'qna',
        title: item.q,
        category: 'ጋሻና ሰይፍ • ' + item.catTitle,
        snippet: item.a,
        payload: item
      });
    }
  }

  for (const item of (lib.orthopsych || [])) {
    const sc = scoreText(item.title, tokens, qLow) * 2.6 + scoreText(item.topic, tokens, qLow) * 1.5;
    if (sc >= 3.5) {
      candidates.push({ score: sc, kind: 'article', url: 'data/orthopsychology/' + item.file, title: item.title, category: 'ኦርቶ-ሳይኮሎጂ • ' + item.topic, snippet: '' });
    }
  }

  for (const a of (lib.amde || [])) {
    if (a.language !== 'am') continue;
    const sc = scoreText(a.title, tokens, qLow) * 2.4 + scoreText(a.category, tokens, qLow);
    if (sc >= 4) {
      candidates.push({ score: sc, kind: 'amde', id: a.id, title: a.title, category: 'ዓምደ ሃይማኖት', snippet: '' });
    }
  }

  for (const b of (lib.theology || [])) {
    const cleanT = cleanBookTitle(b.title);
    const sc = scoreText(cleanT, tokens, qLow) * 2.3;
    if (sc >= 4) {
      candidates.push({ score: sc, kind: 'theology', file: b.file, title: cleanT, category: 'የአባቶች መጽሐፍ', snippet: '' });
    }
  }

  for (const t of (lib.teachings || [])) {
    const sc = scoreText(t.title, tokens, qLow) * 2.1 + scoreText(t.topic, tokens, qLow) * 0.7;
    if (sc >= 4.5) {
      candidates.push({ score: sc, kind: 'article', url: 'data/teachings/' + t.file, title: t.title, category: 'ትምህርት • ' + t.topic, snippet: '' });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  // Pick top 3 distinct titles (avoid near-identical duplicate titles)
  const picked = [];
  for (const c of candidates) {
    const normTitle = String(c.title || '').slice(0, 24);
    if (picked.some(p => String(p.title || '').slice(0, 24) === normTitle)) continue;
    picked.push(c);
    if (picked.length >= 3) break;
  }

  for (const c of picked) {
    if (c.snippet) continue;
    if (c.kind === 'article' && c.url) {
      const d = await loadJson(c.url, null);
      c.snippet = (d?.paragraphs || []).slice(0, 3).join(' ');
    } else if (c.kind === 'theology' && c.file) {
      const d = await loadJson('data/theology/' + c.file, null);
      c.snippet = (d?.sections?.[0]?.paragraphs || []).slice(0, 2).join(' ');
    } else if (c.kind === 'amde' && c.id) {
      const d = await loadJson('data/articles/' + c.id + '.json', null);
      c.snippet = String(d?.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }
  }
  return picked;
}

function cleanVaultSentenceSlice(raw, maxLen = 360) {
  let s = String(raw || '')
    .replace(/[☞➢❖▪►•]/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const endPunct = Math.max(cut.lastIndexOf('፡፡'), cut.lastIndexOf('።'), cut.lastIndexOf('.'), cut.lastIndexOf('?'));
  return (endPunct > 90 ? cut.slice(0, endPunct + 1) : cut).trim() + '..';
}

function buildCuratedVaultFaithAnswer(question, sources) {
  if (!sources.length) {
    return 'ለ«' + question + '» በአፑ ካዝና ውስጥ የተገኘ ጽሑፍ የለም። በአጭር ቁልፍ ቃል (ለምሳሌ፦ ሥላሴ፣ ንስሐ፣ ጸሎት፣ ጭንቀት፣ ቍርባን፣ ጥምቀት) ይሞክሩ ወይም በ@WKUGG_19_Bot ይጠይቁ።';
  }

  const parts = ['ከአፑ የተረጋገጠ ዳታ የተገኙ ዋና ማስታወሻዎች፦'];
  sources.forEach((s, idx) => {
    const body = cleanVaultSentenceSlice(s.snippet, idx === 0 ? 420 : 240);
    parts.push((idx + 1) + '. **' + s.title + '** (' + s.category.split('•')[0].trim() + ')');
    if (body) parts.push(body);
  });
  return parts.join('\n\n');
}

function buildOfflineAcademicAnswer(question, sources, hasImage) {
  if (hasImage) {
    return 'የፎቶ ጥያቄን ለመፍታት ኢንተርኔት ያስፈልጋል። ዳታህን ከፍተህ ዳግም ሞክር ወይም ጥያቄውን በጽሑፍ አስገባ።';
  }
  if (!sources.length) {
    return 'ለ«' + question + '» በOffline አካዳሚክ ካዝና ቀጥተኛ ማስታወሻ አልተገኘም። ኢንተርኔት ሲኖርህ Gemini AI ወይም ከታች «በChatGPT በጥልቀት» የሚለውን ተጠቀም።';
  }
  return 'ከWKU Offline አካዳሚክ ካዝና የተገኙ ነጥቦች፦\n\n' + sources.slice(0, 3).map((s, i) => (i + 1) + '. **' + s.title + '**\n' + String(s.snippet || '').slice(0, 340).trim()).join('\n\n');
}

async function queryAssistant(question, imgObj = null) {
  const hasImage = Boolean(imgObj?.base64);
  const activeMode = detectMode(question, hasImage);

  // FAITH MODE: 100% grounded in local app data (synthesized from direct + approximate vault matches; never sent to Gemini/ChatGPT)
  if (activeMode === 'faith' && !hasImage) {
    const sources = await retrieveFaithSources(question);
    return {
      text: buildCuratedVaultFaithAnswer(question, sources),
      sources,
      mode: 'ከአፑ ዳታ ብቻ (ተቀናብሮ የተመለሰ)',
      isAcademic: false
    };
  }

  // ACADEMIC MODE: Uses WKU Academic Vault + Gemini Vision/Memory + ChatGPT link
  const sources = await retrieveAcademicSources(question);
  const history = AI_STATE.messages
    .slice(0, -1)
    .slice(-6)
    .map(m => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text }));

  const workerUrl = String(getStore('ai_worker_url', DEFAULT_WORKER_URL) || '').replace(/\/+$/, '');

  if (navigator.onLine && workerUrl) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 35000);
      const res = await fetch(workerUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          question,
          mode: 'academic',
          history,
          imageBase64: imgObj?.base64 || '',
          imageMime: imgObj?.mime || 'image/jpeg',
          sources: sources.map(s => ({ title: s.title, category: s.category, snippet: s.snippet }))
        })
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data?.answer) {
          const M_LABELS = { 'gemini-3.5-flash-lite': 'Gemini 3.5', 'gemini-3.8-flash': 'Gemini 3.8', 'gemini-4-hydrogen': 'Gemini 4' };
          const engLabel = M_LABELS[data.model] || (data.engine === 'gemini' ? 'Gemini AI' : 'Cloudflare AI');
          return {
            text: data.answer,
            sources,
            mode: engLabel + (hasImage ? ' Vision • ፎቶ ፈቺ' : ' • አካዳሚክ'),
            isAcademic: true
          };
        }
      }
    } catch (_) {}
  }

  return {
    text: buildOfflineAcademicAnswer(question, sources, hasImage),
    sources,
    mode: 'Offline አካዳሚክ ካዝና',
    isAcademic: true
  };
}

function cleanLatexMath(str) {
  return String(str || '')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1 / $2)')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\mathrm\{([^}]+)\}/g, '$1')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\pm/g, '±')
    .replace(/\\approx/g, '≈')
    .replace(/\\leq?/g, '≤')
    .replace(/\\geq?/g, '≥')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/_0\b/g, '₀')
    .split('$$').join('')
    .split('$').join('');
}

function formatInlineMd(raw) {
  return esc(cleanLatexMath(raw))
    .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\s)\*([^*\s][^*]*?)\*(?=\s|$|[.,።፣፤:])/g, '$1<em>$2</em>');
}

function formatBotTextHtml(str) {
  const lines = String(str || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let quoteBuf = [];
  const flushQuote = () => {
    if (!quoteBuf.length) return;
    out.push('<div class="ai-quote">' + quoteBuf.map(q => '<div>' + formatInlineMd(q) + '</div>').join('') + '</div>');
    quoteBuf = [];
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) { flushQuote(); continue; }
    if (line.startsWith('>')) { quoteBuf.push(line.replace(/^>+\s*/, '')); continue; }
    flushQuote();
    if (/^[-*_]{3,}$/.test(line)) out.push('<hr class="ai-hr">');
    else if (/^#{1,4}\s+/.test(line)) out.push('<div class="ai-h">' + formatInlineMd(line.replace(/^#{1,4}\s+/, '')) + '</div>');
    else if (line.startsWith('$$') && line.endsWith('$$')) out.push('<div class="ai-math-block">' + esc(cleanLatexMath(line)) + '</div>');
    else if (/^[*-]\s+/.test(line)) out.push('<div class="ai-li">' + formatInlineMd(line.replace(/^[*-]\s+/, '')) + '</div>');
    else out.push('<p>' + formatInlineMd(line) + '</p>');
  }
  flushQuote();
  return out.join('');
}

function openAcademicSourceSubpage(src) {
  if (src.kind === 'acad_vault' && src.payload) {
    const v = src.payload;
    const bodyHtml = '<div class="reader-sheet manuscript"><h1>' + esc(v.title) + '</h1>' +
      (v.sections || []).map(sec => '<div class="sec-block"><h2>' + esc(sec.heading) + '</h2>' + (sec.points || []).map(pt => '<div class="qna-point">' + esc(pt) + '</div>').join('') + '</div>').join('') + '</div>';
    pushSubpage(() => renderSubpageView({ title: v.title, subtitle: 'WKU Exam Vault', bodyHtml }));
  } else if (src.kind === 'acad_guide' && src.payload) {
    const g = src.payload;
    const bodyHtml = '<div class="reader-sheet manuscript"><h1>' + esc(g.title) + '</h1>' +
      (g.steps || []).map((st, idx) => '<div class="qna-point"><strong>' + (idx + 1) + '.</strong> ' + esc(st) + '</div>').join('') + '</div>';
    pushSubpage(() => renderSubpageView({ title: g.title, subtitle: 'WKU Study Guide', bodyHtml }));
  } else {
    const bodyHtml = '<div class="reader-sheet manuscript"><h1>' + esc(src.title) + '</h1>' + formatBotTextHtml(src.snippet) + '</div>';
    pushSubpage(() => renderSubpageView({ title: src.category, subtitle: 'WKU Academic', bodyHtml }));
  }
}

function openWorkerConfigSheet(onSaved) {
  const curUrl = getStore('ai_worker_url', DEFAULT_WORKER_URL);
  openSheet('የአካዳሚክ AI ሰርቨር ማስተካከያ',
    '<div class="muted" style="margin-bottom:10px">ሃይማኖታዊ ጥያቄዎች ሁልጊዜ ከአፑ ዳታ ብቻ ይመለሳሉ፤ ይህ ሰርቨር ለአካዳሚክ ቱተር (Physics, Math, Logic...) ብቻ ያገለግላል።</div>' +
    '<input class="input" id="ai-url-inp" value="' + esc(curUrl) + '" placeholder="https://wku-gibi-ai.wkugbigubae.workers.dev">' +
    '<div class="row between mt-12">' +
      '<button class="btn btn-sm" id="ai-url-test">ግንኙነት ሞክር</button>' +
      '<button class="btn btn-primary btn-sm" id="ai-url-save">አስቀምጥ</button>' +
    '</div>'
  );
  $('#ai-url-save')?.addEventListener('click', () => {
    setStore('ai_worker_url', ($('#ai-url-inp').value || '').trim());
    showToast('የአካዳሚክ AI ሰርቨር አድራሻ ተቀምጧል');
    closeSheet();
    if (onSaved) onSaved();
  });
  $('#ai-url-test')?.addEventListener('click', async () => {
    const u = ($('#ai-url-inp').value || '').trim().replace(/\/+$/, '');
    if (!u) { showToast('አድራሻ አስገባ'); return; }
    try {
      const r = await fetch(u + '/health');
      const d = await r.json();
      if (d?.ok) showToast('ተገናኝቷል! ሞተር፦ ' + d.engine);
      else showToast('ሰርቨሩ መልስ አልሰጠም');
    } catch {
      showToast('ግንኙነት አልተገኘም');
    }
  });
}

export function openAiAssistantPage(initialPrompt = '', forceMode = '') {
  if (forceMode === 'academic' || forceMode === 'faith') AI_STATE.mode = forceMode;
  const render = () => {
    const quickFaith = ['ስለ ምሥጢረ ሥላሴ አስረዳኝ', 'ጭንቀትን እንዴት ልቋቋም?', 'ስለ ንስሐ መግባት'];
    const quickAcad = ['Physics Newton laws በምሳሌ አስረዳኝ', 'Logic deductive vs inductive fallacy', 'Psychology operant conditioning'];
    const quickPrompts = AI_STATE.mode === 'academic' ? quickAcad : (AI_STATE.mode === 'faith' ? quickFaith : [...quickFaith.slice(0, 2), ...quickAcad.slice(0, 2)]);

    const modeBarHtml =
      '<div class="shelf-bar" style="width:100%;margin-bottom:0;padding-bottom:2px">' +
        [['auto', 'ሁለቱም (Auto)'], ['faith', 'መንፈሳዊ (ከዳታ ብቻ)'], ['academic', 'አካዳሚክ AI']].map(([k, lb]) =>
          '<button class="pill ' + (AI_STATE.mode === k ? 'active' : '') + '" data-aimode="' + k + '">' + lb + '</button>'
        ).join('') +
      '</div>';

    let feedHtml = '';
    if (!AI_STATE.messages.length) {
      feedHtml =
        '<div class="card card-elev" style="border-left:4px solid var(--brand)">' +
          '<span class="tag">' + ICONS.sparkles + ' መንፈሳዊ (ከዳታ ብቻ) + አካዳሚክ AI</span>' +
          '<h3 style="margin:9px 0 5px">የጥናት ረዳት</h3>' +
          '<div class="muted">ሃይማኖታዊ ጥያቄዎች ከGeminiም ሆነ ከChatGPT ሳይወጡ ከአፑ የተረጋገጠ ዳታ ተቀራራቢውን አቅንቶ ይመልሳሉ፤ አካዳሚክ ጥያቄዎች ደግሞ በGemini AI እና በChatGPT ይብራራሉ።</div>' +
          '<div class="row mt-12">' +
            quickPrompts.map((p, i) => '<button class="pill" data-aq="' + i + '">' + esc(p) + '</button>').join('') +
          '</div>' +
          '<div class="grid-2 mt-12" style="padding-top:10px;border-top:1px solid var(--border)">' +
            '<button class="btn btn-primary btn-sm" id="ai-snap-start">' + ICONS.camera + ' የፈተና ፎቶ ላክ</button>' +
            '<a class="btn btn-sm" href="' + buildChatGptStudyUrl('Help me study for my Wolkite University academic course. Ask me which subject I am studying first.') + '" target="_blank" rel="noopener">' + ICONS.sparkles + ' ChatGPT (አካዳሚክ) ' + ICONS.external + '</a>' +
          '</div>' +
        '</div>';
    } else {
      feedHtml = '<div class="ai-feed">' +
        AI_STATE.messages.map((m, mi) => {
          if (m.role === 'user') {
            return '<div class="ai-bubble user">' +
              (m.imgPreview ? '<img class="ai-msg-img" src="' + m.imgPreview + '" alt="Question photo">' : '') +
              esc(m.text) +
            '</div>';
          }
          const gptUrl = m.question && m.isAcademic ? buildChatGptStudyUrl(m.question) : '';
          return '<div class="ai-bubble bot">' +
            '<div class="row between" style="margin-bottom:7px"><span class="tag">' + esc(m.mode || 'ዳታ') + '</span></div>' +
            formatBotTextHtml(m.text) +
            '<div class="ai-actions-bar">' +
              '<button class="btn btn-sm" data-acopy="' + mi + '" style="padding:5px 10px;font-size:11.5px">' + ICONS.copy + ' ቅዳ</button>' +
              (m.isAcademic ? '<button class="btn btn-sm" data-afollow="ሌላ የፈተና ምሳሌ ሥራልኝ" style="padding:5px 10px;font-size:11.5px">ሌላ ምሳሌ ሥራ</button>' : '') +
              (gptUrl ? '<a class="btn btn-sm" style="padding:5px 10px;font-size:11.5px" href="' + gptUrl + '" target="_blank" rel="noopener">' + ICONS.sparkles + ' በChatGPT በጥልቀት ' + ICONS.external + '</a>' : '') +
            '</div>' +
            (m.sources?.length
              ? '<div class="ai-src-list">' +
                  '<div class="muted" style="font-size:11px;font-weight:700">ተዛማጅ ምንጮች (ለማንበብ ይንኩ)፦</div>' +
                  m.sources.map((s, si) =>
                    '<button class="ai-src-btn" data-asrc="' + mi + ':' + si + '"><span>' + esc(s.title) + '</span><span class="tag">' + esc(s.category.split('•')[0].trim()) + '</span></button>'
                  ).join('') +
                '</div>'
              : '') +
          '</div>';
        }).join('') +
        (AI_STATE.busy ? '<div class="ai-bubble bot"><div class="muted">በማዘጋጀት ላይ...</div></div>' : '') +
      '</div>';
    }

    const bodyHtml =
      feedHtml +
      '<div class="card mt-12" style="padding:10px 13px">' +
        '<div class="row between">' +
          '<span class="muted" style="font-size:11.5px">ለግል የንስሐ ጉዳይ ወይም ለቱቶሪያል ድጋፍ፦</span>' +
          '<a class="btn btn-sm" href="https://t.me/WKUGG_19_Bot?start=ask" target="_blank" rel="noopener">@WKUGG_19_Bot ' + ICONS.external + '</a>' +
        '</div>' +
      '</div>';

    const previewHtml = AI_STATE.pendingImg
      ? '<div class="ai-img-preview">' +
          '<div class="row" style="gap:8px;min-width:0"><img class="ai-img-thumb" src="' + AI_STATE.pendingImg.dataUrl + '" alt=""><span style="font-size:12px;font-weight:700;color:var(--brand);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(AI_STATE.pendingImg.name) + '</span></div>' +
          '<button class="icon-btn" id="ai-img-rm" style="height:28px;min-width:28px;padding:0">' + ICONS.close + '</button>' +
        '</div>'
      : '';

    const footerHtml =
      '<div class="ai-footer-stack">' +
        previewHtml +
        '<div class="ai-composer">' +
          '<input type="file" id="ai-file" accept="image/*" style="display:none">' +
          '<button class="icon-btn" id="ai-cam" title="የፈተና ፎቶ ላክ" style="height:39px;min-width:39px;padding:0"' + (AI_STATE.busy ? ' disabled' : '') + '>' + ICONS.camera + '</button>' +
          '<input class="input" id="ai-inp" placeholder="' + (AI_STATE.pendingImg ? 'ስለ ፎቶው መመሪያ ጨምር (ወይም ቀጥታ ላክ)...' : 'መንፈሳዊ (ከዳታ) ወይም አካዳሚክ ጥያቄ ጻፍ...') + '" style="flex:1;padding:9px 12px"' + (AI_STATE.busy ? ' disabled' : '') + '>' +
          '<button class="btn btn-primary" id="ai-send"' + (AI_STATE.busy ? ' disabled' : '') + '>' + ICONS.send + ' ላክ</button>' +
        '</div>' +
      '</div>';

    const rightHtml =
      '<div class="row" style="gap:6px">' +
        (AI_STATE.messages.length ? '<button class="icon-btn" id="ai-clear" title="አዲስ ውይይት">' + ICONS.close + '</button>' : '') +
        '<button class="icon-btn" id="ai-cfg" title="የአካዳሚክ AI ሰርቨር">' + ICONS.sparkles + '<span>ሰርቨር</span></button>' +
      '</div>';

    renderSubpageView({
      title: 'የጥናት ረዳት',
      subtitle: 'መንፈሳዊ (ከዳታ ብቻ) • አካዳሚክ AI',
      toolbarHtml: modeBarHtml,
      bodyHtml,
      footerHtml,
      rightHtml
    });

    const bodyScroll = $('#sp-body');
    if (bodyScroll && AI_STATE.messages.length) bodyScroll.scrollTop = bodyScroll.scrollHeight;

    const submitQuestion = async (txt) => {
      const q = String(txt || '').trim();
      const imgObj = AI_STATE.pendingImg;
      if (q.length < 2 && !imgObj) return;
      if (AI_STATE.busy) return;

      const displayQ = q || 'በዚህ ፎቶ ውስጥ ያለውን የትምህርት ጥያቄ ደረጃ በደረጃ ፍታልኝ።';
      AI_STATE.pendingImg = null;
      AI_STATE.messages.push({ role: 'user', text: displayQ, imgPreview: imgObj?.dataUrl || '' });
      AI_STATE.busy = true;
      render();

      const reply = await queryAssistant(q, imgObj);
      AI_STATE.busy = false;
      AI_STATE.messages.push({ role: 'bot', question: displayQ, text: reply.text, sources: reply.sources, mode: reply.mode, isAcademic: reply.isAcademic });
      render();
    };

    const openPhotoPicker = () => $('#ai-file')?.click();
    $('#ai-cam')?.addEventListener('click', openPhotoPicker);
    $('#ai-snap-start')?.addEventListener('click', openPhotoPicker);
    $('#ai-img-rm')?.addEventListener('click', () => { AI_STATE.pendingImg = null; render(); });
    $('#ai-file')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        showToast('ፎቶው በመዘጋጀት ላይ...');
        AI_STATE.pendingImg = await compressImageFile(f);
        render();
      } catch {
        showToast('ፎቶውን ማንበብ አልተቻለም');
      }
    });

    $$('[data-aimode]').forEach(b => b.addEventListener('click', () => { AI_STATE.mode = b.dataset.aimode; render(); }));
    $('#ai-send')?.addEventListener('click', () => submitQuestion($('#ai-inp')?.value));
    $('#ai-inp')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitQuestion($('#ai-inp')?.value); });
    $$('[data-aq]').forEach(btn => btn.addEventListener('click', () => submitQuestion(quickPrompts[Number(btn.dataset.aq)])));
    $$('[data-afollow]').forEach(btn => btn.addEventListener('click', () => submitQuestion(btn.dataset.afollow)));
    $$('[data-acopy]').forEach(btn => btn.addEventListener('click', async () => {
      const msg = AI_STATE.messages[Number(btn.dataset.acopy)];
      if (msg?.text) { try { await navigator.clipboard.writeText(msg.text); showToast('መልሱ ተቀድቷል'); } catch {} }
    }));
    $('#ai-clear')?.addEventListener('click', () => { AI_STATE.messages = []; AI_STATE.pendingImg = null; render(); });
    $('#ai-cfg')?.addEventListener('click', () => openWorkerConfigSheet(render));

    $$('[data-asrc]').forEach(btn => btn.addEventListener('click', () => {
      const [mi, si] = btn.dataset.asrc.split(':').map(Number);
      const src = AI_STATE.messages[mi]?.sources?.[si];
      if (!src) return;
      if (src.kind === 'qna') openQnaSubpage(src.payload, true);
      else if (src.kind === 'article') openArticleSubpage(src.url, src.category, true);
      else if (src.kind === 'theology') openTheologyBookPage(src.file, 0, true);
      else if (src.kind === 'amde') openAmdeSubpage(src.id, true);
      else openAcademicSourceSubpage(src);
    }));
  };

  pushSubpage(render);
  if (initialPrompt) {
    setTimeout(() => {
      const inp = $('#ai-inp');
      if (inp) { inp.value = initialPrompt; $('#ai-send')?.click(); }
    }, 80);
  }
}
