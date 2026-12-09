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
    { id: "bus", category: "world", title: "باص منتصف الليل", hint: "اضغط على شعار BOD الكبير أو اكتب اسم المركبة", words: ["bus", "باص"], action: "bus" },
    { id: "ufo", category: "world", title: "صحن فضائي بالمحطة", hint: "كلمة ترتبط بالفضاء أو الصحون الطائرة", words: ["ufo", "space", "alien", "فضاء"], mode: { cls: "is-ufo-mode", hud: "محطة UFO", canvas: "ufo", move: "zeroG", face: "shock", prop: "sweat", badge: "UFO", speech: "لحظة، فيه صحن طائر فوق المحطة والجاذبية طارت", sfx: "power" } },
    { id: "snow", category: "world", title: "ثلوج الشتاء", hint: "طقس شتوي بارد يتساقط من السماء", words: ["snow", "winter", "cold", "ثلج"], mode: { cls: "is-snow-mode", hud: "محطة الثلج", canvas: "snow", move: "shiver", face: "shock", prop: "sweat", badge: "SNOW", speech: "يا ساتر برد، نزل الثلج على محطة الباص", sfx: "spark" } },
    { id: "sakura", category: "world", title: "موسم الساكورا", hint: "أزهار الربيع اليابانية أو عاصمتها", words: ["sakura", "japan", "tokyo", "ساكورا"], mode: { cls: "is-sakura-mode", hud: "محطة طوكيو", canvas: "sakura", move: "nod", face: "love", prop: "heart", badge: "TOKYO", speech: "أجواء طوكيو بالمحطة — أزهار الكرز تفتح النفس", sfx: "spark" } },
    { id: "fireworks", category: "world", title: "ألعاب نارية", hint: "كلمة احتفالية تضيء سماء المحطة", words: ["fireworks", "boom", "eid", "العاب"], mode: { cls: "is-party-mode", hud: "ألعاب نارية", canvas: "fireworks", move: "wave", face: "hyped", prop: "sparks", badge: "BOOM", speech: "بوم، ألعاب نارية فوق المحطة", sfx: "fanfare" } },
    { id: "matrix", category: "world", title: "مطر الماتركس", hint: "رمز الخطأ الشهير 404 أو عالم الأكواد الخضراء", words: ["matrix", "404", "hack", "ماتركس"], mode: { cls: "is-matrix-mode", hud: "ماتركس 404", canvas: "matrix", move: "glitch", face: "cool", prop: "sparks", badge: "404", speech: "دخلنا الماتركس، هذا كود المحطة السري", sfx: "matrix" } },
    { id: "retro", category: "world", title: "شاشة CRT قديمة", hint: "زمن التسعينات وشاشات التلفاز الكلاسيكية", words: ["retro", "crt", "90s", "ريترو"], mode: { cls: "is-retro-mode", hud: "أجواء 1998", move: "nod", face: "cool", badge: "CRT", speech: "رجعنا لأيام تلفزيونات التسعينات CRT", sfx: "glitch" } },
    { id: "sunset", category: "world", title: "غروب ذهبي", hint: "ألوان الغروب أو الفجر الدافئة", words: ["sunset", "dawn", "gold", "غروب"], mode: { cls: "is-sunset-mode", hud: "غروب المحطة", move: "wave", face: "happy", badge: "DAWN", speech: "غروب ذهبي رايق فوق شارع المحطة", sfx: "spark" } },
    { id: "neon", category: "world", title: "نيون سايبر بانك", hint: "أضواء السايبر بانك البنفسجية", words: ["neon", "cyber", "نيون"], mode: { cls: "is-neon-mode", hud: "أجواء نيون", move: "vibe", face: "cool", prop: "sparks", badge: "NEON", speech: "ولّعت أنوار النيون في المحطة", sfx: "power" } },
    { id: "blackout", category: "world", title: "انقطاع الكهرباء والكشاف", hint: "اضغط على ساعة المحطة 3 مرات متتالية", words: ["blackout", "dark", "ظلام"], mode: { cls: "is-blackout-mode", hud: "وضع الظلام", move: "startle", face: "shock", prop: "sweat", badge: "DARK", speech: "طفت الكهرباء بالشارع، حرّك الماوس تستخدم الكشّاف", sfx: "glitch" } },
    { id: "party", category: "world", title: "حفلة الستريم", hint: "اضغط على عبارة JUST FOR FUN ثلاث مرات متتالية", words: ["party", "disco", "gg", "حفلة"], mode: { cls: "is-party-mode", hud: "حفلة المحطة", canvas: "party", partyDance: true, burst: true, move: "vibe", face: "hyped", prop: "notes", badge: "PARTY", speech: "حفلة الستريم اشتغلت — JUST FOR FUN", sfx: "party" } },
    { id: "stars", category: "world", title: "شهب ليلية", hint: "تمنّ أمنية تحت سماء النجوم", words: ["stars", "wish", "night", "نجوم"], mode: { cls: "is-neon-mode", hud: "سماء النجوم", canvas: "stars", move: "peek", face: "love", badge: "STARS", speech: "شف الشهب بالسماء، تمنّ أمنية", sfx: "spark" } },
    { id: "earthquake", category: "world", title: "هزة المحطة", hint: "كلمة تصف اهتزاز الأرض", words: ["quake", "shake", "زلزال"], mode: { cls: "is-quake-mode", hud: "هزة عابرة", move: "startle", face: "shock", prop: "sweat", badge: "QUAKE", speech: "مرت شاحنة عملاقة وهزّت المحطة", sfx: "thunder", duration: 3500 } },
    { id: "invert", category: "world", title: "البُعد المقلوب", hint: "كلمة تصف قلب الألوان أو الخلل البصري", words: ["upside", "glitch", "void", "مقلوب"], mode: { cls: "is-invert-mode", hud: "البعد المقلوب", move: "glitch", face: "sus", badge: "VOID", speech: "وش صار بالألوان، دخلنا البُعد المقلوب", sfx: "matrix" } },

    // Character, Typed Words & UI Secrets (21)
    { id: "overdrive", category: "character", title: "وضع OVERDRIVE", hint: "اضغط على «محطة بود» 5 مرات متتالية أو أدخل شفرة كونامي", words: ["bod", "fun"], konami: true, mode: { cls: "is-overdrive", hud: "OVERDRIVE", lightning: true, burst: true, vip: true, move: "vibe", face: "cool", prop: "sparks", badge: "OVERDRIVE", speech: "كفو، فتحت وضع البث السري OVERDRIVE", sfx: "fanfare" } },
    { id: "vip", category: "character", title: "هالة VIP الذهبية", hint: "تفاعل بالنقر مع شخصية بود 10 مرات", action: "custom" },
    { id: "charge", category: "character", title: "شحنة بود 100%", hint: "اضغط مطولًا على شخصية بود حتى يكتمل الشحن", action: "custom" },
    { id: "flip", category: "character", title: "شقلبة 360 درجة", hint: "انقر نقرتين سريعتين على شخصية بود", action: "custom" },
    { id: "dizzy", category: "character", title: "دوخة بود", hint: "انقر بسرعة متتالية على بود أو اكتب كلمة الدوران", words: ["spin", "dizzy", "دوخة"], move: { name: "dizzy", face: "shock", prop: "sweat", badge: "DIZZY", speech: "يا هووه الدنيا تدور فيني من كثر اللف", sfx: "spark" } },
    { id: "moonwalk", category: "character", title: "رقصة المون ووك", hint: "كلمة ترتبط بالمشي على القمر أو الرقص", words: ["moon", "dance", "مون"], move: { name: "moonwalk", face: "cool", prop: "notes", badge: "MOON", speech: "شوف الخطوات على الرصيف — مايكل بودسون", sfx: "party" } },
    { id: "ninja", category: "character", title: "نينجا الظلال", hint: "محارب الظلال السريع", words: ["ninja", "ghost", "نينجا"], move: { name: "ninja", face: "sus", badge: "NINJA", burst: true, speech: "شينوبي محطة الباص — شفتني وأنا أختفي؟", sfx: "spark" } },
    { id: "coffee", category: "character", title: "قهوة آخر الليل", hint: "مشروب السهرانين الدافي", words: ["coffee", "tea", "قهوة", "شاي"], mode: { cls: "is-coffee-mode", hud: "قهوة الليل", canvas: "coffee", move: "nod", face: "happy", badge: "CAFE", speech: "أحلى كوب قهوة دافي في جو المطر هذا", sfx: "spark" } },
    { id: "king", category: "character", title: "ملك المحطة", hint: "رمز الملك والتاج الذهبي", words: ["king", "crown", "boss", "ملك"], move: { name: "wave", face: "cool", badge: "KING", crown: true, burst: true, speech: "التاج الملكي يليق بزوار محطة بود", sfx: "fanfare" } },
    { id: "sus", category: "character", title: "بود بريء (Sus)", hint: "مصطلح الشك الشهير من لعبة Among Us", words: ["sus", "impostor", "vent"], move: { name: "peek", face: "sus", prop: "sweat", badge: "SUS", speech: "والله ما دخلت الـ Vent، كنت واقف عند المظلة طول القيم", sfx: "glitch" } },
    { id: "speedrun", category: "character", title: "سبيد رن WR", hint: "إنهاء التحدي بأسرع وقت ورقم قياسي", words: ["speed", "wr", "سبيد"], move: { name: "ninja", face: "hyped", prop: "sparks", badge: "WR 0:04", burst: true, speech: "رقم قياسي عالمي جديد في محطة بود", sfx: "power" } },
    { id: "ggwp", category: "character", title: "كلتش GGWP", hint: "مصطلح قيمنق للانتصار في اللحظة الحاسمة", words: ["ez", "clutch", "mvp", "كلتش"], move: { name: "wave", face: "cool", prop: "sparks", badge: "GGWP", burst: true, speech: "كلتش مستحيل 1 ضد 5 — GGWP", sfx: "fanfare" } },
    { id: "cat", category: "character", title: "قطة المحطة", hint: "حيوان أليف وصوته المألوف", words: ["cat", "meow", "قطة", "مياو"], move: { name: "squash", face: "happy", prop: "heart", badge: "مياو", speech: "مياو — حتى قطاوة الحارة تنتظر البث معي", sfx: "spark" } },
    { id: "secret_clock", category: "character", title: "حارس الزمن", hint: "تفاعل مع ساعة المحطة في الشريط العلوي", action: "custom" },
    { id: "secret_avatar", category: "character", title: "أفاتار 360 درجة", hint: "اضغط على الصورة الشخصية الصغيرة بجانب الشعار", action: "custom" },
    { id: "secret_handle", category: "character", title: "معرّف الأساطير", hint: "انسخ معرّف الحساب الرسمي 3 مرات", action: "custom" },
    { id: "secret_weather", category: "character", title: "سيد الطقس", hint: "جرّب أوضاع الطقس الثلاثة كلها من الشريط العلوي", action: "custom" },
    { id: "secret_dj", category: "character", title: "مهندس الصوت", hint: "شغّل صوت المحطة وارفع المستوى إلى 100%", action: "custom" },
    { id: "yt_fan", category: "character", title: "مشجع BOD YT", hint: "كلمة تعبّر عن الاشتراك أو يوتيوب", words: ["yt", "sub", "subscribe", "يوتيوب"], move: { name: "wave", face: "love", prop: "heart", badge: "SUB", burst: true, speech: "شكرًا لدعمك لقناة BOD YT، القادم أقوى بإذن الله", sfx: "fanfare" } },
    { id: "kick_live", category: "character", title: "بث كيك المباشر", hint: "اسم منصة البث المباشر الخضراء", words: ["kick", "stream", "كيك"], move: { name: "wave", face: "hyped", prop: "sparks", badge: "KICK", burst: true, speech: "الكل على kick.com/bodrealyt إذا اشتغلت الإشارة الخضراء", sfx: "power" } },
    { id: "hello", category: "character", title: "ترحيب خاص", hint: "كلمة ترحيب عربية أو إنجليزية", words: ["hello", "salam", "hola", "هلا", "سلام"], move: { name: "squash", face: "love", prop: "heart", badge: "هلا", burst: true, speech: "يا ألف هلا وغلا، أسعدتني زيارتك للمحطة", sfx: "spark" } },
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
