// ================= CSAR 3.0 — AUDIO ENGINE (WEB AUDIO API + SAMPLES TÁTICOS REAIS) =================
// Reproduz os efeitos do catálogo e gerencia pré-carga, recargas e ambiência. Desenvolvido pela FGDeveloper's.
window.CSAudio = (() => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let masterGain = null;
  let masterVolume = 1.0;
  let musicEnabled = true;
  let sfxEnabled = true;

  // Catálogo centralizado de áudios otimizados (assets/audio/manifest.json)
  const SOUNDS = {
    'ui-click':      { vol: 0.52, files: ['assets/audio/interface/ui-click-r2.mp3'] },
    'ui-select':     { vol: 0.52, files: ['assets/audio/interface/ui-select.mp3'] },
    'gear-equip':    { vol: 0.72, files: ['assets/audio/equipment/gear-equip.mp3'] },
    'shop-buy':      { vol: 0.75, files: ['assets/audio/shop/shop-buy.mp3'] },
    'shop-deny':     { vol: 0.65, files: ['assets/audio/shop/shop-deny-r2.mp3'] },
    'target-hit':    { vol: 0.80, files: ['assets/audio/virtual-targets/target-hit-1-r2.mp3', 'assets/audio/virtual-targets/target-hit-2-r2.mp3'] },
    'round-start':   { vol: 0.78, files: ['assets/audio/notifications/round-start-2.mp3', 'assets/audio/notifications/round-start-1.mp3'] },
    'victory':       { vol: 0.82, files: ['assets/audio/notifications/victory-1.mp3', 'assets/audio/notifications/victory-2.mp3'] },
    'defeat':        { vol: 0.80, files: ['assets/audio/notifications/defeat-1.mp3', 'assets/audio/notifications/defeat-2.mp3'] },
    'menu-ambience': { vol: 0.42, loop: true, files: ['assets/audio/ambience/menu-ambience-1.mp3', 'assets/audio/ambience/menu-ambience-2.mp3'] },
    // Armas por grupo (MP3 otimizados 44.1kHz mono 96kbps)
    'shot-pistol':     { vol: 0.88, files: ['assets/audio/weapons/pistols/pistol_shot.mp3'] },
    'reload-pistol':   { vol: 0.82, files: ['assets/audio/weapons/pistols/pistol_reload-r2.mp3'] },
    'shot-revolver':   { vol: 0.94, files: ['assets/audio/weapons/pistols/revolver_shot.mp3'] },
    'reload-revolver': { vol: 0.84, files: ['assets/audio/weapons/pistols/revolver_reload.mp3'] },
    'shot-smg':        { vol: 0.84, files: ['assets/audio/weapons/smgs/smg_shot.mp3'] },
    'reload-smg':      { vol: 0.82, files: ['assets/audio/weapons/smgs/smg_reload-r2.mp3'] },
    'shot-shotgun':    { vol: 0.95, files: ['assets/audio/weapons/shotguns/shotgun_shot.mp3'] },
    'reload-shotgun':  { vol: 0.84, files: ['assets/audio/weapons/shotguns/shotgun_reload-r2.mp3'] },
    'shot-rifle':      { vol: 0.88, files: ['assets/audio/weapons/rifles/rifle_shot.mp3'] },
    'reload-rifle':    { vol: 0.82, files: ['assets/audio/weapons/rifles/rifle_reload-r2.mp3'] },
    'shot-sniper':     { vol: 0.98, files: ['assets/audio/weapons/snipers/sniper_shot.mp3'] },
    'reload-sniper':   { vol: 0.85, files: ['assets/audio/weapons/snipers/sniper_reload-r2.mp3'] },
    'shot-heavy':      { vol: 0.88, files: ['assets/audio/weapons/heavy/heavy_shot.mp3'] },
    'reload-heavy':    { vol: 0.85, files: ['assets/audio/weapons/heavy/heavy_reload-r2.mp3'] }
  };

  const bufferCache = new Map();
  const onsetCache = new Map();
  const loadingMap = new Map();

  // Detecta o ponto exato do impacto no AudioBuffer decodificado (elimina padding de encoder MP3 em todos os navegadores)
  function computeShotOnsetSec(buf) {
    try {
      const ch = buf.getChannelData(0);
      const sr = buf.sampleRate || 44100;
      const scanLen = Math.min(ch.length, Math.floor(sr * 0.35));
      let peak = 0;
      for (let i = 0; i < scanLen; i++) {
        const a = Math.abs(ch[i]);
        if (a > peak) peak = a;
      }
      if (peak < 0.02) return 0;
      const thresh = peak * 0.28;
      for (let i = 0; i < scanLen; i++) {
        if (Math.abs(ch[i]) >= thresh) {
          return Math.max(0, (i / sr) - 0.002);
        }
      }
    } catch { /* noop */ }
    return 0;
  }
  let ambienceSrc = null;
  let ambienceGain = null;
  let ambienceWantPlay = false;
  let unlocked = false;

  function markUnlocked() {
    unlocked = true;
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (ambienceWantPlay && musicEnabled && !ambienceSrc) {
      startMenuMusic();
    }
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach((ev) => {
    window.addEventListener(ev, markUnlocked, { passive: true });
  });

  function canUseAudio() {
    return unlocked || Boolean(navigator.userActivation && navigator.userActivation.hasBeenActive);
  }

  function init() {
    if (!canUseAudio()) return false;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = masterVolume;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  function outNode() {
    return masterGain || ctx.destination;
  }

  async function loadBuffer(url) {
    if (bufferCache.has(url)) return bufferCache.get(url);
    if (loadingMap.has(url)) return loadingMap.get(url);
    if (!init()) return null;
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
    if (!init()) return;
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

  // Pré-carrega os sons curtos de interface e armas iniciais sob demanda após a primeira interação
  function warmCoreSfx() {
    ['ui-click', 'ui-select', 'gear-equip', 'shop-buy', 'shop-deny', 'target-hit',
      'shot-pistol', 'reload-pistol', 'shot-rifle', 'reload-rifle'].forEach((k) => {
      SOUNDS[k]?.files.forEach((f) => loadBuffer(f));
    });
  }

  function warmWeaponSfx(type) {
    const t = String(type || 'pistol');
    ['shot-' + t, 'reload-' + t].forEach((k) => {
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
    if (!init()) return;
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

  // Fallback sintetizado para disparos caso o MP3 ainda esteja decodificando
  function playShotSynth(type) {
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
    } else if (type === 'rifle' || type === 'smg' || type === 'heavy') {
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

  // Disparos reais por grupo com variação sutil de pitch (fallback sintetizado instantâneo se ainda carregando)
  function playShot(type = 'pistol') {
    if (!sfxEnabled || !init()) return;
    const key = SOUNDS['shot-' + type] ? 'shot-' + type : 'shot-pistol';
    const entry = SOUNDS[key];
    const file = entry.files[0];

    if (bufferCache.has(file)) {
      const buf = bufferCache.get(file);
      if (buf && ctx) {
        try {
          const src = ctx.createBufferSource();
          const g = ctx.createGain();
          src.buffer = buf;
          src.playbackRate.value = 0.97 + Math.random() * 0.06;
          g.gain.value = entry.vol || 0.88;
          src.connect(g);
          g.connect(outNode());
          let offset = onsetCache.get(file);
          if (offset === undefined) {
            offset = computeShotOnsetSec(buf);
            onsetCache.set(file, offset);
          }
          src.start(0, offset);
          return;
        } catch { /* fallback abaixo */ }
      }
    } else {
      loadBuffer(file);
    }
    playShotSynth(type);
  }

  let reloadSfxTimer = null;
  let activeReloadSrc = null;

  function cancelReloadSound() {
    if (reloadSfxTimer) {
      clearTimeout(reloadSfxTimer);
      reloadSfxTimer = null;
    }
    if (activeReloadSrc) {
      try { activeReloadSrc.stop(); } catch { /* noop */ }
      activeReloadSrc = null;
    }
  }

  function playDryFire() { playSample('shop-deny', { rate: 1.35, volScale: 0.7 }); }
  function playReload(typeOrMs = 'pistol', maybeMs) {
    if (!sfxEnabled) return;
    cancelReloadSound();
    if (!init()) return;

    const type = typeof typeOrMs === 'string' ? typeOrMs : 'pistol';
    const ms = typeof typeOrMs === 'number' ? typeOrMs : Number(maybeMs || 1800);
    const key = SOUNDS['reload-' + type] ? 'reload-' + type : 'reload-pistol';
    const entry = SOUNDS[key];
    const file = entry.files[0];

    const startRealReload = (buf) => {
      if (!buf || !sfxEnabled || !ctx) return;
      try {
        const src = ctx.createBufferSource();
        const g = ctx.createGain();
        src.buffer = buf;
        const targetSec = Math.max(0.6, ms / 1000);
        const rate = Math.max(0.85, Math.min(1.18, buf.duration / targetSec));
        src.playbackRate.value = rate;
        g.gain.value = entry.vol || 0.82;
        src.connect(g);
        g.connect(outNode());
        src.onended = () => { if (activeReloadSrc === src) activeReloadSrc = null; };
        activeReloadSrc = src;
        src.start(0);
      } catch { /* noop */ }
    };

    if (bufferCache.has(file)) {
      startRealReload(bufferCache.get(file));
      return;
    }

    // Carrega o MP3 para as próximas recargas e usa fallback de 2 fases nesta vez
    loadBuffer(file);
    playSample('gear-equip', { rate: 0.96, volScale: 0.85 });
    const lockAt = Math.max(260, Math.round(ms * 0.72));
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
    if (!sfxEnabled || !init()) return;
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
    warmWeaponSfx,
    playShot, playDryFire, playReload, cancelReloadSound, playEquip, playBuy, playDeny,
    playUiClick, playUiSelect, playRoundStart, playVictory, playDefeat,
    playHit, playDamage
  };
})();
