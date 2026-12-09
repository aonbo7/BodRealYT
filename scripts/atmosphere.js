/**
 * محرك أجواء المحطة المتعدد الأوضاع:
 * - rain / storm / calm
 * - أوضاع الأسرار الخاصة: matrix, party, snow, sakura, fireworks, stars, ufo, coffee
 */
(function (global) {
  function createAtmosphere(options) {
    const canvas = options.canvas;
    const scenePhoto = options.scenePhoto;
    const sceneBackdrop = options.sceneBackdrop;
    const flashEl = options.flashEl;
    const onLightning = options.onLightning;
    const ctx = canvas ? canvas.getContext("2d") : null;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let mode = reducedMotion.matches ? "calm" : "rain";
    let specialEffect = null;
    let specialUntil = 0;
    let rafId = null;
    let width = 0;
    let height = 0;
    let drops = [];
    let splashes = [];
    let motes = [];
    let mistBands = [];
    let mistSpriteCanvas = null;
    let sparks = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    let matrixCols = [];
    let snowFlakes = [];
    let sakuraPetals = [];
    let shootingStars = [];
    let steamWisps = [];
    let ufoShip = null;
    let bolt = null;
    const getNow = function () {
      return window.performance && typeof window.performance.now === "function"
        ? window.performance.now()
        : Date.now();
    };
    let nextLightningAt = getNow() + 8000;
    let nextPopAt = 0;
    let targetPx = 0;
    let targetPy = 0;
    let currentPx = 0;
    let currentPy = 0;

    function buildSpecialPools() {
      const colWidth = 24;
      const count = Math.max(12, Math.floor(width / colWidth));
      matrixCols = Array.from({ length: count }, (_, idx) => ({
        x: idx * colWidth + 6,
        y: Math.random() * height,
        speed: 3.6 + Math.random() * 4.5,
      }));

      snowFlakes = Array.from({ length: 85 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.5 + Math.random() * 3.2,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 1.1 + Math.random() * 1.9,
        alpha: 0.4 + Math.random() * 0.5,
      }));

      sakuraPetals = Array.from({ length: 48 }, () => ({
        x: Math.random() * (width + 80),
        y: Math.random() * height,
        size: 4 + Math.random() * 4.5,
        vx: -1.1 - Math.random() * 1.2,
        vy: 1.0 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.35,
      }));

      steamWisps = Array.from({ length: 18 }, () => ({
        x: width * (0.65 + Math.random() * 0.25),
        y: height * (0.45 + Math.random() * 0.45),
        r: 6 + Math.random() * 14,
        vy: -0.6 - Math.random() * 0.8,
        alpha: 0.14 + Math.random() * 0.18,
      }));
    }

    function buildParticles() {
      const baseCount = Math.min(155, Math.max(58, Math.floor((width * height) / 15000)));
      const mult = mode === "storm" ? 1.55 : 1;
      const count = Math.floor(baseCount * mult);

      drops = Array.from({ length: count }, () => {
        const depth = 0.55 + Math.random() * 0.72;
        return {
          x: Math.random() * (width + 120),
          y: Math.random() * height,
          depth: depth,
          len: (mode === "storm" ? 20 + Math.random() * 24 : 13 + Math.random() * 18) * depth,
          speed: (mode === "storm" ? 13 + Math.random() * 7 : 8.5 + Math.random() * 5) * depth,
          alpha: (mode === "storm" ? 0.2 + Math.random() * 0.24 : 0.13 + Math.random() * 0.2) * Math.min(depth, 1.15),
          hitY: height * (0.78 + Math.random() * 0.19),
        };
      });

      motes = Array.from({ length: 26 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -0.18 - Math.random() * 0.25,
        alpha: 0.16 + Math.random() * 0.36,
        amber: Math.random() > 0.35,
      }));

      mistBands = Array.from({ length: 4 }, (_, idx) => ({
        x: (width / 4) * idx + Math.random() * 80,
        y: height * (0.8 + (idx % 2) * 0.08),
        rx: Math.max(180, width * 0.28),
        ry: 28 + idx * 8,
        vx: (idx % 2 === 0 ? 1 : -1) * (0.14 + idx * 0.04),
        alpha: 0.032 + (idx % 2) * 0.014,
      }));

      buildSpecialPools();
    }

    function resize() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      buildParticles();
    }

    function createBranchedBolt() {
      const startX = width * (0.18 + Math.random() * 0.64);
      const endY = height * (0.42 + Math.random() * 0.22);
      const main = [{ x: startX, y: 0 }];
      const branches = [];
      let cx = startX;
      let cy = 0;

      for (let i = 1; i <= 9; i += 1) {
        cy = (endY / 9) * i;
        cx += (Math.random() - 0.5) * 86;
        main.push({ x: cx, y: cy });

        if (i === 3 || i === 6) {
          const branch = [{ x: cx, y: cy }];
          let bx = cx;
          let by = cy;
          const dir = Math.random() > 0.5 ? 1 : -1;
          for (let b = 1; b <= 3; b += 1) {
            bx += dir * (18 + Math.random() * 28);
            by += 22 + Math.random() * 24;
            branch.push({ x: bx, y: by });
          }
          branches.push(branch);
        }
      }
      return { main: main, branches: branches, alpha: 1 };
    }

    function pulseSceneFlash(ms) {
      if (flashEl) flashEl.classList.add("is-lit");
      if (sceneBackdrop) sceneBackdrop.classList.add("is-flashing");
      document.body.classList.add("is-lightning-rim");
      window.setTimeout(() => {
        if (flashEl) flashEl.classList.remove("is-lit");
        if (sceneBackdrop) sceneBackdrop.classList.remove("is-flashing");
        document.body.classList.remove("is-lightning-rim");
      }, ms);
    }

    function triggerLightning(fromUser) {
      if (reducedMotion.matches) return;
      if (mode === "calm" && !fromUser) return;

      bolt = createBranchedBolt();
      pulseSceneFlash(140);
      window.setTimeout(() => {
        if (!document.hidden && !reducedMotion.matches) {
          pulseSceneFlash(95);
        }
      }, 210);

      if (typeof onLightning === "function") {
        onLightning(Boolean(fromUser));
      }
      const minGap = mode === "storm" ? 5500 : 14000;
      const randGap = mode === "storm" ? 5500 : 12000;
      nextLightningAt = getNow() + minGap + Math.random() * randGap;
    }

    function triggerPixelBurst(originX, originY, count) {
      if (reducedMotion.matches) return;
      const cx = typeof originX === "number" ? originX : width * 0.5;
      const cy = typeof originY === "number" ? originY : height * 0.45;
      const total = count || 36;
      const palette = ["#f0b142", "#4cc9f0", "#f4f1eb", "#7ad65b", "#ff4d6d"];

      for (let i = 0; i < total; i += 1) {
        const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.4;
        const speed = 2.4 + Math.random() * 5.6;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.6,
          size: 3 + Math.floor(Math.random() * 4),
          color: palette[i % palette.length],
          alpha: 1,
        });
      }
      start();
    }

    function setSpecialEffect(name, durationMs) {
      specialEffect = name || null;
      specialUntil = name ? getNow() + (durationMs || 9000) : 0;
      shootingStars = [];
      ufoShip = null;
      nextPopAt = 0;
      if (name === "ufo") {
        ufoShip = { x: -120, y: Math.max(70, height * 0.16), vx: Math.max(3.2, width / 260) };
      } else if (name) {
        buildSpecialPools();
      }
      start();
    }

    function getMistSprite() {
      if (mistSpriteCanvas) return mistSpriteCanvas;
      const off = document.createElement("canvas");
      off.width = 256;
      off.height = 128;
      const octx = off.getContext("2d");
      if (octx) {
        const grad = octx.createRadialGradient(128, 64, 8, 128, 64, 124);
        grad.addColorStop(0, "rgba(164, 206, 240, 1)");
        grad.addColorStop(1, "rgba(164, 206, 240, 0)");
        octx.fillStyle = grad;
        octx.fillRect(0, 0, 256, 128);
      }
      mistSpriteCanvas = off;
      return mistSpriteCanvas;
    }

    function drawMist() {
      if (!ctx || mistBands.length === 0) return;
      const sprite = getMistSprite();
      ctx.save();
      for (let i = 0; i < mistBands.length; i += 1) {
        const mb = mistBands[i];
        ctx.globalAlpha = mb.alpha;
        ctx.drawImage(sprite, mb.x - mb.rx, mb.y - mb.ry, mb.rx * 2, mb.ry * 2);

        mb.x += mb.vx;
        if (mb.vx > 0 && mb.x - mb.rx > width) mb.x = -mb.rx;
        else if (mb.vx < 0 && mb.x + mb.rx < 0) mb.x = width + mb.rx;
      }
      ctx.restore();
    }

    function drawRainOrMotes(now) {
      drawMist();
      if (mode === "rain" || mode === "storm") {
        const slant = mode === "storm" ? 0.24 : 0.14;
        const lampZoneX = width * 0.72;
        const lampZoneY = height * 0.56;
        ctx.lineCap = "round";

        for (let i = 0; i < drops.length; i += 1) {
          const d = drops[i];
          let deflectX = 0;
          let nearPointer = false;
          if (pointerActive) {
            const dx = d.x - pointerX;
            const dy = d.y - pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 11000 && distSq > 1) {
              const force = (1 - Math.sqrt(distSq) / 105) * 4.5;
              deflectX = dx >= 0 ? force : -force;
              nearPointer = true;
            }
          }
          const nearLamp = d.x > lampZoneX && d.y < lampZoneY;
          ctx.strokeStyle = nearLamp || nearPointer
            ? "rgba(248, 208, 132, " + Math.min(0.75, d.alpha * (nearPointer ? 1.45 : 1.15)).toFixed(3) + ")"
            : "rgba(182, 224, 252, " + d.alpha.toFixed(3) + ")";
          ctx.lineWidth = (mode === "storm" ? 1.25 : 1.0) * Math.min(d.depth, 1.15);
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * slant + deflectX, d.y + d.len);
          ctx.stroke();

          d.x -= d.speed * slant - deflectX * 0.28;
          d.y += d.speed;

          if (d.y >= d.hitY || d.x < -30) {
            if (d.y >= d.hitY && splashes.length < 38 && Math.random() < 0.48) {
              splashes.push({ x: d.x, y: d.hitY, r: 1.5, alpha: 0.38 });
            }
            d.x = Math.random() * (width + 120);
            d.y = -24;
            d.hitY = height * (0.78 + Math.random() * 0.19);
          }
        }

        for (let i = splashes.length - 1; i >= 0; i -= 1) {
          const s = splashes[i];
          ctx.strokeStyle = "rgba(182, 224, 252, " + s.alpha.toFixed(3) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y, s.r * 2.4, s.r * 0.65, 0, 0, Math.PI * 2);
          ctx.stroke();
          s.r += 0.45;
          s.alpha -= 0.024;
          if (s.alpha <= 0) splashes.splice(i, 1);
        }

        if (now >= nextLightningAt) {
          triggerLightning(false);
        }
      } else {
        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          if (pointerActive) {
            const dx = m.x - pointerX;
            const dy = m.y - pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 12000 && distSq > 1) {
              const dist = Math.sqrt(distSq);
              m.x += (dx / dist) * 0.65;
              m.y += (dy / dist) * 0.65;
            }
          }
          ctx.fillStyle = m.amber
            ? "rgba(240, 177, 66, " + m.alpha.toFixed(3) + ")"
            : "rgba(176, 220, 250, " + (m.alpha * 0.7).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();

          m.x += m.vx;
          m.y += m.vy;
          if (m.y < -10) {
            m.y = height + 10;
            m.x = Math.random() * width;
          }
        }
      }
    }

    function drawSpecialWorld(now) {
      if (specialEffect === "matrix") {
        const glyphs = "01BOD✦⚡404";
        ctx.save();
        ctx.font = '600 13px "JetBrains Mono", monospace';
        for (let i = 0; i < matrixCols.length; i += 1) {
          const col = matrixCols[i];
          const ch = glyphs[(i + Math.floor(col.y / 18)) % glyphs.length];
          ctx.fillStyle = "rgba(182, 255, 196, 0.88)";
          ctx.fillText(ch, col.x, col.y);
          ctx.fillStyle = "rgba(122, 214, 91, 0.36)";
          ctx.fillText(glyphs[(i + 3) % glyphs.length], col.x, col.y - 18);
          col.y += col.speed;
          if (col.y > height + 40) col.y = -20 - Math.random() * 140;
        }
        ctx.restore();
        return;
      }

      if (specialEffect === "snow") {
        ctx.save();
        for (let i = 0; i < snowFlakes.length; i += 1) {
          const f = snowFlakes[i];
          ctx.fillStyle = "rgba(232, 245, 255, " + f.alpha.toFixed(2) + ")";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
          f.x += f.vx + Math.sin(now * 0.002 + i) * 0.35;
          f.y += f.vy;
          if (f.y > height + 10) {
            f.y = -10;
            f.x = Math.random() * width;
          }
        }
        ctx.restore();
        return;
      }

      if (specialEffect === "sakura") {
        ctx.save();
        for (let i = 0; i < sakuraPetals.length; i += 1) {
          const p = sakuraPetals[i];
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.phase + now * 0.002);
          ctx.fillStyle = "rgba(255, 168, 206, " + p.alpha.toFixed(2) + ")";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          p.x += p.vx;
          p.y += p.vy;
          if (p.y > height + 20 || p.x < -20) {
            p.x = Math.random() * (width + 80);
            p.y = -15;
          }
        }
        ctx.restore();
        return;
      }

      drawRainOrMotes(now);

      if (specialEffect === "fireworks" && now >= nextPopAt) {
        nextPopAt = now + 520;
        triggerPixelBurst(width * (0.15 + Math.random() * 0.7), height * (0.12 + Math.random() * 0.36), 34);
      } else if (specialEffect === "party" && now >= nextPopAt) {
        nextPopAt = now + 750;
        triggerPixelBurst(width * (0.2 + Math.random() * 0.6), height * (0.2 + Math.random() * 0.4), 16);
      } else if (specialEffect === "stars") {
        if (now >= nextPopAt) {
          nextPopAt = now + 580;
          shootingStars.push({ x: Math.random() * width * 0.8 + width * 0.2, y: Math.random() * height * 0.35, vx: -11, vy: 5.2, alpha: 1 });
        }
        ctx.save();
        for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
          const st = shootingStars[i];
          ctx.strokeStyle = "rgba(255, 244, 196, " + st.alpha.toFixed(2) + ")";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(st.x + 56, st.y - 26);
          ctx.stroke();
          st.x += st.vx;
          st.y += st.vy;
          st.alpha -= 0.03;
          if (st.alpha <= 0) shootingStars.splice(i, 1);
        }
        ctx.restore();
      } else if (specialEffect === "ufo" && ufoShip) {
        ufoShip.x += ufoShip.vx;
        const bobY = ufoShip.y + Math.sin(now * 0.008) * 10;
        ctx.save();
        const beamGrad = ctx.createLinearGradient(ufoShip.x, bobY, ufoShip.x, bobY + 180);
        beamGrad.addColorStop(0, "rgba(76, 201, 240, 0.36)");
        beamGrad.addColorStop(1, "rgba(76, 201, 240, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(ufoShip.x - 16, bobY + 8);
        ctx.lineTo(ufoShip.x + 16, bobY + 8);
        ctx.lineTo(ufoShip.x + 58, bobY + 185);
        ctx.lineTo(ufoShip.x - 58, bobY + 185);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#94b8d8";
        ctx.beginPath();
        ctx.ellipse(ufoShip.x, bobY, 34, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4cc9f0";
        ctx.beginPath();
        ctx.arc(ufoShip.x, bobY - 5, 14, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      } else if (specialEffect === "coffee") {
        ctx.save();
        for (let i = 0; i < steamWisps.length; i += 1) {
          const w = steamWisps[i];
          ctx.fillStyle = "rgba(255, 224, 178, " + w.alpha.toFixed(2) + ")";
          ctx.beginPath();
          ctx.arc(w.x + Math.sin(now * 0.003 + i) * 8, w.y, w.r, 0, Math.PI * 2);
          ctx.fill();
          w.y += w.vy;
          if (w.y < height * 0.15) {
            w.y = height * 0.92;
            w.x = width * (0.65 + Math.random() * 0.25);
          }
        }
        ctx.restore();
      }
    }

    function drawBolt() {
      if (!bolt || !ctx) return;
      ctx.save();
      const strokePath = (pts, widthPx, color, blur) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = widthPx;
        ctx.shadowColor = "#4cc9f0";
        ctx.shadowBlur = blur;
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      };

      ctx.globalAlpha = bolt.alpha;
      strokePath(bolt.main, 4.5, "#4cc9f0", 22);
      strokePath(bolt.main, 1.8, "#f0fbff", 8);
      bolt.branches.forEach((b) => {
        ctx.globalAlpha = bolt.alpha * 0.72;
        strokePath(b, 2.2, "#4cc9f0", 14);
        strokePath(b, 0.9, "#f0fbff", 4);
      });
      ctx.restore();

      bolt.alpha -= 0.055;
      if (bolt.alpha <= 0) bolt = null;
    }

    function drawSparks() {
      if (!ctx || sparks.length === 0) return;
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
        ctx.restore();

        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.16;
        sp.vx *= 0.985;
        sp.alpha -= 0.017;
        if (sp.alpha <= 0) sparks.splice(i, 1);
      }
    }

    function renderCanvasFrame(now) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      if (specialEffect) {
        drawSpecialWorld(now);
      } else {
        drawRainOrMotes(now);
      }
      drawBolt();
      drawSparks();
    }

    function tick(now) {
      if (document.hidden || (reducedMotion.matches && !bolt && sparks.length === 0)) {
        rafId = null;
        return;
      }

      if (specialEffect && now >= specialUntil) {
        specialEffect = null;
        ufoShip = null;
      }

      renderCanvasFrame(now);

      if (scenePhoto && !reducedMotion.matches) {
        currentPx += (targetPx - currentPx) * 0.08;
        currentPy += (targetPy - currentPy) * 0.08;
        scenePhoto.style.setProperty("--px", currentPx.toFixed(2) + "px");
        scenePhoto.style.setProperty("--py", currentPy.toFixed(2) + "px");
      }

      rafId = window.requestAnimationFrame(tick);
    }

    function start() {
      if (reducedMotion.matches && !bolt && sparks.length === 0) {
        renderCanvasFrame(getNow());
        return;
      }
      if (rafId !== null || document.hidden) return;
      rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function setMode(nextMode) {
      const allowed = nextMode === "storm" || nextMode === "calm" ? nextMode : "rain";
      mode = allowed;
      splashes = [];
      buildParticles();
      if (mode === "storm") {
        nextLightningAt = getNow() + 2500;
      } else if (mode === "rain") {
        nextLightningAt = getNow() + 10000;
      }
      start();
      return mode;
    }

    function handlePointerMove(event) {
      if (reducedMotion.matches) return;
      if (event.pointerType !== "touch") {
        pointerX = event.clientX;
        pointerY = event.clientY;
        pointerActive = true;
      }
      if (!scenePhoto) return;
      const nx = event.clientX / Math.max(window.innerWidth, 1) - 0.5;
      const ny = event.clientY / Math.max(window.innerHeight, 1) - 0.5;
      targetPx = -nx * 20;
      targetPy = -ny * 12;
    }

    window.addEventListener("pointerleave", () => {
      pointerActive = false;
    });

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener(window.PointerEvent ? "pointermove" : "mousemove", handlePointerMove, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else start();
    });

    const onReducedMotionChange = () => {
      if (reducedMotion.matches) stop();
      start();
    };
    if (typeof reducedMotion.addEventListener === "function") {
      reducedMotion.addEventListener("change", onReducedMotionChange);
    } else if (typeof reducedMotion.addListener === "function") {
      reducedMotion.addListener(onReducedMotionChange);
    }

    resize();
    start();

    return {
      setMode: setMode,
      getMode: function () {
        return mode;
      },
      triggerLightning: function () {
        triggerLightning(true);
        start();
      },
      triggerPixelBurst: triggerPixelBurst,
      setSpecialEffect: setSpecialEffect,
    };
  }

  global.BodAtmosphere = { createAtmosphere: createAtmosphere };
})(window);
