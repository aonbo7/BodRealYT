/**
 * ملف إعدادات صفحة Bod Real
 * متوافق للعمل مباشرة محليًا (file://) وعلى GitHub Pages (https://).
 */
window.BOD_SITE_CONFIG = {
  profile: {
    name: "Bod Real",
    arabicLabel: "بود ريل",
    handle: "@BodRealYT",
    tagline: "JUST FOR FUN",
    role: "صانع محتوى • ستريمر",
    bio: "عبدالله (بود) صانع محتوى وستريمر — جميع روابط التواصل والبث المباشر هنا",
    avatarSrc: "./assets/avatar.png",
    bannerSrc: "./assets/banner-strip.jpg",
    stationUrl: "https://aonbo7.github.io/BodRealYT/",
    stationCode: "محطة بود",
    streamPlatform: "kick",
    streamStatus: "standby", // "live" | "standby"
    streamStatusText: "في انتظار البث القادم",
    streamUrl: "https://kick.com/bodrealyt",
  },

  schedule: {
    timezoneOffsetHours: 3, // UTC+3 (توقيت السعودية)
    label: "جدول المحطة الأسبوعي",
    summary: "بثوث السوالف والقيمنق: السبت • الإثنين • الخميس — 9:00 م",
    nextStreamIso: "", // اختياري: ضع تاريخ ISO محدد لتجاوز الجدول الأسبوعي مؤقتًا
    slots: [
      { day: 6, hour: 21, minute: 0, label: "السبت 9:00 م" },
      { day: 1, hour: 21, minute: 0, label: "الإثنين 9:00 م" },
      { day: 4, hour: 21, minute: 0, label: "الخميس 9:00 م" },
    ],
  },

  routes: {
    youtube: {
      id: "youtube",
      code: "RT-01",
      title: "BOD YT",
      subtitle: "مقاطع وتحديات JUST FOR FUN",
      handle: "@BodRealYT",
      cta: "دخول القناة",
      url: "https://www.youtube.com/@BodRealYT",
      status: "active",
      bodQuip: "حياك بيوتيوب — هنا المقاطع الرئيسية والتحديات والضحك",
    },
    kick: {
      id: "kick",
      code: "RT-02",
      title: "Kick",
      subtitle: "بثوث مباشرة وألعاب وسوالف مع الشات",
      handle: "bodrealyt",
      cta: "ادخل البث الآن",
      offlineCta: "البث أوفلاين حاليًا",
      url: "https://kick.com/bodrealyt",
      status: "active",
      bodQuip: "هنا بثوث Kick المباشرة — أول ما تشتغل الإشارة الخضراء يتفعّل زر الدخول",
    },
    tiktok: {
      id: "tiktok",
      code: "RT-03",
      title: "TikTok",
      subtitle: "مقاطع سريعة ولقطات مختارة من البثوث",
      handle: "@BodRealYT",
      cta: "شاهد المقاطع",
      url: "https://www.tiktok.com/@BodRealYT",
      status: "active",
      bodQuip: "تيك توك للمقاطع السريعة ولقطات البثوث",
    },
    instagram: {
      id: "instagram",
      code: "RT-04",
      title: "Instagram",
      subtitle: "ستوريات وكواليس اليوميات",
      handle: "@BodRealYT",
      cta: "متابعة",
      url: "https://www.instagram.com/BodRealYT/",
      status: "active",
      bodQuip: "إنستغرام لليوميات والستوريات السريعة",
    },
    x: {
      id: "x",
      code: "RT-05",
      title: "X",
      subtitle: "تحديثات البث والسوالف اليومية",
      handle: "@BodRealYT",
      cta: "تواصل ومتابعة",
      url: "https://x.com/BodRealYT",
      status: "active",
      bodQuip: "حساب X للسوالف اليومية وتنبيهات البث المباشر",
    },
    discord: {
      id: "discord",
      code: "RT-06",
      title: "Bod Community",
      subtitle: "سيرفر المجتمع على Discord",
      handle: "Discord",
      cta: "قريبًا",
      url: "", // ضع رابط الدعوة هنا عند الافتتاح وحوّل status إلى "active"
      status: "coming_soon",
      noticeTitle: "السيرفر قيد التجهيز حاليًا",
      noticeDetail:
        "نجهز غرف المجتمع والفعاليات عشان تكون مرتبة من أول يوم. تابع X أو BOD YT لموعد الافتتاح الرسمي",
      bodQuip: "سيرفر الديسكورد قيد التجهيز حاليًا، قريبًا نفتح البوابة",
    },
  },

  mascot: {
    sprites: {
      idle: "./assets/bod-idle.png",
      blink: "./assets/bod-blink.png",
      talk: "./assets/bod-talk.png",
      blinkTalk: "./assets/bod-blink-talk.png",
    },
    defaultLine: "حياك الله يا الغالي في محطة بود! اسألني عن الألعاب، بثوث Kick، أو قناة @BodRealYT وأبشر بعزك 🎮",
  },

  ai: {
    enabled: true,
    apiBase: "https://bodreal-chat-api.bodrealyt.workers.dev",
    endpoint: "https://bodreal-chat-api.bodrealyt.workers.dev/chat",
    localDevEndpoint: "http://127.0.0.1:8787/chat",
    timeoutMs: 8000,
    maxHistoryTurns: 4,
  },
};
