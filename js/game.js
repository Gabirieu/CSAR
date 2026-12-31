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
    invitedRoomCode: null,
    invitedRoomInfo: null,
    invitedTeam: 'bravo',
    inviteTeamManual: false,
    ammo: {},
    scoped: false,
    reloading: false,
    lockedOut: false,
    isFiring: false,
    fireTimerId: null,
    firePointerId: null,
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
    const cleanCode = invitedRoom.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (roomInput) roomInput.value = cleanCode;
    // Entra no modo convite após inicializar handlers abaixo
    setTimeout(() => enterInviteMode(cleanCode), 0);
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
    const mkSpan = (txt, color, bold = false) => {
      const s = document.createElement('span');
      s.style.color = color;
      if (bold) s.style.fontWeight = '900';
      s.textContent = String(txt ?? '');
      return s;
    };
    item.append(
      mkSpan(killer, '#22d3ee'),
      mkSpan(`[${weaponShort}]`, '#f59e0b'),
      isHS ? mkSpan('HS', '#ef4444', true) : mkSpan('>', '#94a3b8'),
      mkSpan(victim, '#f87171')
    );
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
    syncHostRoomBroadcast();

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
    sbBody.replaceChildren(...rows.map(p => {
      const tr = document.createElement('tr');
      if (p.id === state.playerId) tr.className = 'me';
      const tdName = document.createElement('td');
      tdName.textContent = `${p.name || 'Operador'}${p.id === state.playerId ? ' (Você)' : ''}`;
      const tdKills = document.createElement('td');
      tdKills.textContent = String(p.kills || 0);
      const tdDeaths = document.createElement('td');
      tdDeaths.textContent = String(p.deaths || 0);
      tr.append(tdName, tdKills, tdDeaths);
      return tr;
    }));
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
    CSAudio.cancelReloadSound?.();
    CSAudio.warmWeaponSfx?.(w.sound);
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

  let bloomTimer = null;
  let lastVibrateAt = 0;
  let autoFireRafId = null;

  // Atualização ultraleve só da munição durante rajadas (evita rebuild do scoreboard e publish MQTT a cada tiro!)
  function updateAmmoHUD() {
    const w = currentWeaponCfg();
    const a = state.ammo[w.id];
    ammoMagEl.textContent = a.mag;
    ammoMagEl.style.color = a.mag === 0 ? '#ef4444' : '#ffffff';
    const amBar = document.getElementById('ammo-bar-fill');
    if (amBar) amBar.style.width = `${Math.max(0, Math.min(100, (a.mag / Math.max(1, w.magSize)) * 100))}%`;
  }

  function triggerShot() {
    if (!state.inGame || state.reloading || state.lockedOut) return;
    const now = performance.now();
    const w = currentWeaponCfg();
    // Tolerância de 4ms evita pular quadros no rAF (elimina o efeito de tiro picotado!)
    if (now - state.lastShotTime < w.fireRateMs - 4) return;

    const a = state.ammo[w.id];
    if (a.mag <= 0) {
      CSAudio.playDryFire();
      stopAutoFire();
      showBanner('RECARREGUE!', '#f59e0b', 750);
      return;
    }

    state.lastShotTime = now;
    a.mag--;
    updateAmmoHUD();

    CSAudio.playShot(w.sound);
    if (window.CSWeapon3D) window.CSWeapon3D.triggerFire();
    crosshairEl.classList.add('bloom');
    spawnShell();
    if (navigator.vibrate && (now - lastVibrateAt >= 180)) {
      lastVibrateAt = now;
      navigator.vibrate(w.sound === 'sniper' || w.sound === 'shotgun' ? 35 : 14);
    }
    clearTimeout(bloomTimer);
    bloomTimer = setTimeout(() => crosshairEl.classList.remove('bloom'), 70);

    if (state.targetLocked && (now - state.lastHitSentTime >= 160)) {
      state.lastHitSentTime = now;
      const isHS = state.headshotLocked;
      const dmg = isHS ? w.headshotDamage : w.damage;

      CSAudio.playHit(isHS);
      hitmarkerEl.classList.toggle('headshot', isHS);
      hitmarkerEl.classList.add('show');
      setTimeout(() => hitmarkerEl.classList.remove('show'), 180);

      if (state.mode === 'solo') {
        const res = CSCombat.applySoloTargetHit(state.lockedTargetId, dmg, isHS);
        if (res.eliminated) {
          state.kills++;
          state.money += 500;
          state.players[state.playerId].kills = state.kills;
          addKillFeed(state.playerName, 'ALVO', w.shortName, isHS);
          showBanner(isHS ? 'HEADSHOT! +$500' : 'ELIMINADO! +$500', '#22c55e', 900);
          updateHUD();
        } else {
          showBanner(`-${dmg} (${res.remainingHp} HP)`, isHS ? '#ef4444' : '#f59e0b', 450);
        }
      } else {
        CSMultiplayer.send({
          type: 'HIT',
          shooterId: state.playerId,
          shooterName: state.playerName,
          weapon: w.shortName,
          category: w.category,
          damage: dmg,
          headshot: isHS
        });
        showBanner(isHS ? 'HEADSHOT!' : `-${dmg}`, isHS ? '#ef4444' : '#22c55e', 550);
      }
    }
  }

  function autoFireLoop() {
    if (!state.isFiring) { autoFireRafId = null; return; }
    if (!state.inGame || state.reloading || state.lockedOut) { stopAutoFire(); return; }
    triggerShot();
    if (state.isFiring) autoFireRafId = requestAnimationFrame(autoFireLoop);
    else autoFireRafId = null;
  }

  function startAutoFire() {
    if (state.isFiring) return;
    state.isFiring = true;
    btnFire.classList.add('firing');
    triggerShot();
    const w = currentWeaponCfg();
    if (w.auto) {
      if (autoFireRafId) cancelAnimationFrame(autoFireRafId);
      autoFireRafId = requestAnimationFrame(autoFireLoop);
    }
  }

  function stopAutoFire() {
    state.isFiring = false;
    state.firePointerId = null;
    btnFire.classList.remove('firing');
    if (state.fireTimerId) { clearTimeout(state.fireTimerId); state.fireTimerId = null; }
    if (autoFireRafId) { cancelAnimationFrame(autoFireRafId); autoFireRafId = null; }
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
    CSAudio.playReload(w.sound, w.reloadMs);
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
  function syncHostRoomBroadcast() {
    if (state.mode !== 'multi' || !state.isHost || !window.CSMultiplayer?.setRoomState) return;
    const list = Object.entries(state.players).map(([id, p]) => ({
      id,
      name: p.name || 'Operador',
      team: p.team || 'alpha',
      isHost: Boolean(p.isHost || id === state.playerId),
      kills: p.kills || 0
    }));
    CSMultiplayer.setRoomState({
      count: Math.max(1, list.length),
      inGame: Boolean(state.inGame),
      playerList: list
    });
  }

  function selectInviteTeam(team, manual = false) {
    state.invitedTeam = team === 'alpha' ? 'alpha' : 'bravo';
    if (manual) state.inviteTeamManual = true;
    const cardA = document.getElementById('invite-pick-alpha');
    const cardB = document.getElementById('invite-pick-bravo');
    if (cardA) {
      const sel = state.invitedTeam === 'alpha';
      cardA.classList.toggle('selected', sel);
      cardA.setAttribute('aria-checked', String(sel));
    }
    if (cardB) {
      const sel = state.invitedTeam === 'bravo';
      cardB.classList.toggle('selected', sel);
      cardB.setAttribute('aria-checked', String(sel));
    }
  }

  document.getElementById('invite-pick-alpha')?.addEventListener('click', () => { CSAudio.playUiSelect?.(); selectInviteTeam('alpha', true); });
  document.getElementById('invite-pick-bravo')?.addEventListener('click', () => { CSAudio.playUiSelect?.(); selectInviteTeam('bravo', true); });

  function renderInvitePanel(info, statusMsg) {
    const nameEl = document.getElementById('invite-room-name');
    const codeEl = document.getElementById('invite-room-code');
    const statusEl = document.getElementById('invite-room-status');
    const alphaCnt = document.getElementById('invite-alpha-cnt');
    const bravoCnt = document.getElementById('invite-bravo-cnt');
    const alphaList = document.getElementById('invite-alpha-list');
    const bravoList = document.getElementById('invite-bravo-list');

    if (codeEl) codeEl.textContent = state.invitedRoomCode || '----';
    const slotsPerTeam = Math.max(2, Math.ceil((info?.maxPlayers || 8) / 2));

    const fillTeamList = (ul, arr, emptyTxt) => {
      if (!ul) return;
      if (!arr.length) {
        const li = document.createElement('li');
        li.className = 'invite-player-empty';
        li.textContent = emptyTxt;
        ul.replaceChildren(li);
        return;
      }
      ul.replaceChildren(...arr.map((p) => {
        const li = document.createElement('li');
        li.className = 'invite-player-chip';
        li.appendChild(document.createTextNode(p.name || 'Operador'));
        if (p.isHost) {
          const b = document.createElement('span');
          b.className = 'invite-badge-host';
          b.textContent = 'Host';
          li.appendChild(b);
        }
        return li;
      }));
    };

    if (!info) {
      if (nameEl) nameEl.textContent = `Sala ${state.invitedRoomCode || ''}`;
      if (statusEl) {
        statusEl.textContent = statusMsg || 'Conectando...';
        statusEl.className = 'invite-pill' + (/encerrada|sem resposta|erro/i.test(statusMsg || '') ? ' offline' : '');
      }
      if (alphaCnt) alphaCnt.textContent = `0/${slotsPerTeam}`;
      if (bravoCnt) bravoCnt.textContent = `0/${slotsPerTeam}`;
      fillTeamList(alphaList, [], 'Aguardando...');
      fillTeamList(bravoList, [], 'Clique para escolher');
      return;
    }

    if (nameEl) nameEl.textContent = info.name || `Sala ${info.code}`;
    if (statusEl) {
      statusEl.textContent = info.inGame ? 'Em partida' : 'Aguardando';
      statusEl.className = 'invite-pill' + (info.inGame ? ' in-game' : '');
    }

    const players = Array.isArray(info.playerList) && info.playerList.length > 0
      ? info.playerList
      : [{ name: info.host || 'Anfitrião', team: 'alpha', isHost: true }];
    const alpha = players.filter((p) => p.team !== 'bravo');
    const bravo = players.filter((p) => p.team === 'bravo');

    if (alphaCnt) alphaCnt.textContent = `${alpha.length}/${slotsPerTeam}`;
    if (bravoCnt) bravoCnt.textContent = `${bravo.length}/${slotsPerTeam}`;
    fillTeamList(alphaList, alpha, 'Livre');
    fillTeamList(bravoList, bravo, 'Livre');

    // Auto-balanceamento inicial: pré-seleciona o time com menos jogadores até o usuário clicar manualmente
    if (!state.inviteTeamManual) {
      selectInviteTeam(alpha.length <= bravo.length ? 'alpha' : 'bravo', false);
    }
  }

  function enterInviteMode(code, initialInfo = null) {
    if (!code) return;
    state.invitedRoomCode = code;
    state.invitedRoomInfo = initialInfo;
    state.inviteTeamManual = false;
    selectInviteTeam('bravo', false);

    const btnPrimary = document.getElementById('btn-open-create-modal');
    const btnSecondary = document.getElementById('btn-open-server-browser');
    if (btnPrimary) {
      const sp = btnPrimary.querySelector('span');
      if (sp) sp.textContent = 'Entrar na Sala';
    }
    if (btnSecondary) {
      const sp = btnSecondary.querySelector('span');
      if (sp) sp.textContent = 'Sair da Sala';
      btnSecondary.classList.add('danger-outline');
    }
    const charCanvas = document.getElementById('menu-character-canvas');
    const invitePanel = document.getElementById('invite-room-panel');
    if (charCanvas) charCanvas.hidden = true;
    if (invitePanel) invitePanel.hidden = false;
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(false);
    setMenuStatus('');
    renderInvitePanel(initialInfo, initialInfo ? (initialInfo.inGame ? 'Em partida' : 'Aguardando') : `Conectando...`);
    CSMultiplayer.watchRoom?.(code, {
      onStatus: (msg) => renderInvitePanel(state.invitedRoomInfo, msg),
      onUpdate: (info) => {
        state.invitedRoomInfo = info;
        renderInvitePanel(info, info ? (info.inGame ? 'Em partida' : 'Aguardando') : 'Encerrada');
      }
    });
  }

  function exitInviteMode() {
    state.invitedRoomCode = null;
    state.invitedRoomInfo = null;
    CSMultiplayer.stopDiscovery?.();
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('room');
      window.history.replaceState({}, '', u.toString());
    } catch {}
    const btnPrimary = document.getElementById('btn-open-create-modal');
    const btnSecondary = document.getElementById('btn-open-server-browser');
    if (btnPrimary) {
      const sp = btnPrimary.querySelector('span');
      if (sp) sp.textContent = 'Criar Sala';
    }
    if (btnSecondary) {
      const sp = btnSecondary.querySelector('span');
      if (sp) sp.textContent = 'Lista de Salas';
      btnSecondary.classList.remove('danger-outline');
    }
    const charCanvas = document.getElementById('menu-character-canvas');
    const invitePanel = document.getElementById('invite-room-panel');
    if (invitePanel) invitePanel.hidden = true;
    if (charCanvas) charCanvas.hidden = false;
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(true);
    setMenuStatus('');
  }

  function handleMultiplayerMessage(msg) {
    const now = Date.now();
    if (msg.type === 'JOIN' || msg.type === 'PING') {
      if (!state.players[msg.id]) {
        state.players[msg.id] = { name: msg.name, kills: 0, deaths: 0, team: msg.team || 'bravo', isHost: Boolean(msg.isHost), lastSeen: now };
        if (msg.id !== state.playerId) {
          showBanner(`${msg.name} ENTROU!`, '#00e5ff', 1200);
          CSMultiplayer.send({
            type: 'SYNC',
            id: state.playerId,
            name: state.playerName,
            team: state.myTeam,
            isHost: state.isHost,
            kills: state.kills,
            deaths: state.deaths,
            inGame: state.inGame,
            roomName: state.roomName,
            maxPlayers: state.roomMaxPlayers
          });
        }
      } else { state.players[msg.id].name = msg.name; state.players[msg.id].lastSeen = now; }
      updateHUD();
    } else if (msg.type === 'SYNC') {
      state.players[msg.id] = {
        name: msg.name,
        kills: msg.kills || 0,
        deaths: msg.deaths || 0,
        team: msg.team || (msg.isHost ? 'alpha' : 'bravo'),
        isHost: Boolean(msg.isHost),
        lastSeen: now
      };
      if (msg.roomName) state.roomName = msg.roomName;
      if (msg.maxPlayers) state.roomMaxPlayers = Number(msg.maxPlayers) || state.roomMaxPlayers;
      // Se o anfitrião já está em partida e este convidado ainda está no lobby, entra direto na partida!
      if (msg.inGame && !state.inGame && state.mode === 'multi' && document.getElementById('lobby-screen')?.classList.contains('open')) {
        document.getElementById('lobby-screen')?.classList.remove('open');
        launchGame('multi', state.roomCode, { preservePlayers: true });
        return;
      }
      updateHUD();
    } else if (msg.type === 'START_MATCH') {
      if (msg.roomName) state.roomName = msg.roomName;
      if (!state.inGame && state.mode === 'multi') {
        document.getElementById('lobby-screen')?.classList.remove('open');
        launchGame('multi', state.roomCode, { preservePlayers: true });
      }
    } else if (msg.type === 'LEAVE') {
      delete state.players[msg.id];
      updateHUD();
    } else if (msg.type === 'HIT') {
      if (msg.shooterId === state.playerId || state.lockedOut) return;
      CSCombat.applyLocalDamage(state, {
        damage: msg.damage,
        category: msg.category || 'rifle',
        shooterId: msg.shooterId,
        shooterName: msg.shooterName,
        weaponShort: msg.weapon,
        isHeadshot: Boolean(msg.headshot)
      }, {
        onDamaged: () => {
          CSAudio.playDamage();
          if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
          damageVig.style.opacity = '1';
          setTimeout(() => { damageVig.style.opacity = '0'; }, 220);
          updateHUD();
        },
        onEliminated: ({ elimId, shooterId, shooterName, weaponShort, isHeadshot }) => {
          stopAutoFire();
          setScoped(false);
          CSAudio.playDefeat();
          CSMultiplayer.send({
            type: 'ELIMINATED',
            elimId,
            shooterId,
            shooterName,
            victimId: state.playerId,
            victimName: state.playerName,
            weapon: weaponShort,
            headshot: isHeadshot
          });
          updateHUD();
        },
        onRespawn: () => {
          CSAudio.playRoundStart();
          updateHUD();
        }
      });
    } else if (msg.type === 'ELIMINATED') {
      // Anti-duplicacao: ignora eventos ja contabilizados (inclusive eco local)
      if (!CSCombat.claimElimination(msg.elimId)) return;
      if (state.players[msg.shooterId]) state.players[msg.shooterId].kills = (state.players[msg.shooterId].kills || 0) + 1;
      if (state.players[msg.victimId] && msg.victimId !== state.playerId) {
        state.players[msg.victimId].deaths = (state.players[msg.victimId].deaths || 0) + 1;
      }
      if (msg.shooterId === state.playerId) {
        state.kills = state.players[state.playerId].kills;
        state.money += 500;
        showBanner(msg.headshot ? 'HEADSHOT! +$500' : '+1 KILL (+$500)', '#22c55e', 1100);
      }
      addKillFeed(msg.shooterName, msg.victimName, msg.weapon, msg.headshot);
      updateHUD();
    }
  }

  function resizeCanvas() { fxCanvas.width = window.innerWidth; fxCanvas.height = window.innerHeight; }

  // ================= FLOW =================
  function launchGame(mode, code, opts = {}) {
    state.mode = mode; state.roomCode = code;
    state.playerName = nameInput.value.trim() || 'Operador';
    state.money = 16000; state.hp = 100; state.armor = 100; state.kills = 0; state.deaths = 0;
    state.lockedOut = false; state.invulnUntil = 0;
    state.inGame = true;
    if (!opts.preservePlayers || mode !== 'multi') {
      state.players = { [state.playerId]: { name: state.playerName, kills: 0, deaths: 0, team: state.myTeam, isHost: state.isHost, lastSeen: Date.now() } };
    } else {
      state.players[state.playerId] = { name: state.playerName, kills: 0, deaths: 0, team: state.myTeam, isHost: state.isHost, lastSeen: Date.now() };
    }
    if (mode === 'multi') {
      syncHostRoomBroadcast();
      CSMultiplayer.send({
        type: 'SYNC',
        id: state.playerId,
        name: state.playerName,
        team: state.myTeam,
        isHost: state.isHost,
        kills: 0,
        deaths: 0,
        inGame: true,
        roomName: state.roomName,
        maxPlayers: state.roomMaxPlayers
      });
    }
    CSCombat.resetMatchState();

    document.getElementById('pwa-install-banner')?.classList.remove('visible');
    document.getElementById('lgpd-banner')?.classList.remove('visible');
    CSAudio.stopMenuMusic();
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(false);
    window.CSWeapon3D?.setGameActive?.(true);
    menuScreen.style.display = 'none';
    gameScreen.style.display = 'block';
    hudRoomCode.textContent = code;
    killFeedEl.replaceChildren();

    startMatchTimer();
    CSAudio.playRoundStart();
    requestLandscapeFullscreen();
    CSVision.start({ state, videoEl, simBgEl, fxCanvas, fxCtx, radarCanvas, radarCtx, aiPill, aiPillText, crosshairEl });
    equipActiveWeapon();
    if (window.CSWeapon3D && !window.CSWeapon3D.isMobile && window.CSWeapon3D.preloadWeapons) {
      window.CSWeapon3D.preloadWeapons(['usps-mk1', 'm4-nova', 'ak-delta', 'awp-orion1']);
    }
  }

  function exitGame() {
    state.inGame = false; stopAutoFire(); setScoped(false); clearInterval(state.matchTimerId);
    window.CSWeapon3D?.setGameActive?.(false);
    CSAudio.cancelReloadSound?.();
    CSVision.stop();
    CSCombat.resetMatchState();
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

  function openLobbyForRoom(code, isHost, roomName = '', maxPlayers = 8, team = '') {
    state.mode = 'multi';
    state.roomCode = code;
    state.isHost = Boolean(isHost);
    state.roomName = roomName || `Sala ${code}`;
    state.roomMaxPlayers = Number(maxPlayers) || 8;
    state.myTeam = (team === 'alpha' || team === 'bravo') ? team : (isHost ? 'alpha' : 'bravo');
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

  function joinRoomByCode(code, chosenTeam = '') {
    const clean = String(code || '').trim().toUpperCase();
    if (clean.length < 3) { setMenuStatus('Digite o código da sala!', true); return; }
    const name = nameInput.value.trim() || 'Operador';
    const team = (chosenTeam === 'alpha' || chosenTeam === 'bravo') ? chosenTeam : (state.invitedTeam || 'bravo');
    setMenuStatus(`Entrando na sala ${clean}...`);
    if (window.CSUI) CSUI.setMenuConnStatus('warn', 'Conectando...');
    CSMultiplayer.connect({
      room: clean, playerId: state.playerId, playerName: name, host: false, team,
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
      onConnected: () => {
        const info = state.invitedRoomCode === clean ? state.invitedRoomInfo : null;
        if (info?.name) state.roomName = info.name;
        if (info?.maxPlayers) state.roomMaxPlayers = Number(info.maxPlayers) || 8;
        if (info?.inGame) {
          state.mode = 'multi';
          state.roomCode = clean;
          state.isHost = false;
          state.myTeam = team;
          if (window.CSUI) CSUI.closeAllModals();
          launchGame('multi', clean, { preservePlayers: true });
        } else {
          openLobbyForRoom(clean, false, info?.name || `Sala ${clean}`, info?.maxPlayers || 8, team);
        }
      }
    });
  }

  function startRoomsBrowser() {
    if (!roomsTbody || !roomsStatusEl) return;
    CSMultiplayer.discoverRooms?.({
      onStatus: (msg) => { roomsStatusEl.textContent = msg; },
      onUpdate: (list) => {
        if (!list || list.length === 0) {
          const tr = document.createElement('tr');
          const td = document.createElement('td');
          td.colSpan = 6;
          td.style.cssText = 'text-align:center;padding:24px;color:var(--text-secondary);';
          td.textContent = 'Nenhuma sala aberta no momento. Clique em Criar Sala ou entre com um código.';
          tr.appendChild(td);
          roomsTbody.replaceChildren(tr);
          return;
        }
        roomsTbody.replaceChildren(...list.map(r => {
          const tr = document.createElement('tr');
          const tdCode = document.createElement('td');
          tdCode.style.cssText = 'font-family:var(--font-mono);color:var(--accent-amber);font-weight:700;';
          tdCode.textContent = r.code;
          const tdName = document.createElement('td');
          const strong = document.createElement('strong');
          strong.textContent = r.name || ('Sala ' + r.code);
          tdName.appendChild(strong);
          const tdHost = document.createElement('td');
          tdHost.textContent = r.host || 'Operador';
          const tdCnt = document.createElement('td');
          tdCnt.className = 'num';
          tdCnt.textContent = `${r.players || 1}/${r.maxPlayers || 8}`;
          const tdAccess = document.createElement('td');
          tdAccess.className = 'num';
          tdAccess.textContent = r.hasPassword ? 'Com Senha' : (r.inGame ? 'Em partida' : 'Aberta');
          const tdAct = document.createElement('td');
          tdAct.className = 'num';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-primary btn-sm';
          btn.textContent = 'Entrar';
          btn.addEventListener('click', () => {
            CSAudio.init();
            CSMultiplayer.stopDiscovery?.();
            window.CSUI?.closeModal('server-browser-modal');
            enterInviteMode(r.code, r);
          });
          tdAct.appendChild(btn);
          tr.append(tdCode, tdName, tdHost, tdCnt, tdAccess, tdAct);
          return tr;
        }));
      }
    });
  }

  // Botões de abrir/fechar Pop-up Criar Sala e Lista de Salas (ou Entrar/Sair em modo convite ?room=XXXX)
  document.getElementById('btn-open-create-modal')?.addEventListener('click', () => {
    if (state.invitedRoomCode) {
      CSAudio.init();
      joinRoomByCode(state.invitedRoomCode, state.invitedTeam);
      return;
    }
    window.CSUI?.openModal('create-room-modal');
  });
  document.getElementById('btn-close-create')?.addEventListener('click', () => window.CSUI?.closeModal('create-room-modal'));
  document.getElementById('btn-cancel-create')?.addEventListener('click', () => window.CSUI?.closeModal('create-room-modal'));

  document.getElementById('btn-open-server-browser')?.addEventListener('click', () => {
    if (state.invitedRoomCode) {
      exitInviteMode();
      return;
    }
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
    if (state.mode === 'multi' && state.isHost) {
      CSMultiplayer.send({ type: 'START_MATCH', roomCode: state.roomCode, roomName: state.roomName, maxPlayers: state.roomMaxPlayers });
    }
    launchGame('multi', state.roomCode, { preservePlayers: true });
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

  btnFire.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (state.firePointerId !== null) return;
    state.firePointerId = e.pointerId;
    startAutoFire();
  });
  const releaseFirePointer = e => { if (e.pointerId === state.firePointerId) stopAutoFire(); };
  window.addEventListener('pointerup', releaseFirePointer);
  window.addEventListener('pointercancel', releaseFirePointer);
  window.addEventListener('blur', stopAutoFire);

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
