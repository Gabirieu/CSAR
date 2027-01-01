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

  async function requestLandscapeFullscreen(showIosHint = false) {
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const isStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator.standalone === true;
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      else if (isIos) {
        // iOS Safari em aba não expõe requestFullscreen(): recolhe a barra superior no modo paisagem
        window.scrollTo(0, 1);
        if (showIosHint && !isStandalone && window.CSUI?.showToast) {
          window.CSUI.showToast('No iPhone: toque em Compartilhar -> Adicionar à Tela de Início para Tela Cheia nativa.', 4200);
        }
      }
    } catch (e) {}
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) {}
    checkOrientation();
  }

  window.addEventListener('resize', () => { resizeCanvas(); checkOrientation(); });
  window.addEventListener('orientationchange', () => { setTimeout(() => { window.scrollTo(0, 1); resizeCanvas(); checkOrientation(); }, 120); });
  document.getElementById('btn-rotate-fullscreen')?.addEventListener('click', () => { requestLandscapeFullscreen(true); });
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

  let scopeTransitionTimer = null;

  function buildScopeSvg(weaponId) {
    const NS = 'http://www.w3.org/2000/svg';
    const el = (tag, attrs = {}) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      return n;
    };
    const svg = el('svg', { class: 'scope-reticle-svg', viewBox: '0 0 400 400', 'aria-hidden': 'true' });
    const line = (x1, y1, x2, y2, stroke = '#05070a', w = 1.6, op = 0.95) =>
      svg.appendChild(el('line', { x1, y1, x2, y2, stroke, 'stroke-width': w, 'stroke-opacity': op, 'stroke-linecap': 'round' }));
    const circle = (cx, cy, r, stroke, w = 1.4, fill = 'none', op = 0.95) =>
      svg.appendChild(el('circle', { cx, cy, r, stroke, 'stroke-width': w, fill, 'stroke-opacity': op }));
    const path = (d, stroke, w = 2, fill = 'none', op = 0.95) =>
      svg.appendChild(el('path', { d, stroke, 'stroke-width': w, fill, 'stroke-opacity': op, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

    // Anel ótico interno sutil
    circle(200, 200, 194, '#000000', 8, 'none', 0.92);

    if (weaponId === 'awp-orion1') {
      // L96 — Mil-Dot Tático Clássico (postes grossos + mil-dots + ponto verde iluminado)
      line(0, 200, 118, 200, '#000', 5.5); line(282, 200, 400, 200, '#000', 5.5);
      line(200, 0, 200, 118, '#000', 5.5); line(200, 282, 200, 400, '#000', 5.5);
      line(118, 200, 282, 200, '#0a0f14', 1.3);
      line(200, 118, 200, 282, '#0a0f14', 1.3);
      for (const d of [24, 48, 72]) {
        circle(200 - d, 200, 2.3, 'none', 0, '#0a0f14', 1);
        circle(200 + d, 200, 2.3, 'none', 0, '#0a0f14', 1);
        circle(200, 200 - d, 2.3, 'none', 0, '#0a0f14', 1);
        circle(200, 200 + d, 2.3, 'none', 0, '#0a0f14', 1);
      }
      circle(200, 200, 3.2, '#22c55e', 1.2, '#22c55e', 0.98);
      return { svg, tag: 'L96 · MIL-DOT 8X' };
    }

    if (weaponId === 'intervention-orion2') {
      // Enfield 303 — German-4 Duplex Clássico + arco telêmetro inferior âmbar
      line(0, 200, 128, 200, '#000', 6.5); line(272, 200, 400, 200, '#000', 6.5);
      line(200, 272, 200, 400, '#000', 6.5);
      line(128, 200, 272, 200, '#0b0f14', 1.2);
      line(200, 110, 200, 272, '#0b0f14', 1.2);
      path('M 145 258 Q 200 282 255 258', '#f59e0b', 1.5, 'none', 0.78);
      for (const x of [160, 180, 220, 240]) line(x, 195, x, 205, '#0b0f14', 1.2);
      circle(200, 200, 2.6, '#f59e0b', 1, '#f59e0b', 0.98);
      return { svg, tag: 'ENFIELD 303 · DUPLEX 6X' };
    }

    if (weaponId === 'orion-impacto') {
      // GM6 .50 — Árvore Balística Anti-Material (BDC Christmas Tree + chevron vermelho)
      line(0, 200, 96, 200, '#000', 6); line(304, 200, 400, 200, '#000', 6);
      line(200, 315, 200, 400, '#000', 6);
      line(96, 200, 184, 200, '#090d12', 1.4); line(216, 200, 304, 200, '#090d12', 1.4);
      line(200, 118, 200, 186, '#090d12', 1.3); line(200, 214, 200, 315, '#090d12', 1.5);
      const tree = [[224, 18], [244, 30], [264, 42], [284, 54], [304, 66]];
      for (const [y, half] of tree) {
        line(200 - half, y, 200 + half, y, '#090d12', 1.3);
        for (let x = 14; x < half; x += 14) {
          circle(200 - x, y, 1.5, 'none', 0, '#ef4444', 0.85);
          circle(200 + x, y, 1.5, 'none', 0, '#ef4444', 0.85);
        }
      }
      for (const d of [28, 56, 84]) {
        line(200 - d, 194, 200 - d, 206, '#090d12', 1.4);
        line(200 + d, 194, 200 + d, 206, '#090d12', 1.4);
      }
      path('M 192 208 L 200 198 L 208 208', '#ef4444', 2.4);
      circle(200, 200, 2.2, '#ef4444', 1, '#ef4444', 1);
      return { svg, tag: 'GM6 .50 · BDC TREE 12X' };
    }

    if (weaponId === 'orion-scout') {
      // Springfield 30 — Scout Chevron Ciano (campo superior livre + chevron luminoso)
      line(0, 200, 112, 200, '#000', 4.5); line(288, 200, 400, 200, '#000', 4.5);
      line(200, 286, 200, 400, '#000', 4.5);
      line(112, 200, 178, 200, '#0b1220', 1.5); line(222, 200, 288, 200, '#0b1220', 1.5);
      line(200, 218, 200, 286, '#0b1220', 1.5);
      circle(200, 200, 44, '#38bdf8', 1.2, 'none', 0.45);
      path('M 188 212 L 200 199 L 212 212', '#38bdf8', 2.6);
      for (const y of [232, 250, 268]) line(190, y, 210, y, '#38bdf8', 1.4, 0.85);
      return { svg, tag: 'SPRINGFIELD 30 · SCOUT 4X' };
    }

    if (weaponId === 'orion-precision') {
      // R700 — Horus Match-Grade (grade cirúrgica sub-MOA + anel tático âmbar/laranja)
      line(0, 200, 92, 200, '#000', 5); line(308, 200, 400, 200, '#000', 5);
      line(200, 0, 200, 92, '#000', 5); line(200, 308, 200, 400, '#000', 5);
      line(92, 200, 190, 200, '#090d12', 1.2); line(210, 200, 308, 200, '#090d12', 1.2);
      line(200, 92, 200, 190, '#090d12', 1.2); line(200, 210, 200, 308, '#090d12', 1.2);
      circle(200, 200, 28, '#f97316', 1.4, 'none', 0.72);
      for (let d = 16; d <= 96; d += 16) {
        const len = d % 32 === 0 ? 6 : 3.2;
        line(200 - d, 200 - len, 200 - d, 200 + len, '#090d12', 1.2);
        line(200 + d, 200 - len, 200 + d, 200 + len, '#090d12', 1.2);
        line(200 - len, 200 - d, 200 + len, 200 - d, '#090d12', 1.2);
        line(200 - len, 200 + d, 200 + len, 200 + d, '#090d12', 1.2);
      }
      circle(200, 200, 2.5, '#f97316', 1.2, '#f97316', 1);
      return { svg, tag: 'R700 · MATCH HORUS 10X' };
    }

    // Crossbow (besta-arc) — Mira Balística de Arco com 4 pinos de queda (20m..80m)
    circle(200, 200, 86, '#10b981', 2.2, 'none', 0.75);
    line(0, 200, 114, 200, '#000', 4.5); line(286, 200, 400, 200, '#000', 4.5);
    line(200, 200, 200, 324, '#0a0f14', 1.5);
    const pins = [
      { y: 200, w: 32, c: '#10b981', r: 3.6 },
      { y: 228, w: 26, c: '#34d399', r: 2.6 },
      { y: 256, w: 20, c: '#f59e0b', r: 2.4 },
      { y: 284, w: 14, c: '#ef4444', r: 2.4 }
    ];
    for (const p of pins) {
      line(200 - p.w, p.y, 200 + p.w, p.y, '#090d12', 1.6);
      circle(200, p.y, p.r, p.c, 1.2, p.c, 0.98);
    }
    return { svg, tag: 'CROSSBOW · 4-PIN BALLISTIC' };
  }

  function renderScopeOverlay(weaponId) {
    const lens = document.createElement('div');
    lens.className = 'scope-lens';
    const { svg, tag } = buildScopeSvg(weaponId);
    const lbl = document.createElement('span');
    lbl.className = 'scope-label';
    lbl.textContent = tag;
    lens.append(svg, lbl);
    scopeOverlay.replaceChildren(lens);
  }

  function setScoped(on) {
    clearTimeout(scopeTransitionTimer);
    scopeTransitionTimer = null;

    const w = currentWeaponCfg();
    const wantScope = Boolean(on && w.scope);

    if (!wantScope) {
      const wasScoped = state.scoped;
      state.scoped = false;
      scopeOverlay.classList.remove('is-open');
      scopeOverlay.style.display = 'none';
      videoEl.classList.remove('scoped');
      simBgEl.classList.remove('scoped');
      btnScope.classList.remove('active');
      if (crosshairEl) crosshairEl.style.visibility = '';
      if (window.CSWeapon3D) {
        window.CSWeapon3D.setVisible(true);
        if (wasScoped) window.CSWeapon3D.playAction?.('idle', true);
      }
      return;
    }

    if (state.scoped) return;
    state.scoped = true;
    btnScope.classList.add('active');
    renderScopeOverlay(w.id);

    // Inicia leve gesto de guardar/aproximar a luneta (< 1s -> 130ms) e abre o visor preto 100% opaco
    if (window.CSWeapon3D) {
      window.CSWeapon3D.playAction?.('holster', false, null, { targetMs: 260 });
    }
    scopeTransitionTimer = setTimeout(() => {
      scopeTransitionTimer = null;
      if (!state.scoped) return;
      if (window.CSWeapon3D) window.CSWeapon3D.setVisible(false);
      if (crosshairEl) crosshairEl.style.visibility = 'hidden';
      videoEl.classList.add('scoped');
      simBgEl.classList.add('scoped');
      scopeOverlay.style.display = 'flex';
      scopeOverlay.classList.add('is-open');
    }, 130);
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
  let reloadAlertTimer = null;
  let autoReloadTimer = null;
  let reloadFinishTimer = null;
  const combatPopupsEl = document.getElementById('combat-popups');
  const reloadAlertEl = document.getElementById('reload-alert');

  function spawnDamagePopup(text, variant = 'body') {
    if (!combatPopupsEl) return;
    const el = document.createElement('div');
    el.className = `dmg-pop ${variant}`;
    const side = Math.random() < 0.5 ? -1 : 1;
    const dx = side * (22 + Math.round(Math.random() * 24));
    const dy = -12 - Math.round(Math.random() * 18);
    el.style.setProperty('--dx', `${dx}px`);
    el.style.setProperty('--dy', `${dy}px`);
    el.textContent = String(text);
    combatPopupsEl.appendChild(el);
    while (combatPopupsEl.children.length > 8) combatPopupsEl.firstChild.remove();
    setTimeout(() => el.remove(), 800);
  }

  function lowAmmoThreshold(w) {
    return w.magSize > 20 ? 5 : Math.min(3, Math.max(1, w.magSize - 1));
  }

  function showReloadAlert(show = true, text = 'RECARREGUE!') {
    if (!reloadAlertEl) return;
    clearTimeout(reloadAlertTimer);
    if (!show) { reloadAlertEl.hidden = true; return; }
    reloadAlertEl.textContent = text;
    reloadAlertEl.hidden = false;
    reloadAlertTimer = setTimeout(() => { reloadAlertEl.hidden = true; }, 1600);
  }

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
      reloadWeapon(true);
      return;
    }

    state.lastShotTime = now;
    a.mag--;
    updateAmmoHUD();

    // Aviso de munição baixa: <= 5 tiros para armas com +20 no pente, <= 3 para demais
    const lowLim = lowAmmoThreshold(w);
    if (a.mag > 0 && a.mag <= lowLim) {
      showReloadAlert(true, `MUNIÇÃO BAIXA (${a.mag})`);
    } else if (a.mag === 0) {
      stopAutoFire();
      clearTimeout(autoReloadTimer);
      autoReloadTimer = setTimeout(() => {
        autoReloadTimer = null;
        if (state.inGame && !state.reloading && !state.lockedOut) {
          const cur = currentWeaponCfg();
          if (cur.id === w.id && (state.ammo[cur.id]?.mag || 0) === 0) {
            reloadWeapon(true);
          }
        }
      }, 170);
    }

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

    // No Modo Solo, prioriza Raycast 3D real nos inimigos (monster.glb) na cena
    if (state.mode === 'solo' && window.CSWeapon3D?.raycastSoloShot) {
      const hit3d = window.CSWeapon3D.raycastSoloShot(w.damage, w.headshotDamage);
      if (hit3d.hit) {
        state.lastHitSentTime = now;
        const isHS = hit3d.isHeadshot;
        CSAudio.playHit(isHS);
        hitmarkerEl.classList.toggle('headshot', isHS);
        hitmarkerEl.classList.add('show');
        setTimeout(() => hitmarkerEl.classList.remove('show'), 180);
        const variant = isHS ? 'headshot' : (hit3d.remainingHp > 50 ? 'shield' : 'body');
        spawnDamagePopup(isHS ? `${hit3d.damage}!` : `${hit3d.damage}`, variant);
        if (hit3d.eliminated) {
          state.kills++;
          state.money += isHS ? 650 : 500;
          state.players[state.playerId].kills = state.kills;
          addKillFeed(state.playerName, 'MONSTRO', w.shortName, isHS);
          spawnDamagePopup(isHS ? 'HEADSHOT +$650' : 'ELIMINADO +$500', 'elim');
          updateHUD();
        }
        return;
      }
    }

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
        const variant = isHS ? 'headshot' : (res.remainingHp > 50 ? 'shield' : 'body');
        spawnDamagePopup(isHS ? `${dmg}!` : `${dmg}`, variant);
        if (res.eliminated) {
          state.kills++;
          state.money += 500;
          state.players[state.playerId].kills = state.kills;
          addKillFeed(state.playerName, 'ALVO', w.shortName, isHS);
          spawnDamagePopup(isHS ? 'HEADSHOT +$500' : 'ELIMINADO +$500', 'elim');
          updateHUD();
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
        const variant = isHS ? 'headshot' : (dmg >= 45 ? 'shield' : 'body');
        spawnDamagePopup(isHS ? `${dmg}!` : `${dmg}`, variant);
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

  function reloadWeapon(forceEmpty = false) {
    if (state.reloading || state.lockedOut) return;
    clearTimeout(autoReloadTimer);
    autoReloadTimer = null;
    const w = currentWeaponCfg();
    const a = state.ammo[w.id];
    if (a.mag >= w.magSize) return;
    if (a.reserve <= 0) a.reserve = w.maxReserve;

    const isEmpty = Boolean(forceEmpty || a.mag === 0);
    const hasEmptyClip = Boolean(w.subclips?.reloadEmpty);
    // Recarga vazia (com ferrolho/slide) é mais longa que a recarga tática espontânea
    const reloadDur = (isEmpty && hasEmptyClip) ? Math.round(w.reloadMs * 1.25) : w.reloadMs;

    stopAutoFire();
    setScoped(false);
    showReloadAlert(false);
    state.reloading = true;
    CSAudio.playReload(w.sound, reloadDur);
    if (window.CSWeapon3D) window.CSWeapon3D.triggerReload(reloadDur, isEmpty);

    reloadProg.style.display = 'block';
    reloadFill.style.transition = 'none';
    reloadFill.style.width = '0%';
    void reloadFill.offsetWidth;
    reloadFill.style.transition = `width ${reloadDur}ms linear`;
    reloadFill.style.width = '100%';

    clearTimeout(reloadFinishTimer);
    reloadFinishTimer = setTimeout(() => {
      reloadFinishTimer = null;
      if (!state.inGame) return;
      const taken = Math.min(w.magSize - a.mag, a.reserve);
      a.mag += taken;
      a.reserve -= taken;
      if (a.reserve === 0) a.reserve = w.maxReserve;
      state.reloading = false;
      reloadProg.style.display = 'none';
      updateHUD();
    }, reloadDur);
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

  function renderInviteLobby(info, statusMsg) {
    const code = state.invitedRoomCode;
    if (!code) return;
    const players = {};
    const list = (info && Array.isArray(info.playerList) && info.playerList.length > 0)
      ? info.playerList
      : (info?.host ? [{ name: info.host, team: 'alpha', isHost: true }] : []);

    let alphaCount = 0;
    let bravoCount = 0;
    list.forEach((p, idx) => {
      const t = p.team === 'bravo' ? 'bravo' : 'alpha';
      if (t === 'alpha') alphaCount++; else bravoCount++;
      players[`remote_${idx}`] = { name: p.name || 'Operador', team: t, isHost: Boolean(p.isHost), kills: p.kills || 0, deaths: 0 };
    });

    if (!state.inviteTeamManual && list.length > 0) {
      state.invitedTeam = alphaCount <= bravoCount ? 'alpha' : 'bravo';
    }
    state.myTeam = state.invitedTeam;
    players[state.playerId] = {
      name: nameInput.value.trim() || 'Operador',
      team: state.invitedTeam,
      isHost: false,
      kills: 0,
      deaths: 0
    };

    const startBtn = document.getElementById('btn-lobby-start');
    if (startBtn) startBtn.textContent = info?.inGame ? 'Entrar na Partida' : 'Entrar na Sala';

    if (window.CSUI) {
      CSUI.updateLobby({
        roomCode: code,
        roomName: info?.name || `Sala ${code}`,
        maxPlayers: info?.maxPlayers || 8,
        players,
        playerId: state.playerId,
        isHost: false,
        statusText: statusMsg || (info ? (info.inGame ? 'Em partida' : 'Aguardando') : 'Procurando sala...')
      });
    }
  }

  function enterInviteMode(code, initialInfo = null) {
    if (!code) return;
    state.invitedRoomCode = code;
    state.invitedRoomInfo = initialInfo;
    state.inviteTeamManual = false;
    state.invitedTeam = 'bravo';
    state.myTeam = 'bravo';
    state.roomCode = code;
    state.roomName = initialInfo?.name || `Sala ${code}`;
    state.roomMaxPlayers = initialInfo?.maxPlayers || 8;
    state.isHost = false;

    if (window.CSUI) CSUI.closeAllModals();
    if (window.CSWeapon3D?.setMenuCharacterActive) window.CSWeapon3D.setMenuCharacterActive(false);
    menuScreen.style.display = 'none';
    document.getElementById('lobby-screen')?.classList.add('open');

    renderInviteLobby(initialInfo, initialInfo ? (initialInfo.inGame ? 'Em partida' : 'Aguardando') : 'Conectando...');
    CSMultiplayer.watchRoom?.(code, {
      onStatus: (msg) => renderInviteLobby(state.invitedRoomInfo, msg),
      onUpdate: (info) => {
        state.invitedRoomInfo = info;
        renderInviteLobby(info, info ? (info.inGame ? 'Em partida' : 'Aguardando') : 'Sala encerrada');
      }
    });
  }

  function exitInviteMode() {
    state.invitedRoomCode = null;
    state.invitedRoomInfo = null;
    state.inviteTeamManual = false;
    CSMultiplayer.stopDiscovery?.();
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('room');
      window.history.replaceState({}, '', u.toString());
    } catch {}
    const startBtn = document.getElementById('btn-lobby-start');
    if (startBtn) startBtn.textContent = 'Iniciar Partida';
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
  async function launchGame(mode, code, opts = {}) {
    state.mode = mode; state.roomCode = code;
    state.playerName = nameInput.value.trim() || 'Operador';
    state.money = 16000; state.hp = 100; state.armor = 100; state.kills = 0; state.deaths = 0;
    state.lockedOut = false; state.invulnUntil = 0;
    state.inGame = true;
    window.__CSAR_IN_GAME__ = true;

    // Pede permissão do giroscópio 360° no iOS dentro do gesto do usuário
    if (mode === 'solo' && window.CSWeapon3D?.requestGyroPermission) {
      window.CSWeapon3D.requestGyroPermission();
    }
    requestLandscapeFullscreen(false);

    // Exibe tela de carregamento com barra real enquanto pré-carrega armas equipadas e monster.glb
    const loadScreen = document.getElementById('loading-screen');
    const loadBar = document.getElementById('loading-bar-fill');
    const loadText = document.getElementById('loading-status-text');
    if (loadScreen && window.CSWeapon3D?.preloadMatchAssets) {
      loadScreen.classList.remove('hidden');
      loadScreen.style.display = 'flex';
      if (loadBar) loadBar.style.width = '18%';
      if (loadText) loadText.textContent = mode === 'solo' ? 'Carregando arsenal 3D e mundo AR 360°...' : 'Carregando arsenal 3D...';
      const ids = [state.slots[0], state.slots[1]].filter(Boolean);
      await window.CSWeapon3D.preloadMatchAssets(ids, mode === 'solo', (pct) => {
        if (loadBar) loadBar.style.width = `${Math.max(18, Math.min(100, pct))}%`;
      }).catch(() => {});
      if (loadBar) loadBar.style.width = '100%';
      setTimeout(() => { loadScreen.classList.add('hidden'); }, 120);
    }
    if (!state.inGame) return;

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
    CSVision.start({ state, videoEl, simBgEl, fxCanvas, fxCtx, radarCanvas, radarCtx, aiPill, aiPillText, crosshairEl });
    equipActiveWeapon();
    if (mode === 'solo' && window.CSWeapon3D?.startSoloEnemies) {
      window.CSWeapon3D.startSoloEnemies({
        onEnemyAttack: ({ damage }) => {
          CSCombat.applyLocalDamage(state, {
            damage,
            category: 'shotgun',
            shooterId: 'monster',
            shooterName: 'MONSTRO',
            weaponShort: 'ATAQUE',
            isHeadshot: false
          }, {
            onDamaged: () => {
              CSAudio.playDamage();
              updateHUD();
              const flash = document.getElementById('damage-flash');
              if (flash) { flash.classList.add('show'); setTimeout(() => flash.classList.remove('show'), 220); }
            },
            onEliminated: () => {
              setScoped(false);
              CSAudio.playDefeat();
              addKillFeed('MONSTRO', state.playerName, 'ATAQUE', false);
              updateHUD();
            }
          });
        }
      });
    }
  }

  function exitGame() {
    clearTimeout(autoReloadTimer); autoReloadTimer = null;
    clearTimeout(reloadFinishTimer); reloadFinishTimer = null;
    state.inGame = false; state.reloading = false; stopAutoFire(); setScoped(false); clearInterval(state.matchTimerId);
    window.__CSAR_IN_GAME__ = false;
    window.CSWeapon3D?.setGameActive?.(false);
    window.CSWeapon3D?.disposeSoloMonster?.();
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
    window.dispatchEvent(new CustomEvent('csar:match-exit'));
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

  function setLobbyTeam(team) {
    const next = team === 'alpha' ? 'alpha' : 'bravo';
    state.myTeam = next;
    if (state.invitedRoomCode && !CSMultiplayer.isConnected()) {
      state.invitedTeam = next;
      state.inviteTeamManual = true;
      renderInviteLobby(state.invitedRoomInfo);
      return;
    }
    if (state.players[state.playerId]) state.players[state.playerId].team = next;
    syncHostRoomBroadcast();
    if (window.CSUI) {
      CSUI.updateLobby({
        roomCode: state.roomCode, roomName: state.roomName, maxPlayers: state.roomMaxPlayers,
        players: state.players, playerId: state.playerId, isHost: state.isHost, statusText: 'Conectado'
      });
    }
  }

  document.getElementById('btn-lobby-swap')?.addEventListener('click', () => {
    CSAudio.playUiSelect?.();
    setLobbyTeam(state.myTeam === 'alpha' ? 'bravo' : 'alpha');
  });
  document.getElementById('lobby-alpha-list')?.closest('.ca-team-box')?.addEventListener('click', () => {
    CSAudio.playUiSelect?.();
    setLobbyTeam('alpha');
  });
  document.getElementById('lobby-bravo-list')?.closest('.ca-team-box')?.addEventListener('click', () => {
    CSAudio.playUiSelect?.();
    setLobbyTeam('bravo');
  });

  document.getElementById('btn-lobby-start')?.addEventListener('click', () => {
    // Se está em modo convite (ainda não conectado na sala), conecta no time escolhido!
    if (state.invitedRoomCode && !CSMultiplayer.isConnected()) {
      const code = state.invitedRoomCode;
      const chosen = state.invitedTeam || state.myTeam || 'bravo';
      CSAudio.init();
      joinRoomByCode(code, chosen);
      return;
    }
    document.getElementById('lobby-screen')?.classList.remove('open');
    if (state.mode === 'multi' && state.isHost) {
      CSMultiplayer.send({ type: 'START_MATCH', roomCode: state.roomCode, roomName: state.roomName, maxPlayers: state.roomMaxPlayers });
    }
    launchGame('multi', state.roomCode, { preservePlayers: true });
  });
  document.getElementById('btn-lobby-leave')?.addEventListener('click', () => {
    exitInviteMode();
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
