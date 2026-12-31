// ================= CS:AR AUDIO ENGINE (WEB AUDIO API) =================
window.CSAudio = (() => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let masterGain = null;
  let masterVolume = 1.0;
  let musicEnabled = true;
  let sfxEnabled = true;
  let musicTimer = null;
  let step = 0;

  function init() {
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = masterVolume;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function outNode() {
    return masterGain || ctx.destination;
  }

  function setMasterVolume(v) {
    masterVolume = Math.max(0, Math.min(1, Number(v)));
    if (masterGain && ctx) masterGain.gain.setTargetAtTime(masterVolume, ctx.currentTime, 0.02);
  }

  function setMusicEnabled(flag) {
    musicEnabled = Boolean(flag);
    if (musicEnabled) startMenuMusic();
    else stopMenuMusic();
    return musicEnabled;
  }

  function setSfxEnabled(flag) {
    sfxEnabled = Boolean(flag);
    return sfxEnabled;
  }

  function noiseBuf(dur) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startMenuMusic() {
    if (!musicEnabled || musicTimer) return;
    init();
    const bass = [55, 55, 65.41, 55, 51.91, 51.91, 61.74, 49.0];
    const arp  = [220, 261.63, 329.63, 261.63, 207.65, 246.94, 329.63, 293.66];
    musicTimer = setInterval(() => {
      if (!musicEnabled || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const s = step % 16;
      if (s % 2 === 0) {
        const osc = ctx.createOscillator(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bass[Math.floor(s / 2) % bass.length], now);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(260, now);
        flt.frequency.exponentialRampToValueAtTime(90, now + 0.24);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(flt); flt.connect(g); g.connect(outNode());
        osc.start(now); osc.stop(now + 0.27);
      }
      if (s % 2 === 1) {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(arp[Math.floor(s / 2) % arp.length], now);
        g.gain.setValueAtTime(0.035, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g); g.connect(outNode());
        osc.start(now); osc.stop(now + 0.22);
      }
      step++;
    }, 215);
  }

  function stopMenuMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    if (musicEnabled) startMenuMusic(); else stopMenuMusic();
    return musicEnabled;
  }

  function toggleSfx() { sfxEnabled = !sfxEnabled; return sfxEnabled; }

  function playShot(type) {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;

    if (type === 'sniper') {
      // Thunderous AWP crack + echo
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(0.45);
      const bp = ctx.createBiquadFilter(); bp.type = 'lowpass';
      bp.frequency.setValueAtTime(3200, now); bp.frequency.exponentialRampToValueAtTime(160, now + 0.42);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(1.0, now); ng.gain.exponentialRampToValueAtTime(0.01, now + 0.44);
      n.connect(bp); bp.connect(ng); ng.connect(outNode()); n.start(now);

      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(150, now); osc.frequency.exponentialRampToValueAtTime(28, now + 0.25);
      og.gain.setValueAtTime(0.85, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(og); og.connect(outNode()); osc.start(now); osc.stop(now + 0.28);

      // Bolt cycle sound at +0.42s
      [0.42, 0.56].forEach((t, i) => {
        const b = ctx.createOscillator(), bg = ctx.createGain();
        b.type = 'square'; b.frequency.setValueAtTime(i ? 1100 : 800, now + t);
        b.frequency.exponentialRampToValueAtTime(i ? 600 : 1400, now + t + 0.06);
        bg.gain.setValueAtTime(0.12, now + t); bg.gain.exponentialRampToValueAtTime(0.001, now + t + 0.07);
        b.connect(bg); bg.connect(outNode()); b.start(now + t); b.stop(now + t + 0.08);
      });
    } else if (type === 'shotgun') {
      // Heavy booming shotgun blast + pump rack
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(0.32);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, now); lp.frequency.exponentialRampToValueAtTime(140, now + 0.3);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(1.0, now); ng.gain.exponentialRampToValueAtTime(0.01, now + 0.31);
      n.connect(lp); lp.connect(ng); ng.connect(outNode()); n.start(now);

      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(130, now); osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
      og.gain.setValueAtTime(0.8, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(og); og.connect(outNode()); osc.start(now); osc.stop(now + 0.2);

      // Pump ch-chk
      [0.28, 0.40].forEach((t, i) => {
        const p = ctx.createOscillator(), pg = ctx.createGain();
        p.type = 'sawtooth'; p.frequency.setValueAtTime(i ? 680 : 420, now + t);
        p.frequency.exponentialRampToValueAtTime(i ? 300 : 760, now + t + 0.05);
        pg.gain.setValueAtTime(0.15, now + t); pg.gain.exponentialRampToValueAtTime(0.001, now + t + 0.06);
        p.connect(pg); pg.connect(outNode()); p.start(now + t); p.stop(now + t + 0.07);
      });
    } else if (type === 'rifle') {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(0.19);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1200, now); bp.frequency.exponentialRampToValueAtTime(240, now + 0.17);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.9, now); ng.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      n.connect(bp); bp.connect(ng); ng.connect(outNode()); n.start(now);

      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(180, now); osc.frequency.exponentialRampToValueAtTime(42, now + 0.1);
      og.gain.setValueAtTime(0.6, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(og); og.connect(outNode()); osc.start(now); osc.stop(now + 0.12);
    } else {
      // Pistol
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(0.13);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, now); lp.frequency.exponentialRampToValueAtTime(380, now + 0.12);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.8, now); ng.gain.exponentialRampToValueAtTime(0.01, now + 0.13);
      n.connect(lp); lp.connect(ng); ng.connect(outNode()); n.start(now);

      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(250, now); osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
      og.gain.setValueAtTime(0.5, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(og); og.connect(outNode()); osc.start(now); osc.stop(now + 0.095);
    }
  }

  function playDryFire() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'square'; osc.frequency.setValueAtTime(1050, now); osc.frequency.exponentialRampToValueAtTime(400, now + 0.025);
    g.gain.setValueAtTime(0.2, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g); g.connect(outNode()); osc.start(now); osc.stop(now + 0.035);
  }

  function playReload() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    [{ t: 0.08, f1: 500, f2: 220 }, { t: 0.78, f1: 300, f2: 680 }, { t: 1.2, f1: 950, f2: 1450 }].forEach(s => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(s.f1, now + s.t); osc.frequency.exponentialRampToValueAtTime(s.f2, now + s.t + 0.07);
      g.gain.setValueAtTime(0.16, now + s.t); g.gain.exponentialRampToValueAtTime(0.001, now + s.t + 0.08);
      osc.connect(g); g.connect(outNode()); osc.start(now + s.t); osc.stop(now + s.t + 0.09);
    });
  }

  function playEquip() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(340, now); osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
    g.gain.setValueAtTime(0.15, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g); g.connect(outNode()); osc.start(now); osc.stop(now + 0.1);
  }

  function playBuy() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.22, now + i * 0.07); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.16);
      osc.connect(g); g.connect(outNode()); osc.start(now + i * 0.07); osc.stop(now + i * 0.07 + 0.18);
    });
  }

  function playHit(isHS = false) {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = isHS ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHS ? 1900 : 1050, now);
    osc.frequency.exponentialRampToValueAtTime(isHS ? 2950 : 1550, now + 0.08);
    g.gain.setValueAtTime(isHS ? 0.5 : 0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHS ? 0.15 : 0.09));
    osc.connect(g); g.connect(outNode()); osc.start(now); osc.stop(now + 0.17);
  }

  function playDamage() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(160, now); osc.frequency.linearRampToValueAtTime(55, now + 0.26);
    g.gain.setValueAtTime(0.38, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g); g.connect(outNode()); osc.start(now); osc.stop(now + 0.3);
  }

  return {
    init, startMenuMusic, stopMenuMusic, toggleMusic, toggleSfx,
    setMasterVolume, setMusicEnabled, setSfxEnabled,
    isMusicEnabled: () => musicEnabled, isSfxEnabled: () => sfxEnabled,
    playShot, playDryFire, playReload, playEquip, playBuy, playHit, playDamage
  };
})();
