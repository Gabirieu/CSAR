// ================= CS:AR TACTICAL FPS V2 — ENGINE =================
(() => {
  const state = {
    mode: 'solo',
    roomCode: 'SOLO',
    playerId: 'p_' + Math.random().toString(36).slice(2, 8),
    playerName: 'Operador',
    hp: 100,
    armor: 100,
    kills: 0,
    deaths: 0,
    matchSeconds: 180,
    matchTimerId: null,
    currentWeapon: 'rifle',
    ammo: {
      rifle:  { mag: 30, reserve: 90 },
      pistol: { mag: 12, reserve: 48 }
    },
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
  const btnIgnoreRot  = document.getElementById('btn-ignore-rotate');

  const videoEl       = document.getElementById('camera-video');
  const simBgEl       = document.getElementById('sim-bg');
  const fxCanvas      = document.getElementById('fx-canvas');
  const fxCtx         = fxCanvas.getContext('2d');
  const radarCanvas   = document.getElementById('radar-canvas');
  const radarCtx      = radarCanvas.getContext('2d');

  const aiPill        = document.getElementById('pill-ai');
  const aiPillText    = document.getElementById('pill-ai-text');
  const hudKills      = document.getElementById('hud-kills');
  const hudTimer      = document.getElementById('hud-timer');
  const hudOnline     = document.getElementById('hud-online');
  const hudRoomCode   = document.getElementById('hud-room-code');
  const killFeedEl    = document.getElementById('kill-feed');

  const crosshairEl   = document.getElementById('crosshair');
  const hitmarkerEl   = document.getElementById('hitmarker');
  const centerBanner  = document.getElementById('center-banner');

  const weaponRig     = document.getElementById('weapon-rig');
  const weaponImg     = document.getElementById('weapon-img');
  const muzzleSvg     = document.getElementById('muzzle-flash-svg');
  const muzzleGlow    = document.getElementById('muzzle-glow');
  const damageVig     = document.getElementById('damage-vignette');

  const hpValEl       = document.getElementById('hp-val');
  const armorValEl    = document.getElementById('armor-val');
  const ammoMagEl     = document.getElementById('ammo-mag');
  const ammoResEl     = document.getElementById('ammo-reserve');
  const reloadProg    = document.getElementById('reload-progress');
  const reloadFill    = document.getElementById('reload-progress-fill');

  const btnFire       = document.getElementById('btn-fire');
  const btnReload     = document.getElementById('btn-reload');
  const btnSwitch     = document.getElementById('btn-switch');
  const switchLabel   = document.getElementById('switch-weapon-label');

  const btnShareRoom  = document.getElementById('btn-share-room');
  const btnScoreboard = document.getElementById('btn-open-scoreboard');
  const btnCloseSb    = document.getElementById('btn-close-sb');
  const sbModal       = document.getElementById('scoreboard-modal');
  const sbBody        = document.getElementById('sb-body');
  const btnExit       = document.getElementById('btn-exit-game');

  const respawnOverlay = document.getElementById('respawn-overlay');
  const respawnSub     = document.getElementById('respawn-sub');
  const respawnCount   = document.getElementById('respawn-countdown');

  function checkOrientation() {
    if (!state.inGame || state.ignoreRotate) {
      rotateOverlay.style.display = 'none';
      return;
    }
    rotateOverlay.style.display = (window.innerHeight > window.innerWidth) ? 'flex' : 'none';
  }

  async function requestLandscapeFullscreen() {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    } catch (e) {}
    try {
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (e) {}
    checkOrientation();
  }

  window.addEventListener('resize', () => { resizeCanvas(); checkOrientation(); });
  btnIgnoreRot.addEventListener('click', () => { state.ignoreRotate = true; rotateOverlay.style.display = 'none'; });

  // URL invite (?room=XXXX)
  const invitedRoom = new URLSearchParams(window.location.search).get('room');
  if (invitedRoom) {
    roomInput.value = invitedRoom.toUpperCase().slice(0, 6);
    setMenuStatus(`Sala ${roomInput.value} detectada! Clique em ENTRAR.`);
  }

  document.addEventListener('pointerdown', function firstTouch() {
    if (!state.inGame) CSAudio.startMenuMusic();
    document.removeEventListener('pointerdown', firstTouch);
  });

  function setMenuStatus(msg, isErr = false) {
    menuStatus.style.color = isErr ? '#f87171' : '#fbbf24';
    menuStatus.textContent = msg;
  }

  function showBanner(text, color = '#f59e0b', ms = 1000) {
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
    item.innerHTML = `<span style="color:#38bdf8">${escapeHtml(killer)}</span><span style="color:#f59e0b">[${escapeHtml(weaponShort)}]</span>${isHS ? '🎯' : '☠️'}<span style="color:#f87171">${escapeHtml(victim)}</span>`;
    killFeedEl.prepend(item);
    while (killFeedEl.children.length > 3) killFeedEl.lastChild.remove();
    setTimeout(() => item.remove(), 4500);
  }

  function updateHUD() {
    const w = CSWeapons[state.currentWeapon];
    const a = state.ammo[state.currentWeapon];
    ammoMagEl.textContent = a.mag;
    ammoMagEl.style.color = a.mag === 0 ? '#ef4444' : '#ffffff';
    ammoResEl.textContent = `/ ${a.reserve}`;
    hpValEl.textContent = state.hp;
    armorValEl.textContent = state.armor;
    hudKills.textContent = state.kills;
    switchLabel.textContent = state.currentWeapon === 'rifle' ? 'Pistola' : 'Fuzil';
    hudOnline.textContent = Object.keys(state.players).length;
    renderScoreboardTable();
  }

  function renderScoreboardTable() {
    const rows = Object.entries(state.players)
      .map(([id, p]) => ({ id, ...p }))
      .sort((a, b) => b.kills - a.kills);
    sbBody.innerHTML = rows.map(p => `
      <tr class="${p.id === state.playerId ? 'me' : ''}">
        <td>${escapeHtml(p.name)}${p.id === state.playerId ? ' (Você)' : ''}</td>
        <td>${p.kills}</td>
        <td>${p.deaths}</td>
      </tr>
    `).join('');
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
      else { state.matchSeconds = 180; showBanner('NOVO ROUND!', '#38bdf8', 1400); }
    }, 1000);
  }

  // ================= WEAPONS =================
  function equipWeapon(id) {
    if (state.reloading || state.lockedOut) return;
    stopAutoFire();
    state.currentWeapon = id;
    const w = CSWeapons[id];
    CSAudio.playEquip();

    weaponRig.classList.remove('rig-rifle', 'rig-pistol', 'equipping');
    weaponRig.classList.add(w.rigClass);
    weaponImg.src = w.idleImg;
    muzzleSvg.style.top = w.muzzleTop;
    muzzleSvg.style.left = w.muzzleLeft;

    void weaponRig.offsetWidth;
    weaponRig.classList.add('equipping');
    updateHUD();
  }

  function spawnShell() {
    state.shells.push({
      x: fxCanvas.width * 0.66,
      y: fxCanvas.height * 0.68,
      vx: 3 + Math.random() * 3.5,
      vy: -4.5 - Math.random() * 3.5,
      rot: Math.random() * Math.PI,
      vrot: 0.28,
      life: 1
    });
  }

  function triggerShot() {
    if (!state.inGame || state.reloading || state.lockedOut) return;
    const now = Date.now();
    const w = CSWeapons[state.currentWeapon];
    if (now - state.lastShotTime < w.fireRateMs) return;

    const a = state.ammo[state.currentWeapon];
    if (a.mag <= 0) {
      CSAudio.playDryFire();
      stopAutoFire();
      showBanner('RECARREGUE!', '#f59e0b', 750);
      return;
    }

    state.lastShotTime = now;
    a.mag--;
    updateHUD();

    if (state.currentWeapon === 'rifle') CSAudio.playAK47();
    else CSAudio.playPistol();

    weaponRig.classList.remove('recoil-rifle', 'recoil-pistol');
    void weaponRig.offsetWidth;
    weaponRig.classList.add(w.recoilClass);

    crosshairEl.classList.add('bloom');
    muzzleSvg.classList.add('fire');
    muzzleGlow.style.opacity = '1';
    spawnShell();

    if (navigator.vibrate) navigator.vibrate(state.currentWeapon === 'rifle' ? 16 : 26);

    setTimeout(() => {
      weaponRig.classList.remove('recoil-rifle', 'recoil-pistol');
      crosshairEl.classList.remove('bloom');
      muzzleSvg.classList.remove('fire');
      muzzleGlow.style.opacity = '0';
    }, 70);

    if (state.targetLocked && (now - state.lastHitSentTime >= 180)) {
      state.lastHitSentTime = now;
      const isHS = state.headshotLocked;
      const dmg = isHS ? w.headshotDamage : w.damage;

      CSAudio.playHit(isHS);
      hitmarkerEl.classList.toggle('headshot', isHS);
      hitmarkerEl.classList.add('show');
      setTimeout(() => hitmarkerEl.classList.remove('show'), 180);

      if (state.mode === 'solo') {
        if (isHS || Math.random() < 0.55) {
          state.kills++;
          state.players[state.playerId].kills = state.kills;
          addKillFeed(state.playerName, 'BOT', w.shortName, isHS);
          showBanner(isHS ? 'HEADSHOT! +1' : '+1 KILL', '#22c55e', 900);
          updateHUD();
        }
      } else {
        CSMultiplayer.send({
          type: 'HIT',
          shooterId: state.playerId,
          shooterName: state.playerName,
          weapon: w.shortName,
          damage: dmg,
          headshot: isHS
        });
        showBanner(isHS ? 'HEADSHOT! 🎯' : `-${dmg}`, isHS ? '#ef4444' : '#22c55e', 550);
      }
    }
  }

  function startAutoFire() {
    if (state.isFiring) return;
    state.isFiring = true;
    btnFire.classList.add('firing');
    triggerShot();
    if (CSWeapons[state.currentWeapon].auto) {
      state.fireTimerId = setInterval(() => { if (state.isFiring) triggerShot(); }, CSWeapons[state.currentWeapon].fireRateMs);
    }
  }

  function stopAutoFire() {
    state.isFiring = false;
    btnFire.classList.remove('firing');
    if (state.fireTimerId) { clearInterval(state.fireTimerId); state.fireTimerId = null; }
  }

  function reloadWeapon() {
    if (state.reloading || state.lockedOut) return;
    const w = CSWeapons[state.currentWeapon];
    const a = state.ammo[state.currentWeapon];
    if (a.mag >= w.magSize) return;
    if (a.reserve <= 0) a.reserve = w.maxReserve;

    stopAutoFire();
    state.reloading = true;
    CSAudio.playReload();

    weaponImg.src = w.reloadImg;
    weaponRig.classList.add('reloading');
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
      weaponImg.src = w.idleImg;
      weaponRig.classList.remove('reloading');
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
          showBanner(`${msg.name} ENTROU!`, '#38bdf8', 1300);
          CSMultiplayer.send({ type: 'SYNC', id: state.playerId, name: state.playerName, kills: state.kills, deaths: state.deaths });
        }
      } else {
        state.players[msg.id].name = msg.name;
        state.players[msg.id].lastSeen = now;
      }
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
        showBanner(msg.headshot ? 'HEADSHOT! +1' : '+1 KILL!', '#22c55e', 1100);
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
      state.armor -= abs;
      amount -= abs;
    }
    state.hp = Math.max(0, state.hp - amount);
    updateHUD();

    if (state.hp <= 0) {
      state.lockedOut = true;
      stopAutoFire();
      state.deaths++;
      if (state.players[state.playerId]) state.players[state.playerId].deaths = state.deaths;

      CSMultiplayer.send({
        type: 'ELIMINATED',
        shooterId, shooterName,
        victimId: state.playerId, victimName: state.playerName,
        weapon: weaponShort, headshot: isHS
      });

      respawnSub.textContent = `Por ${shooterName} [${weaponShort}]`;
      respawnOverlay.style.display = 'flex';
      let sec = 3;
      respawnCount.textContent = `${sec}s`;
      const t = setInterval(() => {
        sec--;
        if (sec <= 0) {
          clearInterval(t);
          respawnOverlay.style.display = 'none';
          state.hp = 100; state.armor = 100; state.lockedOut = false;
          updateHUD();
        } else respawnCount.textContent = `${sec}s`;
      }, 1000);
    }
  }

  // ================= CAMERA & AI =================
  async function initCameraAndAI() {
    resizeCanvas();
    aiPill.className = 'ai-dot-pill';
    aiPillText.textContent = 'Câmera...';

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Sem câmera');
      state.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      videoEl.srcObject = state.stream;
      await videoEl.play();
      state.simulationMode = false;
      simBgEl.style.display = 'none';
    } catch (err) {
      state.simulationMode = true;
      simBgEl.style.display = 'block';
      aiPill.className = 'ai-dot-pill error';
      aiPillText.textContent = 'Simulação';
      state.simTargets = [
        { x: 0.25, y: 0.50, vx: 0.0024, w: 80, h: 155 },
        { x: 0.75, y: 0.52, vx: -0.0019, w: 72, h: 145 }
      ];
    }

    if (!state.simulationMode) {
      aiPillText.textContent = 'IA...';
      try {
        if (!state.model) state.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        aiPill.className = 'ai-dot-pill online';
        aiPillText.textContent = 'IA OK';
      } catch (e) {
        aiPill.className = 'ai-dot-pill error';
        aiPillText.textContent = 'Erro IA';
      }
    }
    runDetectionLoop();
    runRenderLoop();
  }

  function resizeCanvas() {
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }

  function mapVideoBox(bbox) {
    const vw = videoEl.videoWidth || 1280, vh = videoEl.videoHeight || 720;
    const cw = fxCanvas.width, ch = fxCanvas.height;
    const scale = Math.max(cw / vw, ch / vh);
    return {
      x: bbox[0] * scale + (cw - vw * scale) / 2,
      y: bbox[1] * scale + (ch - vh * scale) / 2,
      w: bbox[2] * scale,
      h: bbox[3] * scale
    };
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
    radarCtx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(r, r, r * 0.65, 0, Math.PI * 2);
    radarCtx.moveTo(r, 0); radarCtx.lineTo(r, h);
    radarCtx.moveTo(0, r); radarCtx.lineTo(w, r);
    radarCtx.stroke();

    radarCtx.fillStyle = '#22c55e';
    radarCtx.beginPath(); radarCtx.arc(r, r, 3, 0, Math.PI * 2); radarCtx.fill();

    const cw = fxCanvas.width || 1, ch = fxCanvas.height || 1;
    state.detections.forEach(box => {
      const nx = ((box.x + box.w / 2) / cw) * 2 - 1;
      const dist = Math.max(0.22, Math.min(0.85, 1 - (box.h / ch)));
      radarCtx.fillStyle = '#ef4444';
      radarCtx.beginPath();
      radarCtx.arc(r + nx * r * 0.6, r - dist * r * 0.78, 3.5, 0, Math.PI * 2);
      radarCtx.fill();
    });
  }

  function runRenderLoop() {
    if (!state.inGame) return;
    const cw = fxCanvas.width, ch = fxCanvas.height, cx = cw / 2, cy = ch / 2;
    fxCtx.clearRect(0, 0, cw, ch);

    if (state.simulationMode) {
      state.detections = state.simTargets.map(t => {
        t.x += t.vx;
        if (t.x < 0.15 || t.x > 0.85) t.vx *= -1;
        const bx = t.x * cw - t.w / 2, by = t.y * ch - t.h / 2;
        fxCtx.fillStyle = 'rgba(245, 158, 11, 0.2)';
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
      if (hit) locked = true;
      if (isHead) hsLocked = true;

      const color = hit ? '#ef4444' : 'rgba(34, 197, 94, 0.75)';
      fxCtx.strokeStyle = color;
      fxCtx.lineWidth = hit ? 2 : 1.5;
      const len = Math.min(16, box.w * 0.2, box.h * 0.2);

      fxCtx.beginPath();
      fxCtx.moveTo(box.x, box.y + len); fxCtx.lineTo(box.x, box.y); fxCtx.lineTo(box.x + len, box.y);
      fxCtx.moveTo(box.x + box.w - len, box.y); fxCtx.lineTo(box.x + box.w, box.y); fxCtx.lineTo(box.x + box.w, box.y + len);
      fxCtx.moveTo(box.x + box.w, box.y + box.h - len); fxCtx.lineTo(box.x + box.w, box.y + box.h); fxCtx.lineTo(box.x + box.w - len, box.y + box.h);
      fxCtx.moveTo(box.x + len, box.y + box.h); fxCtx.lineTo(box.x, box.y + box.h); fxCtx.lineTo(box.x, box.y + box.h - len);
      fxCtx.stroke();
    });

    state.targetLocked = locked;
    state.headshotLocked = hsLocked;
    crosshairEl.classList.toggle('locked', locked);

    for (let i = state.shells.length - 1; i >= 0; i--) {
      const s = state.shells[i];
      s.x += s.vx; s.y += s.vy; s.vy += 0.45; s.rot += s.vrot; s.life -= 0.04;
      if (s.life <= 0) { state.shells.splice(i, 1); continue; }
      fxCtx.save();
      fxCtx.translate(s.x, s.y);
      fxCtx.rotate(s.rot);
      fxCtx.fillStyle = `rgba(251, 191, 36, ${s.life})`;
      fxCtx.fillRect(-4, -1.5, 8, 3);
      fxCtx.restore();
    }

    drawRadar();
    requestAnimationFrame(runRenderLoop);
  }

  // ================= FLOW =================
  function launchGame(mode, code) {
    state.mode = mode; state.roomCode = code;
    state.playerName = nameInput.value.trim() || 'Operador';
    state.hp = 100; state.armor = 100; state.kills = 0; state.deaths = 0;
    state.inGame = true;
    state.players = { [state.playerId]: { name: state.playerName, kills: 0, deaths: 0, lastSeen: Date.now() } };

    CSAudio.stopMenuMusic();
    menuScreen.style.display = 'none';
    gameScreen.style.display = 'block';
    hudRoomCode.textContent = code;
    killFeedEl.innerHTML = '';

    equipWeapon('rifle');
    startMatchTimer();
    requestLandscapeFullscreen();
    initCameraAndAI();
  }

  function exitGame() {
    state.inGame = false;
    stopAutoFire();
    clearInterval(state.matchTimerId);
    CSMultiplayer.disconnect();
    if (state.stream) { state.stream.getTracks().forEach(t => t.stop()); state.stream = null; }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    gameScreen.style.display = 'none';
    rotateOverlay.style.display = 'none';
    sbModal.style.display = 'none';
    menuScreen.style.display = 'flex';
    setMenuStatus('');
    CSAudio.startMenuMusic();
  }

  // EVENTS
  btnMusic.addEventListener('click', () => {
    CSAudio.init();
    const on = CSAudio.toggleMusic();
    btnMusic.classList.toggle('active', on);
    btnMusic.textContent = on ? '🎵 Música: ON' : '🔇 Música: OFF';
  });

  btnSfx.addEventListener('click', () => {
    CSAudio.init();
    const on = CSAudio.toggleSfx();
    btnSfx.classList.toggle('active', on);
    btnSfx.textContent = on ? '🔊 SFX: ON' : '🔇 SFX: OFF';
  });

  btnCreate.addEventListener('click', () => {
    CSAudio.init();
    const code = generateRoomCode();
    const name = nameInput.value.trim() || 'Operador';
    setMenuStatus(`Criando sala ${code}...`);
    CSMultiplayer.connect({
      room: code, playerId: state.playerId, playerName: name,
      onStatus: s => setMenuStatus(s),
      onError: err => setMenuStatus(err, true),
      onMessage: handleMultiplayerMessage,
      onConnected: () => launchGame('multi', code)
    });
  });

  btnJoin.addEventListener('click', () => {
    CSAudio.init();
    const code = roomInput.value.trim().toUpperCase();
    if (code.length < 3) { setMenuStatus('Digite o código da sala!', true); return; }
    const name = nameInput.value.trim() || 'Operador';
    setMenuStatus(`Entrando na sala ${code}...`);
    CSMultiplayer.connect({
      room: code, playerId: state.playerId, playerName: name,
      onStatus: s => setMenuStatus(s),
      onError: err => setMenuStatus(err, true),
      onMessage: handleMultiplayerMessage,
      onConnected: () => launchGame('multi', code)
    });
  });

  btnSolo.addEventListener('click', () => { CSAudio.init(); launchGame('solo', 'SOLO'); });

  btnFire.addEventListener('pointerdown', e => { e.preventDefault(); startAutoFire(); });
  window.addEventListener('pointerup', stopAutoFire);
  window.addEventListener('pointercancel', stopAutoFire);

  btnReload.addEventListener('pointerdown', e => { e.preventDefault(); reloadWeapon(); });
  btnSwitch.addEventListener('pointerdown', e => { e.preventDefault(); equipWeapon(state.currentWeapon === 'rifle' ? 'pistol' : 'rifle'); });

  btnExit.addEventListener('click', exitGame);
  btnScoreboard.addEventListener('click', () => { renderScoreboardTable(); sbModal.style.display = 'flex'; });
  btnCloseSb.addEventListener('click', () => { sbModal.style.display = 'none'; });

  btnShareRoom.addEventListener('click', async () => {
    if (state.mode === 'solo') return;
    const url = `${window.location.origin}${window.location.pathname}?room=${state.roomCode}`;
    if (navigator.share) {
      try { await navigator.share({ title: 'CS:AR FPS', text: `Sala ${state.roomCode}`, url }); return; } catch (e) {}
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      showBanner(`LINK COPIADO (${state.roomCode})`, '#38bdf8', 1200);
    }
  });
})();
