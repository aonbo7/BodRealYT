/**
 * سجل ومحرّك الأسرار التفاعلية لمحطة Bod Real (35 سرًا عبر الكلمات، الخلفية، والشخصية)
 */
(function (global) {
  const PHYSICAL_KEY_MAP = {
    KeyA: "a", KeyB: "b", KeyC: "c", KeyD: "d", KeyE: "e", KeyF: "f",
    KeyG: "g", KeyH: "h", KeyI: "i", KeyJ: "j", KeyK: "k", KeyL: "l",
    KeyM: "m", KeyN: "n", KeyO: "o", KeyP: "p", KeyQ: "q", KeyR: "r",
    KeyS: "s", KeyT: "t", KeyU: "u", KeyV: "v", KeyW: "w", KeyX: "x",
    KeyY: "y", KeyZ: "z",
    Digit0: "0", Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4",
    Digit5: "5", Digit6: "6", Digit7: "7", Digit8: "8", Digit9: "9",
  };

  const EGGS = [
    // Background & World Scene Eggs (14)
    { id: "bus", title: "🚌 باص منتصف الليل", clue: "اضغط شعار BOD الكبير أو اكتب bus", words: ["bus", "باص"], action: "bus" },
    { id: "ufo", title: "🛸 صحن فضائي بالمحطة", clue: "اكتب ufo أو space أو فضاء", words: ["ufo", "space", "alien", "فضاء"], mode: { cls: "is-ufo-mode", hud: "BOD // UFO", canvas: "ufo", move: "zeroG", face: "shock", prop: "sweat", badge: "🛸", speech: "لحظة!! فيه صحن طائر فوق المحطة والجاذبية طارت! 🛸✨", sfx: "power" } },
    { id: "snow", title: "❄️ ثلوج الشتاء", clue: "اكتب snow أو winter أو ثلج", words: ["snow", "winter", "cold", "ثلج"], mode: { cls: "is-snow-mode", hud: "BOD // SNOW", canvas: "snow", move: "shiver", face: "shock", prop: "sweat", badge: "❄️", speech: "يا ساتر برد! نزل الثلج على محطة الباص ❄️🥶", sfx: "spark" } },
    { id: "sakura", title: "🌸 موسم الساكورا", clue: "اكتب sakura أو tokyo أو ساكورا", words: ["sakura", "japan", "tokyo", "ساكورا"], mode: { cls: "is-sakura-mode", hud: "BOD // TOKYO", canvas: "sakura", move: "nod", face: "love", prop: "heart", badge: "🌸", speech: "أجواء طوكيو بالمحطة… أزهار الكرز تفتح النفس 🌸✨", sfx: "spark" } },
    { id: "fireworks", title: "🎆 ألعاب نارية", clue: "اكتب fireworks أو boom أو eid", words: ["fireworks", "boom", "eid", "العاب"], mode: { cls: "is-party-mode", hud: "BOD // BOOM!", canvas: "fireworks", move: "wave", face: "hyped", prop: "sparks", badge: "🎆", speech: "بوووم!! ألعاب نارية فوق المحطة لعيونكم! 🎆🎉", sfx: "fanfare" } },
    { id: "matrix", title: "🟢 مطر الماتركس", clue: "اكتب matrix أو 404 أو hack", words: ["matrix", "404", "hack", "ماتركس"], mode: { cls: "is-matrix-mode", hud: "BOD // MATRIX", canvas: "matrix", move: "glitch", face: "cool", prop: "sparks", badge: "404", speech: "دخلنا الماتركس! هذا كود المحطة السري 🟢💻", sfx: "matrix" } },
    { id: "retro", title: "📺 شاشة CRT قديمة", clue: "اكتب retro أو crt أو 90s", words: ["retro", "crt", "90s", "ريترو"], mode: { cls: "is-retro-mode", hud: "BOD // 1998", move: "nod", face: "cool", badge: "CRT", speech: "رجعنا لأيام تلفزيونات التسعينات الـ CRT! 📺✨", sfx: "glitch" } },
    { id: "sunset", title: "🌅 غروب ذهبي", clue: "اكتب sunset أو dawn أو غروب", words: ["sunset", "dawn", "gold", "غروب"], mode: { cls: "is-sunset-mode", hud: "BOD // DAWN", move: "wave", face: "happy", badge: "🌅", speech: "غروب ذهبي رايق فوق شارع المحطة… منظر فنان! 🌅", sfx: "spark" } },
    { id: "neon", title: "🌆 نيون سايبر بانك", clue: "اكتب neon أو cyber أو نيون", words: ["neon", "cyber", "نيون"], mode: { cls: "is-neon-mode", hud: "BOD // CYBER", move: "vibe", face: "cool", prop: "sparks", badge: "NEON", speech: "ولّعت أنوار النيون! سايبر بانك 2077 في المحطة 🌆⚡", sfx: "power" } },
    { id: "blackout", title: "🔌 انقطاع الكهرباء + كشاف", clue: "اكتب blackout أو dark أو اضغط الساعة 3 مرات", words: ["blackout", "dark", "ظلام"], mode: { cls: "is-blackout-mode", hud: "BOD // DARK", move: "startle", face: "shock", prop: "sweat", badge: "🔦", speech: "طفت الكهرباء بالشارع!! حرّك الماوس تستخدم الكشّاف 🔦👀", sfx: "glitch" } },
    { id: "party", title: "🪩 حفلة الستريم", clue: "اكتب party أو gg أو اضغط JUST FOR FUN 3 مرات", words: ["party", "disco", "gg", "حفلة"], mode: { cls: "is-party-mode", hud: "BOD // PARTY", canvas: "party", partyDance: true, burst: true, move: "vibe", face: "hyped", prop: "notes", badge: "🪩", speech: "حفلة الستريم اشتغلت!! 🎉🪩 JUST FOR FUN!", sfx: "party" } },
    { id: "stars", title: "🌠 شهب ليلية", clue: "اكتب stars أو wish أو نجوم", words: ["stars", "wish", "night", "نجوم"], mode: { cls: "is-neon-mode", hud: "BOD // STARS", canvas: "stars", move: "peek", face: "love", badge: "🌠", speech: "شف الشهب بالسماء! تمنّ أمنية بسرعة 🌠✨", sfx: "spark" } },
    { id: "earthquake", title: "🌍 هزة المحطة", clue: "اكتب quake أو shake أو زلزال", words: ["quake", "shake", "زلزال"], mode: { cls: "is-quake-mode", hud: "BOD // QUAKE!", move: "startle", face: "shock", prop: "sweat", badge: "💥", speech: "واااه!! مرت شاحنة عملاقة وهزّت المحطة كلها! 🌍💥", sfx: "thunder", duration: 3500 } },
    { id: "invert", title: "🌀 البُعد المقلوب", clue: "اكتب upside أو glitch أو void", words: ["upside", "glitch", "void", "مقلوب"], mode: { cls: "is-invert-mode", hud: "BOD // VOID", move: "glitch", face: "sus", badge: "🌀", speech: "وش صار بالألوان؟! دخلنا البُعد المقلوب 🌀👾", sfx: "matrix" } },

    // Character, Typed Words & UI Secrets (21)
    { id: "overdrive", title: "⚡ وضع OVERDRIVE", clue: "اكتب bod أو fun أو كود كونامي ↑↑↓↓←→←→BA", words: ["bod", "fun"], konami: true, mode: { cls: "is-overdrive", hud: "BOD // OVERDRIVE", lightning: true, burst: true, vip: true, move: "vibe", face: "cool", prop: "sparks", badge: "⚡", speech: "كفووو! فتحت وضع البث السري (OVERDRIVE) — يا أسطورة! 🎮⚡", sfx: "fanfare" } },
    { id: "vip", title: "🏆 هالة VIP الذهبية", clue: "اضغط على شخصية بود 10 مرات", action: "custom" },
    { id: "charge", title: "🔋 شحنة بود ١٠٠٪", clue: "اضغط مطوّلًا على شخصية بود حتى ينشحن", action: "custom" },
    { id: "flip", title: "🤸 شقلبة ٣٦٠ درجة", clue: "اضغط دبل كليك على شخصية بود", action: "custom" },
    { id: "dizzy", title: "😵‍💫 دوخة بود", clue: "اكتب spin أو dizzy أو اضغط بود 12 مرة سريعة", words: ["spin", "dizzy", "دوخة"], move: { name: "dizzy", face: "shock", prop: "sweat", badge: "😵‍💫", speech: "يا هووه الدنيا تدور فيني! من كثر اللف 😂😵‍💫", sfx: "spark" } },
    { id: "moonwalk", title: "🕺 رقصة المون ووك", clue: "اكتب moon أو dance أو مون", words: ["moon", "dance", "مون"], move: { name: "moonwalk", face: "cool", prop: "notes", badge: "🕺", speech: "شوف الخطوات على الرصيف… مايكل بودسون! 🕺✨", sfx: "party" } },
    { id: "ninja", title: "🥷 نينجا الظلال", clue: "اكتب ninja أو ghost أو نينجا", words: ["ninja", "ghost", "نينجا"], move: { name: "ninja", face: "sus", badge: "🥷", burst: true, speech: "شينوبي محطة الباص… شفتني وأنا أختفي؟ 🥷💨", sfx: "spark" } },
    { id: "coffee", title: "☕ قهوة آخر الليل", clue: "اكتب coffee أو tea أو قهوة", words: ["coffee", "tea", "قهوة", "شاي"], mode: { cls: "is-coffee-mode", hud: "BOD // CAFE", canvas: "coffee", move: "nod", face: "happy", badge: "☕", speech: "أحلى كوب قهوة دافي في جو المطر هذا ☕✨", sfx: "spark" } },
    { id: "king", title: "👑 ملك المحطة", clue: "اكتب king أو crown أو ملك", words: ["king", "crown", "boss", "ملك"], move: { name: "wave", face: "cool", badge: "👑", crown: true, burst: true, speech: "التاج الملكي يليق بزوار محطة بود 👑✨", sfx: "fanfare" } },
    { id: "sus", title: "📮 بود بريء (Sus)", clue: "اكتب sus أو impostor", words: ["sus", "impostor", "vent"], move: { name: "peek", face: "sus", prop: "sweat", badge: "SUS 👀", speech: "والله ما دخلت الـ Vent! كنت واقف عند المظلة طول القيم 📮😅", sfx: "glitch" } },
    { id: "speedrun", title: "⏱️ سبيد رن WR", clue: "اكتب speed أو wr أو سبيد", words: ["speed", "wr", "سبيد"], move: { name: "ninja", face: "hyped", prop: "sparks", badge: "WR 0:04!", burst: true, speech: "رقم قياسي عالمي جديد في محطة بود! Any% Speedrun ⏱️🔥", sfx: "power" } },
    { id: "ggwp", title: "🎮 كلتش أسطوري GGWP", clue: "اكتب ez أو clutch أو mvp", words: ["ez", "clutch", "mvp", "كلتش"], move: { name: "wave", face: "cool", prop: "sparks", badge: "GGWP 🎮", burst: true, speech: "كلتش مستحيل ١ ضد ٥!! GGWP يا وحش 🎮🏆", sfx: "fanfare" } },
    { id: "cat", title: "🐱 قطة المحطة", clue: "اكتب cat أو meow أو مياو", words: ["cat", "meow", "قطة", "مياو"], move: { name: "squash", face: "happy", prop: "heart", badge: "مياو 🐱", speech: "مياو~ حتى قطاوة الحارة تنتظر البث معي 🐱🌙", sfx: "spark" } },
    { id: "secret_clock", title: "⌚ حارس الزمن", clue: "اضغط على ساعة المحطة بالأعلى", action: "custom" },
    { id: "secret_avatar", title: "😉 أفاتار ٣٦٠ درجة", clue: "اضغط على صورة بود المربعة", action: "custom" },
    { id: "secret_handle", title: "📋 معرّف الأساطير", clue: "انسخ @BodRealYT من لوحة الروابط 3 مرات", action: "custom" },
    { id: "secret_weather", title: "🌦️ سيد الطقس", clue: "جرّب كل أوضاع الطقس (مطر + عاصفة + هادئ)", action: "custom" },
    { id: "secret_dj", title: "🎧 مهندس الصوت", clue: "شغّل الصوت وارفع السلايدر إلى 100%", action: "custom" },
    { id: "yt_fan", title: "📺 مشجع BOD YT", clue: "اكتب yt أو sub أو يوتيوب", words: ["yt", "sub", "subscribe", "يوتيوب"], move: { name: "wave", face: "love", prop: "heart", badge: "SUB ★", burst: true, speech: "شكرًا لدعمك لقناة BOD YT! القادم أقوى بإذن الله 📺❤️", sfx: "fanfare" } },
    { id: "kick_live", title: "🟢 بث كيك المباشر", clue: "اكتب kick أو stream أو كيك", words: ["kick", "stream", "كيك"], move: { name: "wave", face: "hyped", prop: "sparks", badge: "KICK 🟢", burst: true, speech: "الكل على kick.com/bodrealyt! إذا اشتغلت الإشارة الخضراء حياك البث 🟢🔥", sfx: "power" } },
    { id: "hello", title: "❤️ ترحيب خاص", clue: "اكتب hello أو salam أو هلا أو سلام", words: ["hello", "salam", "hola", "هلا", "سلام"], move: { name: "squash", face: "love", prop: "heart", badge: "❤️ هلا!", burst: true, speech: "يا ألف هلا وغلا! أسعدتني زيارتك للمحطة والله ❤️✨", sfx: "spark" } },
  ];

  const KONAMI = [
    "arrowup", "arrowup", "arrowdown", "arrowdown",
    "arrowleft", "arrowright", "arrowleft", "arrowright",
    "b", "a",
  ];

  function normalizeCommandText(str) {
    return String(str || "")
      .toLowerCase()
      .trim()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/\s+/g, "");
  }

  function matchEggFromJoined(joined) {
    const clean = normalizeCommandText(joined);
    if (!clean) return null;
    for (let i = 0; i < EGGS.length; i += 1) {
      const words = EGGS[i].words;
      if (!words) continue;
      for (let w = 0; w < words.length; w += 1) {
        const wordNorm = normalizeCommandText(words[w]);
        if (clean.endsWith(wordNorm)) {
          return EGGS[i];
        }
      }
    }
    return null;
  }

  function findEggByCommand(rawInput) {
    const clean = normalizeCommandText(rawInput);
    if (!clean) return null;
    if (clean === "konami" || clean === "overdrive" || clean === "كونامي") {
      return EGGS.find((e) => e.id === "overdrive") || null;
    }
    for (let i = 0; i < EGGS.length; i += 1) {
      if (normalizeCommandText(EGGS[i].id) === clean) return EGGS[i];
      const words = EGGS[i].words;
      if (!words) continue;
      for (let w = 0; w < words.length; w += 1) {
        if (normalizeCommandText(words[w]) === clean) return EGGS[i];
      }
    }
    return matchEggFromJoined(clean);
  }

  function createKeyTracker(onMatchEgg) {
    const keyBuf = [];
    const physBuf = [];

    function pushAndCheck(buf, token, maxLen) {
      if (!token) return null;
      buf.push(token);
      if (buf.length > maxLen) buf.shift();

      if (buf.length >= KONAMI.length) {
        const tail10 = buf.slice(-KONAMI.length);
        if (KONAMI.every((k, idx) => tail10[idx] === k)) {
          return EGGS.find((e) => e.konami);
        }
      }

      return matchEggFromJoined(buf.join(""));
    }

    return function handleKeyEvent(e) {
      const k = (e.key || "").toLowerCase();
      const phys = PHYSICAL_KEY_MAP[e.code] || (k.startsWith("arrow") ? k : "");
      const matched =
        (k.length === 1 || k.startsWith("arrow") ? pushAndCheck(keyBuf, k, 16) : null) ||
        (phys ? pushAndCheck(physBuf, phys, 16) : null);

      if (matched) {
        keyBuf.length = 0;
        physBuf.length = 0;
        onMatchEgg(matched);
        return true;
      }
      return false;
    };
  }

  global.BodEasterEggs = {
    list: EGGS,
    createKeyTracker: createKeyTracker,
    findEggByCommand: findEggByCommand,
  };
})(window);
