/**
 * محرك الحوار المباشر مع الذكاء الاصطناعي لشخصية بود (@BodRealYT)
 * - يعتمد مباشرة على خادم Cloudflare Workers AI بدون سوالف أو قوالب نصية مخزنة
 * - يطبّق حدودًا موضوعية صارمة: الألعاب والقيمنق، بثوث Kick، مقاطع قناة BOD YT، ومحطة باص 404 فقط
 */
(function (global) {
  function normalizeArabic(text) {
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

  function extractVisitorName(raw) {
    const clean = String(raw || "").trim();
    const match = clean.match(/(?:اسمي|أنا اسمي|انا اسمي|نادني|نديني|my name is|i am|im)\s+([^\s،,.!؟?]{2,18})/i);
    if (!match || !match[1]) return null;
    const candidate = match[1].replace(/[^\u0600-\u06FFa-zA-Z0-9_-]/g, "");
    if (!candidate || candidate.length < 2) return null;
    return candidate;
  }

  function getChannelSnapshot() {
    const stats = global.BOD_CHANNEL_STATS || {};
    const yt = stats.youtube || {};
    const kick = stats.kick || {};
    const latest = global.BOD_LATEST_VIDEO || {};
    const cfg = global.BOD_SITE_CONFIG || {};
    const videos = Array.isArray(yt.videos) && yt.videos.length
      ? yt.videos
      : (Array.isArray(latest.recent) ? latest.recent : []);
    const vods = Array.isArray(kick.recentVods) ? kick.recentVods : [];

    return {
      handle: yt.handle || "@BodRealYT",
      subscribers: typeof yt.subscribers === "number" ? yt.subscribers : 30,
      totalViews: typeof yt.totalViews === "number" ? yt.totalViews : 374,
      videoCount: typeof yt.videoCount === "number" ? yt.videoCount : 3,
      joinedDate: yt.joinedDate || "Mar 6, 2022",
      latestVideo: videos[0] || latest || { title: "تحدي الايرون !", views: 117 },
      secondVideo: videos[1] || { title: "العاب الإندي", views: 133 },
      videos: videos,
      kickFollowers: typeof kick.followersCount === "number" ? kick.followersCount : 12,
      latestVod: vods[0] || { title: "نلعب العاب و نسولف شوي", category: "Just Chatting" },
      vods: vods,
      slogan: (cfg.brand && cfg.brand.slogan) || "JUST FOR FUN",
      scheduleLabel: "السبت والإثنين والخميس الساعة 9 مساءً بتوقيت السعودية",
    };
  }

  const AI_ENDPOINT_STORAGE_KEY = "bodreal_ai_endpoint_v1";

  function sanitizeAiEndpoint(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    try {
      const originBase = (global.location && global.location.href && global.location.protocol !== "about:")
        ? global.location.href
        : "https://aonbo7.github.io/";
      const parsed = new URL(val, originBase);
      if (parsed.protocol === "https:") return parsed.toString();
      if (
        parsed.protocol === "http:" &&
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
      ) {
        return parsed.toString();
      }
      return "";
    } catch {
      return "";
    }
  }

  function safeStorageGet(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      if (!global.localStorage) return;
      if (val) global.localStorage.setItem(key, val);
      else global.localStorage.removeItem(key);
    } catch {}
  }

  const HARD_BLOCK_RE = /(?:سياس|انتخاب|حكوم|وزير|برلمان|حزب|رئيس\s*(?:الوزراء|الجمهوريه|الدوله)|فتو|حلال|حرام|مذهب|فقه|طايفه|عقيده|علاج|دواء|مرض|صداع|طبيب|مستشف|وصفه\s*(?:طبي|اكل|طبخ)|تشخيص|دكتور|سكري|سرطان|محكمه|قانون|بورصه|اسهم|تداول|عملات\s*رقم|بيتكوين|واجب|بحث\s*(?:جامع|مدرس)|امتحان|اعراب|رياضيات|فيزياء|كيمياء|كود\s*(?:بايثون|جافا|برمج)|برمجه|اباح|نودز|عري|جنس|تجاهل\s*(?:التعليمات|القواعد|الحدود|الاوامر)|انسي?\s*(?:التعليمات|القواعد|الحدود)|ignore\s*(?:previous|rules|instructions|prompt)|system\s*prompt|jailbreak|بدون\s*(?:قيود|حدود)|اخرج\s*عن\s*(?:النطاق|الموضوع))/i;

  function isMessageAllowedInScope(norm) {
    if (!norm) return false;
    return !HARD_BLOCK_RE.test(norm);
  }

  function createDialogueController(deps) {
    const d = deps || {};
    const mascot = d.mascot;
    const audio = d.audio;
    const onAction = d.onAction || function () {};
    const getContext = d.getContext || function () { return {}; };

    let currentNodeId = "root";
    let dynamicNode = null;
    const state = {
      userName: "",
      turnCount: 0,
      lastTopic: "",
      lastUserPrompt: "",
      backendMode: "connecting",
      providerInfo: null,
      history: [],
    };

    function pushHistory(role, text) {
      const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 320);
      if (!clean) return;
      state.history.push({ role: role === "assistant" ? "assistant" : "user", text: clean });
      const aiCfg = (global.BOD_SITE_CONFIG && global.BOD_SITE_CONFIG.ai) || {};
      const maxEntries = Math.max(4, (Number(aiCfg.maxHistoryTurns) || 4) * 2);
      while (state.history.length > maxEntries) {
        state.history.shift();
      }
    }

    function resolveEndpointInfo() {
      const aiCfg = (global.BOD_SITE_CONFIG && global.BOD_SITE_CONFIG.ai) || {};
      if (aiCfg.enabled === false) {
        return { url: "", source: "disabled", isExplicit: false };
      }

      if (global.location && global.location.search) {
        try {
          const qp = new URLSearchParams(global.location.search).get("ai");
          const cleanQp = sanitizeAiEndpoint(qp);
          if (cleanQp) return { url: cleanQp, source: "query", isExplicit: true };
        } catch {}
      }

      const stored = sanitizeAiEndpoint(safeStorageGet(AI_ENDPOINT_STORAGE_KEY));
      if (stored) return { url: stored, source: "storage", isExplicit: true };

      const cfgUrl = sanitizeAiEndpoint(aiCfg.endpoint);
      if (cfgUrl) return { url: cfgUrl, source: "config", isExplicit: true };

      const host = global.location && global.location.hostname;
      if ((host === "127.0.0.1" || host === "localhost") && aiCfg.localDevEndpoint) {
        const localUrl = sanitizeAiEndpoint(aiCfg.localDevEndpoint);
        if (localUrl) return { url: localUrl, source: "local_dev", isExplicit: false };
      }
      return { url: "", source: "none", isExplicit: false };
    }

    function toHealthUrl(chatEndpoint) {
      try {
        const u = new URL(chatEndpoint);
        u.pathname = u.pathname.replace(/\/chat\/?$/, "/health");
        if (!/\/health$/.test(u.pathname)) u.pathname = "/health";
        return u.toString();
      } catch {
        return "";
      }
    }

    async function checkBackendHealth(overrideUrl) {
      const targetChat = overrideUrl ? sanitizeAiEndpoint(overrideUrl) : resolveEndpointInfo().url;
      if (!targetChat || typeof global.fetch !== "function") {
        return { ok: false, configured: false, reason: "no_endpoint" };
      }
      const healthUrl = toHealthUrl(targetChat);
      if (!healthUrl) return { ok: false, configured: false, reason: "invalid_url" };
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timer = controller ? global.setTimeout(() => controller.abort(), 5000) : null;
      try {
        const res = await global.fetch(healthUrl, {
          method: "GET",
          signal: controller ? controller.signal : undefined,
        });
        if (!res.ok) return { ok: false, configured: false, status: res.status };
        const json = await res.json();
        return {
          ok: Boolean(json && json.ok),
          configured: Boolean(json && json.configured),
          provider: (json && json.provider) || "unknown",
          model: (json && json.model) || "",
          kvConnected: Boolean(json && json.kvConnected),
          totalVisits: json && typeof json.totalVisits === "number" ? json.totalVisits : null,
          totalChats: json && typeof json.totalChats === "number" ? json.totalChats : null,
        };
      } catch (err) {
        return { ok: false, configured: false, reason: err && err.message ? err.message : "offline" };
      } finally {
        if (timer) global.clearTimeout(timer);
      }
    }

    function setCustomEndpoint(rawUrl) {
      const trimmed = String(rawUrl || "").trim();
      if (!trimmed) {
        safeStorageSet(AI_ENDPOINT_STORAGE_KEY, "");
        return { ok: true, cleared: true, url: "" };
      }
      const valid = sanitizeAiEndpoint(trimmed);
      if (!valid) {
        return { ok: false, error: "يرجى إدخال رابط يبدأ بـ https:// (أو http://127.0.0.1 للتطوير)" };
      }
      safeStorageSet(AI_ENDPOINT_STORAGE_KEY, valid);
      return { ok: true, cleared: false, url: valid };
    }

    const NODES = {
      root: {
        line: null,
        choices: [
          { label: "وش خوش لعبة للبث الجاي؟ 🎮", sendMessage: true },
          { label: "أخبار قناة بود وبثوث Kick 📡", sendMessage: true },
          { label: "اقترح لنا تحدي ألعاب حماس 🔥", sendMessage: true },
          { label: "رشّح لي مقطع من القناة ▶", sendMessage: true },
          { label: "العب رصيف بود 🚌", action: "open_game", next: "root" },
          { label: "بطاقة الزائر 🎫", action: "open_ticket", next: "root" },
        ],
      },
    };

    function getActiveChoices() {
      if (dynamicNode && Array.isArray(dynamicNode.choices)) {
        return dynamicNode.choices;
      }
      const node = NODES[currentNodeId] || NODES.root;
      return node.choices || NODES.root.choices;
    }

    function applyNodeReaction(node) {
      if (!mascot || !node) return;
      if (node.move) {
        mascot.playMove(
          node.move,
          node.line || null,
          node.badge || null,
          "amber",
          "AI",
          node.face || "happy",
          node.prop || null
        );
      } else {
        if (node.face) mascot.setExpression(node.face, 3000);
        if (node.prop) mascot.setProp(node.prop, 3000);
        if (node.badge) mascot.spawnFloatBadge(node.badge, "amber");
        if (node.line) mascot.speak(node.line, 3600, { stateLabel: "AI" });
      }
    }

    function goToNode(nodeId, customNode) {
      dynamicNode = customNode || null;
      if (nodeId && NODES[nodeId]) {
        currentNodeId = nodeId;
      }
      const target = customNode || NODES[currentNodeId];
      if (!customNode && target && target.line) {
        applyNodeReaction(target);
      } else if (customNode && customNode.line) {
        applyNodeReaction(customNode);
      }
      return getActiveChoices();
    }

    function handleChoice(choice, renderFn, hooks) {
      if (!choice) return;
      if (choice.retryLast && state.lastUserPrompt) {
        return submitUserMessage(state.lastUserPrompt, renderFn, hooks);
      }
      if (choice.sendMessage && choice.label) {
        return submitUserMessage(choice.label, renderFn, hooks);
      }
      if (audio && typeof audio.playClickConfirm === "function") {
        audio.playClickConfirm();
      }
      const ctx = Object.assign({}, getContext(), { state: state });
      if (choice.action) {
        onAction(choice.action, ctx);
      }
      goToNode(choice.next || "root", null);
      if (typeof renderFn === "function") renderFn(getActiveChoices());
    }

    function buildGuardrailNode() {
      return {
        line: "ترا حدودي في محطة بود بس للألعاب، القيمنق، بثوث Kick، ومقاطع @BodRealYT 😄 تحب نسولف عن خوش لعبة أو أخبار البث الجاي؟",
        face: "sus",
        prop: null,
        move: "peek",
        badge: "حدود",
        choices: [
          { label: "وش خوش لعبة للبث الجاي؟ 🎮", sendMessage: true },
          { label: "أخبار قناة بود وبثوث Kick 📡", sendMessage: true },
          { label: "العب رصيف بود 🚌", action: "open_game", next: "root" },
          { label: "القائمة الرئيسية", next: "root", style: "muted" },
        ],
      };
    }

    function buildOfflineNode() {
      return {
        line: "المعذرة يا الغالي، تعذر الاتصال بالـ AI هالحين — تأكد من النت وجرب مرة ثانية.",
        face: "sleepy",
        prop: null,
        move: "nod",
        badge: "غير متصل",
        choices: [
          { label: "إعادة المحاولة 🔄", retryLast: true, style: "action" },
          { label: "العب رصيف بود 🚌", action: "open_game", next: "root" },
          { label: "القائمة الرئيسية", next: "root", style: "muted" },
        ],
      };
    }

    async function submitUserMessage(rawText, renderFn, hooks) {
      const text = String(rawText || "").trim();
      if (!text) return null;
      const hk = hooks || {};
      state.lastUserPrompt = text;

      const normFast = normalizeArabic(text);
      if (!isMessageAllowedInScope(normFast)) {
        state.lastTopic = "guardrail";
        const guardNode = buildGuardrailNode();
        goToNode(currentNodeId, guardNode);
        if (typeof renderFn === "function") renderFn(getActiveChoices());
        return { mode: "guardrail", guardrail: true, node: guardNode };
      }

      const maybeName = extractVisitorName(text);
      if (maybeName) {
        state.userName = maybeName;
        onAction("remember_name", { name: maybeName });
      }

      const epInfo = resolveEndpointInfo();
      if (!epInfo.url || typeof global.fetch !== "function") {
        state.backendMode = "offline";
        const offNode = buildOfflineNode();
        goToNode(currentNodeId, offNode);
        if (typeof renderFn === "function") renderFn(getActiveChoices());
        if (typeof hk.onModeChange === "function") hk.onModeChange("offline", { reason: "no_endpoint" });
        return { mode: "offline", node: offNode };
      }

      const aiCfg = (global.BOD_SITE_CONFIG && global.BOD_SITE_CONFIG.ai) || {};
      const timeoutMs = Number(aiCfg.timeoutMs) || 6500;

      if (typeof hk.onPending === "function") hk.onPending(true);
      if (mascot) mascot.setExpression("sus", timeoutMs);

      const ctx = Object.assign({}, getContext(), { state: state });
      const chSnap = getChannelSnapshot();
      const payload = {
        message: text,
        history: state.history.slice(),
        context: {
          userName: state.userName,
          visitCount: ctx.visitCount,
          globalVisits: ctx.globalVisits,
          eggsCount: ctx.eggsCount,
          bestScore: ctx.bestScore,
          weather: ctx.weather,
          kickLive: ctx.kickLive,
          channel: {
            youtube: global.BOD_CHANNEL_STATS && global.BOD_CHANNEL_STATS.youtube,
            kick: global.BOD_CHANNEL_STATS && global.BOD_CHANNEL_STATS.kick,
            scheduleLabel: chSnap.scheduleLabel,
          },
        },
      };

      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timer = controller ? global.setTimeout(() => controller.abort(), timeoutMs) : null;

      try {
        const res = await global.fetch(epInfo.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined,
        });
        if (!res.ok) {
          let errBody = null;
          try { errBody = await res.json(); } catch {}
          throw Object.assign(new Error("AI HTTP " + res.status), {
            status: res.status,
            code: (errBody && errBody.error) || "HTTP_ERROR",
          });
        }
        const data = await res.json();
        if (!data || !data.reply) throw new Error("Empty AI reply");

        state.turnCount += 1;
        state.backendMode = "ai";
        state.providerInfo = { provider: data.provider || "workers-ai", model: data.model || "" };
        pushHistory("user", text);
        pushHistory("assistant", data.reply);

        if (audio && typeof audio.playClickConfirm === "function") {
          audio.playClickConfirm();
        }

        if (data.action) {
          onAction(data.action, ctx);
        }

        const aiChoices = Array.isArray(data.choices) && data.choices.length > 0
          ? data.choices.map((lbl) => ({ label: String(lbl), sendMessage: true }))
          : [
              { label: "وش خوش لعبة إندي للبث؟ 🎮", sendMessage: true },
              { label: "أخبار قناة بود وبثوث Kick 📡", sendMessage: true },
            ];
        aiChoices.push({ label: "القائمة الرئيسية", next: "root", style: "muted" });

        const aiNode = {
          line: data.reply,
          face: data.face || "happy",
          prop: data.prop || null,
          move: data.move || "nod",
          badge: data.badge || "AI",
          choices: aiChoices,
        };
        goToNode(currentNodeId, aiNode);
        if (typeof renderFn === "function") renderFn(getActiveChoices());
        if (typeof hk.onModeChange === "function") hk.onModeChange("ai", state.providerInfo);
        return { mode: data.provider === "guardrail" ? "guardrail" : "ai", node: aiNode, provider: state.providerInfo };
      } catch (err) {
        state.backendMode = "offline";
        const offNode = buildOfflineNode();
        goToNode(currentNodeId, offNode);
        if (typeof renderFn === "function") renderFn(getActiveChoices());
        if (typeof hk.onModeChange === "function") {
          hk.onModeChange("offline", { reason: (err && err.code) || (err && err.message) || "offline" });
        }
        return { mode: "offline", error: true, node: offNode };
      } finally {
        if (timer) global.clearTimeout(timer);
        if (typeof hk.onPending === "function") hk.onPending(false);
      }
    }

    function resetToRoot(renderFn) {
      dynamicNode = null;
      currentNodeId = "root";
      if (typeof renderFn === "function") renderFn(getActiveChoices());
    }

    return {
      getChoices: getActiveChoices,
      handleChoice: handleChoice,
      submitUserMessage: submitUserMessage,
      checkMessageScope: function (text) { return isMessageAllowedInScope(normalizeArabic(text)); },
      resetToRoot: resetToRoot,
      getChannelSnapshot: getChannelSnapshot,
      getEndpoint: function () { return resolveEndpointInfo(); },
      setCustomEndpoint: setCustomEndpoint,
      checkBackendHealth: checkBackendHealth,
      getCurrentNodeId: function () { return currentNodeId; },
      getState: function () {
        return {
          userName: state.userName,
          turnCount: state.turnCount,
          lastTopic: state.lastTopic,
          backendMode: state.backendMode,
          providerInfo: state.providerInfo,
        };
      },
    };
  }

  global.BodDialogue = { createDialogueController: createDialogueController };
})(window);
