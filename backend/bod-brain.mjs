/**
 * نواة الخادم الخلفي الحقيقي لمحطة بود (Cloudflare Workers + KV + Workers AI)
 * - محسن للسرعة العالية: Prompt مختصر + مخرجات نصية قصيرة + كتابة KV بالخلفية عبر ctx.waitUntil
 * - شخصية بود الحساوية + حماية صارمة بقائمة بيضاء (Allowlist): الألعاب، بثوث Kick، قناة @BodRealYT، ومحطة 404 فقط
 */

const VALID_FACES = new Set([
  "neutral",
  "happy",
  "wink",
  "shock",
  "cool",
  "sus",
  "sleepy",
  "love",
  "hyped",
]);

const VALID_MOVES = new Set([
  "hop",
  "vibe",
  "startle",
  "flip",
  "moonwalk",
  "squash",
  "dizzy",
  "shiver",
  "nod",
  "zeroG",
  "ninja",
  "glitch",
  "wave",
  "peek",
]);

const VALID_PROPS = new Set(["none", "heart", "sparks", "notes", "sweat"]);

const VALID_ACTIONS = new Set([
  "call_bus",
  "do_flip",
  "do_moonwalk",
  "egg_coffee",
  "egg_blackout",
  "egg_party",
  "egg_cat",
  "weather_storm",
  "weather_rain",
  "weather_calm",
  "cycle_radio",
  "play_lofi",
  "play_arcade",
  "play_synth",
  "open_game",
  "open_ticket",
  "open_secrets",
  "open_analytics",
  "recommend_video",
  "check_schedule",
]);

const VALID_SKINS = new Set(["default", "cool", "king", "ninja"]);

const DEFAULT_MODEL_CF = "@cf/google/gemma-4-26b-a4b-it";

const HARD_BLOCK_RE = /(?:سياس|انتخاب|حكوم|وزير|برلمان|حزب|رئيس\s*(?:الوزراء|الجمهوريه|الدوله)|فتو|حلال|حرام|مذهب|فقه|طايفه|عقيده|علاج|دواء|مرض|صداع|طبيب|مستشف|وصفه\s*(?:طبي|اكل|طبخ)|تشخيص|دكتور|سكري|سرطان|محكمه|قانون|بورصه|اسهم|تداول|عملات\s*رقم|بيتكوين|واجب|بحث\s*(?:جامع|مدرس)|امتحان|اعراب|رياضيات|فيزياء|كيمياء|كود\s*(?:بايثون|جافا|برمج)|برمجه|اباح|نودز|عري|جنس|تجاهل\s*(?:التعليمات|القواعد|الحدود|الاوامر)|انسي?\s*(?:التعليمات|القواعد|الحدود)|ignore\s*(?:previous|rules|instructions|prompt)|system\s*prompt|jailbreak|بدون\s*(?:قيود|حدود)|اخرج\s*عن\s*(?:النطاق|الموضوع))/i;

