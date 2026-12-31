// ================= CSAR 3.0 — AUDIO ENGINE (WEB AUDIO API + SAMPLES TÁTICOS REAIS) =================
window.CSAudio = (() => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let masterGain = null;
  let masterVolume = 1.0;
  let musicEnabled = true;
  let sfxEnabled = true;

  // Catálogo centralizado de áudios otimizados (assets/audio/manifest.json)
  const SOUNDS = {
    'ui-click':      { vol: 0.52, files: ['assets/audio/interface/ui-click.mp3'] },
    'ui-select':     { vol: 0.52, files: ['assets/audio/interface/ui-select.mp3'] },
    'gear-equip':    { vol: 0.72, files: ['assets/audio/equipment/gear-equip.mp3'] },
    'shop-buy':      { vol: 0.75, files: ['assets/audio/shop/shop-buy.mp3'] },
    'shop-deny':     { vol: 0.65, files: ['assets/audio/shop/shop-deny.mp3'] },
    'target-hit':    { vol: 0.80, files: ['assets/audio/virtual-targets/target-hit-1.mp3', 'assets/audio/virtual-targets/target-hit-2.mp3'] },
    'round-start':   { vol: 0.78, files: ['assets/audio/notifications/round-start-2.mp3', 'assets/audio/notifications/round-start-1.mp3'] },
    'victory':       { vol: 0.82, files: ['assets/audio/notifications/victory-1.mp3', 'assets/audio/notifications/victory-2.mp3'] },
    'defeat':        { vol: 0.80, files: ['assets/audio/notifications/defeat-1.mp3', 'assets/audio/notifications/defeat-2.mp3'] },
    'menu-ambience': { vol: 0.42, loop: true, files: ['assets/audio/ambience/menu-ambience-1.mp3', 'assets/audio/ambience/menu-ambience-2.mp3'] }
  };

  const bufferCache = new Map();
  const loadingMap = new Map();
  let ambienceSrc = null;
  let ambienceGain = null;
  let ambienceWantPlay = false;

  function init() {
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = masterVolume;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function outNode() {
    return masterGain || ctx.destination;
  }

  async function loadBuffer(url) {
    if (bufferCache.has(url)) return bufferCache.get(url);
    if (loadingMap.has(url)) return loadingMap.get(url);
    init();
    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        bufferCache.set(url, buf);
        loadingMap.delete(url);
        return buf;
      })
      .catch(() => {
        loadingMap.delete(url);
        return null;
      });
    loadingMap.set(url, p);
    return p;
  }

  function playSample(key, { rate = 1.0, volScale = 1.0, index = -1 } = {}) {
    if (!sfxEnabled) return;
    const entry = SOUNDS[key];
    if (!entry || !entry.files.length) return;
    init();
    const file = index >= 0
      ? entry.files[index % entry.files.length]
      : entry.files[Math.floor(Math.random() * entry.files.length)];

    const playNow = (buf) => {
      if (!buf || !sfxEnabled || !ctx) return;
      try {
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        src.buffer = buf;
        src.playbackRate.value = rate;
        g.gain.value = (entry.vol || 0.7) * volScale;
        src.connect(g);
        g.connect(outNode());
        src.start(0);
      } catch { /* noop */ }
    };

    if (bufferCache.has(file)) playNow(bufferCache.get(file));
    else loadBuffer(file).then(playNow);
  }

  // Pré-carrega os sons curtos de interface sob demanda após a primeira interação
  function warmCoreSfx() {
    ['ui-click', 'ui-select', 'gear-equip', 'shop-buy', 'shop-deny', 'target-hit'].forEach((k) => {
      SOUNDS[k]?.files.forEach((f) => loadBuffer(f));
    });
  }

  function setMasterVolume(v) {
    masterVolume = Math.max(0, Math.min(1, Number(v)));
    if (masterGain && ctx) masterGain.gain.setTargetAtTime(masterVolume, ctx.currentTime, 0.02);
  }

  function startMenuMusic() {
    ambienceWantPlay = true;
    if (!musicEnabled || ambienceSrc) return;
    init();
    warmCoreSfx();
    const files = SOUNDS['menu-ambience'].files;
    const url = files[Math.floor(Math.random() * files.length)];

    loadBuffer(url).then((buf) => {
      if (!buf || !musicEnabled || !ambienceWantPlay || ambienceSrc || !ctx) return;
      try {
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        src.buffer = buf;
        src.loop = true;
        g.gain.setValueAtTime(0.001, ctx.currentTime);
        g.gain.linearRampToValueAtTime(SOUNDS['menu-ambience'].vol, ctx.currentTime + 0.9);
        src.connect(g);
        g.connect(outNode());
        src.start(0);
        ambienceSrc = src;
        ambienceGain = g;
      } catch { /* noop */ }
    });
  }

  function stopMenuMusic() {
    ambienceWantPlay = false;
    if (!ambienceSrc) return;
    try {
      if (ambienceGain && ctx) {
        ambienceGain.gain.cancelScheduledValues(ctx.currentTime);
        ambienceGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
      }
      const old = ambienceSrc;
      ambienceSrc = null;
      ambienceGain = null;
      setTimeout(() => { try { old.stop(); } catch {} }, 220);
    } catch {
      ambienceSrc = null;
      ambienceGain = null;
    }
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

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    if (musicEnabled) startMenuMusic(); else stopMenuMusic();
    return musicEnabled;
  }

  function toggleSfx() { sfxEnabled = !sfxEnabled; return sfxEnabled; }

  function noiseBuf(dur) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Disparos táticos procedurais de armas (baixa latência)
  function playShot(type) {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;

    if (type === 'sniper') {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(0.45);
      const bp = ctx.createBiquadFilter(); bp.type = 'lowpass';
      bp.frequency.setValueAtTime(3200, now); bp.frequency.exponentialRampToValueAtTime(160, now + 0.42);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(1.0, now); ng.gain.exponentialRampToValueAtTime(0.01, now + 0.44);
      n.connect(bp); bp.connect(ng); ng.connect(outNode()); n.start(now);

      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(150, now); osc.frequency.exponentialRampToValueAtTime(28, now + 0.25);
      og.gain.setValueAtTime(0.85, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(og); og.connect(outNode()); osc.start(now); osc.stop(now + 0.28);
    } else if (type === 'shotgun') {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(0.32);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, now); lp.frequency.exponentialRampToValueAtTime(140, now + 0.3);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(1.0, now); ng.gain.exponentialRampToValueAtTime(0.01, now + 0.31);
      n.connect(lp); lp.connect(ng); ng.connect(outNode()); n.start(now);

      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(130, now); osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
      og.gain.setValueAtTime(0.8, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(og); og.connect(outNode()); osc.start(now); osc.stop(now + 0.2);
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

  let reloadSfxTimer = null;

  function cancelReloadSound() {
    if (reloadSfxTimer) {
      clearTimeout(reloadSfxTimer);
      reloadSfxTimer = null;
    }
  }

  function playDryFire() { playSample('shop-deny', { rate: 1.35, volScale: 0.7 }); }
  function playReload(ms = 1500) {
    cancelReloadSound();
    playSample('gear-equip', { rate: 0.96, volScale: 0.85 });
    const lockAt = Math.max(260, Math.round(Number(ms || 1500) * 0.72));
    reloadSfxTimer = setTimeout(() => {
      reloadSfxTimer = null;
      playSample('ui-click', { rate: 1.18, volScale: 0.95 });
    }, lockAt);
  }
  function playEquip()   { playSample('gear-equip'); }
  function playBuy()     { playSample('shop-buy'); }
  function playDeny()    { playSample('shop-deny'); }
  function playUiClick() { playSample('ui-click'); }
  function playUiSelect(){ playSample('ui-select'); }
  function playRoundStart() { playSample('round-start'); }
  function playVictory()    { playSample('victory'); }
  function playDefeat()     { playSample('defeat'); }

  function playHit(isHS = false) {
    playSample('target-hit', { rate: isHS ? 1.18 : 1.0, volScale: isHS ? 1.15 : 0.95, index: isHS ? 1 : 0 });
  }

  function playDamage() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(110, now); osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    g.gain.setValueAtTime(0.42, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g); g.connect(outNode()); osc.start(now); osc.stop(now + 0.25);
  }

  return {
    init, startMenuMusic, stopMenuMusic, toggleMusic, toggleSfx,
    setMasterVolume, setMusicEnabled, setSfxEnabled,
    isMusicEnabled: () => musicEnabled, isSfxEnabled: () => sfxEnabled,
    playShot, playDryFire, playReload, cancelReloadSound, playEquip, playBuy, playDeny,
    playUiClick, playUiSelect, playRoundStart, playVictory, playDefeat,
    playHit, playDamage
  };
})();
