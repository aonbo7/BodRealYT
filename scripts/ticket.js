/**
 * استوديو تذكرة الزائر التفاعلية (Bod Real Boarding Pass)
 * - يولّد تذكرة ركوب رسمية باسم الزائر ورتبته وأعلى نتيجته + QR حقيقي جاهزة للتحميل PNG
 */
(function (global) {
  const NAME_STORAGE_KEY = "bodreal_visitor_name_v1";

  const THEMES = {
    night: {
      label: "ليل المحطة",
      bg: "#0b0d14",
      card: "#11141c",
      inset: "#090c12",
      accent: "#f0b142",
      secondary: "#4cc9f0",
      text: "#eef0f5",
      muted: "#a3a9b8",
      border: "rgba(240, 177, 66, 0.45)",
    },
    storm: {
      label: "عاصفة برق",
      bg: "#070b14",
      card: "#0d1424",
      inset: "#060911",
      accent: "#4cc9f0",
      secondary: "#f0b142",
      text: "#eef0f5",
      muted: "#9bb0cc",
      border: "rgba(76, 201, 240, 0.45)",
    },
    live: {
      label: "بث مباشر",
      bg: "#07100c",
      card: "#0d1a14",
      inset: "#060c09",
      accent: "#4cc38a",
      secondary: "#f0b142",
      text: "#eef0f5",
      muted: "#9cc4b0",
      border: "rgba(76, 195, 138, 0.45)",
    },
  };

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function createTicketStudio(options) {
    const opts = options || {};
    const canvas = opts.canvas;
    const nameInput = opts.nameInput;
    const themeBtns = Array.from(opts.themeBtns || []);
    const poseBtns = Array.from(opts.poseBtns || []);
    const downloadBtn = opts.downloadBtn;
    const shareBtn = opts.shareBtn;
    const getInfo = opts.getInfo || function () { return {}; };
    const onDownload = opts.onDownload;
    const onShareFallback = opts.onShareFallback;
    const ctx = canvas ? canvas.getContext("2d") : null;

    const W = 840;
    const H = 440;
    if (canvas) {
      canvas.width = W;
      canvas.height = H;
    }

    let currentTheme = "night";
    let currentPose = "neutral";
    const avatarImg = new Image();
    let avatarReady = false;
    avatarImg.onload = function () {
      avatarReady = true;
      render();
    };
    avatarImg.src = "./assets/avatar.png";

    try {
      const savedName = localStorage.getItem(NAME_STORAGE_KEY);
      if (savedName && nameInput) nameInput.value = savedName;
    } catch (_) {}

    function render(skipAvatarImage) {
      if (!ctx) return;
      const t = THEMES[currentTheme] || THEMES.night;
      const info = getInfo() || {};
      const visitorName = (nameInput && nameInput.value.trim()) || "زائر المحطة";
      const rankTitle = info.rankTitle || "زائر جديد";
      const bestGame = typeof info.bestScore === "number" ? info.bestScore : 0;
      const eggsCount = typeof info.eggsCount === "number" ? info.eggsCount : 0;
      const totalEggs = typeof info.totalEggs === "number" ? info.totalEggs : 35;
      const visitCount = typeof info.visitCount === "number" && info.visitCount > 0 ? info.visitCount : 1;
      const earnedBadges = Array.isArray(info.badges) ? info.badges.slice(0, 4) : [];
      const stationUrl = info.stationUrl || "https://aonbo7.github.io/BodRealYT/";
      const nowDate = new Date();
      const dateStr = nowDate.getFullYear() + "-" + String(nowDate.getMonth() + 1).padStart(2, "0") + "-" + String(nowDate.getDate()).padStart(2, "0");

      ctx.clearRect(0, 0, W, H);

      // Outer backdrop
      ctx.fillStyle = t.bg;
      ctx.fillRect(0, 0, W, H);

      // Ticket Card Shell
      const pad = 20;
      const cw = W - pad * 2;
      const ch = H - pad * 2;
      ctx.save();
      drawRoundedRect(ctx, pad, pad, cw, ch, 16);
      ctx.fillStyle = t.card;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = t.border;
      ctx.stroke();
      ctx.clip();

      // Top Dual Color Rail
      ctx.fillStyle = t.accent;
      ctx.fillRect(pad, pad, cw * 0.65, 6);
      ctx.fillStyle = t.secondary;
      ctx.fillRect(pad + cw * 0.65, pad, cw * 0.35, 6);

      // Header band
      ctx.fillStyle = t.inset;
      ctx.fillRect(pad, pad + 6, cw, 56);
      ctx.strokeStyle = "rgba(238, 240, 245, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, pad + 62);
      ctx.lineTo(pad + cw, pad + 62);
      ctx.stroke();

      // /// Slashes (top-left of header)
      for (let s = 0; s < 3; s += 1) {
        const sx = pad + 28 + s * 11;
        const sy = pad + 24;
        ctx.fillStyle = s === 0 ? t.accent : s === 1 ? t.secondary : "rgba(238, 240, 245, 0.3)";
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 6, sy);
        ctx.lineTo(sx, sy + 20);
        ctx.lineTo(sx - 6, sy + 20);
        ctx.closePath();
        ctx.fill();
      }

      ctx.textAlign = "left";
      ctx.fillStyle = t.text;
      ctx.font = '700 22px "Changa", "Alexandria", sans-serif';
      ctx.fillText("BOD REAL // ROUTE 404", pad + 64, pad + 42);

      ctx.textAlign = "right";
      ctx.fillStyle = t.accent;
      ctx.font = '600 18px "Handjet", "JetBrains Mono", monospace';
      ctx.fillText("BOARDING PASS • #" + visitCount + " • " + dateStr, pad + cw - 24, pad + 40);

      // Perforation Tear Line separating QR stub (left) from Passenger info (right)
      const stubX = pad + 230;
      ctx.strokeStyle = "rgba(238, 240, 245, 0.16)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(stubX, pad + 72);
      ctx.lineTo(stubX, pad + ch - 24);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left Stub: Real QR Code + Handle
      if (global.BodQR && typeof global.BodQR.generateMatrix === "function") {
        const matrix = global.BodQR.generateMatrix(stationUrl);
        const qrDim = 152;
        const qx = pad + (230 - qrDim) / 2;
        const qy = pad + 92;
        ctx.fillStyle = "#eef0f5";
        drawRoundedRect(ctx, qx - 10, qy - 10, qrDim + 20, qrDim + 20, 8);
        ctx.fill();

        const mSize = matrix.length;
        const cell = qrDim / mSize;
        ctx.fillStyle = "#081421";
        for (let r = 0; r < mSize; r += 1) {
          for (let c = 0; c < mSize; c += 1) {
            if (matrix[r][c]) {
              ctx.fillRect(qx + c * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell));
            }
          }
        }
      }

      ctx.textAlign = "center";
      ctx.fillStyle = t.muted;
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.direction = "ltr";
      ctx.fillText("@BodRealYT", pad + 115, pad + 286);
      ctx.direction = "rtl";
      ctx.fillStyle = t.accent;
      ctx.font = '600 13px "Alexandria", sans-serif';
      ctx.fillText("امسح للدخول للمحطة", pad + 115, pad + 312);

      // Right Side: Avatar + Passenger Details (RTL aligned)
      const rightEdge = pad + cw - 28;

      // Pixel Avatar Box
      const avSize = 86;
      const avX = rightEdge - avSize;
      const avY = pad + 88;
      ctx.fillStyle = t.inset;
      drawRoundedRect(ctx, avX, avY, avSize, avSize, 10);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = t.accent;
      ctx.stroke();
      if (avatarReady && !skipAvatarImage) {
        ctx.save();
        drawRoundedRect(ctx, avX + 2, avY + 2, avSize - 4, avSize - 4, 8);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(avatarImg, avX + 2, avY + 2, avSize - 4, avSize - 4);
        ctx.restore();
      } else {
        ctx.textAlign = "center";
        ctx.fillStyle = t.accent;
        ctx.font = '700 36px "Handjet", "Changa", monospace';
        ctx.fillText("BOD", avX + avSize / 2, avY + avSize / 2 + 12);
      }

      // Custom Pose Accessories on Avatar
      if (currentPose === "cool") {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(avX + 22, avY + 34, 42, 11);
        ctx.fillStyle = "#4cc9f0";
        ctx.fillRect(avX + 26, avY + 37, 13, 5);
        ctx.fillRect(avX + 47, avY + 37, 13, 5);
      } else if (currentPose === "king") {
        ctx.fillStyle = "#f0b142";
        ctx.fillRect(avX + 24, avY - 12, 8, 12);
        ctx.fillRect(avX + 39, avY - 16, 8, 16);
        ctx.fillRect(avX + 54, avY - 12, 8, 12);
        ctx.fillRect(avX + 24, avY - 4, 38, 6);
        ctx.fillStyle = "#4cc9f0";
        ctx.fillRect(avX + 41, avY - 3, 4, 4);
      } else if (currentPose === "hyped") {
        ctx.fillStyle = "#f0b142";
        ctx.fillRect(avX + 8, avY + 10, 6, 6);
        ctx.fillRect(avX + avSize - 14, avY + 12, 6, 6);
        ctx.fillStyle = "#4cc9f0";
        ctx.fillRect(avX + 10, avY + avSize - 18, 6, 6);
        ctx.fillRect(avX + avSize - 16, avY + avSize - 16, 6, 6);
      }

      // Passenger Name & Rank
      const textRight = avX - 20;
      const nameMaxWidth = Math.max(120, textRight - stubX - 24);
      ctx.textAlign = "right";
      ctx.fillStyle = t.muted;
      ctx.font = '500 13px "Alexandria", sans-serif';
      ctx.fillText("اسم الراكب", textRight, avY + 18);

      ctx.fillStyle = t.text;
      ctx.font = '700 28px "Changa", "Alexandria", sans-serif';
      ctx.fillText(visitorName.slice(0, 22), textRight, avY + 52, nameMaxWidth);

      ctx.fillStyle = t.accent;
      ctx.font = '600 15px "Alexandria", sans-serif';
      ctx.fillText("الرتبة: " + rankTitle, textRight, avY + 80);

      // Telemetry Boxes Row
      const boxY = pad + 206;
      const boxH = 74;
      const boxW = 160;
      const metrics = [
        { label: "أعلى نتيجة باللعبة", val: String(bestGame) },
        { label: "الأسرار المكتشفة", val: eggsCount + " / " + totalEggs },
        { label: "خط المحطة", val: "JUST FOR FUN" },
      ];
      metrics.forEach(function (m, idx) {
        const bx = rightEdge - (idx + 1) * boxW - idx * 14;
        ctx.fillStyle = t.inset;
        drawRoundedRect(ctx, bx, boxY, boxW, boxH, 8);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(238, 240, 245, 0.1)";
        ctx.stroke();

        ctx.textAlign = "right";
        ctx.fillStyle = t.muted;
        ctx.font = '500 12px "Alexandria", sans-serif';
        ctx.fillText(m.label, bx + boxW - 12, boxY + 24);

        ctx.fillStyle = idx === 0 ? t.accent : t.text;
        ctx.font = idx === 2 ? '600 15px "Handjet", monospace' : '700 22px "Handjet", monospace';
        ctx.direction = "ltr";
        ctx.fillText(m.val, bx + boxW - 12, boxY + 56);
        ctx.direction = "rtl";
      });

      // Earned Badges Strip
      const badgeStripY = boxY + boxH + 22;
      if (earnedBadges.length > 0) {
        let bxCursor = rightEdge;
        ctx.font = '600 13px "Handjet", "JetBrains Mono", monospace';
        ctx.direction = "ltr";
        earnedBadges.forEach(function (label) {
          const textW = Math.max(54, Math.ceil(ctx.measureText(label).width) + 22);
          bxCursor -= textW;
          ctx.fillStyle = t.inset;
          drawRoundedRect(ctx, bxCursor, badgeStripY, textW, 28, 6);
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = t.accent;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.fillStyle = t.accent;
          ctx.fillText(label, bxCursor + textW / 2, badgeStripY + 19);
          bxCursor -= 10;
        });
        ctx.direction = "rtl";
      } else {
        ctx.textAlign = "right";
        ctx.fillStyle = t.muted;
        ctx.font = '500 12px "Alexandria", sans-serif';
        ctx.fillText("الزيارة #" + visitCount + " • استكشف الأسرار واللعبة لطباعة أوسمتك على البطاقة", rightEdge, badgeStripY + 18);
      }

      // Bottom Bus-Stop Hazard Curb Strip
      const stripeY = pad + ch - 18;
      ctx.fillStyle = t.inset;
      ctx.fillRect(pad, stripeY, cw, 18);
      ctx.fillStyle = t.accent;
      for (let x = pad - 24; x < pad + cw + 24; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, stripeY);
        ctx.lineTo(x + 14, stripeY);
        ctx.lineTo(x + 4, stripeY + 18);
        ctx.lineTo(x - 10, stripeY + 18);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    if (nameInput) {
      nameInput.addEventListener("input", function () {
        try {
          localStorage.setItem(NAME_STORAGE_KEY, nameInput.value);
        } catch (_) {}
        render();
      });
    }

    themeBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentTheme = btn.getAttribute("data-ticket-theme") || "night";
        themeBtns.forEach(function (b) {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        render();
      });
    });

    poseBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentPose = btn.getAttribute("data-ticket-pose") || "neutral";
        poseBtns.forEach(function (b) {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        render();
      });
    });

    function getCleanPngDataUrl() {
      render(false);
      let dataUrl = "";
      try {
        dataUrl = canvas.toDataURL("image/png");
      } catch (_) {
        render(true);
        try {
          dataUrl = canvas.toDataURL("image/png");
        } catch (_) {}
        render(false);
      }
      return dataUrl;
    }

    function downloadCurrent() {
      const dataUrl = getCleanPngDataUrl();
      if (!dataUrl) return;
      const link = document.createElement("a");
      link.download = "bodreal-boarding-pass.png";
      link.href = dataUrl;
      link.click();
      if (typeof onDownload === "function") onDownload();
    }

    if (downloadBtn && canvas) {
      downloadBtn.addEventListener("click", downloadCurrent);
    }

    if (shareBtn && canvas) {
      shareBtn.addEventListener("click", async function () {
        const dataUrl = getCleanPngDataUrl();
        if (!dataUrl) return;
        try {
          if (navigator.share && typeof File !== "undefined") {
            const res = await fetch(dataUrl);
            const blob = await res.blob();
            const file = new File([blob], "bodreal-boarding-pass.png", { type: "image/png" });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
              await navigator.share({
                title: "بطاقة زائر محطة Bod Real",
                text: "تذكرتي الرسمية في محطة بود 🎫 JUST FOR FUN",
                files: [file],
              });
              if (typeof onDownload === "function") onDownload();
              return;
            }
          }
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
        downloadCurrent();
        if (typeof onShareFallback === "function") onShareFallback();
      });
    }

    return {
      render: render,
    };
  }

  global.BodTicket = { createTicketStudio: createTicketStudio };
})(window);
