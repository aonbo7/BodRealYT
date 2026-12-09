/**
 * مولّد رمز QR حقيقي متوافق مع معيار ISO/IEC 18004 (Byte Mode, ECC-L, Versions 1-10)
 * يدعم حتى 271 بايت UTF-8 بدون قص صامت، ويوفر تصدير بطاقة OBS بخلفية داكنة أو شفافة.
 */
(function (global) {
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);

  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i += 1) {
      EXP[i] = EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i += 1) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i += 1) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecCount - 1] = 0;
      for (let j = 0; j < ecCount; j += 1) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return res;
  }

  // ISO/IEC 18004 ECC Level L (Versions 1..10)
  const VERSIONS = [
    null,
    { v: 1, size: 21, totalData: 19, ecPerBlock: 7, g1Blocks: 1, g1Data: 19, g2Blocks: 0, g2Data: 0, align: [] },
    { v: 2, size: 25, totalData: 34, ecPerBlock: 10, g1Blocks: 1, g1Data: 34, g2Blocks: 0, g2Data: 0, align: [6, 18] },
    { v: 3, size: 29, totalData: 55, ecPerBlock: 15, g1Blocks: 1, g1Data: 55, g2Blocks: 0, g2Data: 0, align: [6, 22] },
    { v: 4, size: 33, totalData: 80, ecPerBlock: 20, g1Blocks: 1, g1Data: 80, g2Blocks: 0, g2Data: 0, align: [6, 26] },
    { v: 5, size: 37, totalData: 108, ecPerBlock: 26, g1Blocks: 1, g1Data: 108, g2Blocks: 0, g2Data: 0, align: [6, 30] },
    { v: 6, size: 41, totalData: 136, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 0, g2Data: 0, align: [6, 20, 34] },
    { v: 7, size: 45, totalData: 156, ecPerBlock: 20, g1Blocks: 2, g1Data: 78, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
    { v: 8, size: 49, totalData: 194, ecPerBlock: 24, g1Blocks: 2, g1Data: 97, g2Blocks: 0, g2Data: 0, align: [6, 24, 42] },
    { v: 9, size: 53, totalData: 232, ecPerBlock: 30, g1Blocks: 2, g1Data: 116, g2Blocks: 0, g2Data: 0, align: [6, 26, 46] },
    { v: 10, size: 57, totalData: 274, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 2, g2Data: 69, align: [6, 28, 50] },
  ];

  function encodeUTF8(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i += 1) {
      bytes.push(str.charCodeAt(i) & 0xff);
    }
    return bytes;
  }

  function getHeaderOverheadBytes(versionNum) {
    // 4-bit mode + (8-bit or 16-bit) character count -> 2 bytes for v1..9, 3 bytes for v10+
    return versionNum >= 10 ? 3 : 2;
  }

  function buildCodewords(bytes) {
    let spec = null;
    let truncated = false;

    for (let v = 1; v < VERSIONS.length; v += 1) {
      const candidate = VERSIONS[v];
      if (bytes.length + getHeaderOverheadBytes(candidate.v) <= candidate.totalData) {
        spec = candidate;
        break;
      }
    }

    if (!spec) {
      spec = VERSIONS[VERSIONS.length - 1];
      const maxLen = spec.totalData - getHeaderOverheadBytes(spec.v);
      bytes = bytes.slice(0, maxLen);
      truncated = true;
    }

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i -= 1) {
        bits.push((val >>> i) & 1);
      }
    };

    const countBits = spec.v >= 10 ? 16 : 8;
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, countBits);
    for (let i = 0; i < bytes.length; i += 1) {
      pushBits(bytes[i], 8);
    }

    const maxBits = spec.totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx += 1;
    }

    const dataBytes = new Uint8Array(spec.totalData);
    for (let i = 0; i < spec.totalData; i += 1) {
      let b = 0;
      for (let j = 0; j < 8; j += 1) {
        b = (b << 1) | bits[i * 8 + j];
      }
      dataBytes[i] = b;
    }

    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (let b = 0; b < spec.g1Blocks; b += 1) {
      const slice = dataBytes.subarray(offset, offset + spec.g1Data);
      offset += spec.g1Data;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, spec.ecPerBlock));
    }
    for (let b = 0; b < spec.g2Blocks; b += 1) {
      const slice = dataBytes.subarray(offset, offset + spec.g2Data);
      offset += spec.g2Data;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, spec.ecPerBlock));
    }

    const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
    const finalBytes = [];
    for (let i = 0; i < maxDataLen; i += 1) {
      for (let b = 0; b < dataBlocks.length; b += 1) {
        if (i < dataBlocks[b].length) {
          finalBytes.push(dataBlocks[b][i]);
        }
      }
    }
    for (let i = 0; i < spec.ecPerBlock; i += 1) {
      for (let b = 0; b < ecBlocks.length; b += 1) {
        finalBytes.push(ecBlocks[b][i]);
      }
    }

    return { spec: spec, codewords: finalBytes, truncated: truncated };
  }

  function makeMatrix(size) {
    return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  }

  function placeFinder(grid, isFunc, r0, c0) {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= grid.length || cc < 0 || cc >= grid.length) continue;
        const inOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const inBorder = r === -1 || r === 7 || c === -1 || c === 7;
        grid[rr][cc] = !inBorder && (inOuter || inInner) ? 1 : 0;
        isFunc[rr][cc] = 1;
      }
    }
  }

  function placeAlignment(grid, isFunc, cr, cc) {
    for (let r = -2; r <= 2; r += 1) {
      for (let c = -2; c <= 2; c += 1) {
        const dist = Math.max(Math.abs(r), Math.abs(c));
        grid[cr + r][cc + c] = dist === 2 || dist === 0 ? 1 : 0;
        isFunc[cr + r][cc + c] = 1;
      }
    }
  }

  function drawFormatBits(grid, isFunc, maskId) {
    // ECC L = 01 (ISO/IEC 18004 BCH(15,5))
    const data = (0b01 << 3) | maskId;
    let rem = data << 10;
    for (let i = 14; i >= 10; i -= 1) {
      if ((rem >>> i) & 1) {
        rem ^= 0x537 << (i - 10);
      }
    }
    const bits = ((data << 10) | rem) ^ 0x5412;
    const size = grid.length;

    for (let i = 0; i <= 5; i += 1) {
      grid[8][i] = (bits >>> (14 - i)) & 1;
      isFunc[8][i] = 1;
    }
    grid[8][7] = (bits >>> 8) & 1;
    isFunc[8][7] = 1;
    grid[8][8] = (bits >>> 7) & 1;
    isFunc[8][8] = 1;
    grid[7][8] = (bits >>> 6) & 1;
    isFunc[7][8] = 1;
    for (let i = 0; i <= 5; i += 1) {
      grid[5 - i][8] = (bits >>> (5 - i)) & 1;
      isFunc[5 - i][8] = 1;
    }

    for (let i = 0; i < 8; i += 1) {
      grid[8][size - 8 + i] = (bits >>> (7 - i)) & 1;
      isFunc[8][size - 8 + i] = 1;
    }

    for (let i = 0; i < 7; i += 1) {
      grid[size - 1 - i][8] = (bits >>> (14 - i)) & 1;
      isFunc[size - 1 - i][8] = 1;
    }

    grid[size - 8][8] = 1;
    isFunc[size - 8][8] = 1;
  }

  function drawVersionBits(grid, isFunc, version) {
    if (version < 7) return;
    let rem = version << 12;
    for (let i = 17; i >= 12; i -= 1) {
      if ((rem >>> i) & 1) {
        rem ^= 0x1f25 << (i - 12);
      }
    }
    const bits = (version << 12) | rem;
    const size = grid.length;

    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const bit = (bits >>> (i * 3 + j)) & 1;
        grid[size - 11 + j][i] = bit;
        isFunc[size - 11 + j][i] = 1;
        grid[i][size - 11 + j] = bit;
        isFunc[i][size - 11 + j] = 1;
      }
    }
  }

  function maskFn(maskId, r, c) {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  }

  function penaltyScore(grid) {
    const n = grid.length;
    let score = 0;
    let darkCount = 0;

    for (let r = 0; r < n; r += 1) {
      let runC = 1;
      let runR = 1;
      for (let i = 0; i < n; i += 1) {
        if (grid[r][i]) darkCount += 1;
        if (i === 0) continue;
        if (grid[r][i] === grid[r][i - 1]) runC += 1;
        else {
          if (runC >= 5) score += 3 + (runC - 5);
          runC = 1;
        }
        if (grid[i][r] === grid[i - 1][r]) runR += 1;
        else {
          if (runR >= 5) score += 3 + (runR - 5);
          runR = 1;
        }
      }
      if (runC >= 5) score += 3 + (runC - 5);
      if (runR >= 5) score += 3 + (runR - 5);
    }

    for (let r = 0; r < n - 1; r += 1) {
      for (let c = 0; c < n - 1; c += 1) {
        const sum = grid[r][c] + grid[r][c + 1] + grid[r + 1][c] + grid[r + 1][c + 1];
        if (sum === 0 || sum === 4) score += 3;
      }
    }

    const total = n * n;
    const pct = (darkCount * 100) / total;
    const prev5 = Math.floor(pct / 5) * 5;
    const next5 = prev5 + 5;
    score += Math.min(Math.abs(prev5 - 50) / 5, Math.abs(next5 - 50) / 5) * 10;

    return score;
  }

  function generateMatrix(text) {
    const encoded = buildCodewords(encodeUTF8(text));
    const spec = encoded.spec;
    const size = spec.size;
    const base = makeMatrix(size);
    const isFunc = makeMatrix(size).map((row) => row.fill(0));

    placeFinder(base, isFunc, 0, 0);
    placeFinder(base, isFunc, 0, size - 7);
    placeFinder(base, isFunc, size - 7, 0);

    // Alignment patterns (skip only the 3 corners overlapping Finder patterns)
    const alignCount = spec.align.length;
    for (let i = 0; i < alignCount; i += 1) {
      for (let j = 0; j < alignCount; j += 1) {
        const isFinderCorner =
          (i === 0 && j === 0) ||
          (i === 0 && j === alignCount - 1) ||
          (i === alignCount - 1 && j === 0);
        if (!isFinderCorner) {
          placeAlignment(base, isFunc, spec.align[i], spec.align[j]);
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i += 1) {
      const bit = i % 2 === 0 ? 1 : 0;
      base[6][i] = bit;
      base[i][6] = bit;
      isFunc[6][i] = 1;
      isFunc[i][6] = 1;
    }

    // Reserve format & version areas before placing data bits
    drawFormatBits(base, isFunc, 0);
    drawVersionBits(base, isFunc, spec.v);

    const bits = [];
    for (let i = 0; i < encoded.codewords.length; i += 1) {
      const cw = encoded.codewords[i];
      for (let b = 7; b >= 0; b -= 1) {
        bits.push((cw >>> b) & 1);
      }
    }

    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert += 1) {
        for (let j = 0; j < 2; j += 1) {
          const col = right - j;
          const upward = ((right + 1) & 2) === 0;
          const row = upward ? size - 1 - vert : vert;
          if (!isFunc[row][col]) {
            base[row][col] = bitIdx < bits.length ? bits[bitIdx] : 0;
            bitIdx += 1;
          }
        }
      }
    }

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m += 1) {
      const candidate = base.map((row) => Int8Array.from(row));
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (!isFunc[r][c] && maskFn(m, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      drawFormatBits(candidate, isFunc, m);
      const s = penaltyScore(candidate);
      if (s < bestScore) {
        bestScore = s;
        bestGrid = candidate;
      }
    }

    bestGrid.meta = { version: spec.v, size: size, truncated: encoded.truncated };
    return bestGrid;
  }

  function renderQRToCanvas(canvas, text, opts) {
    if (!canvas) return null;
    const matrix = generateMatrix(text);
    const size = matrix.length;
    const quiet = 2;
    const totalModules = size + quiet * 2;
    const pxSize = (opts && opts.size) || 256;
    const scale = Math.max(4, Math.floor(pxSize / totalModules));
    const finalDim = totalModules * scale;

    canvas.width = finalDim;
    canvas.height = finalDim;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f4f1eb";
    ctx.fillRect(0, 0, finalDim, finalDim);

    ctx.fillStyle = "#081421";
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (matrix[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return matrix;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function exportOBSPassPNG(qrCanvas, optionsOrLabel) {
    const opts =
      typeof optionsOrLabel === "string"
        ? { subtitle: optionsOrLabel }
        : optionsOrLabel || {};

    const transparent = Boolean(opts.transparent);
    const titleText = opts.title || "Bod Real";
    const subtitleText = opts.subtitle || "@BodRealYT";
    const footerText = opts.footer || "امسح الباركود لفتح الرابط";

    const w = 440;
    const h = 520;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");

    if (transparent) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(17, 20, 28, 0.96)";
      drawRoundedRect(ctx, 18, 18, w - 36, h - 36, 12);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#f0b142";
      ctx.stroke();
    } else {
      ctx.fillStyle = "#0b0d14";
      ctx.fillRect(0, 0, w, h);
    }

    const cardLeft = transparent ? 18 : 0;
    const cardRight = transparent ? w - 18 : w;
    const cardTop = transparent ? 18 : 0;
    const cardBottom = transparent ? h - 18 : h;
    const cardW = cardRight - cardLeft;

    // Dual top accent bar (Amber + Cyan, matching og-card identity)
    ctx.save();
    if (transparent) {
      drawRoundedRect(ctx, cardLeft, cardTop, cardW, cardBottom - cardTop, 12);
      ctx.clip();
    }
    ctx.fillStyle = "#f0b142";
    ctx.fillRect(cardLeft, cardTop, cardW * 0.68, 5);
    ctx.fillStyle = "#4cc9f0";
    ctx.fillRect(cardLeft + cardW * 0.68, cardTop, cardW * 0.32, 5);

    // Brand /// speed slashes in top corner
    for (let s = 0; s < 3; s += 1) {
      const sx = cardRight - 36 - s * 10;
      const sy = cardTop + 20;
      ctx.fillStyle = s === 0 ? "#f0b142" : s === 1 ? "rgba(240, 177, 66, 0.65)" : "rgba(240, 177, 66, 0.32)";
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 5, sy);
      ctx.lineTo(sx - 1, sy + 18);
      ctx.lineTo(sx - 6, sy + 18);
      ctx.closePath();
      ctx.fill();
    }

    // Bottom bus-stop hazard curb stripe bar
    const stripeY = cardBottom - 10;
    ctx.fillStyle = "#090c12";
    ctx.fillRect(cardLeft, stripeY, cardW, 10);
    ctx.fillStyle = "rgba(240, 177, 66, 0.52)";
    for (let x = cardLeft - 20; x < cardRight + 20; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, stripeY);
      ctx.lineTo(x + 12, stripeY);
      ctx.lineTo(x + 4, cardBottom);
      ctx.lineTo(x - 8, cardBottom);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.textAlign = "center";
    ctx.fillStyle = "#eef0f5";
    ctx.font = '700 26px "Changa", "Alexandria", sans-serif';
    ctx.fillText(titleText, w / 2, 66);

    ctx.fillStyle = "#a3a9b8";
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.direction = "ltr";
    ctx.fillText(subtitleText, w / 2, 94);
    ctx.direction = "rtl";

    const boxSize = 278;
    const bx = (w - boxSize) / 2;
    const by = 122;
    ctx.fillStyle = "#eef0f5";
    drawRoundedRect(ctx, bx - 12, by - 12, boxSize + 24, boxSize + 24, 8);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, bx, by, boxSize, boxSize);

    ctx.fillStyle = "#f0b142";
    ctx.font = '600 15px "Alexandria", sans-serif';
    ctx.fillText(footerText, w / 2, 462);

    return out.toDataURL("image/png");
  }

  global.BodQR = {
    generateMatrix: generateMatrix,
    renderQRToCanvas: renderQRToCanvas,
    exportOBSPassPNG: exportOBSPassPNG,
  };
})(window);
