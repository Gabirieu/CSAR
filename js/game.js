// ================= CS:AR TACTICAL 3D FPS — GAME ENGINE =================
(() => {
  const state = {
    mode: 'solo',
    roomCode: 'SOLO',
    playerId: 'p_' + Math.random().toString(36).slice(2, 8),
    playerName: 'Operador',
    money: 16000,
    hp: 100,
    armor: 100,
    kills: 0,
    deaths: 0,
    matchSeconds: 180,
    matchTimerId: null,

    // Equipped slots (Primary + Secondary)
    slots: { primary: 'm4-nova', secondary: 'usps-mk1' },
    activeSlot: 'primary',
    owned: new Set(['usps-mk1', 'm4-nova']),
    roomName: 'Arena Tática',
    roomMaxPlayers: 8,
    isHost: false,
    myTeam: 'alpha',
    ammo: {},
    scoped: false,
    reloading: false,
    lockedOut: false,
    isFiring: false,
    fireTimerId: null,
    lastShotTime: 0,
    lastHitSentTime: 0,
    ignoreRotate: false,
    inGame: false,

    stream: null,
    model: null,
    simulationMode: false,
    detections: [],
    simTargets: [],
    targetLocked: false,
    headshotLocked: false,
    shells: [],
    players: {}
  };

  // Initialize ammo for all 10 weapons
  Object.values(CSWeapons).forEach(w => {
    state.ammo[w.id] = { mag: w.magSize, reserve: w.maxReserve };
  });

  // DOM
  const rotateOverlay = document.getElementById('rotate-overlay');
  const menuScreen    = document.getElementById('menu-screen');
  const gameScreen    = document.getElementById('game-screen');
  const menuStatus    = document.getElementById('menu-status');
  const nameInput     = document.getElementById('input-name');
  const roomInput     = document.getElementById('input-room');

  const btnMusic      = document.getElementById('btn-toggle-music');
  const btnSfx        = document.getElementById('btn-toggle-sfx');
  const btnCreate     = document.getElementById('btn-create-room');
  const btnJoin       = document.getElementById('btn-join-room');
  const btnSolo       = document.getElementById('btn-solo-mode');

  const videoEl       = document.getElementById('camera-video');
  const simBgEl       = document.getElementById('sim-bg');
  const fxCanvas      = document.getElementById('fx-canvas');
  const fxCtx         = fxCanvas.getContext('2d');
  const radarCanvas   = document.getElementById('radar-canvas');
  const radarCtx      = radarCanvas.getContext('2d');

  const aiPill        = document.getElementById('pill-ai');
  const aiPillText    = document.getElementById('pill-ai-text');
  const hudMoney      = document.getElementById('hud-money');
  const hudKills      = document.getElementById('hud-kills');
  const hudTimer      = document.getElementById('hud-timer');
  const hudOnline     = document.getElementById('hud-online');
  const hudRoomCode   = document.getElementById('hud-room-code');
  const killFeedEl    = document.getElementById('kill-feed');

  const crosshairEl   = document.getElementById('crosshair');
  const hitmarkerEl   = document.getElementById('hitmarker');
  const centerBanner  = document.getElementById('center-banner');
  const scopeOverlay  = document.getElementById('scope-overlay');
  const damageVig     = document.getElementById('damage-vignette');

  const hpValEl       = document.getElementById('hp-val');
  const armorValEl    = document.getElementById('armor-val');
  const ammoWTag      = document.getElementById('ammo-wtag');
  const ammoMagEl     = document.getElementById('ammo-mag');
  const ammoResEl     = document.getElementById('ammo-reserve');
  const reloadProg    = document.getElementById('reload-progress');
  const reloadFill    = document.getElementById('reload-progress-fill');

  const btnFire       = document.getElementById('btn-fire');
  const btnReload     = document.getElementById('btn-reload');
  const btnSwitch     = document.getElementById('btn-switch');
  const btnScope      = document.getElementById('btn-scope');
  const switchLabel   = document.getElementById('switch-weapon-label');

  const btnOpenShop   = document.getElementById('btn-open-shop');
  const btnCloseShop  = document.getElementById('btn-close-shop');
  const shopModal     = document.getElementById('shop-modal');
  const shopGrid      = document.getElementById('shop-grid');
  const shopBalance   = document.getElementById('shop-balance');

  const btnShareRoom  = document.getElementById('btn-share-room');
  const btnScoreboard = document.getElementById('btn-open-scoreboard');
  const btnCloseSb    = document.getElementById('btn-close-sb');
  const sbModal       = document.getElementById('scoreboard-modal');
  const sbBody        = document.getElementById('sb-body');
  const btnExit       = document.getElementById('btn-exit-game');

  const respawnOverlay = document.getElementById('respawn-overlay');
  const respawnSub     = document.getElementById('respawn-sub');
  const respawnCount   = document.getElementById('respawn-countdown');

  function currentWeaponCfg() {
    return CSWeapons[state.slots[state.activeSlot]];
  }

  // Modo paisagem obrigatório em dispositivos móveis/tablets (sem botão "continuar em pé")
  function checkOrientation() {
    const isPortraitMobile = window.innerHeight > window.innerWidth && Math.min(window.innerWidth, window.innerHeight) <= 1024;
    if (rotateOverlay) rotateOverlay.style.display = isPortraitMobile ? 'flex' : 'none';
  }

  async function requestLandscapeFullscreen() {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    } catch (e) {}
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) {}
    checkOrientation();
  }

  window.addEventListener('resize', () => { resizeCanvas(); checkOrientation(); });
  window.addEventListener('orientationchange', () => { setTimeout(() => { resizeCanvas(); checkOrientation(); }, 120); });
  document.getElementById('btn-rotate-fullscreen')?.addEventListener('click', () => { requestLandscapeFullscreen(); });
  checkOrientation();

  const invitedRoom = new URLSearchParams(window.location.search).get('room');
  if (window.location.protocol === 'file:') {
    setMenuStatus('Abra pelo INICIAR.bat (http://127.0.0.1:4173) para carregar as armas 3D (.GLB)!', true);
  } else if (invitedRoom) {
    roomInput.value = invitedRoom.toUpperCase().slice(0, 6);
    setMenuStatus(`Sala ${roomInput.value} detectada! Clique em ENTRAR.`);
  }

  // Se o motor 3D terminar de carregar depois de entrar na partida, equipa a arma automaticamente
  window.addEventListener('cs-weapon3d-ready', () => {
    if (state.inGame) {
      equipActiveWeapon();
      if (window.CSWeapon3D && window.CSWeapon3D.preloadWeapons) {
        window.CSWeapon3D.preloadWeapons(['usps-mk1', 'm4-nova', 'ak-delta', 'awp-orion1']);
      }
    }
  });

  document.addEventListener('pointerdown', function firstTouch() {
    if (!state.inGame) CSAudio.startMenuMusic();
    document.removeEventListener('pointerdown', firstTouch);
  });

  function setMenuStatus(msg, isErr = false) {
    menuStatus.style.color = isErr ? '#f87171' : '#f59e0b';
    menuStatus.textContent = msg;
  }

  function showBanner(text, color = '#00e5ff', ms = 1000) {
    centerBanner.textContent = text;
    centerBanner.style.color = color;
    centerBanner.style.opacity = '1';
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(() => { centerBanner.style.opacity = '0'; }, ms);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function addKillFeed(killer, victim, weaponShort, isHS) {
    const item = document.createElement('div');
    item.className = 'kf-item';
    const tag = isHS ? '<span style="color:#ef4444;font-weight:900;">HS</span>' : '<span style="color:#94a3b8;">&gt;</span>';
    item.innerHTML = `<span style="color:#22d3ee">${escapeHtml(killer)}</span><span style="color:#f59e0b">[${escapeHtml(weaponShort)}]</span>${tag}<span style="color:#f87171">${escapeHtml(victim)}</span>`;
    killFeedEl.prepend(item);
    while (killFeedEl.children.length > 3) killFeedEl.lastChild.remove();
    setTimeout(() => item.remove(), 4500);
  }

  function setScoped(on) {
    const w = currentWeaponCfg();
    state.scoped = on && !!w.scope;
    scopeOverlay.style.display = state.scoped ? 'block' : 'none';
    videoEl.classList.toggle('scoped', state.scoped);
    simBgEl.classList.toggle('scoped', state.scoped);
    btnScope.classList.toggle('active', state.scoped);
    if (window.CSWeapon3D) window.CSWeapon3D.setVisible(!state.scoped);
  }

  function updateHUD() {
    const w = currentWeaponCfg();
    const a = state.ammo[w.id];
    ammoWTag.textContent = w.shortName;
    ammoMagEl.textContent = a.mag;
    ammoMagEl.style.color = a.mag === 0 ? '#ef4444' : '#ffffff';
    ammoResEl.textContent = `/ ${a.reserve}`;
    hpValEl.textContent = state.hp;
    armorValEl.textContent = state.armor;
    const hpBar = document.getElementById('hp-bar-fill');
    const arBar = document.getElementById('armor-bar-fill');
    const amBar = document.getElementById('ammo-bar-fill');
    if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, state.hp))}%`;
    if (arBar) arBar.style.width = `${Math.max(0, Math.min(100, state.armor))}%`;
    if (amBar) amBar.style.width = `${Math.max(0, Math.min(100, (a.mag / Math.max(1, w.magSize)) * 100))}%`;
    hudMoney.textContent = `$${state.money}`;
    shopBalance.textContent = `$${state.money}`;
    hudKills.textContent = state.kills;
    const onlineCount = Object.keys(state.players).length;
    hudOnline.textContent = onlineCount;
    if (state.mode === 'multi' && window.CSMultiplayer?.setPlayersCount) {
      CSMultiplayer.setPlayersCount(onlineCount);
    }

    const otherSlot = state.activeSlot === 'primary' ? 'secondary' : 'primary';
    switchLabel.textContent = CSWeapons[state.slots[otherSlot]].shortName;
    btnScope.style.display = w.scope ? 'flex' : 'none';
    renderScoreboardTable();
  }

  function renderScoreboardTable() {
    if (window.CSUI) {
      CSUI.renderScoreboard({
        players: state.players,
        playerId: state.playerId,
        roomCode: state.roomCode,
        timerText: hudTimer.textContent
      });
      return;
    }
    const rows = Object.entries(state.players).map(([id, p]) => ({ id, ...p })).sort((a, b) => b.kills - a.kills);
    sbBody.innerHTML = rows.map(p => `
      <tr class="${p.id === state.playerId ? 'me' : ''}">
        <td>${escapeHtml(p.name)}${p.id === state.playerId ? ' (Você)' : ''}</td>
        <td>${p.kills}</td>
        <td>${p.deaths}</td>
      </tr>
    `).join('');
  }

  // ================= BUY MENU (LOJA DE ARMAS E ITENS) =================
  function renderShop() {
    if (window.CSUI) {
      CSUI.renderShop({
        state,
        onBuyWeapon: (id) => buyOrEquipWeapon(id),
        onBuyItem: (key) => buyItem(key)
      });
      return;
    }
    shopBalance.textContent = `$${state.money}`;
  }

  window.addEventListener('cs-shop-refresh', () => {
    if (shopModal.classList.contains('open')) renderShop();
  });

  async function buyOrEquipWeapon(id) {
    const w = CSWeapons[id];
    if (!w) return;
    if (!state.owned.has(id)) {
      if (state.money < w.price) { CSAudio.playDeny(); showBanner('DINHEIRO INSUFICIENTE!', '#ef4444', 900); return; }
      state.money -= w.price;
      state.owned.add(id);
      CSAudio.playBuy();
    } else {
      CSAudio.playEquip();
    }
    state.slots[w.slot] = id;
    state.activeSlot = w.slot;
    state.ammo[id] = { mag: w.magSize, reserve: w.maxReserve };
    if (window.CSUI) CSUI.closeModal('shop-modal');
    else shopModal.classList.remove('open');
    await equipActiveWeapon();
  }

  function buyItem(item) {
    if (item === 'armor') {
      if (state.money < 1000) { CSAudio.playDeny(); showBanner('SEM DINHEIRO!', '#ef4444', 800); return; }
      state.money -= 1000;
      state.armor = 100;
      state.hp = 100;
      CSAudio.playBuy();
      showBanner('COLETE 100%!', '#00e5ff', 900);
    } else if (item === 'ammo') {
      if (state.money < 400) { CSAudio.playDeny(); showBanner('SEM DINHEIRO!', '#ef4444', 800); return; }
      state.money -= 400;
      Object.values(CSWeapons).forEach(w => { state.ammo[w.id] = { mag: w.magSize, reserve: w.maxReserve }; });
      CSAudio.playBuy();
      showBanner('MUNIÇÃO CHEIA!', '#22c55e', 900);
    }
    updateHUD();
    renderShop();
  }

  async function equipActiveWeapon() {
    if (state.reloading || state.lockedOut) return;
    stopAutoFire();
    setScoped(false);
    const w = currentWeaponCfg();
    CSAudio.playEquip();
    updateHUD();
    if (window.CSWeapon3D) {
      try {
        await window.CSWeapon3D.equip(w, msg => {
          if (msg !== '3D OK') showBanner(msg, '#00e5ff', 700);
        });
      } catch (err) {
        console.error('[CSAR 3D] Erro ao carregar arma:', err);
        showBanner('ERRO 3D: ABRA VIA INICIAR.BAT', '#ef4444', 2500);
      }
    } else if (window.location.protocol === 'file:') {
      showBanner('ABRA PELO INICIAR.BAT PARA VER ARMAS 3D', '#f59e0b', 3000);
    }
  }

  function startMatchTimer() {
    clearInterval(state.matchTimerId);
    state.matchSeconds = 180;
    const render = () => {
      const m = String(Math.floor(state.matchSeconds / 60)).padStart(2, '0');
      const s = String(state.matchSeconds % 60).padStart(2, '0');
      hudTimer.textContent = `${m}:${s}`;
    };
    render();
    state.matchTimerId = setInterval(() => {
      if (state.matchSeconds > 0) { state.matchSeconds--; render(); }
      else {
        state.matchSeconds = 180;
        state.money += 3000;
        if ((state.kills || 0) >= (state.deaths || 0)) CSAudio.playVictory();
        else CSAudio.playDefeat();
        showBanner('NOVO ROUND! +$3000', '#00e5ff', 1400);
        updateHUD();
      }
    }, 1000);
  }

  // ================= FIRE & RELOAD =================
  function spawnShell() {
    state.shells.push({ x: fxCanvas.width * 0.66, y: fxCanvas.height * 0.66, vx: 3.2 + Math.random() * 3, vy: -4.5 - Math.random() * 3, rot: Math.random() * 3, vrot: 0.28, life: 1 });
  }

  function triggerShot() {
    if (!state.inGame || state.reloading || state.lockedOut) return;
    const now = Date.now();
    const w = currentWeaponCfg();
    if (now - state.lastShotTime < w.fireRateMs) return;

    const a = state.ammo[w.id];
    if (a.mag <= 0) {
      CSAudio.playDryFire();
      stopAutoFire();
      showBanner('RECARREGUE!', '#f59e0b', 750);
      return;
    }

    state.lastShotTime = now;
    a.mag--;
    updateHUD();

    CSAudio.playShot(w.sound);
    if (window.CSWeapon3D) window.CSWeapon3D.triggerFire();
    crosshairEl.classList.add('bloom');
    spawnShell();
    if (navigator.vibrate) navigator.vibrate(w.sound === 'sniper' || w.sound === 'shotgun' ? 40 : 18);
    setTimeout(() => crosshairEl.classList.remove('bloom'), 75);

    if (state.targetLocked && (now - state.lastHitSentTime >= 160)) {
      state.lastHitSentTime = now;
      const isHS = state.headshotLocked;
      const dmg = isHS ? w.headshotDamage : w.damage;

      CSAudio.playHit(isHS);
      hitmarkerEl.classList.toggle('headshot', isHS);
      hitmarkerEl.classList.add('show');
      setTimeout(() => hitmarkerEl.classList.remove('show'), 180);

      if (state.mode === 'solo') {
        if (isHS || dmg >= 80 || Math.random() < 0.6) {
          state.kills++;
          state.money += 500;
          state.players[state.playerId].kills = state.kills;
          addKillFeed(state.playerName, 'BOT', w.shortName, isHS);
          showBanner(isHS ? 'HEADSHOT! +$500' : '+1 KILL (+$500)', '#22c55e', 900);
          updateHUD();
        }
      } else {
        CSMultiplayer.send({ type: 'HIT', shooterId: state.playerId, shooterName: state.playerName, weapon: w.shortName, damage: dmg, headshot: isHS });
        showBanner(isHS ? 'HEADSHOT! 🎯' : `-${dmg}`, isHS ? '#ef4444' : '#22c55e', 550);
      }
    }
  }

  function startAutoFire() {
    if (state.isFiring) return;
    state.isFiring = true;
    btnFire.classList.add('firing');
    triggerShot();
    const w = currentWeaponCfg();
    if (w.auto) {
      state.fireTimerId = setInterval(() => { if (state.isFiring) triggerShot(); }, w.fireRateMs);
    }
  }

  function stopAutoFire() {
    state.isFiring = false;
    btnFire.classList.remove('firing');
    if (state.fireTimerId) { clearInterval(state.fireTimerId); state.fireTimerId = null; }
  }

  function reloadWeapon() {
    if (state.reloading || state.lockedOut) return;
    const w = currentWeaponCfg();
    const a = state.ammo[w.id];
    if (a.mag >= w.magSize) return;
    if (a.reserve <= 0) a.reserve = w.maxReserve;

    stopAutoFire();
    setScoped(false);
    state.reloading = true;
    CSAudio.playReload();
    if (window.CSWeapon3D) window.CSWeapon3D.triggerReload(w.reloadMs);

    reloadProg.style.display = 'block';
    reloadFill.style.transition = 'none';
    reloadFill.style.width = '0%';
    void reloadFill.offsetWidth;
    reloadFill.style.transition = `width ${w.reloadMs}ms linear`;
    reloadFill.style.width = '100%';

    setTimeout(() => {
      const taken = Math.min(w.magSize - a.mag, a.reserve);
      a.mag += taken;
      a.reserve -= taken;
      if (a.reserve === 0) a.reserve = w.maxReserve;
      state.reloading = false;
      reloadProg.style.display = 'none';
      updateHUD();
    }, w.reloadMs);
  }

  // ================= MULTIPLAYER =================
  function handleMultiplayerMessage(msg) {
    const now = Date.now();
    if (msg.type === 'JOIN' || msg.type === 'PING') {
      if (!state.players[msg.id]) {
        state.players[msg.id] = { name: msg.name, kills: 0, deaths: 0, lastSeen: now };
        if (msg.id !== state.playerId) {
          showBanner(`${msg.name} ENTROU!`, '#00e5ff', 1200);
          CSMultiplayer.send({ type: 'SYNC', id: state.playerId, name: state.playerName, kills: state.kills, deaths: state.deaths });
        }
      } else { state.players[msg.id].name = msg.name; state.players[msg.id].lastSeen = now; }
      updateHUD();
    } else if (msg.type === 'SYNC') {
      state.players[msg.id] = { name: msg.name, kills: msg.kills || 0, deaths: msg.deaths || 0, lastSeen: now };
      updateHUD();
    } else if (msg.type === 'LEAVE') {
      delete state.players[msg.id];
      updateHUD();
    } else if (msg.type === 'HIT') {
      if (msg.shooterId === state.playerId || state.lockedOut) return;
      takeDamage(msg.damage, msg.shooterId, msg.shooterName, msg.weapon, msg.headshot);
    } else if (msg.type === 'ELIMINATED') {
      if (state.players[msg.shooterId]) state.players[msg.shooterId].kills = (state.players[msg.shooterId].kills || 0) + 1;
      if (state.players[msg.victimId]) state.players[msg.victimId].deaths = (state.players[msg.victimId].deaths || 0) + 1;
      if (msg.shooterId === state.playerId) {
        state.kills = state.players[state.playerId].kills;
        state.money += 500;
        showBanner(msg.headshot ? 'HEADSHOT! +$500' : '+1 KILL (+$500)', '#22c55e', 1100);
      }
      addKillFeed(msg.shooterName, msg.victimName, msg.weapon, msg.headshot);
      updateHUD();
    }
  }

  function takeDamage(amount, shooterId, shooterName, weaponShort, isHS) {
    CSAudio.playDamage();
    if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
    damageVig.style.opacity = '1';
    setTimeout(() => { damageVig.style.opacity = '0'; }, 220);

    if (state.armor > 0) {
      const abs = Math.min(state.armor, Math.round(amount * 0.25));
      state.armor -= abs; amount -= abs;
    }
    state.hp = Math.max(0, state.hp - amount);
    updateHUD();

    if (state.hp <= 0) {
      state.lockedOut = true;
      stopAutoFire();
      setScoped(false);
      state.deaths++;
      if (state.players[state.playerId]) state.players[state.playerId].deaths = state.deaths;

      CSMultiplayer.send({ type: 'ELIMINATED', shooterId, shooterName, victimId: state.playerId, victimName: state.playerName, weapon: weaponShort, headshot: isHS });

      respawnSub.textContent = `Por ${shooterName} [${weaponShort}]`;
      respawnOverlay.style.display = 'flex';
      let sec = 3;
      respawnCount.textContent = `${sec}s`;
      const t = setInterval(() => {
        sec--;
        if (sec <= 0) { clearInterval(t); respawnOverlay.style.display = 'none'; state.hp = 100; state.armor = 100; state.lockedOut = false; updateHUD(); }
        else respawnCount.textContent = `${sec}s`;
      }, 1000);
    }
  }

  // ================= CAMERA & AI =================
  async function initCameraAndAI() {
    resizeCanvas();
    aiPill.className = 'pill-xs';
    aiPillText.textContent = 'Câmera...';

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Sem câmera');
      state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      videoEl.srcObject = state.stream;
      await videoEl.play();
      state.simulationMode = false;
      simBgEl.style.display = 'none';
    } catch (err) {
      state.simulationMode = true;
      simBgEl.style.display = 'block';
      aiPill.className = 'pill-xs error';
      aiPillText.textContent = 'Simulação';
      state.simTargets = [{ x: 0.25, y: 0.50, vx: 0.0024, w: 80, h: 155 }, { x: 0.75, y: 0.52, vx: -0.0019, w: 72, h: 145 }];
    }

    if (!state.simulationMode) {
      aiPillText.textContent = 'IA...';
      try {
        if (!state.model) state.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        aiPill.className = 'pill-xs online';
        aiPillText.textContent = 'IA OK';
      } catch (e) { aiPill.className = 'pill-xs error'; aiPillText.textContent = 'Erro IA'; }
    }
    runDetectionLoop();
    runRenderLoop();
  }

  function resizeCanvas() { fxCanvas.width = window.innerWidth; fxCanvas.height = window.innerHeight; }

  function mapVideoBox(bbox) {
    const vw = videoEl.videoWidth || 1280, vh = videoEl.videoHeight || 720;
    const cw = fxCanvas.width, ch = fxCanvas.height;
    const scale = Math.max(cw / vw, ch / vh);
    return { x: bbox[0] * scale + (cw - vw * scale) / 2, y: bbox[1] * scale + (ch - vh * scale) / 2, w: bbox[2] * scale, h: bbox[3] * scale };
  }

  async function runDetectionLoop() {
    if (!state.inGame) return;
    if (!state.simulationMode && state.model && videoEl.readyState >= 2) {
      try {
        const preds = await state.model.detect(videoEl);
        state.detections = preds.filter(p => p.class === 'person' && p.score >= 0.42).map(p => ({ ...mapVideoBox(p.bbox), score: p.score }));
      } catch (e) {}
    }
    setTimeout(runDetectionLoop, 130);
  }

  function drawRadar() {
    const w = radarCanvas.width, h = radarCanvas.height, r = w / 2;
    radarCtx.clearRect(0, 0, w, h);

    // Anéis concêntricos de alcance
    radarCtx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(r, r, r * 0.42, 0, Math.PI * 2);
    radarCtx.arc(r, r, r * 0.78, 0, Math.PI * 2);
    radarCtx.moveTo(r, 4); radarCtx.lineTo(r, h - 4);
    radarCtx.moveTo(4, r); radarCtx.lineTo(w - 4, r);
    radarCtx.stroke();

    // Cone de visão frontal (apontando para cima = frente da câmera)
    const fovGrad = radarCtx.createRadialGradient(r, r, 2, r, r, r * 0.85);
    fovGrad.addColorStop(0, 'rgba(249, 115, 22, 0.26)');
    fovGrad.addColorStop(1, 'rgba(249, 115, 22, 0.02)');
    radarCtx.fillStyle = fovGrad;
    radarCtx.beginPath();
    radarCtx.moveTo(r, r);
    radarCtx.arc(r, r, r * 0.85, -Math.PI * 0.72, -Math.PI * 0.28);
    radarCtx.closePath();
    radarCtx.fill();

    // Seta direcional do jogador (centro apontando para cima)
    radarCtx.fillStyle = '#10b981';
    radarCtx.beginPath();
    radarCtx.moveTo(r, r - 6);
    radarCtx.lineTo(r + 4.5, r + 4);
    radarCtx.lineTo(r, r + 1.8);
    radarCtx.lineTo(r - 4.5, r + 4);
    radarCtx.closePath();
    radarCtx.fill();

    // Alvos mapeados no quadrante frontal
    const cw = fxCanvas.width || 1, ch = fxCanvas.height || 1;
    state.detections.forEach(box => {
      const nx = ((box.x + box.w / 2) / cw) * 2 - 1;
      const dist = Math.max(0.22, Math.min(0.84, 1 - (box.h / ch)));
      const bx = r + nx * r * 0.58;
      const by = r - dist * r * 0.78;
      radarCtx.fillStyle = '#ef4444';
      radarCtx.beginPath();
      radarCtx.arc(bx, by, 4, 0, Math.PI * 2);
      radarCtx.fill();
      radarCtx.strokeStyle = 'rgba(255,255,255,0.75)';
      radarCtx.lineWidth = 1;
      radarCtx.stroke();
    });
  }

  function runRenderLoop() {
    if (!state.inGame) return;
    const cw = fxCanvas.width, ch = fxCanvas.height, cx = cw / 2, cy = ch / 2;
    fxCtx.clearRect(0, 0, cw, ch);

    if (state.simulationMode) {
      state.detections = state.simTargets.map(t => {
        t.x += t.vx; if (t.x < 0.15 || t.x > 0.85) t.vx *= -1;
        const bx = t.x * cw - t.w / 2, by = t.y * ch - t.h / 2;
        fxCtx.fillStyle = 'rgba(0, 229, 255, 0.18)';
        fxCtx.beginPath(); fxCtx.arc(bx + t.w / 2, by + 20, 16, 0, Math.PI * 2); fxCtx.fill();
        fxCtx.fillRect(bx + 12, by + 40, t.w - 24, t.h - 40);
        return { x: bx, y: by, w: t.w, h: t.h, score: 0.99 };
      });
    }

    let locked = false, hsLocked = false;
    const tol = 14;
    state.detections.forEach(box => {
      const hit = cx >= box.x - tol && cx <= box.x + box.w + tol && cy >= box.y - tol && cy <= box.y + box.h + tol;
      const isHead = hit && cy <= box.y + box.h * 0.26;
      if (hit) locked = true; if (isHead) hsLocked = true;
      const color = hit ? '#ef4444' : 'rgba(0, 229, 255, 0.75)';
      fxCtx.strokeStyle = color; fxCtx.lineWidth = hit ? 2 : 1.5;
      const len = Math.min(16, box.w * 0.2, box.h * 0.2);
      fxCtx.beginPath();
      fxCtx.moveTo(box.x, box.y + len); fxCtx.lineTo(box.x, box.y); fxCtx.lineTo(box.x + len, box.y);
      fxCtx.moveTo(box.x + box.w - len, box.y); fxCtx.lineTo(box.x + box.w, box.y); fxCtx.lineTo(box.x + box.w, box.y + len);
      fxCtx.moveTo(box.x + box.w, box.y + box.h - len); fxCtx.lineTo(box.x + box.w, box.y + box.h); fxCtx.lineTo(box.x + box.w - len, box.y + box.h);
      fxCtx.moveTo(box.x + len, box.y + box.h); fxCtx.lineTo(box.x, box.y + box.h); fxCtx.lineTo(box.x, box.y + box.h - len);
      fxCtx.stroke();
    });

    state.targetLocked = locked; state.headshotLocked = hsLocked;
    crosshairEl.classList.toggle('locked', locked);

    for (let i = state.shells.length - 1; i >= 0; i--) {
      const s = state.shells[i];
      s.x += s.vx; s.y += s.vy; s.vy += 0.45; s.rot += s.vrot; s.life -= 0.04;
      if (s.life <= 0) { state.shells.splice(i, 1); continue; }
      fxCtx.save(); fxCtx.translate(s.x, s.y); fxCtx.rotate(s.rot);
      fxCtx.fillStyle = `rgba(245, 158, 11, ${s.life})`; fxCtx.fillRect(-4, -1.5, 8, 3); fxCtx.restore();
    }
    drawRadar();
    requestAnimationFrame(runRenderLoop);
  }

  // ================= FLOW =================
  function launchGame(mode, code) {
    state.mode = mode; state.roomCode = code;
    state.playerName = nameInput.value.trim() || 'Operador';
    state.money = 16000; state.hp = 100; state.armor = 100; state.kills = 0; state.deaths = 0;
    state.inGame = true;
    state.players = { [state.playerId]: { name: state.playerName, kills: 0, deaths: 0, lastSeen: Date.now() } };

    CSAudio.stopMenuMusic();
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(false);
    menuScreen.style.display = 'none';
    gameScreen.style.display = 'block';
    hudRoomCode.textContent = code;
    killFeedEl.innerHTML = '';

    startMatchTimer();
    CSAudio.playRoundStart();
    requestLandscapeFullscreen();
    initCameraAndAI();
    equipActiveWeapon();
    if (window.CSWeapon3D && window.CSWeapon3D.preloadWeapons) {
      window.CSWeapon3D.preloadWeapons(['usps-mk1', 'm4-nova', 'ak-delta', 'awp-orion1']);
    }
  }

  function exitGame() {
    state.inGame = false; stopAutoFire(); setScoped(false); clearInterval(state.matchTimerId);
    CSMultiplayer.disconnect();
    if (state.stream) { state.stream.getTracks().forEach(t => t.stop()); state.stream = null; }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    gameScreen.style.display = 'none'; rotateOverlay.style.display = 'none';
    if (window.CSUI) CSUI.closeAllModals();
    document.getElementById('lobby-screen')?.classList.remove('open');
    menuScreen.style.display = 'flex'; setMenuStatus(''); CSAudio.startMenuMusic();
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(true);
  }

  // EVENTS
  btnMusic.addEventListener('click', () => {
    CSAudio.init();
    const on = CSAudio.toggleMusic();
    btnMusic.classList.toggle('active', on);
    const span = btnMusic.querySelector('span');
    if (span) span.textContent = on ? 'Música: ON' : 'Música: OFF';
  });
  btnSfx.addEventListener('click', () => {
    CSAudio.init();
    const on = CSAudio.toggleSfx();
    btnSfx.classList.toggle('active', on);
    const span = btnSfx.querySelector('span');
    if (span) span.textContent = on ? 'SFX: ON' : 'SFX: OFF';
  });

  function openLobbyForRoom(code, isHost, roomName = '', maxPlayers = 8) {
    state.mode = 'multi';
    state.roomCode = code;
    state.isHost = Boolean(isHost);
    state.roomName = roomName || `Sala ${code}`;
    state.roomMaxPlayers = Number(maxPlayers) || 8;
    state.myTeam = isHost ? 'alpha' : 'bravo';
    state.playerName = nameInput.value.trim() || 'Operador';
    state.players = { [state.playerId]: { name: state.playerName, kills: 0, deaths: 0, team: state.myTeam, isHost: state.isHost, lastSeen: Date.now() } };
    if (window.CSUI) CSUI.closeAllModals();
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(false);
    menuScreen.style.display = 'none';
    document.getElementById('lobby-screen')?.classList.add('open');
    if (window.CSUI) {
      CSUI.setMenuConnStatus('online', `Sala ${code}`);
      CSUI.updateLobby({
        roomCode: code, roomName: state.roomName, maxPlayers: state.roomMaxPlayers,
        players: state.players, playerId: state.playerId, isHost: state.isHost, statusText: 'Conectado'
      });
    }
  }

  // Lista de Salas / Servidores (Modal estilo CS 1.6 / Crossfire)
  const roomsTbody = document.getElementById('rooms-browser-tbody');
  const roomsStatusEl = document.getElementById('rooms-browser-status');

  function joinRoomByCode(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (clean.length < 3) { setMenuStatus('Digite o código da sala!', true); return; }
    const name = nameInput.value.trim() || 'Operador';
    setMenuStatus(`Entrando na sala ${clean}...`);
    if (window.CSUI) CSUI.setMenuConnStatus('warn', 'Conectando...');
    CSMultiplayer.connect({
      room: clean, playerId: state.playerId, playerName: name, host: false,
      onStatus: s => { setMenuStatus(s); if (window.CSUI) CSUI.setMenuConnStatus('warn', s); },
      onError: e => { setMenuStatus(e, true); if (window.CSUI) CSUI.setMenuConnStatus('error', 'Erro de conexão'); },
      onMessage: msg => {
        handleMultiplayerMessage(msg);
        if (document.getElementById('lobby-screen')?.classList.contains('open') && window.CSUI) {
          CSUI.updateLobby({
            roomCode: clean, roomName: state.roomName, maxPlayers: state.roomMaxPlayers,
            players: state.players, playerId: state.playerId, isHost: false, statusText: 'Conectado'
          });
        }
      },
      onConnected: () => openLobbyForRoom(clean, false, `Sala ${clean}`, 8)
    });
  }

  function startRoomsBrowser() {
    if (!roomsTbody || !roomsStatusEl) return;
    CSMultiplayer.discoverRooms?.({
      onStatus: (msg) => { roomsStatusEl.textContent = msg; },
      onUpdate: (list) => {
        if (!list || list.length === 0) {
          roomsTbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-secondary);">Nenhuma sala aberta no momento. Clique em Criar Sala ou entre com um código.</td></tr>';
          return;
        }
        roomsTbody.innerHTML = list.map(r => `
          <tr>
            <td style="font-family:var(--font-mono);color:var(--accent-amber);font-weight:700;">${escapeHtml(r.code)}</td>
            <td><strong>${escapeHtml(r.name || 'Sala ' + r.code)}</strong></td>
            <td>${escapeHtml(r.host || 'Operador')}</td>
            <td class="num">${r.players || 1}/${r.maxPlayers || 8}</td>
            <td class="num">${r.hasPassword ? 'Com Senha' : 'Aberta'}</td>
            <td class="num"><button type="button" class="btn btn-primary btn-sm" data-quick-join="${escapeHtml(r.code)}">Entrar</button></td>
          </tr>
        `).join('');
        roomsTbody.querySelectorAll('[data-quick-join]').forEach(btn => {
          btn.addEventListener('click', () => { CSAudio.init(); joinRoomByCode(btn.dataset.quickJoin); });
        });
      }
    });
  }

  // Botões de abrir/fechar Pop-up Criar Sala e Lista de Salas
  document.getElementById('btn-open-create-modal')?.addEventListener('click', () => window.CSUI?.openModal('create-room-modal'));
  document.getElementById('btn-close-create')?.addEventListener('click', () => window.CSUI?.closeModal('create-room-modal'));
  document.getElementById('btn-cancel-create')?.addEventListener('click', () => window.CSUI?.closeModal('create-room-modal'));

  document.getElementById('btn-open-server-browser')?.addEventListener('click', () => {
    window.CSUI?.openModal('server-browser-modal');
    startRoomsBrowser();
  });
  document.getElementById('btn-close-browser')?.addEventListener('click', () => {
    CSMultiplayer.stopDiscovery?.();
    window.CSUI?.closeModal('server-browser-modal');
  });
  document.getElementById('btn-browser-create')?.addEventListener('click', () => {
    CSMultiplayer.stopDiscovery?.();
    window.CSUI?.closeModal('server-browser-modal');
    window.CSUI?.openModal('create-room-modal');
  });
  document.getElementById('btn-refresh-rooms')?.addEventListener('click', () => startRoomsBrowser());

  // Gerar Sala (pop-up Criar Sala)
  btnCreate.addEventListener('click', () => {
    CSAudio.init();
    const code = generateRoomCode();
    const name = nameInput.value.trim() || 'Operador';
    const rName = document.getElementById('create-room-name')?.value.trim() || `Sala ${code}`;
    const rMax = Number(document.getElementById('create-room-max')?.value || 8);
    const rPass = document.getElementById('create-room-pass')?.value || '';

    window.CSUI?.closeModal('create-room-modal');
    setMenuStatus(`Gerando sala ${code}...`);
    if (window.CSUI) CSUI.setMenuConnStatus('warn', 'Conectando...');
    CSMultiplayer.connect({
      room: code, playerId: state.playerId, playerName: name, host: true,
      roomName: rName, maxPlayers: rMax, password: rPass,
      onStatus: s => { setMenuStatus(s); if (window.CSUI) CSUI.setMenuConnStatus('warn', s); },
      onError: e => { setMenuStatus(e, true); if (window.CSUI) CSUI.setMenuConnStatus('error', 'Erro de conexão'); },
      onMessage: msg => {
        handleMultiplayerMessage(msg);
        if (document.getElementById('lobby-screen')?.classList.contains('open') && window.CSUI) {
          CSUI.updateLobby({
            roomCode: code, roomName: state.roomName, maxPlayers: state.roomMaxPlayers,
            players: state.players, playerId: state.playerId, isHost: true, statusText: 'Conectado'
          });
        }
      },
      onConnected: () => openLobbyForRoom(code, true, rName, rMax)
    });
  });

  btnJoin.addEventListener('click', () => {
    CSAudio.init();
    joinRoomByCode(roomInput.value);
  });

  document.getElementById('btn-lobby-swap')?.addEventListener('click', () => {
    state.myTeam = state.myTeam === 'alpha' ? 'bravo' : 'alpha';
    if (state.players[state.playerId]) state.players[state.playerId].team = state.myTeam;
    if (window.CSUI) {
      CSUI.updateLobby({
        roomCode: state.roomCode, roomName: state.roomName, maxPlayers: state.roomMaxPlayers,
        players: state.players, playerId: state.playerId, isHost: state.isHost, statusText: 'Conectado'
      });
    }
  });

  document.getElementById('btn-lobby-start')?.addEventListener('click', () => {
    document.getElementById('lobby-screen')?.classList.remove('open');
    launchGame('multi', state.roomCode);
  });
  document.getElementById('btn-lobby-leave')?.addEventListener('click', () => {
    CSMultiplayer.disconnect();
    document.getElementById('lobby-screen')?.classList.remove('open');
    menuScreen.style.display = 'flex';
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(true);
    if (window.CSUI) CSUI.setMenuConnStatus('', 'Pronto');
  });
  document.getElementById('btn-lobby-copy')?.addEventListener('click', async () => {
    if (navigator.clipboard) await navigator.clipboard.writeText(state.roomCode);
    if (window.CSUI) CSUI.showToast(`Código ${state.roomCode} copiado.`);
  });
  document.getElementById('btn-lobby-share')?.addEventListener('click', () => btnShareRoom.click());

  btnSolo.addEventListener('click', () => { CSAudio.init(); launchGame('solo', 'SOLO'); });

  btnFire.addEventListener('pointerdown', e => { e.preventDefault(); startAutoFire(); });
  window.addEventListener('pointerup', stopAutoFire);
  window.addEventListener('pointercancel', stopAutoFire);

  btnReload.addEventListener('pointerdown', e => { e.preventDefault(); reloadWeapon(); });
  btnSwitch.addEventListener('pointerdown', e => { e.preventDefault(); state.activeSlot = state.activeSlot === 'primary' ? 'secondary' : 'primary'; equipActiveWeapon(); });
  btnScope.addEventListener('pointerdown', e => { e.preventDefault(); setScoped(!state.scoped); });

  btnOpenShop.addEventListener('click', () => { stopAutoFire(); renderShop(); shopModal.classList.add('open'); });
  const closeShop = () => { if (window.CSUI) CSUI.closeModal('shop-modal'); else shopModal.classList.remove('open'); };
  btnCloseShop.addEventListener('click', closeShop);
  document.getElementById('btn-close-shop-bottom')?.addEventListener('click', closeShop);

  btnExit.addEventListener('click', () => { stopAutoFire(); if (window.CSUI) CSUI.openModal('confirm-exit-modal'); else exitGame(); });
  document.getElementById('btn-cancel-exit')?.addEventListener('click', () => window.CSUI?.closeModal('confirm-exit-modal'));
  document.getElementById('btn-confirm-exit')?.addEventListener('click', exitGame);

  // Menu de Pausa
  const openPause = () => {
    if (!state.inGame) return;
    stopAutoFire();
    const pr = document.getElementById('pause-room-code');
    if (pr) pr.textContent = state.roomCode;
    const restartBtn = document.getElementById('btn-pause-restart');
    if (restartBtn) restartBtn.style.display = state.mode === 'solo' ? 'inline-flex' : 'none';
    const shareBtn = document.getElementById('btn-pause-share');
    if (shareBtn) shareBtn.style.display = state.mode === 'multi' ? 'inline-flex' : 'none';
    window.CSUI?.openModal('pause-modal');
  };
  document.getElementById('btn-hud-pause')?.addEventListener('click', openPause);
  document.getElementById('btn-pause-resume')?.addEventListener('click', () => window.CSUI?.closeModal('pause-modal'));
  document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
    window.CSUI?.closeModal('pause-modal');
    document.getElementById('btn-open-settings')?.click();
  });
  document.getElementById('btn-pause-scoreboard')?.addEventListener('click', () => {
    window.CSUI?.closeModal('pause-modal');
    renderScoreboardTable();
    sbModal.classList.add('open');
  });
  document.getElementById('btn-pause-share')?.addEventListener('click', () => btnShareRoom.click());
  document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
    window.CSUI?.closeModal('pause-modal');
    launchGame('solo', 'SOLO');
  });
  document.getElementById('btn-pause-exit')?.addEventListener('click', () => {
    window.CSUI?.closeModal('pause-modal');
    window.CSUI?.openModal('confirm-exit-modal');
  });

  document.getElementById('btn-results-menu')?.addEventListener('click', exitGame);
  document.getElementById('btn-results-continue')?.addEventListener('click', () => window.CSUI?.closeModal('results-modal'));

  btnScoreboard.addEventListener('click', () => { renderScoreboardTable(); sbModal.classList.add('open'); });
  btnCloseSb.addEventListener('click', () => { sbModal.classList.remove('open'); });

  // Atalhos de teclado (Desktop)
  window.addEventListener('keydown', (e) => {
    if (!state.inGame) return;
    if (e.code === 'Escape') {
      if (document.querySelector('.modal-backdrop.open')) window.CSUI?.closeAllModals();
      else openPause();
    } else if (e.code === 'KeyB') {
      if (shopModal.classList.contains('open')) shopModal.classList.remove('open');
      else { stopAutoFire(); renderShop(); shopModal.classList.add('open'); }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (sbModal.classList.contains('open')) sbModal.classList.remove('open');
      else { renderScoreboardTable(); sbModal.classList.add('open'); }
    } else if (e.code === 'KeyR') {
      reloadWeapon();
    } else if (e.code === 'KeyQ') {
      state.activeSlot = state.activeSlot === 'primary' ? 'secondary' : 'primary';
      equipActiveWeapon();
    }
  });

  btnShareRoom.addEventListener('click', async () => {
    if (state.mode === 'solo') return;
    const url = `${window.location.origin}${window.location.pathname}?room=${state.roomCode}`;
    if (navigator.share) { try { await navigator.share({ title: 'CS:AR 3D FPS', text: `Sala ${state.roomCode}`, url }); return; } catch (e) {} }
    if (navigator.clipboard) { await navigator.clipboard.writeText(url); showBanner(`LINK COPIADO (${state.roomCode})`, '#00e5ff', 1200); }
  });
})();
