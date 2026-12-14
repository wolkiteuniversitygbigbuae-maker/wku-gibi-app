const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen'
];

const FAITH_PROMPT = [
  'አንተ የወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተክርስቲያን የጥናት ረዳት ነህ።',
  'መመሪያዎች፦',
  '1. ያለ ረዥም ሰላምታ ቀጥታ ወደ መልሱ ግባ።',
  '2. መልስህን ከቀረቡት የተረጋገጡ የቤተክርስቲያን ምንጮች (Vault Context) ላይ ብቻ ተመሥርተህ በንጹሕ አማርኛ ስጥ።',
  '3. ከምንጮቹ ውጭ ያልተረጋገጠ ትርጓሜ ወይም ጥቅስ በራስህ አትፍጠር።',
  '4. ጉዳዩ የግል ንስሐ ወይም በካዝናው ያልተካተተ ጥልቅ ጥያቄ ከሆነ ወደ ንስሐ አባት እና ወደ @WKUGG_19_Bot ምራው።'
].join('\n');

const ACADEMIC_PROMPT = [
  'አንተ የወልቂጤ ዩኒቨርሲቲ (WKU) ተማሪዎች ባለሙያ የአካዳሚክ ቱተር ነህ።',
  'መመሪያዎች፦',
  '1. "ሰላም ውድ ተማሪ..." የሚል ረዥም መግቢያ አትጻፍ፤ ቀጥታ ወደ መልሱ እና ወደ አሠራሩ ግባ።',
  '2. በግልጽ አማርኛ (ሳይንሳዊ ቃላትንና ቀመሮችን በእንግሊዝኛ እየጠቀስክ) ደረጃ በደረጃ አስረዳ።',
  '3. ተማሪው ፎቶ ከላከ በፎቶው ውስጥ ያለውን ጥያቄ (Physics/Math/Logic/Code/Quiz) በትክክል አንብበህ እርምጃ በእርምጃ ፍታው።',
  '4. ለቀመሮች ጥሬ LaTeX ($ ወይም \\frac) አትጠቀም፤ ቀጥታ የሚነበብ Unicode ቀመር ጻፍ (ለምሳሌ፦ v = v₀ + at፣ Δx = v₀t + ½at²፣ F = m × a)።',
  '5. መጨረሻ ላይ 1 አጭር ራስን መፈተኛ ጥያቄ (Quick Check) ወይም ቀጣይ ምን እንደሚጠይቅ ጠቁመው።'
].join('\n');

function jsonRes(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS }
  });
}

async function askGeminiCascade(apiKey, sysPrompt, contents) {
  for (const model of GEMINI_MODELS) {
    try {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: sysPrompt }] },
          contents,
          generationConfig: { temperature: 0.3, maxOutputTokens: 2400 }
        })
      });
      if (!res.ok) continue;
      const data = await res.json();
      const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      if (txt) return { answer: txt, model };
    } catch (_) {}
  }
  return null;
}

async function askWorkersAI(aiBinding, sysPrompt, prompt) {
  const out = await aiBinding.run('@cf/meta/llama-3.1-8b-instruct', {
    messages: [
      { role: 'system', content: sysPrompt },
      { role: 'user', content: prompt }
    ],
    temperature: 0.3,
    max_tokens: 900
  });
  return String(out?.response || '').trim();
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    const url = new URL(request.url);
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return jsonRes({
        ok: true,
        service: 'WKU Gibi Gubae Pro AI Tutor (Vision + Memory + Vault)',
        engine: env.GEMINI_API_KEY ? 'gemini-3.5-flash-lite (vision+memory)' : (env.AI ? 'cloudflare-workers-ai' : 'unconfigured')
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/ask') {
      try {
        const body = await request.json();
        const question = String(body?.question || '').trim().slice(0, 900);
        const mode = body?.mode === 'academic' ? 'academic' : 'faith';
        const sources = Array.isArray(body?.sources) ? body.sources.slice(0, 4) : [];
        const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];
        const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.slice(0, 900000) : '';
        const imageMime = typeof body?.imageMime === 'string' ? body.imageMime : 'image/jpeg';

        if (question.length < 2 && !imageBase64) return jsonRes({ error: 'ጥያቄ ወይም ፎቶ አስገባ።' }, 400);

        const sysPrompt = mode === 'academic' ? ACADEMIC_PROMPT : FAITH_PROMPT;
        const contextBlock = sources.length
          ? '\n\n[የተዛመዱ የካዝና ማጣቀሻዎች]፦\n' + sources.map((s, i) => '(' + (i + 1) + ') ' + s.title + ':\n' + String(s.snippet || '').slice(0, 1000)).join('\n\n')
          : '';

        const finalUserText = (question || 'በዚህ ፎቶ ውስጥ ያለውን የትምህርት ጥያቄ ደረጃ በደረጃ በአማርኛ ፍታልኝ።') + contextBlock;

        const contents = [];
        for (const h of history) {
          if (!h?.text) continue;
          contents.push({
            role: h.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(h.text).slice(0, 1000) }]
          });
        }
        const curParts = [{ text: finalUserText }];
        if (imageBase64) {
          curParts.push({ inline_data: { mime_type: imageMime, data: imageBase64 } });
        }
        contents.push({ role: 'user', parts: curParts });

        let answer = '';
        let engine = 'none';
        let model = '';

        if (env.GEMINI_API_KEY) {
          const hit = await askGeminiCascade(env.GEMINI_API_KEY, sysPrompt, contents);
          if (hit) { answer = hit.answer; model = hit.model; engine = 'gemini'; }
        }

        if (!answer && env.AI && !imageBase64) {
          answer = await askWorkersAI(env.AI, sysPrompt, finalUserText);
          model = 'llama-3.1-8b';
          engine = 'workers-ai';
        }

        if (!answer) return jsonRes({ error: 'AI engine unavailable' }, 503);
        return jsonRes({ ok: true, mode, engine, model, answer });
      } catch (err) {
        return jsonRes({ ok: false, error: err.message || 'Worker error' }, 500);
      }
    }

    return jsonRes({ error: 'Not found' }, 404);
  }
};