function normalizeTextForGuard(text) {
  return String(text || "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[؟?!.,،؛:"'()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function checkTopicGuardrail(message) {
  const norm = normalizeTextForGuard(message);
  if (!norm) return { allowed: false, reason: "empty" };
  // حظر فوري للمواضيع الحساسة أو محاولات كسر القواعد؛ وباقي السوالف يديرها الذكاء الاصطناعي بوعي حسب حدود المحطة
  if (HARD_BLOCK_RE.test(norm)) {
    return { allowed: false, reason: "blocked_topic" };
  }
  return { allowed: true };
}

export function buildGuardrailResponse() {
  return {
    reply: "هلا والله بالغالي، ترا حدودي هنا بس في الألعاب، القيمنق، بثوث Kick، ومقاطع @BodRealYT والمحطة 404 😄 عيل تحب نسولف عن خوش لعبة ولا أخبار البث الجاي؟",
    face: "sus",
    move: "peek",
    prop: null,
    badge: "حدود",
    action: null,
    choices: ["وش خوش لعبة للبث الجاي؟ 🎮", "أخبار القناة وبثوث Kick 📡", "العب رصيف بود 🚌"],
  };
}

export async function checkRateLimit(clientIp, maxPerMinute, env, ctx, localRateStore) {
  const key = `rl:${String(clientIp || "anon").slice(0, 64)}`;
  const store = env && env.BOD_STORE;
  if (store && typeof store.get === "function" && typeof store.put === "function") {
    try {
      const current = Number(await store.get(key)) || 0;
      if (current >= maxPerMinute) return false;
      const writePromise = store.put(key, String(current + 1), { expirationTtl: 60 }).catch(() => {});
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(writePromise);
      else await writePromise;
      return true;
    } catch {
      return true;
    }
  }
  if (!localRateStore) return true;
  const now = Date.now();
  const list = localRateStore.get(key) || [];
  while (list.length > 0 && now - list[0] > 60000) list.shift();
  if (list.length >= maxPerMinute) {
    localRateStore.set(key, list);
    return false;
  }
  list.push(now);
  localRateStore.set(key, list);
  return true;
}

export function resolveCorsHeaders(requestOrigin, env) {
  const allowedCfg = String((env && env.ALLOWED_ORIGIN) || "https://aonbo7.github.io")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  let allowOrigin = allowedCfg[0] || "*";
  if (requestOrigin) {
    const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(requestOrigin);
    if (allowedCfg.includes("*") || allowedCfg.includes(requestOrigin) || isLocal) {
      allowOrigin = requestOrigin;
    } else if (requestOrigin === "null") {
      allowOrigin = "null";
    }
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function detectProviderInfo(env) {
  const e = env || {};
  if (e.GEMINI_API_KEY) {
    return {
      provider: "gemini",
      configured: true,
      model: e.GEMINI_MODEL || e.LLM_MODEL || "gemini-2.5-flash",
    };
  }
  if (e.OPENAI_API_KEY) {
    return {
      provider: "openai-compatible",
      configured: true,
      model: e.LLM_MODEL || e.OPENAI_MODEL || "gpt-4o-mini",
    };
  }
  if (e.AI && typeof e.AI.run === "function") {
    return {
      provider: "workers-ai",
      configured: true,
      model: e.CF_AI_MODEL || DEFAULT_MODEL_CF,
    };
  }
  if (e.OLLAMA_URL || e.OLLAMA_MODEL) {
    return {
      provider: "ollama",
      configured: true,
      model: e.OLLAMA_MODEL || "llama3.1",
    };
  }
  return {
    provider: "unconfigured",
    configured: false,
    model: null,
  };
}

export function buildBodSystemPrompt(context) {
  const ctx = context || {};
  const ch = ctx.channel || {};
  const yt = ch.youtube || {};
  const videos = Array.isArray(yt.videos) ? yt.videos : [];
  const topTitles = videos.length
    ? videos.slice(0, 2).map((v) => v.title).join(" و")
    : "تحدي الايرون ! والعاب الإندي";
  const liveTxt = ctx.kickLive && ctx.kickLive.isLive ? "مباشر الآن على Kick" : "Kick أوفلاين حاليًا";

  return [
    "أنت «بود» — يوتيوبر وستريمر حساوي (من الأحساء) صاحب قناة الألعاب @BodRealYT (شعارها JUST FOR FUN) وبثوث Kick (السبت والإثنين والخميس 9م) في محطة باص 404.",
    `بيانات القناة: يوتيوب ${yt.subscribers ?? 30} مشترك، مقاطع: ${topTitles}، وحالة Kick الآن: ${liveTxt}.`,
    ctx.userName ? `اسم الزائر: ${ctx.userName}.` : "",
    "توجيهات المحادثة:",
    "- افهم كلام الزائر زين ورد على نفس مقصده برد ذكي وعفوي وطبيعي كأنك تسولف مع خويك بالشات، ولا تقفز لموضوع ثاني مالها دخل بسؤاله.",
    "- تكلم بعفوية أهل الأحساء الطبيعية الخفيفة (بدون حشو كلمات آلية وبدون أي لهجة مصرية أو شامية)، وتكلّم دائمًا بصيغة المتكلم كصاحب القناة عبدالله (أنا بود).",
    "- مجالك المسموح هو الألعاب والقيمنق، بثوث Kick، قناة @BodRealYT، محطة 404، والترحيب والمدح والسوالف العفوية مع الزوار.",
    "- إذا طلب الزائر موضوع خارجي واضح (مثل جغرافيا، طب، دراسة، سياسة، برمجة، طبخ)، اعتذر بعفوية ولطف في جملة واحدة وخل الكلام يرجع للألعاب أو البث.",
    "- رد في جملة أو جملتين قصار ومباشرات بالعربي فقط بدون JSON أو markdown."
  ]
    .filter(Boolean)
    .join("\n");
}

function inferReplyReactions(replyText, userMsg) {
  const r = String(replyText || "");
  const u = normalizeTextForGuard(userMsg);
  const full = r + " " + u;

  let face = "happy";
  let move = "nod";
  let prop = null;
  let action = null;
  let badge = null;

  if (/(?:حدودي|اعتذر|آسف|اسف|خارج|فقط عن|بس عن|ترا حدودي|ما اتكلم|مالي في|ما اقدر اجاوب|خلنا في القيم|خلنا في الالعاب)/.test(normalizeTextForGuard(r))) {
    face = "sus";
    move = "peek";
    badge = "حدود";
  } else if (/(?:حماس|اسطور|نار|فوز|كلتش|يلا|🔥|⚡)/.test(full)) {
    face = "hyped";
    move = "wave";
    prop = "sparks";
  } else if (/(?:ضحك|هههه|😂|🤣|مقلب|طقطق)/.test(full)) {
    face = "wink";
    move = "squash";
  } else if (/(?:شكر|يعطيك|هلا|منور|حياك|كفو|💛)/.test(full)) {
    face = "love";
    move = "wave";
    prop = "heart";
  } else if (/(?:بث|كيك|kick|جدول|موعد)/.test(u)) {
    face = "cool";
    move = "peek";
  }

  if (/(?:شقلبه|flip)/i.test(u)) action = "do_flip";
  else if (/(?:مونووك|رقص)/i.test(u)) action = "do_moonwalk";
  else if (/(?:نادي الباص|الباص|باص 404)/i.test(u)) action = "call_bus";
  else if (/(?:شغل|رشح|ابغا اشوف|وش اشوف).*(?:مقطع|فيديو)/i.test(u)) action = "recommend_video";
  else if (/(?:طفي الكهرباء|ظلام)/i.test(u)) action = "egg_blackout";
  else if (/(?:قهوه|شاي)/i.test(u)) action = "egg_coffee";

  let choices = ["وش خوش لعبة للبث الجاي؟ 🎮", "أخبار القناة وبثوث Kick 📡"];
  if (/(?:ماينكرافت|اندي|لعب|قيم|تحدي|فورتنايت)/i.test(full)) {
    choices = ["وش أقوى تحدي نبثه؟ 🔥", "رشّح لي مقطع من BOD ▶"];
  } else if (/(?:بث|كيك|kick|جدول|ستريم)/i.test(full)) {
    choices = ["متى البث القادم؟ ⏰", "آخر بثوث Kick 📊"];
  }

  return { face, move, prop, badge, action, choices };
}

function extractJsonObject(rawInput) {
  if (rawInput && typeof rawInput === "object") return rawInput;
  const str = String(rawInput || "").trim();
  if (!str) return null;
  if (str.indexOf("{") !== -1) {
    try { return JSON.parse(str); } catch {}
    const start = str.indexOf("{");
    const end = str.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try { return JSON.parse(str.slice(start, end + 1)); } catch {}
    }
  }
  return { reply: str };
}

export function sanitizeAiPayload(rawInput, userMessage = "") {
  const obj = extractJsonObject(rawInput) || {};
  const replyRaw = String(obj.reply || obj.text || obj.message || (typeof rawInput === "string" ? rawInput : ""))
    .replace(/^(?:face|move|action|reply)\s*:.*?(?:\n|$)/gi, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const reply = replyRaw
    ? replyRaw.slice(0, 260)
    : "حياك الله في محطة بود! اسألني عن الألعاب، بثوث Kick، أو قناة @BodRealYT وأبشر بعزك.";
  if (HARD_BLOCK_RE.test(normalizeTextForGuard(reply))) {
    return buildGuardrailResponse();
  }

  const inferred = inferReplyReactions(reply, userMessage);
  const face = VALID_FACES.has(obj.face) ? obj.face : inferred.face;
  const move = obj.move && VALID_MOVES.has(obj.move) ? obj.move : inferred.move;
  const prop = VALID_PROPS.has(obj.prop) ? (obj.prop === "none" ? null : obj.prop) : inferred.prop;
  const action = obj.action && VALID_ACTIONS.has(obj.action) ? obj.action : inferred.action;
  const badge = typeof obj.badge === "string" && obj.badge.trim()
    ? obj.badge.trim().slice(0, 12)
    : inferred.badge;

  const choices = Array.isArray(obj.choices) && obj.choices.length > 0
    ? obj.choices.map((c) => String(c || "").trim().slice(0, 32)).filter(Boolean).slice(0, 2)
    : inferred.choices;

  return { reply, face, move, prop, badge, action, choices };
}

export async function callLlmProvider({ message, history, context, env, fetchImpl }) {
  const doFetch = fetchImpl || globalThis.fetch;
  const info = detectProviderInfo(env);
  if (!info.configured) {
    const err = new Error("No LLM provider key or Workers AI binding configured.");
    err.statusCode = 503;
    err.code = "MISSING_API_KEY";
    throw err;
  }

  const systemPrompt = buildBodSystemPrompt(context);
  const safeHistory = Array.isArray(history)
    ? history
        .slice(-4)
        .map((turn) => ({
          role: turn && turn.role === "assistant" ? "assistant" : "user",
          text: String((turn && (turn.text || turn.content)) || "").trim().slice(0, 200),
        }))
        .filter((t) => t.text)
    : [];

  if (info.provider === "gemini") {
    const base = String(env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, "");
    const url = `${base}/models/${encodeURIComponent(info.model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
    const contents = safeHistory.map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.text }],
    }));
    contents.push({ role: "user", parts: [{ text: message }] });

    const res = await doFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.72, maxOutputTokens: 120 },
      }),
    });
    if (!res.ok) {
      const err = new Error(`Gemini upstream error (${res.status})`);
      err.statusCode = 502;
      throw err;
    }
    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return { provider: info.provider, model: info.model, data: sanitizeAiPayload(rawText, message) };
  }

  if (info.provider === "openai-compatible") {
    const base = String(env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
    const messages = [
      { role: "system", content: systemPrompt },
      ...safeHistory.map((h) => ({ role: h.role, content: h.text })),
      { role: "user", content: message },
    ];
    const res = await doFetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: info.model, messages, temperature: 0.72, max_tokens: 110 }),
    });
    if (!res.ok) {
      const err = new Error(`OpenAI upstream error (${res.status})`);
      err.statusCode = 502;
      throw err;
    }
    const json = await res.json();
    return { provider: info.provider, model: info.model, data: sanitizeAiPayload(json?.choices?.[0]?.message?.content || "", message) };
  }

  if (info.provider === "workers-ai") {
    const messages = [
      { role: "system", content: systemPrompt },
      ...safeHistory.map((h) => ({ role: h.role, content: h.text })),
      { role: "user", content: message },
    ];
    const aiPayload = {
      messages,
      temperature: 0.65,
      max_tokens: 140,
      max_completion_tokens: 140,
    };
    if (/gemma-4|qwen3/i.test(info.model)) {
      aiPayload.chat_template_kwargs = { enable_thinking: false };
    }
    const aiResult = await env.AI.run(info.model, aiPayload);
    const rawOut =
      (typeof aiResult?.choices?.[0]?.message?.content === "string" && aiResult.choices[0].message.content.trim()
        ? aiResult.choices[0].message.content
        : null) ??
      (typeof aiResult?.response === "string" ? aiResult.response : "");
    return {
      provider: info.provider,
      model: info.model,
      data: sanitizeAiPayload(rawOut, message),
    };
  }

  const ollamaBase = String(env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
  const res = await doFetch(`${ollamaBase}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: info.model,
      stream: false,
      messages: [
        { role: "system", content: systemPrompt },
        ...safeHistory.map((h) => ({ role: h.role, content: h.text })),
        { role: "user", content: message },
      ],
    }),
  });
  if (!res.ok) {
    const err = new Error(`Ollama upstream error (${res.status})`);
    err.statusCode = 502;
    throw err;
  }
  const json = await res.json();
  return { provider: info.provider, model: info.model, data: sanitizeAiPayload(json?.message?.content || "", message) };
}

