/**
 * محرك شخصية بود التفاعلية
 * - يدعم 1,998 جملة عربية فريدة بدون تكرار
 * - تعابير وجه بكسل متزامنة مع الشبكة الأصلية (happy, wink, shock, cool, sus, sleepy, love, hyped)
 * - تتبع البؤبؤ للمؤشر والبطاقات، إكسسوارات متحركة (تاج، نوتات، شرار، عرق، قلوب، Zzz)، و16 حركة جسدية
 */
(function (global) {
  const MOVE_TO_CLASS = {
    hop: { cls: "is-bouncing", ms: 380 },
    vibe: { cls: "is-vibing", ms: 920 },
    startle: { cls: "is-startled", ms: 420 },
    flip: { cls: "is-flipping", ms: 640 },
    moonwalk: { cls: "is-moonwalk", ms: 1260 },
    squash: { cls: "is-squash", ms: 500 },
    dizzy: { cls: "is-spin-wobble", ms: 780 },
    shiver: { cls: "is-shiver", ms: 920 },
    nod: { cls: "is-nodding", ms: 700 },
    zeroG: { cls: "is-float-zero-g", ms: 2420 },
    ninja: { cls: "is-ninja-dash", ms: 660 },
    glitch: { cls: "is-glitch-jitter", ms: 540 },
    wave: { cls: "is-wave-cheer", ms: 780 },
    peek: { cls: "is-peek-look", ms: 1520 },
  };

  const ALL_ANIM_CLASSES = Object.keys(MOVE_TO_CLASS).map((k) => MOVE_TO_CLASS[k].cls);
  const CLICK_VARIETY_MOVES = ["hop", "hop", "squash", "nod", "wave", "hop", "squash", "moonwalk"];
  const CLICK_VARIETY_FACES = ["happy", "neutral", "wink", "hyped", "happy", "cool", "love", "happy"];

  function getTimePeriodKey(hour) {
    const h = typeof hour === "number" ? hour : new Date().getHours();
    if (h >= 5 && h < 12) return "morning";
    if (h >= 12 && h < 17) return "afternoon";
    if (h >= 17 && h < 22) return "evening";
    return "night";
  }

  function getTimePeriodLabel(hour) {
    const key = getTimePeriodKey(hour);
    if (key === "morning") return "صباح المحطة";
    if (key === "afternoon") return "نهار المحطة";
    if (key === "evening") return "مساء المحطة";
    return "ليل هادئ";
  }

  function getTimeAwareGreeting(hour) {
    const key = getTimePeriodKey(hour);
    if (key === "morning") {
      return "صباح الخير! لسا المحطة هادية — اختر منصتك وحيّاك.";
    }
    if (key === "afternoon") {
      return "هلا والله! نهارك سعيد — كل روابط بود الرسمية جاهزة لك.";
    }
    if (key === "evening") {
      return "مساء النور! منور محطة بود — شيك على يوتيوب وتيك توك.";
    }
    return "أهلًا بسهرانين آخر الليل! منور المحطة — JUST FOR FUN ✦";
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function createMascot(options) {
    const spriteFrames = Array.from(options.spriteFrames || []);
    const reflectionFrames = Array.from(options.reflectionFrames || []);
    const spriteStackEl = options.spriteStackEl;
    const gazePupilsEl = options.gazePupilsEl;
    const stageSlotEl = options.stageSlotEl;
    const triggerEl = options.triggerEl;
    const speechBoxEl = options.speechBoxEl;
    const speechTextEl = options.speechTextEl;
    const speechStateEl = options.speechStateEl;
    const onSpeak = options.onSpeak;
    const onComboMilestone = options.onComboMilestone;
    const getWeatherMode = options.getWeatherMode;
    const config = options.config;
    const sprites = config.sprites;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const linesBank = global.BodMascotLines || null;
    const basePool = Array.from(
      new Set([].concat(config.clickQuips || [], linesBank ? linesBank.all : []))
    );
    let deck = shuffleArray(basePool.slice());
    let deckCursor = 0;
    const heardLines = new Set();

    let isBlinking = false;
    let isMouthOpen = false;
    let isSpeaking = false;
    let blinkTimer = null;
    let talkTimer = null;
    let talkStopTimer = null;
    let idleTimer = null;
    let animClearTimer = null;
    let faceTimer = null;
    let propTimer = null;
    let chargeHoldTimer = null;
    let hoverDwellTimer = null;
    let totalClicks = 0;
    let streakCount = 0;
    let lastClickAt = 0;
    let activeKey = "idle";
    let vipUnlocked = false;
    let persistentProp = "none";
    let hoverNoticedOnce = false;
    let isChargedReady = false;
    let suppressNextClick = false;
    let suppressTimer = null;
    let isPartying = false;
    let lastFlipAt = 0;
    let lastTapAt = 0;
    let kickLiveInfo = null;

    function pickInteractiveLine() {
      if (kickLiveInfo && kickLiveInfo.isLive && Math.random() < 0.28) {
        const liveQuips = [
          "البث شغّال الحين على Kick!! حيّاك الشات نلعب ونسولف 🟢🔥",
          "لا يفوتك البث المباشر على kick.com/bodrealyt الحين!" + (kickLiveInfo.title ? " (" + kickLiveInfo.title + ")" : ""),
          kickLiveInfo.viewers > 0
            ? "في " + kickLiveInfo.viewers + " مشاهد في بث Kick الحين — انضم معنا! 🎮🟢"
            : "الستريم مولّع على Kick! تعال خلنا نكمل السهرة هناك ⚡",
        ];
        return liveQuips[Math.floor(Math.random() * liveQuips.length)];
      }

      if (linesBank && linesBank.context && Math.random() < 0.18) {
        const wMode = typeof getWeatherMode === "function" ? getWeatherMode() : "rain";
        const pKey = getTimePeriodKey();
        const candidates = [].concat(
          linesBank.context[wMode] || [],
          linesBank.context[pKey] || []
        );
        const fresh = candidates.filter((line) => !heardLines.has(line));
        if (fresh.length > 0) {
          return fresh[Math.floor(Math.random() * fresh.length)];
        }
      }

      if (deck.length === 0) {
        return config.defaultLine || "هلا والله! JUST FOR FUN ✦";
      }

      if (deckCursor >= deck.length) {
        deck = shuffleArray(basePool.slice());
        deckCursor = 0;
      }

      const nextLine = deck[deckCursor];
      deckCursor += 1;
      return nextLine;
    }

    function syncSpriteSources() {
      const bindGroup = (els) => {
        els.forEach((el) => {
          const frame = el.getAttribute("data-frame");
          if (frame && sprites[frame] && el.getAttribute("src") !== sprites[frame]) {
            el.setAttribute("src", sprites[frame]);
          }
          if (typeof el.decode === "function") {
            el.decode().catch(function () {});
          }
        });
      };
      bindGroup(spriteFrames);
      bindGroup(reflectionFrames);
    }

    function applyFrameKey(nextKey) {
      if (activeKey === nextKey) return;
      activeKey = nextKey;

      const updateSet = (els) => {
        els.forEach((el) => {
          el.classList.toggle("is-active", el.getAttribute("data-frame") === nextKey);
        });
      };
      updateSet(spriteFrames);
      updateSet(reflectionFrames);
    }

    function renderFrame() {
      let nextKey = "idle";
      if (isBlinking && isMouthOpen) {
        nextKey = "blinkTalk";
      } else if (isBlinking) {
        nextKey = "blink";
      } else if (isMouthOpen) {
        nextKey = "talk";
      }
      if (spriteStackEl) {
        spriteStackEl.classList.toggle("is-blinking", isBlinking);
        spriteStackEl.classList.toggle("is-mouth-open", isMouthOpen);
      }
      applyFrameKey(nextKey);
    }

    function setExpression(faceName, durationMs) {
      if (!spriteStackEl) return;
      window.clearTimeout(faceTimer);
      const safeFace = faceName || "neutral";
      spriteStackEl.setAttribute("data-face", safeFace);
      if (durationMs && safeFace !== "neutral") {
        faceTimer = window.setTimeout(() => {
          spriteStackEl.setAttribute("data-face", "neutral");
        }, durationMs);
      }
    }

    function setProp(propName, durationMs, persist) {
      if (!spriteStackEl) return;
      window.clearTimeout(propTimer);
      const nextProp = propName || "none";
      if (persist) persistentProp = nextProp;
      spriteStackEl.setAttribute("data-prop", nextProp);
      if (durationMs && !persist) {
        propTimer = window.setTimeout(() => {
          spriteStackEl.setAttribute("data-prop", persistentProp);
        }, durationMs);
      }
    }

    function setEyeGaze(gx, gy) {
      if (!gazePupilsEl || reducedMotion.matches) return;
      const cx = Math.max(-4, Math.min(4, gx));
      const cy = Math.max(-4, Math.min(4, gy));
      gazePupilsEl.setAttribute("transform", "translate(" + cx.toFixed(1) + " " + cy.toFixed(1) + ")");
    }

    function triggerBlinkNow(doubleBlink) {
      if (reducedMotion.matches) return;
      isBlinking = true;
      renderFrame();
      window.setTimeout(() => {
        isBlinking = false;
        renderFrame();
        if (doubleBlink) {
          window.setTimeout(() => {
            isBlinking = true;
            renderFrame();
            window.setTimeout(() => {
              isBlinking = false;
              renderFrame();
            }, 110);
          }, 140);
        }
      }, 130);
    }

    function scheduleNextBlink() {
      window.clearTimeout(blinkTimer);
      if (reducedMotion.matches) return;

      const delay = 2200 + Math.random() * 3200;
      blinkTimer = window.setTimeout(() => {
        triggerBlinkNow(Math.random() < 0.28);
        scheduleNextBlink();
      }, delay);
    }

    function spawnFloatBadge(text, variant) {
      if (!stageSlotEl || reducedMotion.matches || !text) return;
      const badge = document.createElement("span");
      badge.className = "mascot-float-badge" + (variant ? " is-" + variant : "");
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = text;
      stageSlotEl.appendChild(badge);
      window.setTimeout(() => badge.remove(), 980);
    }

    function playAnimClass(className, durationMs) {
      if (!triggerEl || reducedMotion.matches) return;
      window.clearTimeout(animClearTimer);
      ALL_ANIM_CLASSES.forEach((cls) => triggerEl.classList.remove(cls));
      void triggerEl.offsetWidth;
      triggerEl.classList.add(className);
      animClearTimer = window.setTimeout(() => {
        triggerEl.classList.remove(className);
      }, durationMs);
    }

    function playMove(moveName, line, badgeText, badgeVariant, stateLabel, faceName, propName) {
      const entry = MOVE_TO_CLASS[moveName] || MOVE_TO_CLASS.hop;
      const dur = Math.max(2600, entry.ms + 1400);
      playAnimClass(entry.cls, entry.ms);
      if (faceName) setExpression(faceName, dur);
      if (propName) setProp(propName, dur);
      if (badgeText) spawnFloatBadge(badgeText, badgeVariant || "amber");
      if (line) speak(line, dur, { stateLabel: stateLabel || "ACTION!" });
    }

    function resetIdleAutonomy() {
      window.clearTimeout(idleTimer);
      if (reducedMotion.matches) return;

      idleTimer = window.setTimeout(() => {
        if (!document.hidden && !isSpeaking) {
          const line = pickInteractiveLine();
          const pKey = getTimePeriodKey();
          triggerBlinkNow(true);
          if (pKey === "night" && Math.random() < 0.45) {
            setExpression("sleepy", 3400);
            setProp("zzz", 3400);
          } else {
            setEyeGaze(-4, -1);
          }
          playAnimClass("is-peek-look", 1500);
          speak(line, 3000, { silent: true, stateLabel: "THOUGHT" });
        }
        resetIdleAutonomy();
      }, 21000);
    }

    function stopTalking() {
      window.clearTimeout(talkTimer);
      window.clearTimeout(talkStopTimer);
      talkTimer = null;
      isSpeaking = false;
      isMouthOpen = false;
      if (spriteStackEl) spriteStackEl.classList.remove("is-talking-bob");
      if (speechBoxEl) speechBoxEl.classList.remove("is-speaking");
      if (speechStateEl) {
        speechStateEl.textContent = kickLiveInfo && kickLiveInfo.isLive
          ? "LIVE • KICK"
          : (vipUnlocked ? "VIP ★" : "STANDBY");
      }
      renderFrame();
    }

    function scheduleNextSyllable() {
      if (!isSpeaking || reducedMotion.matches) return;
      const stepMs = 105 + Math.floor(Math.random() * 75);
      talkTimer = window.setTimeout(() => {
        isMouthOpen = !isMouthOpen;
        renderFrame();
        scheduleNextSyllable();
      }, stepMs);
    }

    function speak(line, durationMs, opts) {
      const duration = durationMs || 2600;
      const optionsObj = opts || {};
      if (line) {
        heardLines.add(line);
        if (speechTextEl) speechTextEl.textContent = line;
      }

      if (!optionsObj.silent && typeof onSpeak === "function") {
        onSpeak();
      }

      if (reducedMotion.matches) {
        isMouthOpen = false;
        renderFrame();
        return;
      }

      window.clearTimeout(talkTimer);
      window.clearTimeout(talkStopTimer);

      isSpeaking = true;
      isMouthOpen = true;
      if (spriteStackEl) spriteStackEl.classList.add("is-talking-bob");
      if (speechBoxEl) speechBoxEl.classList.add("is-speaking");
      if (speechStateEl) speechStateEl.textContent = optionsObj.stateLabel || "TALKING";
      renderFrame();

      scheduleNextSyllable();
      talkStopTimer = window.setTimeout(stopTalking, duration);
    }

    function setLookAtShowcase(active) {
      if (!triggerEl || reducedMotion.matches) return;
      triggerEl.classList.toggle("look-towards-kiosk", Boolean(active));
      setEyeGaze(active ? -4 : 0, 0);
      if (active) setExpression("happy", 2200);
    }

    function setPointerLook(nx, ny) {
      if (!triggerEl || reducedMotion.matches) return;
      const clampedX = Math.max(-1, Math.min(1, nx));
      const clampedY = Math.max(-1, Math.min(1, ny));
      triggerEl.style.setProperty("--look-x", (clampedX * 4).toFixed(2) + "px");
      triggerEl.style.setProperty("--look-rot", (clampedX * 1.4 - clampedY * 0.6).toFixed(2) + "deg");
      setEyeGaze(clampedX * 4, clampedY * 3.5);
    }

    function setPartyMode(active) {
      const next = Boolean(active);
      if (!triggerEl || reducedMotion.matches) {
        isPartying = false;
        return;
      }
      triggerEl.classList.toggle("is-partying", next);
      if (next) {
        isPartying = true;
        setExpression("hyped", 9500);
        setProp("notes", 9500);
      } else if (isPartying) {
        isPartying = false;
        setExpression("neutral");
        setProp(persistentProp);
      }
    }

    function setCrownGlow(active) {
      if (!triggerEl) return;
      triggerEl.classList.toggle("is-crown-glow", Boolean(active));
      if (active) setProp("crown", null, true);
    }

    function reactToLightning(manual) {
      if (reducedMotion.matches) return;
      playAnimClass("is-startled", 420);
      setExpression("shock", 1300);
      setProp("sweat", 1300);
      triggerBlinkNow(false);
      if (manual) {
        spawnFloatBadge("⚡", "cyan");
      }
    }

    function celebrate(kind, line) {
      if (kind === "vip") {
        vipUnlocked = true;
        if (triggerEl) triggerEl.classList.add("is-vip-glow");
        setExpression("cool", 3600);
        setProp("sparks", 2400);
        spawnFloatBadge("VIP ★", "gold");
      } else if (kind === "bus") {
        setExpression("hyped", 2800);
        spawnFloatBadge("🚌💨", "cyan");
      } else if (kind === "charge") {
        setExpression("hyped", 3000);
        setProp("sparks", 2800);
        spawnFloatBadge("100% ⚡", "gold");
      } else if (kind === "party") {
        setExpression("happy", 3000);
        setProp("notes", 3000);
        spawnFloatBadge("🪩 GG!", "gold");
      } else {
        setExpression("happy", 2600);
        spawnFloatBadge("JUST FOR FUN ✦", "gold");
      }
      playAnimClass("is-vibing", 920);
      if (line) speak(line, 3000, { stateLabel: "HYPED!" });
    }

    function suppressClickBriefly() {
      suppressNextClick = true;
      window.clearTimeout(suppressTimer);
      suppressTimer = window.setTimeout(() => {
        suppressNextClick = false;
      }, 160);
    }

    function hopAndQuip() {
      if (suppressNextClick) {
        suppressNextClick = false;
        window.clearTimeout(suppressTimer);
        return;
      }

      const now = Date.now();
      totalClicks += 1;
      streakCount = now - lastClickAt < 1350 ? streakCount + 1 : 1;
      lastClickAt = now;
      resetIdleAutonomy();

      if (totalClicks === 10 && !vipUnlocked) {
        celebrate("vip", "وصلت ١٠ نقرات! فتحت هالة الـ VIP الذهبية في المحطة 🏆✨");
        if (typeof onComboMilestone === "function") onComboMilestone("vip");
        return;
      }

      if (streakCount === 5) {
        celebrate("vibe", "خلاص خلاص لا تدغدغني 😂 بس والله أحلى زائر بالمحطة!");
        if (typeof onComboMilestone === "function") onComboMilestone("combo");
        return;
      }

      if (streakCount >= 12) {
        streakCount = 0;
        playMove("dizzy", "دوّختني من كثر الضغط يا أسطورة 😂😵‍💫", "DIZZY 😵‍💫", "cyan", "DIZZY!", "shock", "sweat");
        if (typeof onComboMilestone === "function") onComboMilestone("dizzy");
        return;
      }

      const badges = ["✦", "GG!", "+1 FUN", "⚡", "🔥", "😎"];
      spawnFloatBadge(badges[totalClicks % badges.length], totalClicks % 2 === 0 ? "amber" : "cyan");
      const move = CLICK_VARIETY_MOVES[totalClicks % CLICK_VARIETY_MOVES.length];
      const face = CLICK_VARIETY_FACES[totalClicks % CLICK_VARIETY_FACES.length];
      const moveSpec = MOVE_TO_CLASS[move];
      playAnimClass(moveSpec.cls, moveSpec.ms);
      setExpression(face, 2800);
      if (face === "love") setProp("heart", 2200);

      speak(pickInteractiveLine(), 2900);
    }

    function startHoldCharge() {
      if (!triggerEl) return;
      window.clearTimeout(chargeHoldTimer);
      isChargedReady = false;
      chargeHoldTimer = window.setTimeout(() => {
        isChargedReady = true;
        triggerEl.classList.add("is-charging");
        setExpression("hyped");
        setProp("sparks");
        spawnFloatBadge("CHARGING...", "cyan");
        if (speechStateEl) speechStateEl.textContent = "CHARGING";
      }, 450);
    }

    function releaseHoldCharge(e) {
      if (!triggerEl) return;
      window.clearTimeout(chargeHoldTimer);
      if (isChargedReady) {
        isChargedReady = false;
        triggerEl.classList.remove("is-charging");
        suppressClickBriefly();
        resetIdleAutonomy();
        celebrate("charge", "شحنتني بطاقة ١٠٠٪! خلنا نولّعها في المحطة! 🔋⚡");
        if (typeof onComboMilestone === "function") onComboMilestone("charge");
        return;
      }
      if (e && (e.pointerType === "touch" || e.type === "touchend")) {
        const now = Date.now();
        if (lastTapAt && now - lastTapAt < 360) {
          lastTapAt = 0;
          suppressClickBriefly();
          handleDoubleClick();
        } else {
          lastTapAt = now;
        }
      }
    }

    function handleDoubleClick() {
      const now = Date.now();
      if (now - lastFlipAt < 500) return;
      lastFlipAt = now;
      suppressNextClick = false;
      window.clearTimeout(suppressTimer);
      resetIdleAutonomy();
      playMove("flip", "شقلبة بود الأسطورية! 10/10 🤸✨", "360° 🤸", "amber", "FLIP!", "wink");
      if (typeof onComboMilestone === "function") onComboMilestone("flip");
    }

    syncSpriteSources();
    const initialGreeting = getTimeAwareGreeting();
    heardLines.add(initialGreeting);
    if (speechTextEl) {
      speechTextEl.textContent = initialGreeting;
    }

    if (triggerEl) {
      triggerEl.addEventListener("click", hopAndQuip);
      triggerEl.addEventListener("dblclick", handleDoubleClick);
      triggerEl.addEventListener("contextmenu", (e) => e.preventDefault());
      if (window.PointerEvent) {
        triggerEl.addEventListener("pointerdown", startHoldCharge);
        triggerEl.addEventListener("pointerup", releaseHoldCharge);
        triggerEl.addEventListener("pointercancel", () => {
          window.clearTimeout(chargeHoldTimer);
          isChargedReady = false;
          lastTapAt = 0;
          triggerEl.classList.remove("is-charging");
          setExpression("neutral");
          setProp(persistentProp);
        });
        triggerEl.addEventListener("pointerleave", () => {
          window.clearTimeout(chargeHoldTimer);
          window.clearTimeout(hoverDwellTimer);
          if (isChargedReady) releaseHoldCharge();
        });
      } else {
        triggerEl.addEventListener("mousedown", startHoldCharge);
        triggerEl.addEventListener("mouseup", releaseHoldCharge);
        triggerEl.addEventListener("touchstart", startHoldCharge, { passive: true });
        triggerEl.addEventListener("touchend", releaseHoldCharge);
        triggerEl.addEventListener("mouseleave", () => {
          window.clearTimeout(chargeHoldTimer);
          window.clearTimeout(hoverDwellTimer);
          if (isChargedReady) releaseHoldCharge();
        });
      }
      triggerEl.addEventListener("mouseenter", () => {
        if (hoverNoticedOnce) return;
        hoverDwellTimer = window.setTimeout(() => {
          if (hoverNoticedOnce || isSpeaking) return;
          hoverNoticedOnce = true;
          triggerBlinkNow(true);
          playMove("peek", "أحس أحد يطالعني… 👀 جرب تضغط عليّ أو تظل ضاغط!", "👀", "cyan", null, "sus");
        }, 1800);
      });
    }

    scheduleNextBlink();
    resetIdleAutonomy();

    const handleMotionChange = () => {
      if (reducedMotion.matches) {
        window.clearTimeout(blinkTimer);
        window.clearTimeout(idleTimer);
        isBlinking = false;
        setPartyMode(false);
        setExpression("neutral");
        setProp("none");
        stopTalking();
        setLookAtShowcase(false);
      } else {
        scheduleNextBlink();
        resetIdleAutonomy();
      }
    };
    if (typeof reducedMotion.addEventListener === "function") {
      reducedMotion.addEventListener("change", handleMotionChange);
    } else if (typeof reducedMotion.addListener === "function") {
      reducedMotion.addListener(handleMotionChange);
    }

    function setKickLiveState(info, justWentLive) {
      kickLiveInfo = info && info.isLive ? info : null;
      if (kickLiveInfo && justWentLive) {
        setExpression("hyped", 3800);
        setProp("sparks", 3400);
        spawnFloatBadge("LIVE 🟢", "gold");
        playAnimClass("is-vibing", 920);
        speak(
          "ولّعنا البث المباشر الآن على Kick!! تعالوا الشات 🔥🎮" +
            (kickLiveInfo.title ? " — " + kickLiveInfo.title : ""),
          3600,
          { stateLabel: "LIVE • KICK" }
        );
      } else if (!isSpeaking && speechStateEl) {
        speechStateEl.textContent = kickLiveInfo ? "LIVE • KICK" : (vipUnlocked ? "VIP ★" : "STANDBY");
      }
    }

    return {
      speak: speak,
      sayNextLine: hopAndQuip,
      playMove: playMove,
      setExpression: setExpression,
      setProp: setProp,
      setEyeGaze: setEyeGaze,
      setLookAtShowcase: setLookAtShowcase,
      setPointerLook: setPointerLook,
      setPartyMode: setPartyMode,
      setCrownGlow: setCrownGlow,
      setKickLiveState: setKickLiveState,
      reactToLightning: reactToLightning,
      celebrate: celebrate,
      spawnFloatBadge: spawnFloatBadge,
      resetIdleAutonomy: resetIdleAutonomy,
      getTimePeriodKey: getTimePeriodKey,
      getTimePeriodLabel: getTimePeriodLabel,
      getTotalClicks: function () { return totalClicks; },
      getHeardCount: function () { return heardLines.size; },
      getPoolSize: function () { return basePool.length; },
      isSpeaking: function () {
        return isSpeaking;
      },
    };
  }

  global.BodMascot = { createMascot: createMascot };
})(window);
