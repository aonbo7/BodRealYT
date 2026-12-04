/**
 * محرك الصوت التوليدي للمحطة (Web Audio API - 0 KB تحميل + Master Volume + Easter Egg SFX)
 */
(function (global) {
  function createAudioEngine() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    let ctx = null;
    let masterGain = null;
    let enabled = false;
    let masterVolume = 0.7;
    let weatherMode = "rain";
    let rainSource = null;
    let rainGain = null;
    let filterNode = null;
    let ambientNoiseBuffer = null;
    let thunderNoiseBuffer = null;
    let iosUnlocked = false;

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
        masterGain = ctx.createGain();
        masterGain.gain.value = masterVolume;
        masterGain.connect(ctx.destination);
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
      if (enabled) startAmbientLoop();
      else stopAmbientLoop();
      return enabled;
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

    return {
      isSupported: function () { return Boolean(AudioCtx); },
      isEnabled: function () { return enabled; },
      setEnabled: setEnabled,
      setVolume: setVolume,
      getVolume: function () { return masterVolume; },
      setWeatherMode: setWeatherMode,
      playHoverTick: function () { playTone(760, 0.035, "sine", 0.02, 920); },
      playClickConfirm: function () { playTone(520, 0.06, "triangle", 0.035, 780); },
      playMascotChime: function () { playTone(440, 0.065, "triangle", 0.03, 660); },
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