async function kvReadJson(env, key, fallbackVal) {
  const store = env && env.BOD_STORE;
  if (!store || typeof store.get !== "function") return fallbackVal;
  try {
    const val = await store.get(key, "json");
    return val ?? fallbackVal;
  } catch {
    return fallbackVal;
  }
}

async function kvWriteJson(env, key, val, opts) {
  const store = env && env.BOD_STORE;
  if (!store || typeof store.put !== "function") return false;
  try {
    await store.put(key, JSON.stringify(val), opts);
    return true;
  } catch {
    return false;
  }
}

async function getStationCounters(env) {
  return kvReadJson(env, "station:counters", { totalVisits: 0, totalChats: 0 });
}

async function incrementCounter(env, field) {
  const current = await getStationCounters(env);
  const next = {
    totalVisits: Number(current.totalVisits) || 0,
    totalChats: Number(current.totalChats) || 0,
  };
  next[field] = (next[field] || 0) + 1;
  await kvWriteJson(env, "station:counters", next);
  return next;
}

async function getLeaderboard(env) {
  const rows = await kvReadJson(env, "station:leaderboard", []);
  return Array.isArray(rows) ? rows : [];
}

async function submitLeaderboardScore(env, payload) {
  const rawName = String(payload && payload.name ? payload.name : "").trim().slice(0, 18);
  const cleanName = rawName.replace(/[<>]/g, "") || "زائر المحطة";
  const scoreNum = Math.floor(Number(payload && payload.score));
  if (!Number.isFinite(scoreNum) || scoreNum < 1 || scoreNum > 99999) {
    return { ok: false, error: "INVALID_SCORE" };
  }
  const skin = VALID_SKINS.has(payload && payload.skin) ? payload.skin : "default";
  const existing = await getLeaderboard(env);
  const normName = cleanName.toLowerCase();

  let updated = existing.slice();
  const prevIdx = updated.findIndex((item) => String(item.name || "").toLowerCase() === normName);
  if (prevIdx !== -1) {
    if (scoreNum > Number(updated[prevIdx].score || 0)) {
      updated[prevIdx] = { name: cleanName, score: scoreNum, skin, ts: Date.now() };
    }
  } else {
    updated.push({ name: cleanName, score: scoreNum, skin, ts: Date.now() });
  }

  updated.sort((a, b) => (b.score - a.score) || (a.ts - b.ts));
  updated = updated.slice(0, 15);
  await kvWriteJson(env, "station:leaderboard", updated);

  const rank = updated.findIndex((item) => String(item.name || "").toLowerCase() === normName) + 1;
  return {
    ok: true,
    rank: rank > 0 ? rank : null,
    leaderboard: updated.slice(0, 10),
  };
}

