/* ============================================================
 * 未竟之页 · UNWRITTEN — 程序化音乐与音效（Web Audio）
 * 无需任何外部音频文件。
 * ============================================================ */
const Sound = (() => {
  let ctx = null, master = null, musicGain = null, sfxGain = null, delay = null;
  let muted = false, desiredMode = null, runningMode = null;
  let timer = null, step = 0, nextTime = 0;
  let noiseBuf = null;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  const PATTERNS = {
    title: {
      bpm: 68, wave: 'triangle', arpVol: 0.032, melVol: 0.072, bassVol: 0.065, arpEvery: 1,
      chords: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]],
      melody: [78, 0, 76, 74, 0, 71, 74, 0, 78, 0, 79, 76, 0, 71, 69, 0, 67, 71, 74, 0, 79, 0, 78, 76, 0, 74, 73, 69, 0, 71, 69, 0]
    },
    town: {
      bpm: 82, wave: 'triangle', arpVol: 0.028, melVol: 0.062, bassVol: 0.06, arpEvery: 1,
      chords: [[53, 60, 65, 69], [50, 57, 62, 65], [48, 55, 60, 64], [55, 62, 67, 71]],
      melody: [77, 0, 76, 74, 0, 72, 74, 0, 77, 74, 72, 0, 69, 72, 74, 0, 72, 69, 67, 0, 72, 74, 76, 0, 79, 0, 76, 74, 0, 72, 74, 0]
    },
    field: {
      bpm: 86, wave: 'triangle', arpVol: 0.026, melVol: 0.065, bassVol: 0.058, arpEvery: 1,
      chords: [[55, 62, 67, 71], [52, 59, 64, 67], [48, 55, 60, 64], [50, 57, 62, 66]],
      melody: [79, 0, 78, 74, 0, 71, 74, 0, 79, 81, 79, 0, 76, 74, 71, 0, 72, 74, 76, 0, 79, 0, 76, 74, 0, 74, 71, 69, 0, 67, 69, 0]
    },
    library: {
      bpm: 64, wave: 'sine', arpVol: 0.028, melVol: 0.058, bassVol: 0.065, arpEvery: 2,
      chords: [[50, 53, 57, 62], [46, 50, 53, 58], [48, 52, 55, 60], [45, 49, 52, 57]],
      melody: [74, 0, 0, 77, 0, 76, 0, 0, 74, 0, 72, 0, 70, 0, 0, 0, 72, 0, 0, 76, 0, 74, 0, 0, 72, 0, 69, 0, 73, 0, 0, 0]
    },
    tower: {
      bpm: 58, wave: 'sine', arpVol: 0.034, melVol: 0.062, bassVol: 0.07, arpEvery: 1,
      chords: [[45, 52, 57, 61], [41, 48, 53, 57], [43, 50, 55, 59], [44, 51, 56, 60]],
      melody: [81, 0, 0, 76, 0, 73, 0, 0, 79, 0, 0, 76, 0, 72, 0, 0, 79, 0, 76, 0, 74, 0, 71, 0, 76, 0, 75, 0, 73, 0, 0, 0]
    },
    battle: {
      bpm: 132, wave: 'square', arpVol: 0.018, melVol: 0.048, bassVol: 0.07, arpEvery: 1, drums: true,
      chords: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 58], [40, 47, 52, 55]],
      melody: [76, 0, 79, 76, 74, 0, 72, 0, 74, 0, 76, 72, 69, 0, 72, 0, 76, 0, 79, 76, 81, 0, 79, 0, 76, 0, 74, 72, 69, 0, 72, 0]
    },
    gacha: {
      bpm: 102, wave: 'triangle', arpVol: 0.027, melVol: 0.064, bassVol: 0.055, arpEvery: 1,
      chords: [[57, 64, 69, 73], [54, 61, 66, 69], [50, 57, 62, 66], [52, 59, 64, 68]],
      melody: [81, 0, 78, 76, 0, 73, 76, 0, 81, 0, 83, 81, 0, 76, 78, 0, 78, 0, 76, 73, 0, 69, 73, 0, 76, 0, 76, 74, 0, 71, 73, 0]
    }
  };

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.72; musicGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.86; sfxGain.connect(master);
      // 简单回声，给音乐一点空气感
      delay = ctx.createDelay(0.6); delay.delayTime.value = 0.27;
      const fb = ctx.createGain(); fb.gain.value = 0.22;
      const wet = ctx.createGain(); wet.gain.value = 0.18;
      delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master); delay._wet = wet;
      // 噪声缓冲
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (desiredMode && !muted && !timer) startScheduler(desiredMode);
  }
  function tone(freq, when, dur, wave, vol, dest, slideTo = null) {
    if (!ctx || !freq) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave; o.frequency.setValueAtTime(freq, when);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.05, dur));
    o.connect(g); g.connect(dest || sfxGain);
    if (dest === musicGain && delay) g.connect(delay);
    o.start(when); o.stop(when + dur + 0.04);
  }
  function noise(when, dur, vol, filterFreq = 1400, dest = sfxGain) {
    if (!ctx || !noiseBuf) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(filterFreq, when);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(when); s.stop(when + dur + 0.03);
  }
  function scheduleStep(s, time) {
    const p = PATTERNS[runningMode]; if (!p) return;
    const beat = s % 8;
    const chord = p.chords[Math.floor(s / 8) % p.chords.length];
    const arp = chord[s % chord.length] + (s % 8 >= 4 ? 12 : 0);
    if (p.arpEvery === 1 || s % p.arpEvery === 0) {
      tone(midi(arp), time, 0.34, p.wave, p.arpVol, musicGain);
      if (runningMode === 'gacha' || runningMode === 'title') tone(midi(arp + 12), time + 0.02, 0.2, 'sine', p.arpVol * .45, musicGain);
    }
    if (beat === 0) { tone(midi(chord[0] - 12), time, 1.35, 'sine', p.bassVol, musicGain); }
    if (beat === 4) { tone(midi(chord[0] - 5), time, 0.8, 'sine', p.bassVol * .55, musicGain); }
    const mel = p.melody[(step % p.melody.length)];
    if (mel && (s % 2 === 0 || runningMode === 'battle')) {
      const dur = runningMode === 'battle' ? 0.18 : 0.42;
      tone(midi(mel), time, dur, runningMode === 'battle' ? 'triangle' : 'sine', p.melVol, musicGain);
      if (runningMode === 'gacha' || runningMode === 'title') tone(midi(mel + 12), time + 0.03, dur * .6, 'sine', p.melVol * .25, musicGain);
    }
    if (p.drums) {
      if (s % 4 === 0) noise(time, 0.1, 0.065, 230, musicGain);
      if (s % 4 === 2) noise(time, 0.045, 0.028, 3200, musicGain);
      if (s % 8 === 6) noise(time, 0.07, 0.036, 1500, musicGain);
    }
  }
  function scheduler() {
    if (!ctx || !runningMode || muted) return;
    const p = PATTERNS[runningMode]; if (!p) return;
    const stepDur = 60 / p.bpm / 2;
    while (nextTime < ctx.currentTime + 0.22) {
      scheduleStep(step, nextTime);
      step++; nextTime += stepDur;
    }
  }
  function stopScheduler() {
    if (timer) { clearInterval(timer); timer = null; }
    runningMode = null;
  }
  function startScheduler(mode) {
    if (!ctx || !PATTERNS[mode] || muted) return;
    stopScheduler();
    runningMode = mode; step = 0; nextTime = ctx.currentTime + 0.08;
    scheduler(); timer = setInterval(scheduler, 70);
  }
  function setMusic(mode) {
    desiredMode = mode;
    if (!ctx || muted) return;
    if (mode !== runningMode) { if (mode && PATTERNS[mode]) startScheduler(mode); else stopScheduler(); }
  }
  function setMuted(m) {
    muted = !!m;
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.04);
    if (muted) { stopScheduler(); } else if (desiredMode) startScheduler(desiredMode);
  }
  function isMuted() { return muted; }
  const SFX = {
    click: () => { if (!ctx) return; const t = ctx.currentTime; tone(640, t, 0.045, 'triangle', 0.07); },
    confirm: () => { if (!ctx) return; const t = ctx.currentTime; tone(523, t, 0.08, 'triangle', 0.085); tone(784, t + 0.065, 0.14, 'triangle', 0.085); },
    cancel: () => { if (!ctx) return; const t = ctx.currentTime; tone(420, t, 0.07, 'triangle', 0.065); tone(320, t + 0.055, 0.1, 'triangle', 0.055); },
    open: () => { if (!ctx) return; const t = ctx.currentTime; tone(392, t, 0.07, 'sine', 0.065); tone(523, t + 0.05, 0.07, 'sine', 0.06); tone(660, t + 0.1, 0.12, 'sine', 0.055); },
    close: () => { if (!ctx) return; const t = ctx.currentTime; tone(494, t, 0.06, 'sine', 0.055); tone(330, t + 0.05, 0.1, 'sine', 0.05); },
    text: () => { if (!ctx) return; tone(760 + Math.random() * 70, ctx.currentTime, 0.025, 'triangle', 0.021); },
    next: () => { if (!ctx) return; tone(580, ctx.currentTime, 0.045, 'triangle', 0.04); },
    coin: () => { if (!ctx) return; const t = ctx.currentTime; tone(988, t, 0.075, 'triangle', 0.07); tone(1318, t + 0.07, 0.15, 'triangle', 0.065); },
    chest: () => { if (!ctx) return; const t = ctx.currentTime; tone(523, t, 0.08, 'triangle', 0.08); tone(659, t + 0.08, 0.08, 'triangle', 0.075); tone(784, t + 0.16, 0.12, 'triangle', 0.07); tone(1047, t + 0.24, 0.24, 'triangle', 0.07); },
    hit: () => { if (!ctx) return; const t = ctx.currentTime; noise(t, 0.12, 0.17, 1900); tone(150, t, 0.13, 'square', 0.10, null, 55); },
    magic: () => { if (!ctx) return; const t = ctx.currentTime; tone(500, t, 0.2, 'sine', 0.07, null, 1050); tone(880, t + 0.05, 0.25, 'triangle', 0.04, null, 1450); },
    heal: () => { if (!ctx) return; const t = ctx.currentTime; tone(523, t, 0.14, 'sine', 0.07); tone(659, t + 0.1, 0.14, 'sine', 0.065); tone(784, t + 0.2, 0.25, 'sine', 0.06); },
    shield: () => { if (!ctx) return; const t = ctx.currentTime; tone(330, t, 0.16, 'triangle', 0.08); tone(494, t + 0.06, 0.22, 'triangle', 0.06); noise(t, 0.08, 0.035, 5000); },
    defeatHit: () => { if (!ctx) return; tone(180, ctx.currentTime, 0.28, 'sawtooth', 0.07, null, 60); },
    victory: () => { if (!ctx) return; const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.25, 'triangle', 0.085)); tone(1318, t + 0.47, 0.55, 'sine', 0.065); },
    defeat: () => { if (!ctx) return; const t = ctx.currentTime; [392, 349, 311, 262].forEach((f, i) => tone(f, t + i * 0.18, 0.32, 'sine', 0.075)); },
    levelup: () => { if (!ctx) return; const t = ctx.currentTime; [523, 659, 784, 988, 1318].forEach((f, i) => tone(f, t + i * 0.07, 0.2, 'triangle', 0.07)); },
    pull: () => { if (!ctx) return; const t = ctx.currentTime; tone(392, t, 0.18, 'sine', 0.07, null, 784); tone(523, t + 0.15, 0.3, 'triangle', 0.055, null, 1046); noise(t + 0.1, 0.35, 0.025, 6000); },
    reveal3: () => { if (!ctx) return; tone(587, ctx.currentTime, 0.18, 'triangle', 0.06); },
    reveal4: () => { if (!ctx) return; const t = ctx.currentTime; tone(659, t, 0.2, 'triangle', 0.07); tone(988, t + 0.06, 0.28, 'triangle', 0.06); },
    reveal5: () => { if (!ctx) return; const t = ctx.currentTime; [659, 784, 988, 1318, 1568].forEach((f, i) => tone(f, t + i * 0.055, 0.45, 'triangle', 0.07)); noise(t, 0.45, 0.035, 6500); },
    start: () => { if (!ctx) return; const t = ctx.currentTime; [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * 0.09, 0.3, 'triangle', 0.07)); },
    step: () => { if (!ctx) return; noise(ctx.currentTime, 0.035, 0.012, 500); }
  };
  function sfx(name) {
    if (muted || !ctx) return;
    const f = SFX[name]; if (f) { try { f(); } catch (e) { /* 忽略个别浏览器的音频限制 */ } }
  }
  return { unlock, setMusic, setMuted, isMuted, sfx };
})();

