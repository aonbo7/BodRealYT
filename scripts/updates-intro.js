/**
 * شاشة الترحيب والانترو التفاعلي لمحطة Bod Real
 * - مرحلة 1: انترو محطة منتصف الليل (أفق مدينة ليلية، انعكاسات المطر، مرور باص BOD 404، برق متفرع، وطيف صوتي حي)
 * - مرحلة 2: واجهة التحديثات مع جدول المميزات المتحرك
 * - مرحلة 3: شاشة تحميل دخول سريعة بعد الضغط على «إلغاء» للانتقال إلى الصفحة الرئيسية
 * - يظهر تلقائيًا مرة واحدة فقط عند كل تحديث جديد
 */
(function (global) {
  const STORAGE_SEEN_KEY = "bodreal_intro_seen_ver_v1";

  const ICON_PATHS = {
    ai: '<path d="M12 3a3 3 0 0 1 3 3v1h2a3 3 0 0 1 3 3v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-4a3 3 0 0 1 3-3h2V6a3 3 0 0 1 3-3Z" /><circle cx="9.5" cy="12.5" r="1" fill="currentColor" stroke="none" /><circle cx="14.5" cy="12.5" r="1" fill="currentColor" stroke="none" />',
    analytics: '<line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />',
    game: '<rect x="2" y="6" width="20" height="12" rx="4" /><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01" />',
    ticket: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z" /><path d="M13 6v12" />',
    radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" /><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" /><circle cx="12" cy="12" r="2" /><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" /><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />',
    kick: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />',
    palette: '<circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />',
    obs: '<rect x="2" y="4" width="20" height="14" rx="2" /><path d="M8 21h8M12 18v3" />',
  };

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {}
  }

  function createUpdatesIntroController(options) {
    const data = options.data || global.BOD_UPDATES;
    const audio = options.audio;
    const shellEl = options.shellEl;
    const onDismiss = options.onDismiss;
    const onToggleAmbient = options.onToggleAmbient;

    const overlayEl = document.getElementById("update-intro-overlay");
    const arrivalStageEl = document.getElementById("intro-arrival-stage");
    const arrivalCanvasEl = document.getElementById("intro-arrival-canvas");
    const portalEmblemEl = document.getElementById("intro-portal-emblem");
    const cinemaVerEl = document.getElementById("intro-cinema-ver");
    const arrivalStatusEl = document.getElementById("intro-arrival-status");
    const arrivalLoaderEl = document.getElementById("intro-arrival-loader");
    const arrivalPhaseLabelEl = document.getElementById("intro-arrival-phase-label");
    const arrivalPctEl = document.getElementById("intro-arrival-pct");
    const arrivalFillEl = document.getElementById("intro-arrival-fill");
    const arrivalAudioPillEl = document.getElementById("intro-arrival-audio-pill");
    const arrivalAudioTextEl = document.getElementById("intro-arrival-audio-text");

    const panelEl = document.getElementById("intro-stage-panel");
    const fxCanvas = document.getElementById("intro-fx-canvas");
    const verBadgeEl = document.getElementById("intro-ver-badge");
    const datePillEl = document.getElementById("intro-date-pill");
    const codenameEl = document.getElementById("intro-codename");
    const mainTitleEl = document.getElementById("intro-main-title");
    const subtitleEl = document.getElementById("intro-subtitle");
    const mascotFrameEl = document.getElementById("intro-mascot-frame");
    const mascotLineEl = document.getElementById("intro-mascot-line");
    const bootStatusEl = document.getElementById("intro-boot-status");
    const bootPctEl = document.getElementById("intro-boot-pct");
    const statsStripEl = document.getElementById("intro-stats-strip");
    const tableCountEl = document.getElementById("intro-table-count");
    const filterBarEl = document.getElementById("intro-filter-bar");
    const tbodyEl = document.getElementById("intro-updates-tbody");
    const panelAudioPillEl = document.getElementById("intro-panel-audio-pill");
    const panelAudioTextEl = document.getElementById("intro-panel-audio-text");
    const replayBtnEl = document.getElementById("intro-replay-fx-btn");
    const closeXBtnEl = document.getElementById("intro-close-x");
    const cancelBtnEl = document.getElementById("intro-cancel-btn");
    const ambientBtnEl = document.getElementById("intro-ambient-btn");
    const ambientLabelEl = document.getElementById("intro-ambient-label");
    const footerVerEl = document.getElementById("footer-updates-ver");

    const departureStageEl = document.getElementById("intro-departure-stage");
    const departureStatusEl = document.getElementById("intro-departure-status");
    const departureFillEl = document.getElementById("intro-departure-fill");
    const departurePctEl = document.getElementById("intro-departure-pct");

    if (!overlayEl || !data) {
      document.body.classList.remove("is-intro-active");
      return {
        isOpen: function () { return false; },
        open: function () {},
        close: function () {},
        shouldAutoOpen: function () { return false; },
        syncAmbientUi: function () {},
      };
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fftBins = typeof Uint8Array !== "undefined" ? new Uint8Array(32) : null;
    let isOpenState = false;
    let isClosingState = false;
    let currentPhase = "idle"; // "idle" | "loading" | "panel" | "departure"
    let activeCategory = "all";
    let talkTimer = null;
    let arrivalHideTimer = null;
    let loadingRaf = null;
    let loadingFailsafeTimer = null;
    let departureRaf = null;
    let departureFailsafeTimer = null;
    let bootRaf = null;
    let fxRaf = null;
    let fxResizeHandler = null;
    let arrivalRaf = null;
    let arrivalResizeHandler = null;
    let loadingProgress = 0;
    let bolts = [];
    let boltAlpha = 0;
    let lightningFired = false;
    let shockwaveFired = false;
    let returnFocusEl = null;
    let loadingAudioStarted = false;
    let panelAudioStarted = false;
    let gestureUnlockBound = false;
    let loadingStartWallMs = 0;
    let audioOriginTime = null;
    let bedDelayTimer = null;

    function hydrateStaticHeader() {
      if (verBadgeEl && data.badge) verBadgeEl.textContent = data.badge;
      if (cinemaVerEl && data.badge) cinemaVerEl.textContent = data.badge;
      if (datePillEl && data.releaseDate) datePillEl.textContent = data.releaseDate;
      if (codenameEl && data.codename) codenameEl.textContent = data.codename;
      if (mainTitleEl && data.title) mainTitleEl.textContent = data.title;
      if (subtitleEl && data.subtitle) subtitleEl.textContent = data.subtitle;
      if (mascotLineEl && data.mascotLine) mascotLineEl.textContent = data.mascotLine;
      if (footerVerEl && data.badge) footerVerEl.textContent = "الجديد";

      if (statsStripEl && Array.isArray(data.stats)) {
        statsStripEl.innerHTML = "";
        data.stats.forEach(function (st, idx) {
          const card = document.createElement("div");
          card.className = "intro-stat-card";
          card.setAttribute("data-tone", st.tone || "amber");
          card.style.setProperty("--stat-delay", 140 + idx * 70 + "ms");

          const val = document.createElement("strong");
          val.className = "intro-stat-val ltr-inline";
          val.textContent = st.value;

          const lbl = document.createElement("span");
          lbl.className = "intro-stat-label";
          lbl.textContent = st.label;

          card.appendChild(val);
          card.appendChild(lbl);
          statsStripEl.appendChild(card);
        });
      }

      if (filterBarEl && Array.isArray(data.categories)) {
        filterBarEl.innerHTML = "";
        data.categories.forEach(function (cat) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "intro-filter-btn" + (cat.id === activeCategory ? " is-active" : "");
          btn.setAttribute("role", "tab");
          btn.setAttribute("aria-selected", String(cat.id === activeCategory));
          btn.setAttribute("data-intro-cat", cat.id);
          btn.textContent = cat.label;
          btn.addEventListener("click", function () {
            if (activeCategory === cat.id) return;
            activeCategory = cat.id;
            if (audio && typeof audio.playIntroRowTick === "function") {
              audio.playIntroRowTick();
            }
            syncFilterTabs();
            renderTableRows(true);
          });
          filterBarEl.appendChild(btn);
        });
      }
    }

    function syncFilterTabs() {
      if (!filterBarEl) return;
      filterBarEl.querySelectorAll("[data-intro-cat]").forEach(function (btn) {
        const isCurrent = btn.getAttribute("data-intro-cat") === activeCategory;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-selected", String(isCurrent));
      });
    }

    function renderTableRows(isFilterSwitch) {
      if (!tbodyEl) return;
      const items = Array.isArray(data.items) ? data.items : [];
      const filtered = activeCategory === "all"
        ? items
        : items.filter(function (it) { return it.category === activeCategory; });

      if (tableCountEl) {
        tableCountEl.textContent = filtered.length + " / " + items.length;
      }

      tbodyEl.innerHTML = "";
      const baseDelay = isFilterSwitch ? 20 : 250;
      const stepDelay = isFilterSwitch ? 45 : 65;

      filtered.forEach(function (item, idx) {
        const tr = document.createElement("tr");
        tr.className = "intro-table-row";
        tr.style.setProperty("--row-delay", baseDelay + idx * stepDelay + "ms");

        const tdFeature = document.createElement("td");
        const featureWrap = document.createElement("div");
        featureWrap.className = "intro-cell-feature";

        const iconBox = document.createElement("span");
        iconBox.className = "intro-row-icon";
        iconBox.setAttribute("aria-hidden", "true");
        iconBox.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
          (ICON_PATHS[item.icon] || ICON_PATHS.palette) +
          "</svg>";

        const copyBox = document.createElement("div");
        copyBox.className = "intro-row-copy";

        const titleEl = document.createElement("span");
        titleEl.className = "intro-row-title";
        titleEl.textContent = item.title;

        const descEl = document.createElement("span");
        descEl.className = "intro-row-desc";
        descEl.textContent = item.desc;

        copyBox.appendChild(titleEl);
        copyBox.appendChild(descEl);
        featureWrap.appendChild(iconBox);
        featureWrap.appendChild(copyBox);
        tdFeature.appendChild(featureWrap);

        const tdCat = document.createElement("td");
        const catChip = document.createElement("span");
        catChip.className = "intro-cat-chip";
        catChip.textContent = item.categoryLabel || "";
        tdCat.appendChild(catChip);

        const tdShortcut = document.createElement("td");
        const kbd = document.createElement("span");
        kbd.className = "intro-shortcut-kbd";
        kbd.textContent = item.shortcut || "—";
        tdShortcut.appendChild(kbd);

        const tdStatus = document.createElement("td");
        const pill = document.createElement("span");
        const stType = item.status === "live" ? "is-live" : item.status === "upgraded" ? "is-upgraded" : "is-new";
        pill.className = "intro-status-pill " + stType;
        pill.textContent = item.statusLabel || "جديد";
        tdStatus.appendChild(pill);

        tr.appendChild(tdFeature);
        tr.appendChild(tdCat);
        tr.appendChild(tdShortcut);
        tr.appendChild(tdStatus);

        tr.addEventListener("click", function () {
          if (audio && typeof audio.playIntroRowTick === "function") {
            audio.playIntroRowTick();
          }
          if (mascotLineEl) {
            mascotLineEl.textContent = "«" + item.title + "» جاهز — اضغط «إلغاء» للدخول وتجربته!";
          }
          triggerMascotTalk(950);
        });

        tbodyEl.appendChild(tr);
      });
    }

    function triggerMascotTalk(ms) {
      if (!mascotFrameEl) return;
      window.clearTimeout(talkTimer);
      mascotFrameEl.classList.add("is-talking");
      talkTimer = window.setTimeout(function () {
        mascotFrameEl.classList.remove("is-talking");
      }, ms || 1400);
    }

    function runBootProgress() {
      window.cancelAnimationFrame(bootRaf);
      overlayEl.classList.remove("is-boot-done");
      if (bootPctEl) bootPctEl.textContent = "0%";
      if (bootStatusEl) bootStatusEl.textContent = "تجهيز قائمة الإضافات...";

      if (reducedMotion.matches) {
        overlayEl.classList.add("is-boot-done");
        if (bootPctEl) bootPctEl.textContent = "100%";
        if (bootStatusEl) bootStatusEl.textContent = "كل الإضافات جاهزة للاستكشاف ✓";
        return;
      }

      window.requestAnimationFrame(function () {
        overlayEl.classList.add("is-boot-done");
      });

      const started = window.performance ? performance.now() : Date.now();
      const dur = 850;
      const tick = function (now) {
        const ts = now || Date.now();
        const progress = Math.min(1, (ts - started) / dur);
        const pct = Math.round(progress * 100);
        if (bootPctEl) bootPctEl.textContent = pct + "%";
        if (bootStatusEl && pct >= 92) {
          bootStatusEl.textContent = "كل الإضافات جاهزة للاستكشاف ✓";
        }
        if (progress < 1 && isOpenState && currentPhase === "panel") {
          bootRaf = window.requestAnimationFrame(tick);
        }
      };
      bootRaf = window.requestAnimationFrame(tick);
    }

    function buildBranchingBolts(w, h) {
      const main = [];
      let cx = w * (0.28 + Math.random() * 0.44);
      let cy = 0;
      main.push({ x: cx, y: cy });
      const steps = 9;
      for (let i = 1; i <= steps; i += 1) {
        cx += (Math.random() - 0.5) * (w * 0.08);
        cy = (h * 0.62) * (i / steps);
        main.push({ x: cx, y: cy });
      }
      const branchA = [main[3]];
      let bx = main[3].x;
      let by = main[3].y;
      for (let j = 0; j < 4; j += 1) {
        bx += (Math.random() > 0.5 ? 1 : -1) * (20 + Math.random() * 24);
        by += 26 + Math.random() * 22;
        branchA.push({ x: bx, y: by });
      }
      const branchB = [main[5]];
      let cx2 = main[5].x;
      let cy2 = main[5].y;
      for (let k = 0; k < 3; k += 1) {
        cx2 += (Math.random() > 0.5 ? -1 : 1) * (18 + Math.random() * 20);
        cy2 += 24 + Math.random() * 18;
        branchB.push({ x: cx2, y: cy2 });
      }
      return [main, branchA, branchB];
    }

    function stopArrivalCanvas() {
      window.cancelAnimationFrame(arrivalRaf);
      arrivalRaf = null;
      if (arrivalResizeHandler) {
        window.removeEventListener("resize", arrivalResizeHandler);
        arrivalResizeHandler = null;
      }
    }

    function startArrivalCanvas() {
      stopArrivalCanvas();
      if (!arrivalCanvasEl || reducedMotion.matches) return;
      const ctx = arrivalCanvasEl.getContext("2d");
      if (!ctx) return;

      let w = 0;
      let h = 0;
      let rain = [];
      let ripples = [];
      let buildings = [];
      let roadScroll = 0;

      const resize = function () {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth;
        h = window.innerHeight;
        arrivalCanvasEl.width = Math.floor(w * dpr);
        arrivalCanvasEl.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        rain = Array.from({ length: 92 }, function (_, idx) {
          return {
            x: Math.random() * (w + 80),
            y: Math.random() * h,
            len: 13 + Math.random() * 20,
            speed: 8 + Math.random() * 7.5,
            alpha: 0.12 + Math.random() * 0.28,
            amber: idx % 4 === 0,
            hitY: h * (0.68 + Math.random() * 0.28),
          };
        });

        // Distant night skyline buildings
        buildings = [];
        let bx = 0;
        while (bx < w + 40) {
          const bw = 26 + Math.random() * 44;
          const bh = 28 + Math.random() * 88;
          const windows = [];
          for (let wy = 8; wy < bh - 10; wy += 11) {
            for (let wx = 5; wx < bw - 8; wx += 9) {
              if (Math.random() > 0.62) {
                windows.push({
                  rx: wx,
                  ry: wy,
                  amber: Math.random() > 0.35,
                  alpha: 0.16 + Math.random() * 0.32,
                });
              }
            }
          }
          buildings.push({ x: bx, w: bw, h: bh, windows: windows });
          bx += bw + 3 + Math.random() * 8;
        }
        ripples = [];
      };

      resize();
      arrivalResizeHandler = resize;
      window.addEventListener("resize", arrivalResizeHandler, { passive: true });

      const render = function () {
        if (!isOpenState || (currentPhase !== "loading" && currentPhase !== "idle")) {
          stopArrivalCanvas();
          return;
        }
        ctx.clearRect(0, 0, w, h);

        const horizonY = h * 0.65;
        const cx = w * 0.5;
        const flashBoost = boltAlpha * 0.28;

        // 1. Sky ambient glow + overhead streetlamp volumetric cone
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        skyGrad.addColorStop(0, "rgba(4, 6, 12, 0)");
        skyGrad.addColorStop(1, "rgba(240, 177, 66, " + (0.06 + flashBoost * 0.25) + ")");
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, horizonY);

        const lampGrad = ctx.createRadialGradient(w * 0.82, h * 0.12, 10, w * 0.82, h * 0.34, Math.max(w, h) * 0.52);
        lampGrad.addColorStop(0, "rgba(240, 177, 66, 0.18)");
        lampGrad.addColorStop(0.45, "rgba(240, 177, 66, 0.05)");
        lampGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = lampGrad;
        ctx.fillRect(0, 0, w, h);

        // 2. Parallax Distant City Skyline + Wet Asphalt Reflection
        for (let i = 0; i < buildings.length; i += 1) {
          const b = buildings[i];
          const topY = horizonY - b.h;
          ctx.fillStyle = flashBoost > 0.05 ? "rgba(18, 26, 40, 0.95)" : "rgba(10, 13, 22, 0.92)";
          ctx.fillRect(b.x, topY, b.w, b.h);
          for (let j = 0; j < b.windows.length; j += 1) {
            const win = b.windows[j];
            ctx.fillStyle = win.amber
              ? "rgba(240, 177, 66, " + (win.alpha + flashBoost * 0.2) + ")"
              : "rgba(76, 201, 240, " + (win.alpha * 0.85) + ")";
            ctx.fillRect(b.x + win.rx, topY + win.ry, 4, 5);
            // Faint wet reflection on asphalt
            ctx.fillStyle = win.amber
              ? "rgba(240, 177, 66, " + (win.alpha * 0.18) + ")"
              : "rgba(76, 201, 240, " + (win.alpha * 0.14) + ")";
            ctx.fillRect(b.x + win.rx, horizonY + (b.h - win.ry) * 0.42, 4, 4);
          }
        }

        // 3. 3D Perspective Wet Asphalt Highway
        const speedMult = 1.2 + loadingProgress * 4.4;
        roadScroll = (roadScroll + 0.017 * speedMult) % 1;

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, horizonY, w, h - horizonY);
        ctx.clip();

        const roadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
        roadGrad.addColorStop(0, "rgba(10, 13, 21, 0.92)");
        roadGrad.addColorStop(1, "rgba(4, 5, 10, 0.99)");
        ctx.fillStyle = roadGrad;
        ctx.fillRect(0, horizonY, w, h - horizonY);

        [-2.4, -1.25, -0.48, 0.48, 1.25, 2.4].forEach(function (lane, idx) {
          ctx.strokeStyle = Math.abs(lane) < 0.6
            ? "rgba(240, 177, 66, 0.34)"
            : "rgba(76, 201, 240, 0.14)";
          ctx.lineWidth = idx === 2 || idx === 3 ? 1.6 : 1;
          ctx.beginPath();
          ctx.moveTo(cx + lane * 14, horizonY);
          ctx.lineTo(cx + lane * (w * 0.64), h);
          ctx.stroke();
        });

        for (let r = 0; r < 11; r += 1) {
          const t = ((r / 11) + roadScroll) % 1;
          const easeT = t * t;
          const ry = horizonY + easeT * (h - horizonY);
          ctx.strokeStyle = "rgba(238, 240, 245, " + (0.04 + easeT * 0.12) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, ry);
          ctx.lineTo(w, ry);
          ctx.stroke();

          const dashH = 6 + easeT * 20;
          ctx.fillStyle = "rgba(240, 177, 66, " + (0.14 + easeT * 0.5) + ")";
          ctx.fillRect(cx - 2, ry, 4, dashH);
        }
        ctx.restore();

        // Horizon neon seam line
        const seamGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
        seamGrad.addColorStop(0, "rgba(76, 201, 240, 0)");
        seamGrad.addColorStop(0.5, "rgba(240, 177, 66, " + (0.58 + flashBoost) + ")");
        seamGrad.addColorStop(1, "rgba(76, 201, 240, 0)");
        ctx.strokeStyle = seamGrad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.lineTo(w, horizonY);
        ctx.stroke();

        // 4. Detailed Passing Midnight Bus (BOD 404) + Headlight Beams + Puddle Reflection (32% -> 78%)
        if (loadingProgress >= 0.30 && loadingProgress <= 0.80) {
          const busT = (loadingProgress - 0.30) / 0.50;
          const busW = Math.min(206, w * 0.32);
          const busH = 60;
          const busX = -busW - 160 + busT * (w + busW + 340);
          const busY = horizonY - busH + 6;

          // Volumetric golden headlight cone + wet asphalt shimmer
          const beam = ctx.createLinearGradient(busX + busW, busY + busH * 0.7, busX + busW + 250, busY + busH * 0.9);
          beam.addColorStop(0, "rgba(255, 224, 140, 0.42)");
          beam.addColorStop(1, "rgba(240, 177, 66, 0)");
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(busX + busW - 4, busY + busH * 0.62);
          ctx.lineTo(busX + busW + 250, busY + busH * 0.3);
          ctx.lineTo(busX + busW + 250, busY + busH * 1.24);
          ctx.lineTo(busX + busW - 4, busY + busH * 0.88);
          ctx.closePath();
          ctx.fill();

          // Wet ground puddle glow beneath bus
          const puddleGlow = ctx.createRadialGradient(busX + busW * 0.55, horizonY + 12, 8, busX + busW * 0.55, horizonY + 16, busW * 0.9);
          puddleGlow.addColorStop(0, "rgba(240, 177, 66, 0.25)");
          puddleGlow.addColorStop(1, "rgba(240, 177, 66, 0)");
          ctx.fillStyle = puddleGlow;
          ctx.fillRect(busX - 40, horizonY, busW + 240, 44);

          // Bus silhouette + amber roof sign + glowing windows + wheels
          ctx.fillStyle = "#0e121b";
          ctx.strokeStyle = "rgba(240, 177, 66, 0.72)";
          ctx.lineWidth = 1.5;
          ctx.fillRect(busX, busY, busW, busH);
          ctx.strokeRect(busX, busY, busW, busH);

          ctx.fillStyle = "rgba(240, 177, 66, 0.9)";
          ctx.fillRect(busX + busW * 0.3, busY - 8, busW * 0.4, 8);
          ctx.fillStyle = "rgba(76, 201, 240, 0.54)";
          for (let win = 0; win < 4; win += 1) {
            ctx.fillRect(busX + 14 + win * ((busW - 38) / 4), busY + 11, (busW - 56) / 4, 18);
          }
          ctx.fillStyle = "rgba(240, 177, 66, 0.55)";
          ctx.fillRect(busX + 6, busY + 37, busW - 12, 3);
          ctx.fillStyle = "#ffe59e";
          ctx.fillRect(busX + busW - 4, busY + busH - 18, 7, 8);
          ctx.fillStyle = "#e5484d";
          ctx.fillRect(busX - 3, busY + busH - 18, 4, 8);

          // Wheels
          ctx.fillStyle = "#07080d";
          ctx.strokeStyle = "rgba(238, 240, 245, 0.4)";
          [busX + 26, busX + busW - 30].forEach(function (wx) {
            ctx.beginPath();
            ctx.arc(wx, busY + busH, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
        }

        // 5. Branching Cyan Lightning Strike
        if (boltAlpha > 0.01 && bolts.length > 0) {
          ctx.save();
          ctx.shadowColor = "#4cc9f0";
          ctx.shadowBlur = 20;
          bolts.forEach(function (pts, idx) {
            if (pts.length < 2) return;
            ctx.strokeStyle = idx === 0
              ? "rgba(210, 248, 255, " + boltAlpha + ")"
              : "rgba(76, 201, 240, " + (boltAlpha * 0.72) + ")";
            ctx.lineWidth = idx === 0 ? 2.6 : 1.4;
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let b = 1; b < pts.length; b += 1) {
              ctx.lineTo(pts[b].x, pts[b].y);
            }
            ctx.stroke();
          });
          ctx.restore();
          boltAlpha *= 0.85;
        }

        // 6. Real-Time 64-Bar Audio-Reactive Orbital Spectrum Crown
        const hasBins = fftBins && audio && typeof audio.getAnalyserBins === "function" && audio.getAnalyserBins(fftBins);
        const portalRect = portalEmblemEl ? portalEmblemEl.getBoundingClientRect() : null;
        const ringCx = portalRect && portalRect.width > 0 ? (portalRect.left + portalRect.width / 2) : w * 0.5;
        const ringCy = portalRect && portalRect.height > 0 ? (portalRect.top + portalRect.height / 2) : h * 0.4;
        const baseRadius = portalRect && portalRect.width > 0 ? portalRect.width * 0.52 : 112;

        const barCount = 64;
        const spinOffset = Date.now() * 0.00045;
        ctx.save();
        for (let i = 0; i < barCount; i += 1) {
          const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2 + spinOffset;
          const rawBin = hasBins ? fftBins[i % 24] : (48 + Math.sin(Date.now() * 0.01 + i) * 32);
          const mag = Math.max(3, (rawBin / 255) * 30);
          const x1 = ringCx + Math.cos(angle) * baseRadius;
          const y1 = ringCy + Math.sin(angle) * baseRadius;
          const x2 = ringCx + Math.cos(angle) * (baseRadius + mag);
          const y2 = ringCy + Math.sin(angle) * (baseRadius + mag);
          ctx.strokeStyle = i % 3 === 0 ? "rgba(76, 201, 240, 0.82)" : "rgba(240, 177, 66, 0.78)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();

        // 7. Rain Streaks & Ground Puddle Splash Ripples
        ctx.lineWidth = 1;
        for (let r = 0; r < rain.length; r += 1) {
          const d = rain[r];
          const spd = d.speed * (1.1 + loadingProgress * 0.4);
          d.x -= spd * 0.14;
          d.y += spd;
          if (d.y >= d.hitY) {
            if (ripples.length < 24 && Math.random() > 0.55) {
              ripples.push({ x: d.x, y: d.hitY, rx: 2, alpha: 0.45, amber: d.amber });
            }
            d.y = -20;
            d.x = Math.random() * (w + 80);
          }
          ctx.strokeStyle = d.amber
            ? "rgba(240, 177, 66, " + (d.alpha * 0.85) + ")"
            : "rgba(186, 224, 248, " + d.alpha + ")";
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * 0.14, d.y + d.len);
          ctx.stroke();
        }

        for (let rp = ripples.length - 1; rp >= 0; rp -= 1) {
          const rip = ripples[rp];
          rip.rx += 0.55;
          rip.alpha *= 0.9;
          if (rip.alpha < 0.04) {
            ripples.splice(rp, 1);
            continue;
          }
          ctx.strokeStyle = rip.amber
            ? "rgba(240, 177, 66, " + rip.alpha + ")"
            : "rgba(76, 201, 240, " + rip.alpha + ")";
          ctx.beginPath();
          ctx.ellipse(rip.x, rip.y, rip.rx, rip.rx * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        arrivalRaf = window.requestAnimationFrame(render);
      };

      arrivalRaf = window.requestAnimationFrame(render);
    }

    function stopCanvasFx() {
      window.cancelAnimationFrame(fxRaf);
      fxRaf = null;
      if (fxResizeHandler) {
        window.removeEventListener("resize", fxResizeHandler);
        fxResizeHandler = null;
      }
    }

    function startCanvasFx() {
      stopCanvasFx();
      if (!fxCanvas || reducedMotion.matches) return;
      const ctx = fxCanvas.getContext("2d");
      if (!ctx) return;

      let particles = [];
      const resize = function () {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = window.innerWidth;
        const h = window.innerHeight;
        fxCanvas.width = Math.floor(w * dpr);
        fxCanvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        particles = Array.from({ length: 40 }, function (_, idx) {
          return {
            x: Math.random() * w,
            y: Math.random() * h,
            vy: 0.4 + Math.random() * 0.9,
            vx: (Math.random() - 0.5) * 0.25,
            r: 1.1 + Math.random() * 1.7,
            amber: idx % 2 === 0,
            alpha: 0.14 + Math.random() * 0.3,
          };
        });
      };

      resize();
      fxResizeHandler = resize;
      window.addEventListener("resize", fxResizeHandler, { passive: true });

      const render = function () {
        if (!isOpenState) {
          stopCanvasFx();
          return;
        }
        const w = window.innerWidth;
        const h = window.innerHeight;
        ctx.clearRect(0, 0, w, h);
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.y > h + 15) {
            p.y = -15;
            p.x = Math.random() * w;
          }
          ctx.fillStyle = p.amber
            ? "rgba(240, 177, 66, " + p.alpha + ")"
            : "rgba(76, 201, 240, " + p.alpha + ")";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        fxRaf = window.requestAnimationFrame(render);
      };
      fxRaf = window.requestAnimationFrame(render);
    }

    function syncAudioPills(running) {
      [
        { pill: arrivalAudioPillEl, text: arrivalAudioTextEl, on: "أجواء المحطة", wait: "أجواء المحطة جاهزة" },
        { pill: panelAudioPillEl, text: panelAudioTextEl, on: "أجواء المحطة", wait: "أجواء المحطة جاهزة" },
      ].forEach(function (pair) {
        if (!pair.pill || !pair.text) return;
        pair.pill.classList.toggle("is-playing", Boolean(running));
        pair.text.textContent = running ? pair.on : pair.wait;
      });
    }

    function playCurrentPhaseAudio() {
      if (!isOpenState || isClosingState || !audio || !audio.isSupported()) return;
      if (currentPhase === "loading" && !loadingAudioStarted) {
        loadingAudioStarted = true;
        const nowWall = window.performance ? performance.now() : Date.now();
        const elapsedSec = loadingStartWallMs > 0 ? Math.max(0, (nowWall - loadingStartWallMs) / 1000) : 0;
        if (typeof audio.playIntroLoadingSequence === "function") {
          audioOriginTime = audio.playIntroLoadingSequence(elapsedSec);
        }
      } else if (currentPhase === "panel" && !panelAudioStarted) {
        panelAudioStarted = true;
        window.clearTimeout(bedDelayTimer);
        if (loadingAudioStarted) {
          bedDelayTimer = window.setTimeout(function () {
            if (isOpenState && !isClosingState && currentPhase === "panel" && typeof audio.startIntroPanelBed === "function") {
              audio.startIntroPanelBed();
            }
          }, 1150);
        } else {
          if (typeof audio.playIntroSequence === "function") audio.playIntroSequence();
          if (typeof audio.startIntroPanelBed === "function") audio.startIntroPanelBed();
        }
      }
    }

    function unbindAutoAudioUnlock() {
      if (!gestureUnlockBound) return;
      gestureUnlockBound = false;
      document.removeEventListener("pointerdown", handleAutoAudioGesture, true);
      document.removeEventListener("click", handleAutoAudioGesture, true);
      document.removeEventListener("touchend", handleAutoAudioGesture, true);
      document.removeEventListener("keydown", handleAutoAudioGesture, true);
    }

    function handleAutoAudioGesture() {
      if (!isOpenState || isClosingState || !audio || !audio.isSupported()) {
        unbindAutoAudioUnlock();
        return;
      }
      audio.unlockIntroAudio(200).then(function (ok) {
        syncAudioPills(ok);
        if (ok) {
          unbindAutoAudioUnlock();
          playCurrentPhaseAudio();
        }
      });
    }

    function ensureAutoAudioAttempt() {
      if (!audio || !audio.isSupported()) return;
      if (audio.isContextRunning()) {
        syncAudioPills(true);
        unbindAutoAudioUnlock();
        playCurrentPhaseAudio();
        return;
      }
      if (!gestureUnlockBound) {
        gestureUnlockBound = true;
        document.addEventListener("pointerdown", handleAutoAudioGesture, true);
        document.addEventListener("click", handleAutoAudioGesture, true);
        document.addEventListener("touchend", handleAutoAudioGesture, true);
        document.addEventListener("keydown", handleAutoAudioGesture, true);
      }
      audio.unlockIntroAudio(250).then(function (ok) {
        syncAudioPills(ok);
        if (ok) {
          unbindAutoAudioUnlock();
          playCurrentPhaseAudio();
        }
      });
    }

    if (audio && typeof audio.onContextRunning === "function") {
      audio.onContextRunning(function () {
        if (!isOpenState || isClosingState) return;
        syncAudioPills(true);
        unbindAutoAudioUnlock();
        playCurrentPhaseAudio();
      });
    }

    function syncAmbientUi() {
      if (!ambientBtnEl || !ambientLabelEl || !audio) return;
      if (!audio.isSupported()) {
        ambientBtnEl.hidden = true;
        return;
      }
      const active = audio.isEnabled();
      ambientBtnEl.setAttribute("aria-pressed", String(active));
      ambientLabelEl.textContent = active ? "صوت المطر والراديو: شغال" : "تشغيل صوت المطر بعد الدخول";
    }

    function enterPanelPhase() {
      if (!isOpenState || isClosingState || currentPhase === "panel") return;
      window.cancelAnimationFrame(loadingRaf);
      window.clearTimeout(loadingFailsafeTimer);
      window.clearTimeout(arrivalHideTimer);
      currentPhase = "panel";

      overlayEl.classList.remove("is-cinema-phase", "is-departure-phase");
      overlayEl.classList.add("is-panel-phase");
      if (arrivalStageEl) {
        arrivalStageEl.classList.remove("is-loading-active");
        arrivalStageEl.setAttribute("aria-hidden", "true");
        arrivalHideTimer = window.setTimeout(function () {
          if (currentPhase === "panel" && arrivalStageEl) {
            arrivalStageEl.hidden = true;
          }
        }, reducedMotion.matches ? 20 : 440);
      }

      renderTableRows(false);
      runBootProgress();
      triggerMascotTalk(1800);
      ensureAutoAudioAttempt();

      if (cancelBtnEl) {
        window.setTimeout(function () {
          try { cancelBtnEl.focus(); } catch (_) {}
        }, 120);
      }
    }

    function runMandatoryArrivalLoading() {
      if (!isOpenState || isClosingState) return;
      window.cancelAnimationFrame(loadingRaf);
      window.clearTimeout(loadingFailsafeTimer);
      currentPhase = "loading";
      loadingProgress = 0;
      lightningFired = false;
      shockwaveFired = false;
      boltAlpha = 0;
      loadingAudioStarted = false;
      panelAudioStarted = false;

      if (arrivalLoaderEl) arrivalLoaderEl.hidden = false;
      if (arrivalStageEl) {
        arrivalStageEl.classList.remove("is-shockwave");
        arrivalStageEl.classList.add("is-loading-active");
      }

      if (reducedMotion.matches) {
        ensureAutoAudioAttempt();
        if (arrivalPctEl) arrivalPctEl.textContent = "100%";
        if (arrivalFillEl) arrivalFillEl.style.transform = "scaleX(1)";
        if (arrivalStatusEl) arrivalStatusEl.textContent = "أهلًا بك في محطة بود ✓";
        loadingFailsafeTimer = window.setTimeout(enterPanelPhase, 420);
        return;
      }

      const durationSec = 3.6;
      const durationMs = durationSec * 1000;
      loadingStartWallMs = window.performance ? performance.now() : Date.now();
      audioOriginTime = null;
      loadingFailsafeTimer = window.setTimeout(enterPanelPhase, durationMs + 450);

      ensureAutoAudioAttempt();

      const step = function (now) {
        if (!isOpenState || currentPhase !== "loading") return;
        const ts = typeof now === "number" ? now : Date.now();
        let elapsedSec;
        if (audioOriginTime !== null && audio && audio.isContextRunning() && typeof audio.getContextTime === "function") {
          elapsedSec = Math.max(0, audio.getContextTime() - audioOriginTime);
        } else {
          elapsedSec = Math.max(0, (ts - loadingStartWallMs) / 1000);
        }
        const t = Math.max(0, Math.min(1, elapsedSec / durationSec));
        loadingProgress = t;
        const pct = Math.round(t * 100);

        if (arrivalPctEl) arrivalPctEl.textContent = pct + "%";
        if (arrivalFillEl) arrivalFillEl.style.transform = "scaleX(" + t.toFixed(4) + ")";

        if (pct < 28) {
          if (arrivalStatusEl) arrivalStatusEl.textContent = "تجهيز أجواء المحطة...";
          if (arrivalPhaseLabelEl) arrivalPhaseLabelEl.textContent = "استقبال الإشارة";
        } else if (pct < 72) {
          if (arrivalStatusEl) arrivalStatusEl.textContent = "وصول باص BOD 404 على الرصيف...";
          if (arrivalPhaseLabelEl) arrivalPhaseLabelEl.textContent = "تهيئة التحديث الجديد";
        } else if (pct < 95) {
          if (arrivalStatusEl) arrivalStatusEl.textContent = "تحضير جدول التحديثات والمميزات...";
          if (arrivalPhaseLabelEl) arrivalPhaseLabelEl.textContent = "اكتمال التجهيز";
        } else {
          if (arrivalStatusEl) arrivalStatusEl.textContent = "أهلًا بك في محطة بود ✓";
          if (arrivalPhaseLabelEl) arrivalPhaseLabelEl.textContent = "جاهز";
        }

        // Branching Lightning Flash at exact t = 0.48 (1.73s)
        if (t >= 0.48 && !lightningFired) {
          lightningFired = true;
          bolts = buildBranchingBolts(window.innerWidth, window.innerHeight);
          boltAlpha = 1.0;
          if (arrivalStageEl) {
            arrivalStageEl.classList.remove("is-flashing");
            void arrivalStageEl.offsetWidth;
            arrivalStageEl.classList.add("is-flashing");
          }
        }

        // Portal Shockwave Pulse right before opening Update Table (t = 0.96 -> 3.46s)
        if (t >= 0.96 && !shockwaveFired) {
          shockwaveFired = true;
          if (arrivalStageEl) arrivalStageEl.classList.add("is-shockwave");
        }

        if (t < 1) {
          loadingRaf = window.requestAnimationFrame(step);
        } else {
          enterPanelPhase();
        }
      };

      loadingRaf = window.requestAnimationFrame(step);
    }

    function beginArrivalPhase() {
      window.cancelAnimationFrame(loadingRaf);
      window.clearTimeout(loadingFailsafeTimer);
      window.clearTimeout(arrivalHideTimer);
      if (arrivalStageEl) {
        arrivalStageEl.hidden = false;
        arrivalStageEl.classList.remove("is-loading-active", "is-flashing", "is-shockwave");
        arrivalStageEl.setAttribute("aria-hidden", "false");
      }
      if (departureStageEl) {
        departureStageEl.hidden = true;
        departureStageEl.setAttribute("aria-hidden", "true");
      }
      if (arrivalFillEl) arrivalFillEl.style.transform = "scaleX(0)";
      if (arrivalPctEl) arrivalPctEl.textContent = "0%";

      overlayEl.classList.remove("is-panel-phase", "is-departure-phase");
      overlayEl.classList.add("is-cinema-phase");
      startArrivalCanvas();
      runMandatoryArrivalLoading();
    }

    function replayIntroFx() {
      if (!isOpenState || isClosingState) return;
      window.clearTimeout(bedDelayTimer);
      if (audio && typeof audio.stopIntroAudio === "function") {
        audio.stopIntroAudio();
      }
      overlayEl.classList.remove("is-boot-done");
      if (audio && audio.isSupported()) {
        audio.unlockIntroAudio(180).then(function () {
          beginArrivalPhase();
        });
      } else {
        beginArrivalPhase();
      }
    }

    function finishDismiss() {
      window.cancelAnimationFrame(departureRaf);
      window.clearTimeout(departureFailsafeTimer);
      stopCanvasFx();

      overlayEl.classList.remove("is-open", "is-cinema-phase", "is-panel-phase", "is-departure-phase");
      overlayEl.classList.add("is-closing");

      window.setTimeout(function () {
        overlayEl.hidden = true;
        if (arrivalStageEl) arrivalStageEl.hidden = true;
        if (departureStageEl) departureStageEl.hidden = true;
        overlayEl.classList.remove("is-closing");
        isOpenState = false;
        isClosingState = false;
        currentPhase = "idle";
        document.body.classList.remove("is-intro-active");

        if (shellEl) {
          if ("inert" in shellEl) shellEl.inert = false;
          shellEl.removeAttribute("aria-hidden");
        }

        if (returnFocusEl && typeof returnFocusEl.focus === "function" && document.contains(returnFocusEl)) {
          try { returnFocusEl.focus(); } catch (_) {}
        }

        if (typeof onDismiss === "function") {
          onDismiss(data);
        }
      }, reducedMotion.matches ? 20 : 250);
    }

    function close() {
      if (!isOpenState || isClosingState) return;
      isClosingState = true;
      currentPhase = "departure";

      safeSet(STORAGE_SEEN_KEY, data.version || "v2.0");
      unbindAutoAudioUnlock();
      window.cancelAnimationFrame(loadingRaf);
      window.clearTimeout(loadingFailsafeTimer);
      window.clearTimeout(bedDelayTimer);
      window.clearTimeout(talkTimer);
      window.cancelAnimationFrame(bootRaf);
      stopArrivalCanvas();

      // Phase 3: Loading transition between Update UI and Main Page
      overlayEl.classList.remove("is-cinema-phase", "is-panel-phase");
      overlayEl.classList.add("is-departure-phase");

      if (departureStageEl) {
        departureStageEl.hidden = false;
        departureStageEl.setAttribute("aria-hidden", "false");
      }
      if (departureFillEl) departureFillEl.style.transform = "scaleX(0)";
      if (departurePctEl) departurePctEl.textContent = "0%";
      if (departureStatusEl) departureStatusEl.textContent = "جاري الدخول إلى الصفحة الرئيسية...";

      if (audio && typeof audio.playIntroBoardTransition === "function") {
        audio.playIntroBoardTransition();
      }

      if (reducedMotion.matches || !departureStageEl) {
        if (departureFillEl) departureFillEl.style.transform = "scaleX(1)";
        if (departurePctEl) departurePctEl.textContent = "100%";
        finishDismiss();
        return;
      }

      const depDurMs = 1320;
      const depStart = window.performance ? performance.now() : Date.now();
      departureFailsafeTimer = window.setTimeout(finishDismiss, depDurMs + 320);

      const depStep = function (now) {
        if (!isOpenState) return;
        const ts = typeof now === "number" ? now : Date.now();
        const t = Math.max(0, Math.min(1, (ts - depStart) / depDurMs));
        const pct = Math.round(t * 100);
        if (departureFillEl) departureFillEl.style.transform = "scaleX(" + t.toFixed(4) + ")";
        if (departurePctEl) departurePctEl.textContent = pct + "%";
        if (pct >= 65 && departureStatusEl) {
          departureStatusEl.textContent = "تم فتح بوابة المحطة — مرحبًا بك ✓";
        }
        if (t < 1) {
          departureRaf = window.requestAnimationFrame(depStep);
        } else {
          finishDismiss();
        }
      };
      departureRaf = window.requestAnimationFrame(depStep);
    }

    function open(triggerEl) {
      if (isOpenState) return;
      isOpenState = true;
      isClosingState = false;
      returnFocusEl = triggerEl || document.activeElement;

      activeCategory = "all";
      syncFilterTabs();
      syncAmbientUi();

      document.body.classList.add("is-intro-active");
      if (shellEl) {
        if ("inert" in shellEl) shellEl.inert = true;
        shellEl.setAttribute("aria-hidden", "true");
      }

      overlayEl.classList.remove("is-closing", "is-departure-phase");
      overlayEl.hidden = false;
      window.requestAnimationFrame(function () {
        overlayEl.classList.add("is-open");
      });

      startCanvasFx();
      beginArrivalPhase();
    }

    function shouldAutoOpen() {
      try {
        const params = new URLSearchParams(window.location.search);
        const obs = params.get("obs");
        const modal = params.get("modal");
        if (obs === "qr" || obs === "live" || obs === "scene") return false;
        if (params.get("intro") === "1" || modal === "updates") return true;
        if (params.get("skipIntro") === "1") return false;
        if (modal && modal !== "updates") return false;
        return safeGet(STORAGE_SEEN_KEY) !== data.version;
      } catch (_) {
        return true;
      }
    }

    if (replayBtnEl) replayBtnEl.addEventListener("click", replayIntroFx);

    if (ambientBtnEl && audio) {
      ambientBtnEl.addEventListener("click", function () {
        if (typeof onToggleAmbient === "function") {
          onToggleAmbient();
        }
        syncAmbientUi();
      });
    }

    if (cancelBtnEl) cancelBtnEl.addEventListener("click", close);
    if (closeXBtnEl) closeXBtnEl.addEventListener("click", close);
    overlayEl.addEventListener("click", function (e) {
      if (currentPhase === "panel" && e.target === overlayEl) close();
    });

    document.addEventListener("keydown", function (e) {
      if (!isOpenState) return;
      if (e.key === "Escape") {
        if (currentPhase === "panel") {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
        }
        return;
      }
      if (e.key === "Tab") {
        const focusables = Array.from(
          overlayEl.querySelectorAll(
            'button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter(function (el) { return el.offsetParent !== null; });
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }, true);

    hydrateStaticHeader();

    return {
      isOpen: function () { return isOpenState; },
      open: open,
      close: close,
      shouldAutoOpen: shouldAutoOpen,
      syncAmbientUi: syncAmbientUi,
    };
  }

  global.BodUpdatesIntro = {
    createUpdatesIntroController: createUpdatesIntroController,
  };
})(window);