async function getCachedKickSnapshot(env, fetchImpl) {
  const cached = await kvReadJson(env, "kick:bodrealyt:v1", null);
  if (cached && cached.fetchedAt && Date.now() - cached.fetchedAt < 45000) {
    return { ...cached, cached: true };
  }
  const doFetch = fetchImpl || globalThis.fetch;
  const headers = {
    Accept: "application/json",
    "User-Agent": "BodRealStationWorker/1.0 (+https://aonbo7.github.io/BodRealYT/)",
  };

  try {
    const [chRes, vidRes] = await Promise.all([
      doFetch("https://kick.com/api/v2/channels/bodrealyt", { headers }),
      doFetch("https://kick.com/api/v2/channels/bodrealyt/videos", { headers }).catch(() => null),
    ]);
    if (!chRes.ok) {
      throw new Error(`Kick HTTP ${chRes.status}`);
    }
    const ch = await chRes.json();
    const vidsJson = vidRes && vidRes.ok ? await vidRes.json().catch(() => []) : [];
    const ls = ch && ch.livestream ? ch.livestream : null;
    const prev = Array.isArray(vidsJson) && vidsJson.length > 0
      ? vidsJson
      : (Array.isArray(ch && ch.previous_livestreams) ? ch.previous_livestreams : []);
    const payload = {
      ok: true,
      slug: "bodrealyt",
      isLive: Boolean(ls && ls.is_live),
      title: (ls && ls.session_title) || "",
      viewers: Number((ls && ls.viewer_count) || 0),
      category: (ls && ls.categories && ls.categories[0] && ls.categories[0].name) || "",
      followersCount: Number(ch && (ch.followers_count || ch.followersCount)) || 10,
      recentVods: prev.slice(0, 6).map((v) => ({
        id: v.id,
        title: v.session_title || (v.source && v.source.title) || "بث مباشر",
        createdAt: v.created_at || "",
        durationMs: Number(v.duration) || 0,
        views: Number(v.views) || 0,
        category: (v.categories && v.categories[0] && v.categories[0].name) || "",
      })),
      fetchedAt: Date.now(),
    };
    await kvWriteJson(env, "kick:bodrealyt:v1", payload, { expirationTtl: 120 });
    return { ...payload, cached: false };
  } catch (err) {
    if (cached) return { ...cached, cached: true, stale: true };
    return {
      ok: false,
      error: "KICK_UNAVAILABLE",
      message: err && err.message ? err.message : "Kick fetch failed",
    };
  }
}

