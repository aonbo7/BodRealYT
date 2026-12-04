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
    bio: "عبدالله او بود صانع محتوى و ستريمر تقدر تشوف كل روابط تواصل الاجتماعي هنا",
    avatarSrc: "./assets/avatar.png",
    bannerSrc: "./assets/banner-strip.jpg",
    stationUrl: "https://aonbo7.github.io/BodRealYT/",
    stationCode: "BOD // HUB",
    streamPlatform: "kick",
    streamStatus: "standby", // "live" | "standby"
    streamStatusText: "في انتظار البث القادم",
    streamUrl: "https://kick.com/bodrealyt",
  },

  routes: {
    youtube: {
      id: "youtube",
      code: "RT-01",
      title: "BOD YT",
      subtitle: "مقاطع، تحديات ووناسة JUST FOR FUN",
      handle: "@BodRealYT",
      cta: "دخول القناة",
      url: "https://www.youtube.com/@BodRealYT",
      status: "active",
      bodQuip: "حياك بيوتيوب! هنا المقاطع الرئيسية والتحديات والضحك.",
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
      bodQuip: "هنا بثوث Kick المباشرة! لما تشتغل الإشارة الخضراء يتفعّل زر الدخول 🟢🔥",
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
      bodQuip: "تيك توك للمقاطع السريعة وأقوى لقطات الستريم!",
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
      bodQuip: "إنستغرام لليوميات والستوريات السريعة قبل الكل.",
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
      bodQuip: "إكس للسوالف اليومية وتنبيهات البث المباشر أول بأول!",
    },
    discord: {
      id: "discord",
      code: "RT-06",
      title: "Bod Community",
      subtitle: "سيرفر المجتمع • Discord Server - Free to join",
      handle: "Discord",
      cta: "قريبًا",
      url: "", // ضع رابط الدعوة هنا عند الافتتاح وحوّل status إلى "active"
      status: "coming_soon",
      noticeTitle: "السيرفر قيد التجهيز حاليًا",
      noticeDetail:
        "نجهز غرف المجتمع والفعاليات عشان تكون مرتبة من أول يوم. تابع X أو BOD YT لموعد الافتتاح الرسمي!",
      bodQuip: "سيرفر الديسكورد قيد التجهيز حاليًا… قريبًا نفتح البوابة!",
    },
  },

  mascot: {
    sprites: {
      idle: "./assets/bod-idle.png",
      blink: "./assets/bod-blink.png",
      talk: "./assets/bod-talk.png",
      blinkTalk: "./assets/bod-blink-talk.png",
    },
    defaultLine: "هلا والله! منور محطة بود — اختر وجهتك من لوحة الروابط.",
    clickQuips: [
      "أهلين! كل الروابط الرسمية قدامك — JUST FOR FUN ✦",
      "لا تنسى تشيّك على BOD YT لو تحب المقاطع والضحك!",
      "تقول الإشاعة إن اللي يضغط شعار BOD الكبير يطلع له باص آخر الليل 👀🚌",
      "ننتظر الباص في المحطة… وحياك بأي وقت يا بعدي.",
      "تعرف الكود السري القديم (↑↑↓↓←→←→BA) أو كلمة bod؟ جرّب تكتبها! 🎮",
      "سيرفر الديسكورد في الطريق قريبًا، خلك قريب على X!",
    ],
    idleThoughts: [
      "الجو بالمطر رايق اليوم… تحسود المحطة على الهدوء 🌧",
      "ما أدري متى يوصل الباص، بس أهم شي إنك منورنا!",
      "سر صغير: اضغط على شعار BOD أو جرّب تكتب bod بالكيبورد 👀",
    ],
  },
};
