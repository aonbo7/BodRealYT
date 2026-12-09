/**
 * لعبة محطة بود المصغرة (BOD Runner 404)
 * - رسوم بكسل على Canvas متناغمة مع عالم المحطة + قفز مزدوج + تذاكر ذهبية + حفظ أعلى نتيجة محليًا
 */
(function (global) {
  const BEST_STORAGE_KEY = "bodreal_game_best_v1";
  const SKIN_STORAGE_KEY = "bodreal_game_skin_v1";

  function safeGetSkin() {
    try {
      return localStorage.getItem(SKIN_STORAGE_KEY) || "default";
    } catch (_) {
      return "default";
    }
  }

  function safeSetSkin(skin) {
    try {
      localStorage.setItem(SKIN_STORAGE_KEY, String(skin || "default"));
    } catch (_) {}
  }

  function safeGetBest() {
    try {
      const val = Number(localStorage.getItem(BEST_STORAGE_KEY));
      return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
    } catch (_) {
      return 0;
    }
  }

  function safeSetBest(val) {
    try {
      localStorage.setItem(BEST_STORAGE_KEY, String(Math.floor(val)));
    } catch (_) {}
  }

  function createBusGame(options) {
    const opts = options || {};
    const canvas = opts.canvas;
    const scoreEl = opts.scoreEl;
    const bestEl = opts.bestEl;
    const stateNoteEl = opts.stateNoteEl;
    const restartBtn = opts.restartBtn;
    const audio = opts.audio;
    const onFinish = opts.onFinish;
    const ctx = canvas ? canvas.getContext("2d") : null;

    const W = 560;
    const H = 260;
    const GROUND_Y = 214;
    if (canvas) {
      canvas.width = W;
      canvas.height = H;
    }

    let skyGrad = null;
    let lampGrad = null;
    if (ctx) {
      skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      skyGrad.addColorStop(0, "#07080d");
      skyGrad.addColorStop(1, "#101624");
      lampGrad = ctx.createRadialGradient(W * 0.82, 64, 6, W * 0.82, 64, 150);
      lampGrad.addColorStop(0, "rgba(240, 177, 66, 0.16)");
      lampGrad.addColorStop(1, "rgba(240, 177, 66, 0)");
    }

    const bodImg = new Image();
    let bodReady = false;
    bodImg.onload = function () { bodReady = true; };
    bodImg.src = "./assets/bod-idle.png";

    let state = "idle"; // "idle" | "playing" | "gameover"
    let rafId = null;
    let lastTime = 0;
    let score = 0;
    let bonusScore = 0;
    let distance = 0;
    let bestScore = safeGetBest();
    let speed = 265;
    let groundOffset = 0;
    let spawnTimer = 1.1;
    let ticketTimer = 1.8;
    let powerTimer = 7.5;
    let busWarningTimer = 0;
    let busCooldown = 12;
    let currentSkin = safeGetSkin();

    let activePower = {
      doubleUntil: 0,
      shield: false,
      magnetUntil: 0,
      flashAlpha: 0,
      runTime: 0,
    };

    const player = {
      x: 78,
      y: GROUND_Y,
      w: 32,
      h: 62,
      vy: 0,
      jumpsLeft: 2,
      ducking: false,
      runPhase: 0,
    };

    let obstacles = [];
    let tickets = [];
    let powerUps = [];
    let particles = [];
    let rainDrops = Array.from({ length: 28 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      len: 8 + Math.random() * 10,
      speed: 340 + Math.random() * 160,
    }));

    function syncHud() {
      if (scoreEl) scoreEl.textContent = String(Math.floor(score));
      if (bestEl) bestEl.textContent = String(bestScore);
    }

    function spawnParticles(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 110;
        particles.push({
          x: x,
          y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: 3 + Math.floor(Math.random() * 3),
          color: color,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    }

    function resetRun() {
      score = 0;
      bonusScore = 0;
      distance = 0;
      speed = 270;
      spawnTimer = 0.95;
      ticketTimer = 1.5;
      powerTimer = 7.2;
      busWarningTimer = 0;
      busCooldown = 10;
      activePower.doubleUntil = 0;
      activePower.shield = false;
      activePower.magnetUntil = 0;
      activePower.flashAlpha = 0;
      activePower.runTime = 0;
      obstacles = [];
      tickets = [];
      powerUps = [];
      particles = [];
      player.y = GROUND_Y;
      player.vy = 0;
      player.jumpsLeft = 2;
      player.ducking = false;
      syncHud();
    }

    function startRun() {
      resetRun();
      state = "playing";
      if (stateNoteEl) stateNoteEl.textContent = "اضغط مسافة أو المس الشاشة للقفز (قفز مزدوج متاح)";
      if (restartBtn) restartBtn.hidden = true;
      lastTime = performance.now();
      ensureLoop();
    }

    function jump() {
      if (state === "idle" || state === "gameover") {
        startRun();
        return;
      }
      if (state !== "playing") return;
      if (player.jumpsLeft > 0) {
        const isFirst = player.jumpsLeft === 2;
        player.vy = isFirst ? -520 : -455;
        player.jumpsLeft -= 1;
        player.ducking = false;
        spawnParticles(player.x + player.w * 0.5, player.y, isFirst ? "#f0b142" : "#4cc9f0", 8);
        if (audio && typeof audio.playGameJump === "function") {
          audio.playGameJump();
        }
      }
    }

    function setDuck(active) {
      if (state !== "playing") return;
      player.ducking = Boolean(active);
      if (active && player.y < GROUND_Y) {
        player.vy = Math.max(player.vy, 420);
      }
    }

    function endRun() {
      state = "gameover";
      const finalScore = Math.floor(score);
      const isNewRecord = finalScore > bestScore;
      if (isNewRecord) {
        bestScore = finalScore;
        safeSetBest(bestScore);
      }
      syncHud();
      spawnParticles(player.x + player.w * 0.5, player.y - 24, "#e5484d", 18);
      if (audio && typeof audio.playGameOver === "function") {
        audio.playGameOver();
      }
      if (stateNoteEl) {
        stateNoteEl.textContent = isNewRecord && finalScore > 0
          ? "رقم قياسي جديد: " + finalScore + " نقطة"
          : "انتهت الجولة — اضغط إعادة المحاولة أو مسافة";
      }
      if (restartBtn) restartBtn.hidden = false;
      if (typeof onFinish === "function") {
        onFinish(finalScore, bestScore, isNewRecord, currentSkin);
      }
    }

    function spawnObstacle() {
      const canDrone = score >= 100 && Math.random() < 0.34;
      if (canDrone) {
        const flyHigh = Math.random() < 0.55;
        obstacles.push({
          kind: "drone",
          x: W + 24,
          y: flyHigh ? GROUND_Y - 56 : GROUND_Y - 26,
          w: 28,
          h: 18,
        });
      } else if (Math.random() < 0.52) {
        obstacles.push({
          kind: "cone",
          x: W + 24,
          y: GROUND_Y,
          w: 22,
          h: 28,
        });
      } else {
        obstacles.push({
          kind: "barrier",
          x: W + 24,
          y: GROUND_Y,
          w: 34,
          h: 22,
        });
      }
    }

    function spawnTicket() {
      const yOffset = 34 + Math.random() * 68;
      tickets.push({
        x: W + 24,
        y: GROUND_Y - yOffset,
        w: 18,
        h: 14,
        phase: Math.random() * Math.PI * 2,
      });
    }

    function spawnPowerUp() {
      const kinds = ["coffee", "shield", "magnet"];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      powerUps.push({
        kind: kind,
        x: W + 24,
        y: GROUND_Y - (44 + Math.random() * 48),
        w: 22,
        h: 22,
        phase: Math.random() * Math.PI * 2,
      });
    }

    function spawnMidnightBus() {
      obstacles.push({
        kind: "bus",
        x: W + 36,
        y: GROUND_Y,
        w: 76,
        h: 34,
        bonusGiven: false,
      });
    }

    function update(dt) {
      const isStormPhase = state === "playing" && Math.floor(score / 180) % 2 === 1;
      const rainMult = isStormPhase ? 1.55 : 1;
      // Rain always falls softly in background
      for (let i = 0; i < rainDrops.length; i += 1) {
        const r = rainDrops[i];
        r.x -= r.speed * (isStormPhase ? 0.28 : 0.16) * dt;
        r.y += r.speed * rainMult * dt;
        if (r.y > H || r.x < -10) {
          r.x = Math.random() * (W + 40);
          r.y = -14;
        }
      }

      if (activePower.flashAlpha > 0) {
        activePower.flashAlpha = Math.max(0, activePower.flashAlpha - dt * 1.9);
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      if (state !== "playing") return;

      activePower.runTime += dt;
      if (isStormPhase && Math.random() < dt * 0.22) {
        activePower.flashAlpha = 0.5;
      }

      const scoreMult = activePower.runTime < activePower.doubleUntil ? 2 : 1;
      speed = Math.min(560, 270 + score * 0.42);
      groundOffset = (groundOffset + speed * dt) % 32;
      distance += (speed * dt) * 0.045 * scoreMult;
      score = distance + bonusScore;
      syncHud();

      // Player physics
      const gravity = 1520;
      player.vy += gravity * dt;
      player.y += player.vy * dt;
      if (player.y >= GROUND_Y) {
        player.y = GROUND_Y;
        player.vy = 0;
        player.jumpsLeft = 2;
      }
      player.runPhase += dt * (speed * 0.04);

      if (score >= 160) {
        if (busWarningTimer > 0) {
          busWarningTimer -= dt;
          if (busWarningTimer <= 0) {
            spawnMidnightBus();
            busCooldown = 11 + Math.random() * 6;
            spawnTimer = 1.25;
          }
        } else {
          busCooldown -= dt;
          if (busCooldown <= 0) {
            busWarningTimer = 0.95;
            if (audio && typeof audio.playBusPass === "function") {
              audio.playBusPass();
            }
          }
        }
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0 && busWarningTimer <= 0) {
        spawnObstacle();
        const minGap = Math.max(0.68, 1.32 - score * 0.0012);
        spawnTimer = minGap + Math.random() * 0.65;
      }

      ticketTimer -= dt;
      if (ticketTimer <= 0) {
        spawnTicket();
        ticketTimer = 1.5 + Math.random() * 1.3;
      }

      powerTimer -= dt;
      if (powerTimer <= 0) {
        spawnPowerUp();
        powerTimer = 9 + Math.random() * 6;
      }

      const activeH = player.ducking && player.y >= GROUND_Y ? 38 : player.h;
      const px = player.x + 6;
      const py = player.y - activeH + 6;
      const pw = player.w - 12;
      const ph = activeH - 8;

      for (let i = obstacles.length - 1; i >= 0; i -= 1) {
        const ob = obstacles[i];
        const obSpeed = ob.kind === "bus" ? speed * 1.28 : speed;
        ob.x -= obSpeed * dt;
        const ox = ob.x + 3;
        const oy = ob.y - ob.h + 3;
        const ow = ob.w - 6;
        const oh = ob.h - 4;
        if (px < ox + ow && px + pw > ox && py < oy + oh && py + ph > oy) {
          if (activePower.shield) {
            activePower.shield = false;
            spawnParticles(player.x + player.w * 0.5, player.y - 24, "#4cc9f0", 16);
            if (audio && typeof audio.playSparkPop === "function") audio.playSparkPop();
            obstacles.splice(i, 1);
            continue;
          }
          endRun();
          return;
        }
        if (ob.kind === "bus" && !ob.bonusGiven && ob.x + ob.w < player.x) {
          ob.bonusGiven = true;
          bonusScore += 50;
          spawnParticles(player.x + 12, player.y - 40, "#f0b142", 14);
        }
        if (ob.x + ob.w < -40) obstacles.splice(i, 1);
      }

      const magnetActive = activePower.runTime < activePower.magnetUntil;
      for (let i = tickets.length - 1; i >= 0; i -= 1) {
        const tk = tickets[i];
        tk.x -= speed * 0.92 * dt;
        tk.phase += dt * 5;
        if (magnetActive) {
          const dx = (player.x + player.w * 0.5) - (tk.x + tk.w * 0.5);
          const dy = (player.y - activeH * 0.5) - (tk.y + tk.h * 0.5);
          const dist = Math.hypot(dx, dy);
          if (dist < 170 && dist > 1) {
            tk.x += (dx / dist) * 320 * dt;
            tk.y += (dy / dist) * 320 * dt;
          }
        }
        const ty = tk.y + Math.sin(tk.phase) * 4;
        if (px < tk.x + tk.w && px + pw > tk.x && py < ty + tk.h && py + ph > ty) {
          bonusScore += 25 * scoreMult;
          score = distance + bonusScore;
          syncHud();
          spawnParticles(tk.x + tk.w * 0.5, ty + tk.h * 0.5, "#f0b142", 10);
          if (audio && typeof audio.playGamePickup === "function") {
            audio.playGamePickup();
          }
          tickets.splice(i, 1);
          continue;
        }
        if (tk.x + tk.w < -20) tickets.splice(i, 1);
      }

      for (let i = powerUps.length - 1; i >= 0; i -= 1) {
        const pu = powerUps[i];
        pu.x -= speed * 0.88 * dt;
        pu.phase += dt * 4.5;
        const puy = pu.y + Math.sin(pu.phase) * 5;
        if (px < pu.x + pu.w && px + pw > pu.x && py < puy + pu.h && py + ph > puy) {
          if (pu.kind === "coffee") activePower.doubleUntil = activePower.runTime + 7;
          else if (pu.kind === "shield") activePower.shield = true;
          else if (pu.kind === "magnet") activePower.magnetUntil = activePower.runTime + 8;
          spawnParticles(pu.x + pu.w * 0.5, puy + pu.h * 0.5, pu.kind === "shield" ? "#4cc9f0" : "#f0b142", 14);
          if (audio && typeof audio.playPowerUp === "function") audio.playPowerUp();
          powerUps.splice(i, 1);
          continue;
        }
        if (pu.x + pu.w < -24) powerUps.splice(i, 1);
      }
    }

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      // Midnight sky backdrop
      ctx.fillStyle = skyGrad || "#07080d";
      ctx.fillRect(0, 0, W, H);

      // Distant warm streetlamp glow
      if (lampGrad) {
        ctx.fillStyle = lampGrad;
        ctx.fillRect(0, 0, W, GROUND_Y);
      }

      // Distant bus shelter silhouette
      ctx.fillStyle = "rgba(26, 30, 40, 0.65)";
      ctx.fillRect(W - 140, GROUND_Y - 72, 108, 72);
      ctx.fillStyle = "rgba(240, 177, 66, 0.25)";
      ctx.fillRect(W - 146, GROUND_Y - 76, 120, 5);

      // Rain
      ctx.strokeStyle = "rgba(182, 224, 252, 0.22)";
      ctx.lineWidth = 1;
      for (let i = 0; i < rainDrops.length; i += 1) {
        const r = rainDrops[i];
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 0.16, r.y + r.len);
        ctx.stroke();
      }

      // Asphalt + Striped Bus Curb
      ctx.fillStyle = "#090c12";
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = "#1a1e28";
      ctx.fillRect(0, GROUND_Y, W, 6);
      ctx.fillStyle = "rgba(240, 177, 66, 0.55)";
      for (let x = -groundOffset - 32; x < W + 32; x += 32) {
        ctx.fillRect(x, GROUND_Y, 16, 6);
      }

      // Collectible Golden Tickets
      for (let i = 0; i < tickets.length; i += 1) {
        const tk = tickets[i];
        const ty = Math.round(tk.y + Math.sin(tk.phase) * 4);
        ctx.fillStyle = "#f0b142";
        ctx.fillRect(Math.round(tk.x), ty, tk.w, tk.h);
        ctx.fillStyle = "#0b0d14";
        ctx.fillRect(Math.round(tk.x) + 3, ty + 3, tk.w - 6, tk.h - 6);
        ctx.fillStyle = "#f5bf5b";
        ctx.fillRect(Math.round(tk.x) + 6, ty + 5, 6, 4);
      }

      // Collectible Power-Ups
      for (let i = 0; i < powerUps.length; i += 1) {
        const pu = powerUps[i];
        const px0 = Math.round(pu.x);
        const py0 = Math.round(pu.y + Math.sin(pu.phase) * 5);
        ctx.fillStyle = pu.kind === "shield" ? "#4cc9f0" : pu.kind === "magnet" ? "#e5484d" : "#f0b142";
        ctx.fillRect(px0, py0, pu.w, pu.h);
        ctx.fillStyle = "#0b0d14";
        ctx.fillRect(px0 + 3, py0 + 3, pu.w - 6, pu.h - 6);
        ctx.fillStyle = "#eef0f5";
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(pu.kind === "coffee" ? "2X" : pu.kind === "shield" ? "S" : "M", px0 + pu.w / 2, py0 + 15);
      }

      // Obstacles
      for (let i = 0; i < obstacles.length; i += 1) {
        const ob = obstacles[i];
        const ox = Math.round(ob.x);
        const oy = Math.round(ob.y);
        if (ob.kind === "bus") {
          ctx.fillStyle = "#11141c";
          ctx.fillRect(ox, oy - ob.h, ob.w, ob.h - 6);
          ctx.fillStyle = "#f0b142";
          ctx.fillRect(ox, oy - 12, ob.w, 3);
          ctx.fillStyle = "#4cc9f0";
          ctx.fillRect(ox + 6, oy - ob.h + 5, 14, 9);
          ctx.fillRect(ox + 24, oy - ob.h + 5, 14, 9);
          ctx.fillRect(ox + 42, oy - ob.h + 5, 14, 9);
          ctx.fillStyle = "#ffe69e";
          ctx.fillRect(ox - 3, oy - 15, 4, 6);
          ctx.fillStyle = "#07080d";
          ctx.fillRect(ox + 10, oy - 7, 10, 7);
          ctx.fillRect(ox + ob.w - 22, oy - 7, 10, 7);
        } else if (ob.kind === "cone") {
          ctx.fillStyle = "#f0b142";
          ctx.fillRect(ox + 7, oy - ob.h, 8, 8);
          ctx.fillStyle = "#eef0f5";
          ctx.fillRect(ox + 4, oy - ob.h + 8, 14, 7);
          ctx.fillStyle = "#e5484d";
          ctx.fillRect(ox + 2, oy - 13, 18, 9);
          ctx.fillStyle = "#f0b142";
          ctx.fillRect(ox, oy - 4, 22, 4);
        } else if (ob.kind === "barrier") {
          ctx.fillStyle = "#1a1e28";
          ctx.fillRect(ox, oy - ob.h, ob.w, ob.h);
          ctx.fillStyle = "#4cc9f0";
          ctx.fillRect(ox + 2, oy - ob.h + 3, ob.w - 4, 4);
          ctx.fillStyle = "#eef0f5";
          ctx.fillRect(ox + 6, oy - 8, 6, 8);
          ctx.fillRect(ox + ob.w - 12, oy - 8, 6, 8);
        } else {
          ctx.fillStyle = "#1a1e28";
          ctx.fillRect(ox, oy - ob.h, ob.w, ob.h);
          ctx.fillStyle = "#e5484d";
          ctx.fillRect(ox + 4, oy - ob.h + 4, 6, 5);
          ctx.fillRect(ox + ob.w - 10, oy - ob.h + 4, 6, 5);
          ctx.fillStyle = "#4cc9f0";
          ctx.fillRect(ox + 8, oy - 4, 12, 3);
        }
      }

      // Bod Character
      const isDuck = player.ducking && player.y >= GROUND_Y;
      const drawH = isDuck ? 40 : player.h;
      const drawW = isDuck ? 36 : player.w;
      const bobY = state === "playing" && player.y >= GROUND_Y ? Math.abs(Math.sin(player.runPhase)) * -3 : 0;
      const px = Math.round(player.x);
      const py = Math.round(player.y - drawH + bobY);

      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(px + drawW / 2, GROUND_Y + 3, 14, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      if (bodReady) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bodImg, px, py, drawW, drawH);
        ctx.restore();
      } else {
        ctx.fillStyle = "#26334d";
        ctx.fillRect(px + 4, py, drawW - 8, 12);
        ctx.fillStyle = "#e5a872";
        ctx.fillRect(px + 6, py + 12, drawW - 12, 12);
        ctx.fillStyle = "#1d2028";
        ctx.fillRect(px + 4, py + 24, drawW - 8, drawH - 24);
      }

      // Runner Skin Accessories
      if (currentSkin === "king") {
        ctx.fillStyle = "#f0b142";
        ctx.fillRect(px + 6, py - 5, 4, 5);
        ctx.fillRect(px + 14, py - 7, 4, 7);
        ctx.fillRect(px + 22, py - 5, 4, 5);
        ctx.fillRect(px + 6, py - 2, 20, 3);
      } else if (currentSkin === "cool") {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(px + 7, py + 12, 18, 5);
        ctx.fillStyle = "#4cc9f0";
        ctx.fillRect(px + 9, py + 13, 5, 2);
        ctx.fillRect(px + 18, py + 13, 5, 2);
      } else if (currentSkin === "ninja") {
        ctx.fillStyle = "#e5484d";
        ctx.fillRect(px + 5, py + 9, drawW - 10, 4);
        ctx.fillRect(px - 5, py + 10, 7, 3);
      }

      // Active Shield Ring
      if (activePower.shield) {
        ctx.strokeStyle = "rgba(76, 201, 240, 0.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px + drawW / 2, py + drawH / 2, drawW * 0.72, drawH * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Bus Incoming Warning Beacon & Active Power-Up Pills
      if (busWarningTimer > 0) {
        ctx.fillStyle = "rgba(229, 72, 77, 0.9)";
        ctx.fillRect(W - 62, GROUND_Y - 36, 52, 20);
        ctx.fillStyle = "#eef0f5";
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText("404 !", W - 36, GROUND_Y - 22);
      }

      const activeBadges = [];
      if (activePower.runTime < activePower.doubleUntil) activeBadges.push({ text: "2X " + Math.ceil(activePower.doubleUntil - activePower.runTime) + "s", col: "#f0b142" });
      if (activePower.shield) activeBadges.push({ text: "SHIELD", col: "#4cc9f0" });
      if (activePower.runTime < activePower.magnetUntil) activeBadges.push({ text: "MAG " + Math.ceil(activePower.magnetUntil - activePower.runTime) + "s", col: "#e5484d" });
      activeBadges.forEach(function (b, idx) {
        ctx.fillStyle = "rgba(9, 12, 18, 0.85)";
        ctx.fillRect(10 + idx * 78, 10, 72, 20);
        ctx.strokeStyle = b.col;
        ctx.lineWidth = 1;
        ctx.strokeRect(10 + idx * 78, 10, 72, 20);
        ctx.fillStyle = b.col;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(b.text, 46 + idx * 78, 24);
      });

      if (activePower.flashAlpha > 0) {
        ctx.fillStyle = "rgba(214, 232, 255, " + activePower.flashAlpha.toFixed(2) + ")";
        ctx.fillRect(0, 0, W, H);
      }

      // Sparks / dust
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        ctx.restore();
      }

      // Start / Gameover Subtle Canvas Overlay
      if (state === "idle" || state === "gameover") {
        ctx.fillStyle = "rgba(7, 8, 13, 0.56)";
        ctx.fillRect(0, 0, W, H);
        ctx.textAlign = "center";
        ctx.fillStyle = "#f0b142";
        ctx.font = '700 22px "Changa", "Alexandria", sans-serif';
        ctx.fillText(state === "idle" ? "تحدي رصيف بود // 404" : "انتهت الجولة", W / 2, H / 2 - 12);
        ctx.fillStyle = "#eef0f5";
        ctx.font = '500 14px "Alexandria", sans-serif';
        ctx.fillText(
          state === "idle" ? "اضغط أو المس للبدء — اجمع تذاكر BOD وتفادَ العوائق" : "النتيجة: " + Math.floor(score) + " • الأفضل: " + bestScore,
          W / 2,
          H / 2 + 18
        );
      }
    }

    function tick(now) {
      if (!active || document.hidden) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      update(dt);
      draw();
      if (active) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }

    let active = false;
    function ensureLoop() {
      if (!active || rafId !== null || document.hidden) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (active) {
        ensureLoop();
      }
    });

    function open() {
      active = true;
      bestScore = safeGetBest();
      syncHud();
      draw();
      ensureLoop();
    }

    function close() {
      active = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (state === "playing") {
        state = "idle";
      }
    }

    if (canvas) {
      let touchStartY = null;
      canvas.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        touchStartY = e.clientY;
        jump();
      });
      canvas.addEventListener("pointermove", function (e) {
        if (touchStartY !== null && e.clientY - touchStartY > 28) {
          setDuck(true);
        }
      });
      const releaseTouch = function () {
        if (touchStartY !== null) {
          touchStartY = null;
          setDuck(false);
        }
      };
      canvas.addEventListener("pointerup", releaseTouch);
      canvas.addEventListener("pointercancel", releaseTouch);
    }
    if (restartBtn) {
      restartBtn.addEventListener("click", startRun);
    }

    syncHud();
    draw();

    return {
      open: open,
      close: close,
      jump: jump,
      setDuck: setDuck,
      restart: startRun,
      setSkin: function (skin) {
        currentSkin = skin || "default";
        safeSetSkin(currentSkin);
        if (active) draw();
      },
      getSkin: function () { return currentSkin; },
      isPlaying: function () { return state === "playing"; },
      getBest: function () { return bestScore; },
    };
  }

  global.BodGame = { createBusGame: createBusGame };
})(window);