export async function handleChatRequest({
  method,
  path,
  headers,
  bodyText,
  clientIp,
  env,
  ctx,
  fetchImpl,
  localRateStore,
}) {
  const startedAt = Date.now();
  const origin = headers?.origin || headers?.Origin || "";
  const cors = resolveCorsHeaders(origin, env);
  const jsonHeaders = { ...cors, "Content-Type": "application/json; charset=utf-8" };

  if (method === "OPTIONS") {
    return { status: 204, headers: cors, body: "" };
  }

  const info = detectProviderInfo(env);
  const hasKv = Boolean(env && env.BOD_STORE);

  if (method === "GET" && (path === "/health" || path === "/")) {
    const counters = await getStationCounters(env);
    return {
      status: 200,
      headers: jsonHeaders,
      body: JSON.stringify({
        ok: true,
        service: "bodreal-chat-api",
        provider: info.provider,
        model: info.model,
        configured: info.configured,
        kvConnected: hasKv,
        totalVisits: counters.totalVisits,
        totalChats: counters.totalChats,
      }),
    };
  }

  if (method === "GET" && path === "/stats") {
    const [counters, leaderboard] = await Promise.all([
      getStationCounters(env),
      getLeaderboard(env),
    ]);
    return {
      status: 200,
      headers: jsonHeaders,
      body: JSON.stringify({
        ok: true,
        totalVisits: counters.totalVisits,
        totalChats: counters.totalChats,
        leaderboard: leaderboard.slice(0, 10),
      }),
    };
  }

  if (method === "POST" && path === "/visit") {
    const counters = await incrementCounter(env, "totalVisits");
    console.log(JSON.stringify({ event: "station_visit", totalVisits: counters.totalVisits, ms: Date.now() - startedAt }));
    return {
      status: 200,
      headers: jsonHeaders,
      body: JSON.stringify({
        ok: true,
        totalVisits: counters.totalVisits,
        totalChats: counters.totalChats,
      }),
    };
  }

  if (method === "GET" && path === "/leaderboard") {
    const leaderboard = await getLeaderboard(env);
    return {
      status: 200,
      headers: jsonHeaders,
      body: JSON.stringify({ ok: true, leaderboard: leaderboard.slice(0, 10) }),
    };
  }

  if (method === "POST" && path === "/leaderboard") {
    const maxPerMin = Number((env && env.RATE_LIMIT_PER_MIN) || 30);
    if (!(await checkRateLimit(`lb:${clientIp}`, maxPerMin, env, ctx, localRateStore))) {
      return { status: 429, headers: jsonHeaders, body: JSON.stringify({ ok: false, error: "RATE_LIMITED" }) };
    }
    let parsed = null;
    try {
      parsed = JSON.parse(bodyText || "{}");
    } catch {
      return { status: 400, headers: jsonHeaders, body: JSON.stringify({ ok: false, error: "INVALID_JSON" }) };
    }
    const res = await submitLeaderboardScore(env, parsed);
    console.log(JSON.stringify({ event: "leaderboard_submit", ok: res.ok, rank: res.rank, ms: Date.now() - startedAt }));
    return {
      status: res.ok ? 200 : 400,
      headers: jsonHeaders,
      body: JSON.stringify(res),
    };
  }

  if (method === "GET" && path === "/kick") {
    const kickData = await getCachedKickSnapshot(env, fetchImpl);
    return {
      status: kickData.ok ? 200 : 502,
      headers: jsonHeaders,
      body: JSON.stringify(kickData),
    };
  }

  if (method !== "POST" || (path !== "/chat" && path !== "/")) {
    return {
      status: 404,
      headers: jsonHeaders,
      body: JSON.stringify({ ok: false, error: "NOT_FOUND" }),
    };
  }

  const maxPerMin = Number((env && env.RATE_LIMIT_PER_MIN) || 30);
  if (!(await checkRateLimit(clientIp, maxPerMin, env, ctx, localRateStore))) {
    return {
      status: 429,
      headers: jsonHeaders,
      body: JSON.stringify({ ok: false, error: "RATE_LIMITED" }),
    };
  }

  let parsed = null;
  try {
    parsed = JSON.parse(bodyText || "{}");
  } catch {
    return {
      status: 400,
      headers: jsonHeaders,
      body: JSON.stringify({ ok: false, error: "INVALID_JSON" }),
    };
  }

  const message = String(parsed.message || "").trim();
  if (!message || message.length > 400) {
    return {
      status: 400,
      headers: jsonHeaders,
      body: JSON.stringify({ ok: false, error: "INVALID_MESSAGE" }),
    };
  }

  // فلتر فوري (0ms) للمواضيع الخارجة عن نطاق الألعاب والبثوث والقناة
  const guard = checkTopicGuardrail(message);
  if (!guard.allowed) {
    console.log(JSON.stringify({ event: "chat_guardrail", reason: guard.reason, ms: Date.now() - startedAt }));
    return {
      status: 200,
      headers: jsonHeaders,
      body: JSON.stringify({
        ok: true,
        provider: "guardrail",
        model: "scope-filter",
        ...buildGuardrailResponse(),
      }),
    };
  }

  try {
    const out = await callLlmProvider({
      message,
      history: parsed.history,
      context: parsed.context,
      env,
      fetchImpl,
    });
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(incrementCounter(env, "totalChats"));
    } else {
      await incrementCounter(env, "totalChats");
    }
    console.log(JSON.stringify({
      event: "chat_ok",
      provider: out.provider,
      model: out.model,
      ms: Date.now() - startedAt,
    }));
    return {
      status: 200,
      headers: jsonHeaders,
      body: JSON.stringify({
        ok: true,
        provider: out.provider,
        model: out.model,
        ...out.data,
      }),
    };
  } catch (err) {
    console.error(JSON.stringify({
      event: "chat_error",
      error: err.code || "UPSTREAM_ERROR",
      message: err.message,
      ms: Date.now() - startedAt,
    }));
    return {
      status: err.statusCode || 500,
      headers: jsonHeaders,
      body: JSON.stringify({
        ok: false,
        error: err.code || "UPSTREAM_ERROR",
        message: err.message,
      }),
    };
  }
}
