/**
 * محرك الصوت التوليدي للمحطة (Web Audio API - 0 KB تحميل)
 * - مطر الليل + رعد بعيد + أصوات التفاعل + راديو Lo-Fi توليدي + مؤثرات لعبة المحطة
 */
(function (global) {
  function createAudioEngine() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    let ctx = null;
    let masterGain = null;
    let analyserNode = null;
    let enabled = false;
    let musicEnabled = false;
    let musicChannel = "lofi"; // "lofi" | "arcade" | "synth"
    let masterVolume = 0.7;
    let weatherMode = "rain";
    let rainSource = null;
    let rainGain = null;
    let filterNode = null;
    let musicBusGain = null;
    let musicTimer = null;
    let musicStep = 0;
    let ambientNoiseBuffer = null;
    let thunderNoiseBuffer = null;
    let introWhooshBuffer = null;
    let introBusGain = null;
    let introBedSource = null;
    let introBedGain = null;
    let introBedTimer = null;
    let introBedStep = 0;
    let iosUnlocked = false;
    const runningListeners = [];

    const CHANNEL_LIST = [
      { id: "lofi", label: "Lo-Fi", barMs: 2400 },
      { id: "arcade", label: "8-Bit", barMs: 1600 },
      { id: "synth", label: "Synth", barMs: 2000 },
    ];

    // Warm midnight Lo-Fi chord progression (Fmaj7 -> Em7 -> Dm9 -> Cmaj7)
    const LOFI_PROGRESSION = [
      { bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63] },
      { bass: 82.41, notes: [164.81, 196.0, 246.94, 293.66] },
      { bass: 73.42, notes: [146.83, 174.61, 220.0, 329.63] },
      { bass: 65.41, notes: [130.81, 164.81, 196.0, 246.94] },
    ];
    const LOFI_MELODY = [523.25, 0, 659.25, 587.33, 440.0, 0, 392.0, 329.63];

    // 8-Bit Arcade Bus Stop progression (Am -> F -> C -> G)
    const ARCADE_PROGRESSION = [
      { bass: 110.0, arp: [220.0, 261.63, 329.63, 440.0] },
      { bass: 87.31, arp: [174.61, 220.0, 261.63, 349.23] },
      { bass: 130.81, arp: [261.63, 329.63, 392.0, 523.25] },
      { bass: 98.0, arp: [196.0, 246.94, 293.66, 392.0] },
    ];

    // Midnight Rain Synth progression (F -> G -> Em -> Am)
    const SYNTH_PROGRESSION = [
      { bass: 87.31, pad: [174.61, 261.63, 329.63] },
      { bass: 98.0, pad: [196.0, 293.66, 392.0] },
      { bass: 82.41, pad: [164.81, 246.94, 329.63] },
      { bass: 110.0, pad: [220.0, 261.63, 329.63] },
    ];

    function unlockIOSAudio(audioCtx) {
      if (iosUnlocked || !audioCtx) return;
      try {
        const silentBuf = audioCtx.createBuffer(1, 1, 22050);
        const src = audioCtx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(audioCtx.destination);
        src.start(0);
        iosUnlocked = true;
      } catch (_) {}
    }

    function ensureContext() {
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        ctx.addEventListener("statechange", function () {
          if (ctx && ctx.state === "running") {
            runningListeners.slice().forEach(function (fn) {
              try { fn(); } catch (_) {}
            });
          }
        });
        masterGain = ctx.createGain();
        masterGain.gain.value = masterVolume;
        if (typeof ctx.createAnalyser === "function") {
          analyserNode = ctx.createAnalyser();
          analyserNode.fftSize = 64;
          analyserNode.smoothingTimeConstant = 0.72;
          masterGain.connect(analyserNode);
          analyserNode.connect(ctx.destination);
        } else {
          masterGain.connect(ctx.destination);
        }
      }
      if (ctx.state === "suspended") {
        unlockIOSAudio(ctx);
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function createNoiseBuffer(audioCtx, seconds) {
      const len = Math.floor(audioCtx.sampleRate * seconds);
      const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.3 + white * 0.12;
      }
      return buffer;
    }

    function getTargetAudioParams() {
      if (weatherMode === "storm") return { gain: 0.135, freq: 1480 };
      if (weatherMode === "calm") return { gain: 0.025, freq: 400 };
      return { gain: 0.082, freq: 1020 };
    }

    function startAmbientLoop() {
      const audioCtx = ensureContext();
      if (!audioCtx || rainSource || !masterGain) return;

      if (!ambientNoiseBuffer) {
        ambientNoiseBuffer = createNoiseBuffer(audioCtx, 3);
      }

      const src = audioCtx.createBufferSource();
      src.buffer = ambientNoiseBuffer;
      src.loop = true;

      const highpass = audioCtx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 180;

      const lowpass = audioCtx.createBiquadFilter();
      lowpass.type = "lowpass";
      const params = getTargetAudioParams();
      lowpass.frequency.value = params.freq;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(params.gain, audioCtx.currentTime + 0.45);

      src.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(gain);
      gain.connect(masterGain);
      src.start();

      rainSource = src;
      rainGain = gain;
      filterNode = lowpass;
    }

    function stopAmbientLoop() {
      if (!ctx || !rainSource || !rainGain) return;
      const now = ctx.currentTime;
      try {
        rainGain.gain.cancelScheduledValues(now);
        rainGain.gain.setValueAtTime(Math.max(rainGain.gain.value, 0.0001), now);
        rainGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        const oldSource = rainSource;
        window.setTimeout(function () {
          try {
            oldSource.stop();
            oldSource.disconnect();
          } catch (_) {}
        }, 280);
      } catch (_) {}
      rainSource = null;
      rainGain = null;
      filterNode = null;
    }

    function getChannelSpec(id) {
      return CHANNEL_LIST.find((c) => c.id === id) || CHANNEL_LIST[0];
    }

    function scheduleMusicBar() {
      if (!enabled || !musicEnabled || document.hidden) return;
      const audioCtx = ensureContext();
      if (!audioCtx || !masterGain || !musicBusGain) return;

      const now = audioCtx.currentTime;

      if (musicChannel === "arcade") {
        const chord = ARCADE_PROGRESSION[musicStep % ARCADE_PROGRESSION.length];
        const barDur = 1.6;
        const stepDur = barDur / 8;
        for (let i = 0; i < 8; i += 1) {
          const t = now + i * stepDur;
          const note = chord.arp[i % chord.arp.length];
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "square";
          osc.frequency.setValueAtTime(note, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.016, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0006, t + stepDur * 0.88);
          osc.connect(g);
          g.connect(musicBusGain);
          try {
            osc.start(t);
            osc.stop(t + stepDur);
          } catch (_) {}
        }
        for (let b = 0; b < 4; b += 1) {
          const bt = now + b * (barDur / 4);
          const bOsc = audioCtx.createOscillator();
          const bGain = audioCtx.createGain();
          bOsc.type = "triangle";
          bOsc.frequency.setValueAtTime(b % 2 === 0 ? chord.bass : chord.bass * 1.5, bt);
          bGain.gain.setValueAtTime(0.0001, bt);
          bGain.gain.linearRampToValueAtTime(0.045, bt + 0.015);
          bGain.gain.exponentialRampToValueAtTime(0.0008, bt + barDur / 4 - 0.02);
          bOsc.connect(bGain);
          bGain.connect(musicBusGain);
          try {
            bOsc.start(bt);
            bOsc.stop(bt + barDur / 4);
          } catch (_) {}
        }
        musicStep += 1;
        return;
      }

      if (musicChannel === "synth") {
        const chord = SYNTH_PROGRESSION[musicStep % SYNTH_PROGRESSION.length];
        const barDur = 2.0;
        chord.pad.forEach(function (freq, idx) {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now);
          osc.detune.setValueAtTime((idx - 1) * 7, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.014, now + 0.25);
          g.gain.exponentialRampToValueAtTime(0.0008, now + barDur - 0.08);
          osc.connect(g);
          g.connect(musicBusGain);
          try {
            osc.start(now);
            osc.stop(now + barDur);
          } catch (_) {}
        });
        for (let p = 0; p < 8; p += 1) {
          const pt = now + p * (barDur / 8);
          const pOsc = audioCtx.createOscillator();
          const pGain = audioCtx.createGain();
          pOsc.type = "triangle";
          pOsc.frequency.setValueAtTime(p === 6 ? chord.bass * 2 : chord.bass, pt);
          pGain.gain.setValueAtTime(0.0001, pt);
          pGain.gain.linearRampToValueAtTime(0.044, pt + 0.015);
          pGain.gain.exponentialRampToValueAtTime(0.0008, pt + barDur / 8 - 0.02);
          pOsc.connect(pGain);
          pGain.connect(musicBusGain);
          try {
            pOsc.start(pt);
            pOsc.stop(pt + barDur / 8);
          } catch (_) {}
        }
        musicStep += 1;
        return;
      }

      const chord = LOFI_PROGRESSION[musicStep % LOFI_PROGRESSION.length];
      const barDur = 2.4;

      // Soft warm electric-piano chord pad
      chord.notes.forEach(function (freq, idx) {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        // Subtle tape-wow pitch drift
        osc.detune.setValueAtTime((idx - 1.5) * 4, now);
        osc.detune.linearRampToValueAtTime((idx - 1.5) * -3, now + barDur);

        const attack = 0.06 + idx * 0.035;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.032, now + attack);
        g.gain.exponentialRampToValueAtTime(0.0008, now + barDur - 0.08);

        osc.connect(g);
        g.connect(musicBusGain);
        try {
          osc.start(now + idx * 0.025);
          osc.stop(now + barDur);
        } catch (_) {}
      });

      // Warm sub-bass root note
      const bassOsc = audioCtx.createOscillator();
      const bassGain = audioCtx.createGain();
      bassOsc.type = "sine";
      bassOsc.frequency.setValueAtTime(chord.bass, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.055, now + 0.08);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + barDur - 0.15);
      bassOsc.connect(bassGain);
      bassGain.connect(musicBusGain);
      try {
        bassOsc.start(now);
        bassOsc.stop(now + barDur);
      } catch (_) {}

      // Gentle off-beat bell note
      const melA = LOFI_MELODY[(musicStep * 2) % LOFI_MELODY.length];
      const melB = LOFI_MELODY[(musicStep * 2 + 1) % LOFI_MELODY.length];
      [
        { f: melA, offset: 0.6 },
        { f: melB, offset: 1.5 },
      ].forEach(function (ev) {
        if (!ev.f) return;
        const mOsc = audioCtx.createOscillator();
        const mGain = audioCtx.createGain();
        mOsc.type = "sine";
        mOsc.frequency.setValueAtTime(ev.f, now + ev.offset);
        mGain.gain.setValueAtTime(0.0001, now + ev.offset);
        mGain.gain.linearRampToValueAtTime(0.018, now + ev.offset + 0.02);
        mGain.gain.exponentialRampToValueAtTime(0.0005, now + ev.offset + 0.72);
        mOsc.connect(mGain);
        mGain.connect(musicBusGain);
        try {
          mOsc.start(now + ev.offset);
          mOsc.stop(now + ev.offset + 0.76);
        } catch (_) {}
      });

      musicStep += 1;
    }

    function startMusicLoop() {
      const audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      if (!musicBusGain) {
        const lpf = audioCtx.createBiquadFilter();
        lpf.type = "lowpass";
        lpf.frequency.value = 1350;
        const g = audioCtx.createGain();
        g.gain.value = 0.9;
        lpf.connect(g);
        g.connect(masterGain);
        musicBusGain = lpf;
      }
      const spec = getChannelSpec(musicChannel);
      window.clearInterval(musicTimer);
      scheduleMusicBar();
      musicTimer = window.setInterval(scheduleMusicBar, spec.barMs);
    }

    function setMusicChannel(nextCh) {
      const spec = getChannelSpec(nextCh);
      musicChannel = spec.id;
      if (enabled && musicEnabled) {
        startMusicLoop();
      }
      return spec;
    }

    function cycleMusicChannel() {
      const idx = CHANNEL_LIST.findIndex((c) => c.id === musicChannel);
      const next = CHANNEL_LIST[(idx + 1) % CHANNEL_LIST.length];
      return setMusicChannel(next.id);
    }

    function stopMusicLoop() {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stopMusicLoop();
      } else if (enabled && musicEnabled) {
        startMusicLoop();
      }
    });

    function setWeatherMode(nextMode) {
      weatherMode = nextMode || "rain";
      if (!enabled || !ctx || !rainGain || !filterNode) return;
      const params = getTargetAudioParams();
      const now = ctx.currentTime;
      rainGain.gain.setTargetAtTime(params.gain, now, 0.25);
      filterNode.frequency.setTargetAtTime(params.freq, now, 0.25);
    }

    function setVolume(val) {
      const clamped = Math.max(0.05, Math.min(1, Number(val) || 0.7));
      masterVolume = clamped;
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(clamped, ctx.currentTime, 0.05);
      }
      return masterVolume;
    }

    function setEnabled(nextState) {
      enabled = Boolean(nextState);
      if (enabled) {
        startAmbientLoop();
        if (musicEnabled) startMusicLoop();
      } else {
        stopAmbientLoop();
        stopMusicLoop();
      }
      return enabled;
    }

    function setMusicEnabled(nextState) {
      musicEnabled = Boolean(nextState);
      if (musicEnabled) {
        if (!enabled) setEnabled(true);
        else startMusicLoop();
      } else {
        stopMusicLoop();
      }
      return musicEnabled;
    }

    function playTone(freq, duration, type, volume, endFreq, delaySec) {
      if (!enabled) return;
      const audioCtx = ensureContext();
      if (!audioCtx || !masterGain) return;
      const startAt = audioCtx.currentTime + (delaySec || 0);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, startAt);
      if (endFreq && endFreq > 0) osc.frequency.exponentialRampToValueAtTime(endFreq, startAt + duration);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(volume, startAt + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      osc.connect(gain);
      gain.connect(masterGain);
      try {
        osc.start(startAt);
        osc.stop(startAt + duration + 0.02);
      } catch (_) {}
    }

    function playSequence(notes, type, volume, stepSec) {
      notes.forEach(function (n, idx) {
        if (!n) return;
        playTone(n, stepSec * 1.15, type, volume, n * 1.01, idx * stepSec);
      });
    }

    function ensureIntroBus(audioCtx) {
      if (!audioCtx || !masterGain) return null;
      if (!introBusGain) {
        introBusGain = audioCtx.createGain();
        introBusGain.gain.value = 1;
        introBusGain.connect(masterGain);
      }
      return introBusGain;
    }

    function playRawTone(audioCtx, freq, duration, type, volume, endFreq, delaySec, targetBus) {
      const dest = targetBus || ensureIntroBus(audioCtx) || masterGain;
      if (!audioCtx || !dest) return;
      const startAt = audioCtx.currentTime + (delaySec || 0);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, startAt);
      if (endFreq && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, startAt + duration);
      }
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(volume, startAt + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      osc.connect(gain);
      gain.connect(dest);
      try {
        osc.start(startAt);
        osc.stop(startAt + duration + 0.02);
      } catch (_) {}
    }

    function playFilteredSweep(audioCtx, startFreq, endFreq, duration, volume, delaySec, targetBus) {
      const dest = targetBus || ensureIntroBus(audioCtx) || masterGain;
      if (!audioCtx || !dest) return;
      if (!introWhooshBuffer) {
        introWhooshBuffer = createNoiseBuffer(audioCtx, 0.9);
      }
      const startAt = audioCtx.currentTime + (delaySec || 0);
      const src = audioCtx.createBufferSource();
      src.buffer = introWhooshBuffer;

      const bp = audioCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(startFreq, startAt);
      bp.frequency.exponentialRampToValueAtTime(endFreq, startAt + duration);

      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(volume, startAt + duration * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      try {
        src.start(startAt);
        src.stop(startAt + duration + 0.03);
      } catch (_) {}
    }

    function unlockIntroAudio(timeoutMs) {
      const audioCtx = ensureContext();
      if (!audioCtx) return Promise.resolve(false);
      if (audioCtx.state === "running") return Promise.resolve(true);
      unlockIOSAudio(audioCtx);
      const ms = typeof timeoutMs === "number" ? timeoutMs : 120;
      return new Promise(function (resolve) {
        let settled = false;
        const finish = function () {
          if (settled) return;
          settled = true;
          resolve(audioCtx.state === "running");
        };
        const timer = window.setTimeout(finish, ms);
        try {
          audioCtx
            .resume()
            .then(function () {
              window.clearTimeout(timer);
              finish();
            })
            .catch(function () {
              window.clearTimeout(timer);
              finish();
            });
        } catch (_) {
          window.clearTimeout(timer);
          finish();
        }
      });
    }

    function stopIntroPanelBed() {
      window.clearInterval(introBedTimer);
      introBedTimer = null;
      if (ctx && introBedGain && introBedSource) {
        const now = ctx.currentTime;
        const oldSrc = introBedSource;
        const oldGain = introBedGain;
        try {
          oldGain.gain.cancelScheduledValues(now);
          oldGain.gain.setValueAtTime(Math.max(oldGain.gain.value, 0.0001), now);
          oldGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
          window.setTimeout(function () {
            try {
              oldSrc.stop();
              oldSrc.disconnect();
            } catch (_) {}
          }, 250);
        } catch (_) {}
      }
      introBedSource = null;
      introBedGain = null;
    }

    function stopIntroAudio() {
      stopIntroPanelBed();
      if (ctx && introBusGain) {
        const now = ctx.currentTime;
        try {
          introBusGain.gain.cancelScheduledValues(now);
          introBusGain.gain.setValueAtTime(Math.max(introBusGain.gain.value, 0.0001), now);
          introBusGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
          window.setTimeout(function () {
            if (ctx && introBusGain) {
              introBusGain.gain.setValueAtTime(1, ctx.currentTime);
            }
          }, 220);
        } catch (_) {}
      }
    }

    function startIntroPanelBed() {
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state !== "running") return false;
      const bus = ensureIntroBus(audioCtx);
      if (!bus) return false;
      bus.gain.setValueAtTime(1, audioCtx.currentTime);

      if (!introBedSource) {
        if (!ambientNoiseBuffer) {
          ambientNoiseBuffer = createNoiseBuffer(audioCtx, 3);
        }
        const src = audioCtx.createBufferSource();
        src.buffer = ambientNoiseBuffer;
        src.loop = true;

        const lp = audioCtx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 680;

        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.036, audioCtx.currentTime + 0.55);

        src.connect(lp);
        lp.connect(g);
        g.connect(bus);
        try {
          src.start();
          introBedSource = src;
          introBedGain = g;
        } catch (_) {}
      }

      const bedChords = [
        [146.83, 220.0, 293.66, 369.99],
        [130.81, 196.0, 261.63, 329.63],
        [123.47, 196.0, 246.94, 329.63],
        [110.0, 164.81, 220.0, 293.66],
      ];
      const playBedPulse = function () {
        if (!ctx || ctx.state !== "running" || document.hidden) return;
        const chord = bedChords[introBedStep % bedChords.length];
        introBedStep += 1;
        chord.forEach(function (f, i) {
          playRawTone(ctx, f, 2.25, "sine", 0.011, f * 1.002, i * 0.06, bus);
        });
      };
      window.clearInterval(introBedTimer);
      playBedPulse();
      introBedTimer = window.setInterval(playBedPulse, 2300);
      return true;
    }

    function playIntroLoadingSequence(startOffsetSec) {
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state !== "running") return null;
      const bus = ensureIntroBus(audioCtx);
      if (!bus) return null;

      const offset = Math.max(0, Number(startOffsetSec) || 0);
      if (offset >= 3.55) return audioCtx.currentTime - offset;

      bus.gain.cancelScheduledValues(audioCtx.currentTime);
      bus.gain.setValueAtTime(1, audioCtx.currentTime);

      const now = audioCtx.currentTime;
      const originTime = now - offset;
      const totalDur = 3.6;
      const remainingDur = Math.max(0.08, totalDur - offset);

      // 0. Atmospheric night-rain & wind bed swelling cleanly through loading
      if (!ambientNoiseBuffer) {
        ambientNoiseBuffer = createNoiseBuffer(audioCtx, 3);
      }
      const rainSrc = audioCtx.createBufferSource();
      rainSrc.buffer = ambientNoiseBuffer;
      rainSrc.loop = true;
      const rainLp = audioCtx.createBiquadFilter();
      rainLp.type = "lowpass";
      rainLp.frequency.setValueAtTime(480, now);
      rainLp.frequency.exponentialRampToValueAtTime(1200, now + Math.max(0.1, remainingDur));
      const rainG = audioCtx.createGain();
      rainG.gain.setValueAtTime(0.0001, now);
      rainG.gain.linearRampToValueAtTime(0.036, now + 0.18);
      rainG.gain.exponentialRampToValueAtTime(0.0002, now + remainingDur);
      rainSrc.connect(rainLp);
      rainLp.connect(rainG);
      rainG.connect(bus);
      try {
        rainSrc.start(now);
        rainSrc.stop(now + remainingDur + 0.04);
      } catch (_) {}

      // 1. Rising turbine & harmonic chord progression synced from exact offset -> 3.60s
      const frac = Math.min(1, offset / 3.5);
      const startFilterFreq = 210 * Math.pow(2200 / 210, frac);
      const sweepFilter = audioCtx.createBiquadFilter();
      sweepFilter.type = "lowpass";
      sweepFilter.Q.value = 2.8;
      sweepFilter.frequency.setValueAtTime(startFilterFreq, now);
      sweepFilter.frequency.exponentialRampToValueAtTime(2200, now + Math.max(0.06, 3.45 - offset));
      sweepFilter.connect(bus);

      [
        { fStart: 73.42, fEnd: 146.83, type: "sawtooth", vol: 0.034 },
        { fStart: 110.0, fEnd: 220.0, type: "triangle", vol: 0.028 },
      ].forEach(function (layer) {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const fNow = layer.fStart * Math.pow(layer.fEnd / layer.fStart, frac);
        osc.type = layer.type;
        osc.frequency.setValueAtTime(fNow, now);
        osc.frequency.exponentialRampToValueAtTime(layer.fEnd, now + Math.max(0.06, 3.45 - offset));
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(layer.vol, now + 0.09);
        g.gain.setValueAtTime(layer.vol, now + Math.max(0.1, remainingDur - 0.35));
        g.gain.exponentialRampToValueAtTime(0.0001, now + remainingDur);
        osc.connect(g);
        g.connect(sweepFilter);
        try {
          osc.start(now);
          osc.stop(now + remainingDur + 0.03);
        } catch (_) {}
      });

      // Lush 4-chord ambient progression (Dm9 -> Fmaj7 -> Gadd9 -> Asus4)
      [
        { at: 0.02, dur: 0.95, notes: [146.83, 220.0, 261.63, 329.63] },
        { at: 0.92, dur: 0.95, notes: [174.61, 220.0, 261.63, 329.63] },
        { at: 1.82, dur: 0.95, notes: [196.0, 246.94, 293.66, 440.0] },
        { at: 2.72, dur: 0.85, notes: [220.0, 293.66, 329.63, 440.0] },
      ].forEach(function (ch) {
        const delay = ch.at - offset;
        if (delay > -0.35) {
          ch.notes.forEach(function (f, i) {
            playRawTone(audioCtx, f, ch.dur, "sine", 0.014, f * 1.003, Math.max(0, delay) + i * 0.02, bus);
          });
        }
      });

      // 2. Precise visual-locked loading radar cues & milestone pings
      const cues = [
        { at: 0.02, freq: 587.33, endFreq: 880.0, dur: 0.14, vol: 0.028 },
        { at: 0.45, freq: 440.0, endFreq: 446.0, dur: 0.12, vol: 0.022 },
        { at: 0.90, freq: 554.37, endFreq: 560.0, dur: 0.12, vol: 0.024 },
        { at: 1.35, freq: 659.25, endFreq: 668.0, dur: 0.12, vol: 0.026 },
        { at: 1.80, freq: 739.99, endFreq: 752.0, dur: 0.13, vol: 0.027 },
        { at: 2.25, freq: 880.0, endFreq: 895.0, dur: 0.14, vol: 0.029 },
        { at: 2.70, freq: 987.77, endFreq: 1046.5, dur: 0.14, vol: 0.03 },
        { at: 3.15, freq: 1174.66, endFreq: 1318.51, dur: 0.18, vol: 0.032 },
      ];
      cues.forEach(function (c) {
        const delay = c.at - offset;
        if (delay >= -0.02) {
          playRawTone(audioCtx, c.freq, c.dur, "triangle", c.vol, c.endFreq, Math.max(0, delay), bus);
        }
      });

      // 3. Passing Bus 404 Doppler (1.35s) + Lightning thunder strike (exact 1.73s = 48% visual!)
      if (offset < 1.85) {
        const busDelay = Math.max(0, 1.35 - offset);
        playFilteredSweep(audioCtx, 1200, 170, 0.78, 0.068, busDelay, bus);
        playRawTone(audioCtx, 175, 0.48, "sawtooth", 0.032, 92, Math.max(0, 1.38 - offset), bus);
      }
      if (offset < 1.82) {
        const boltDelay = Math.max(0, 1.73 - offset);
        playRawTone(audioCtx, 65.41, 0.62, "sine", 0.14, 45, boltDelay, bus);
        playFilteredSweep(audioCtx, 2500, 180, 0.38, 0.056, boltDelay, bus);
      }

      // 4. 100% Portal Shockwave & Unlock Chord (exact 3.52s -> rings smoothly into Update UI!)
      const arrivalDelay = Math.max(0, 3.52 - offset);
      playFilteredSweep(audioCtx, 420, 3000, 0.52, 0.055, arrivalDelay, bus);
      [146.83, 220.0, 293.66, 369.99, 440.0, 554.37, 659.25, 880.0].forEach(function (f, i) {
        playRawTone(audioCtx, f, 1.5, i < 2 ? "triangle" : "sine", 0.028, f * 1.003, arrivalDelay + i * 0.024, bus);
      });

      return originTime;
    }

    function playIntroBoardTransition() {
      stopIntroAudio();
      const audioCtx = ensureContext();
      if (!audioCtx) return null;
      const fire = function () {
        if (audioCtx.state !== "running") return;
        const bus = ensureIntroBus(audioCtx);
        if (!bus) return;
        bus.gain.cancelScheduledValues(audioCtx.currentTime);
        bus.gain.setValueAtTime(1, audioCtx.currentTime);

        // Smooth rising boarding whoosh & 4-note gate unlock sequence (0.0s -> 1.30s)
        playFilteredSweep(audioCtx, 320, 2400, 1.15, 0.048, 0, bus);
        playRawTone(audioCtx, 73.42, 1.25, "sine", 0.075, 146.83, 0, bus);

        [293.66, 369.99, 440.0, 587.33].forEach(function (freq, idx) {
          playRawTone(audioCtx, freq, 0.24, "triangle", 0.03, freq * 1.006, 0.06 + idx * 0.24, bus);
        });

        // Final gate unlock chord right at 1.24s as Main Page glides in
        playFilteredSweep(audioCtx, 1600, 360, 0.34, 0.045, 1.22, masterGain);
        [146.83, 293.66, 440.0, 587.33, 880.0].forEach(function (f, idx) {
          playRawTone(audioCtx, f, 0.72, idx === 0 ? "triangle" : "sine", 0.028, f * 1.002, 1.24 + idx * 0.018, masterGain);
        });
      };
      if (audioCtx.state === "running") {
        fire();
        return audioCtx.currentTime;
      }
      unlockIOSAudio(audioCtx);
      audioCtx.resume().then(fire).catch(function () {});
      return null;
    }

    function playIntroSequence() {
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state !== "running") return false;
      const bus = ensureIntroBus(audioCtx);
      if (!bus) return false;

      // Crisp cyber-amber 5-note terminal reveal chime + table row ticks
      playRawTone(audioCtx, 65.41, 0.75, "sine", 0.055, 98.0, 0, bus);
      playFilteredSweep(audioCtx, 420, 2400, 0.42, 0.045, 0.02, bus);

      const chime = [293.66, 369.99, 440.0, 554.37, 659.25];
      chime.forEach(function (freq, idx) {
        const at = 0.06 + idx * 0.085;
        playRawTone(audioCtx, freq, 0.28, "triangle", 0.034, freq * 1.005, at, bus);
        playRawTone(audioCtx, freq * 2, 0.22, "sine", 0.012, freq * 2, at + 0.01, bus);
      });

      [0.44, 0.53, 0.62, 0.71, 0.80].forEach(function (tickAt, idx) {
        playRawTone(audioCtx, 740 + idx * 45, 0.035, "sine", 0.014, 960 + idx * 45, tickAt, bus);
      });
      return true;
    }

    function playIntroRowTick() {
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state !== "running") return;
      playRawTone(audioCtx, 740, 0.038, "sine", 0.018, 980, 0);
    }

    function playIntroDismiss() {
      stopIntroAudio();
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const fire = function () {
        if (audioCtx.state !== "running") return;
        playFilteredSweep(audioCtx, 1400, 320, 0.28, 0.04, 0, masterGain);
        playRawTone(audioCtx, 440.0, 0.11, "triangle", 0.032, 587.33, 0, masterGain);
        playRawTone(audioCtx, 587.33, 0.14, "triangle", 0.035, 880.0, 0.065, masterGain);
        playRawTone(audioCtx, 880.0, 0.22, "sine", 0.025, 884.0, 0.13, masterGain);
      };
      if (audioCtx.state === "running") {
        fire();
      } else {
        unlockIOSAudio(audioCtx);
        audioCtx.resume().then(fire).catch(function () {});
      }
    }

    return {
      isSupported: function () { return Boolean(AudioCtx); },
      isEnabled: function () { return enabled; },
      isMusicEnabled: function () { return musicEnabled; },
      isContextRunning: function () { return Boolean(ctx && ctx.state === "running"); },
      onContextRunning: function (fn) {
        if (typeof fn !== "function") return;
        runningListeners.push(fn);
        if (ctx && ctx.state === "running") {
          try { fn(); } catch (_) {}
        }
      },
      getContextTime: function () { return ctx ? ctx.currentTime : 0; },
      unlockIntroAudio: unlockIntroAudio,
      playIntroLoadingSequence: playIntroLoadingSequence,
      playIntroBoardTransition: playIntroBoardTransition,
      startIntroPanelBed: startIntroPanelBed,
      stopIntroPanelBed: stopIntroPanelBed,
      stopIntroAudio: stopIntroAudio,
      playIntroSequence: playIntroSequence,
      playIntroRowTick: playIntroRowTick,
      playIntroDismiss: playIntroDismiss,
      setEnabled: setEnabled,
      setMusicEnabled: setMusicEnabled,
      setMusicChannel: setMusicChannel,
      cycleMusicChannel: cycleMusicChannel,
      getMusicChannel: function () { return musicChannel; },
      getMusicChannelLabel: function () { return getChannelSpec(musicChannel).label; },
      getAnalyserBins: function (outArray) {
        if (!analyserNode || !ctx || ctx.state !== "running" || !outArray) return false;
        try {
          analyserNode.getByteFrequencyData(outArray);
          return true;
        } catch (_) {
          return false;
        }
      },
      setVolume: setVolume,
      getVolume: function () { return masterVolume; },
      setWeatherMode: setWeatherMode,
      playHoverTick: function () { playTone(760, 0.035, "sine", 0.02, 920); },
      playClickConfirm: function () { playTone(520, 0.06, "triangle", 0.035, 780); },
      playMascotChime: function () { playTone(440, 0.065, "triangle", 0.03, 660); },
      playGameJump: function () { playTone(320, 0.09, "square", 0.02, 640); },
      playGamePickup: function () { playSequence([784, 1046.5], "triangle", 0.03, 0.045); },
      playGameOver: function () { playSequence([392, 329.63, 246.94], "sawtooth", 0.024, 0.08); },
      playSparkPop: function () {
        playSequence([620, 930], "triangle", 0.026, 0.06);
      },
      playPowerUp: function () {
        playSequence([330, 440, 587, 784, 1046, 1318], "sawtooth", 0.024, 0.055);
      },
      playBusPass: function () {
        playTone(175, 0.14, "sawtooth", 0.03, 168, 0);
        playTone(220, 0.22, "sawtooth", 0.028, 205, 0.06);
        playTone(175, 0.24, "sawtooth", 0.026, 155, 0.22);
      },
      playSecretFanfare: function () {
        playSequence([523.25, 659.25, 783.99, 1046.5, 1318.5], "square", 0.024, 0.07);
      },
      playMatrixGlitch: function () {
        playSequence([980, 420, 1180, 510, 1360, 740], "square", 0.018, 0.055);
      },
      playPartyChiptune: function () {
        playSequence([523, 659, 784, 659, 880, 784, 659, 1046], "triangle", 0.03, 0.09);
      },
      playThunder: function () {
        if (!enabled) return;
        const audioCtx = ensureContext();
        if (!audioCtx || !masterGain) return;
        if (!thunderNoiseBuffer) {
          thunderNoiseBuffer = createNoiseBuffer(audioCtx, 1.6);
        }
        const src = audioCtx.createBufferSource();
        src.buffer = thunderNoiseBuffer;

        const lowpass = audioCtx.createBiquadFilter();
        lowpass.type = "lowpass";
        lowpass.frequency.value = 145;

        const gain = audioCtx.createGain();
        const now = audioCtx.currentTime;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

        src.connect(lowpass);
        lowpass.connect(gain);
        gain.connect(masterGain);
        try {
          src.start(now);
          src.stop(now + 1.6);
        } catch (_) {}
      },
    };
  }

  global.BodAudio = { createAudioEngine: createAudioEngine };
})(window);
