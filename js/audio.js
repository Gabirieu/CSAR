// ================= CS:AR AUDIO ENGINE (WEB AUDIO API) =================
// Gera música de menu estilo FPS tático + SFX realistas de AK-47, Pistola, Recarga e Headshot

window.CSAudio = (() => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let musicEnabled = true;
  let sfxEnabled = true;
  let musicInterval = null;
  let musicStep = 0;

  function init() {
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();
  }

  function createNoiseBuffer(duration) {
    const size = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < size; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  // ---------- MÚSICA TÁTICA DE MENU (DARK FPS THEME) ----------
  function startMenuMusic() {
    if (!musicEnabled || musicInterval) return;
    init();

    const bassNotes = [55, 55, 65.41, 55, 51.91, 51.91, 61.74, 49.0]; // A1, C2, G#1, B1, G1
    const arpNotes  = [220, 261.63, 329.63, 261.63, 207.65, 246.94, 329.63, 293.66];

    musicInterval = setInterval(() => {
      if (!musicEnabled || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const step = musicStep % 16;

      // Sub Bass Pulse
      if (step % 2 === 0) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const freq = bassNotes[Math.floor(step / 2) % bassNotes.length];
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(280, now);
        filter.frequency.exponentialRampToValueAtTime(95, now + 0.24);

        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);
      }

      // Tactical Arp Synth
      if (step % 2 === 1) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(arpNotes[Math.floor(step / 2) % arpNotes.length], now);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // Subtle Kick on 0, 6, 8, 14
      if (step === 0 || step === 6 || step === 8 || step === 14) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      // Hi-hat tick
      if (step % 2 === 0) {
        const noise = ctx.createBufferSource();
        noise.buffer = createNoiseBuffer(0.035);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(7500, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.025, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        noise.connect(hp);
        hp.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
      }

      musicStep++;
    }, 210);
  }

  function stopMenuMusic() {
    if (musicInterval) {
      clearInterval(musicInterval);
      musicInterval = null;
    }
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    if (musicEnabled) startMenuMusic();
    else stopMenuMusic();
    return musicEnabled;
  }

  function toggleSfx() {
    sfxEnabled = !sfxEnabled;
    return sfxEnabled;
  }

  // ---------- TIRO AK-47 (PESADO, METÁLICO, AUTOMÁTICO) ----------
  function playAK47() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;

    // Crack explosivo
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(0.22);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(220, now + 0.19);
    bp.Q.value = 0.8;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.95, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.21);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Grave do disparo 7.62mm
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    oGain.gain.setValueAtTime(0.65, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    // Clique metálico do ferrolho
    const clack = ctx.createOscillator();
    const cGain = ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(2400, now + 0.02);
    clack.frequency.exponentialRampToValueAtTime(900, now + 0.05);
    cGain.gain.setValueAtTime(0.14, now + 0.02);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    clack.connect(cGain);
    cGain.connect(ctx.destination);
    clack.start(now + 0.02);
    clack.stop(now + 0.06);
  }

  // ---------- TIRO PISTOLA (SECO E ESTALADO) ----------
  function playPistol() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(0.14);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(380, now + 0.13);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.85, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
    noise.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
    oGain.gain.setValueAtTime(0.55, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  function playDryFire() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  // ---------- RECARGA MECÂNICA EM 3 ESTÁGIOS ----------
  function playReload() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const stages = [
      { t: 0.08, f1: 520, f2: 240, d: 0.07 }, // Mag out
      { t: 0.85, f1: 310, f2: 680, d: 0.08 }, // Mag in
      { t: 1.28, f1: 900, f2: 1450, d: 0.06 }, // Bolt pull
      { t: 1.40, f1: 1400, f2: 650, d: 0.07 }  // Bolt release
    ];
    stages.forEach(s => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(s.f1, now + s.t);
      osc.frequency.exponentialRampToValueAtTime(s.f2, now + s.t + s.d);
      g.gain.setValueAtTime(0.18, now + s.t);
      g.gain.exponentialRampToValueAtTime(0.001, now + s.t + s.d + 0.01);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + s.t);
      osc.stop(now + s.t + s.d + 0.02);
    });
  }

  function playEquip() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // ---------- HITMARKER / HEADSHOT "DINK" ESTILO CS ----------
  function playHit(isHeadshot = false) {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isHeadshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 1850 : 1050, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2900 : 1550, now + 0.08);
    g.gain.setValueAtTime(isHeadshot ? 0.55 : 0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHeadshot ? 0.16 : 0.09));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  function playDamage() {
    if (!sfxEnabled) return;
    init();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(55, now + 0.28);
    g.gain.setValueAtTime(0.4, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  return {
    init,
    startMenuMusic,
    stopMenuMusic,
    toggleMusic,
    toggleSfx,
    playAK47,
    playPistol,
    playDryFire,
    playReload,
    playEquip,
    playHit,
    playDamage
  };
})();
