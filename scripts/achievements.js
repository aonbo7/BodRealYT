/**
 * نظام الإنجازات التفاعلي لمحطة Bod Real
 * يُفتح تلقائيًا فور اكتشاف أول 5 أسرار (Easter Eggs)، ويحفظ التقدم والرتبة والنقاط محليًا.
 */
(function (global) {
  const UNLOCK_THRESHOLD = 5;

  const ACHIEVEMENTS = [
    {
      id: "ach_unlocked",
      icon: "unlock",
      title: "صياد الأسرار المبتدئ",
      desc: "اكتشفت أول 5 أسرار في المحطة وفتحت نظام الإنجازات",
      pts: 50,
      check: (s) => s.eggs.length >= 5,
    },
    {
      id: "ach_ten_eggs",
      icon: "compass",
      title: "مستكشف المحطة",
      desc: "اكتشفت 10 أسرار مختلفة عبر الخلفية والكلمات",
      pts: 100,
      check: (s) => s.eggs.length >= 10,
    },
    {
      id: "ach_twenty_eggs",
      icon: "gem",
      title: "جامع الأسرار",
      desc: "اكتشفت 20 سرًا من أسرار محطة بود",
      pts: 200,
      check: (s) => s.eggs.length >= 20,
    },
    {
      id: "ach_all_eggs",
      icon: "crown",
      title: "ملك أسرار بود",
      desc: "اكتشفت كل أسرار المحطة بالكامل",
      pts: 500,
      check: (s) => s.totalEggs > 0 && s.eggs.length >= s.totalEggs,
    },
    {
      id: "ach_chatter",
      icon: "message",
      title: "سوالف ما تخلص",
      desc: "سمعت 25 جملة فريدة من بود في المحطة",
      pts: 50,
      check: (s) => s.heardCount >= 25,
    },
    {
      id: "ach_bestie",
      icon: "users",
      title: "خوي بود بالمحطة",
      desc: "تفاعلت مع بود 50 مرة أو سمعت 50 جملة فريدة",
      pts: 150,
      check: (s) => s.totalTaps >= 50 || s.heardCount >= 50,
    },
    {
      id: "ach_cosmic",
      icon: "sparkles",
      title: "زائر المجرات",
      desc: "جرّبت سرّين من أسرار السماء والطقس (UFO / شهب / ثلج / ساكورا)",
      pts: 100,
      check: (s) => ["ufo", "stars", "snow", "sakura"].filter((id) => s.eggs.includes(id)).length >= 2,
    },
    {
      id: "ach_acrobat",
      icon: "activity",
      title: "بهلوان الرصيف",
      desc: "فتحت حركات الشقلبة والمون ووك والنينجا",
      pts: 120,
      check: (s) => ["flip", "moonwalk", "ninja"].every((id) => s.eggs.includes(id)),
    },
    {
      id: "ach_streamer",
      icon: "video",
      title: "ستريمر جاهز للبث",
      desc: "فتحت استوديو QR وجرّبت الطقس وتفاعل الصوت أو المعرّف",
      pts: 100,
      check: (s) => s.qrOpened && (s.eggs.includes("secret_weather") || s.soundUsed || s.handleCopied),
    },
    {
      id: "ach_party_king",
      icon: "zap",
      title: "مكتشف وضع OVERDRIVE",
      desc: "فعّلت وضع OVERDRIVE وحفلة الستريم وتاج الملك",
      pts: 250,
      check: (s) => ["overdrive", "party", "king"].every((id) => s.eggs.includes(id)),
    },
    {
      id: "ach_runner_pro",
      icon: "activity",
      title: "عدّاء الرصيف 404",
      desc: "حققت 150 نقطة أو أكثر في تحدي رصيف بود",
      pts: 150,
      check: (s) => typeof s.gameBestScore === "number" && s.gameBestScore >= 150,
    },
    {
      id: "ach_boarding_pass",
      icon: "ticket",
      title: "راكب رسمي بالمحطة",
      desc: "صمّمت وحمّلت بطاقة الزائر الرسمية (Boarding Pass)",
      pts: 100,
      check: (s) => Boolean(s.ticketDownloaded),
    },
    {
      id: "ach_challenger",
      icon: "zap",
      title: "متحدي بود",
      desc: "أنجزت تحديًا مباشرًا من تحديات بود التفاعلية",
      pts: 150,
      check: (s) => Boolean(s.challengeCompleted),
    },
  ];

  function getRankTitle(pts) {
    if (pts >= 1100) return "خبير محطة بود";
    if (pts >= 600) return "نجم البث";
    if (pts >= 250) return "مستكشف متقدم";
    if (pts > 0) return "صياد أسرار";
    return "زائر جديد";
  }

  function createAchievementSystem(options) {
    const storageKey = options.storageKey || "bodreal_achievements_v1";
    const onUnlock = options.onUnlock;
    const onSystemActivated = options.onSystemActivated;

    const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
    let unlockedIds = [];
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) {
        unlockedIds = Array.from(new Set(saved.filter((id) => validIds.has(id))));
      }
    } catch (_) {}

    let systemUnlocked = unlockedIds.length > 0;

    function save() {
      try {
        localStorage.setItem(storageKey, JSON.stringify(unlockedIds));
      } catch (_) {}
    }

    function evaluate(stats) {
      if (!stats || !Array.isArray(stats.eggs)) return [];
      const justActivated = !systemUnlocked && stats.eggs.length >= UNLOCK_THRESHOLD;
      if (stats.eggs.length < UNLOCK_THRESHOLD && !systemUnlocked) {
        return [];
      }

      if (justActivated) {
        systemUnlocked = true;
        if (typeof onSystemActivated === "function") {
          onSystemActivated();
        }
      }

      const newlyUnlocked = [];
      for (let i = 0; i < ACHIEVEMENTS.length; i += 1) {
        const ach = ACHIEVEMENTS[i];
        if (!unlockedIds.includes(ach.id) && ach.check(stats)) {
          unlockedIds.push(ach.id);
          newlyUnlocked.push(ach);
        }
      }

      if (newlyUnlocked.length > 0) {
        save();
        if (typeof onUnlock === "function") {
          newlyUnlocked.forEach((ach) => onUnlock(ach));
        }
      }

      return newlyUnlocked;
    }

    function getScore() {
      return ACHIEVEMENTS.reduce(
        (sum, ach) => (unlockedIds.includes(ach.id) ? sum + ach.pts : sum),
        0
      );
    }

    function getMaxScore() {
      return ACHIEVEMENTS.reduce((sum, ach) => sum + ach.pts, 0);
    }

    return {
      threshold: UNLOCK_THRESHOLD,
      list: ACHIEVEMENTS,
      isSystemUnlocked: function (eggCount) {
        return systemUnlocked || (typeof eggCount === "number" && eggCount >= UNLOCK_THRESHOLD);
      },
      getUnlockedIds: function () { return unlockedIds.slice(); },
      getScore: getScore,
      getMaxScore: getMaxScore,
      getRankTitle: function () { return getRankTitle(getScore()); },
      evaluate: evaluate,
    };
  }

  global.BodAchievements = { createAchievementSystem: createAchievementSystem };
})(window);
