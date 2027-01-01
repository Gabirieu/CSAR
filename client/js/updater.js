// ================= CSAR 3.0 — SISTEMA DE AUTO-ATUALIZAÇÃO (P02 + PADRÃO OFICIAL FGD) =================
// Responsabilidades:
// - Unifica a origem da versão via <meta name="fgd-versao"> + /version.json (no-store).
// - Coordena múltiplas abas via BroadcastChannel (com fallback em localStorage).
// - Adia a ativação durante partida ativa e aplica automaticamente ao sair (evento csar:match-exit).
// - Registra histórico compacto de upgrades iniciados, concluídos, interrompidos e rollbacks.
// Desenvolvido pela FGDeveloper's.
window.CSUpdater = (() => {
  const CHECK_INTERVAL_MS = 25_000;
  const UPDATED_KEY = 'csar_fgd_updated_v1';
  const APPLIED_KEY = 'csar_fgd_applied_v1';
  const IN_FLIGHT_KEY = 'csar_fgd_in_flight_v1';
  const LAST_VER_KEY = 'csar_fgd_last_version_v1';
  const HISTORY_KEY = 'csar_fgd_update_log_v1';
  const CHANNEL_NAME = 'csar-updater-v1';
  const MAX_HISTORY = 12;

  let currentVersion = null;
  let updating = false;
  let pendingUpdate = null;
  let pillEl = null;
  let hideTimer = null;
  let channel = null;

  function readJson(storage, key, fallback = null) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch { /* quota ou modo privado */ }
  }

  function removeKey(storage, key) {
    try { storage.removeItem(key); } catch { /* noop */ }
  }

  function recordEvent(entry) {
    const list = readJson(localStorage, HISTORY_KEY, []);
    const arr = Array.isArray(list) ? list : [];
    arr.push({ ...entry, at: entry.at || Date.now() });
    if (arr.length > MAX_HISTORY) arr.splice(0, arr.length - MAX_HISTORY);
    writeJson(localStorage, HISTORY_KEY, arr);
    return arr;
  }

  function getHistory() {
    const list = readJson(localStorage, HISTORY_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function isMatchActive() {
    if (window.__CSAR_IN_GAME__ === true) return true;
    const gameScreen = document.getElementById('game-screen');
    if (!gameScreen) return false;
    const style = window.getComputedStyle ? window.getComputedStyle(gameScreen) : gameScreen.style;
    return style.display !== 'none' && style.visibility !== 'hidden';
  }

  function ensurePill() {
    if (pillEl) return pillEl;
    const el = document.createElement('div');
    el.id = 'csar-updater-pill';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.dataset.fgdAtualizacao = 'circulo';
    el.hidden = true;
    document.body.appendChild(el);
    pillEl = el;
    return el;
  }

  function buildSpinnerSvg() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'csar-upd-ring');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('class', 'csar-upd-track');
    c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '9'); c.setAttribute('stroke-width', '3');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', 'csar-upd-arc');
    path.setAttribute('d', 'M21 12a9 9 0 0 0-9-9'); path.setAttribute('stroke-width', '3'); path.setAttribute('stroke-linecap', 'round');
    svg.append(c, path);
    return svg;
  }

  function showUpdating(pct, texto = 'Atualizando') {
    const el = ensurePill();
    clearTimeout(hideTimer);
    const p = Math.max(1, Math.min(100, Math.round(pct)));
    el.className = 'csar-upd-pill is-updating is-visible';
    el.dataset.fgdAtualizacao = 'circulo';
    el.hidden = false;
    const spPct = document.createElement('span');
    spPct.className = 'csar-upd-pct';
    spPct.textContent = `${p}%`;
    const spMsg = document.createElement('span');
    spMsg.className = 'csar-upd-msg';
    spMsg.textContent = texto;
    el.replaceChildren(buildSpinnerSvg(), spPct, spMsg);
  }

  function showDeferred(remote) {
    const el = ensurePill();
    clearTimeout(hideTimer);
    el.className = 'csar-upd-pill is-visible';
    el.dataset.fgdAtualizacao = 'pendente';
    el.hidden = false;
    const spMsg = document.createElement('span');
    spMsg.className = 'csar-upd-msg';
    spMsg.textContent = `Nova versão (${remote?.version || 'nova'}) — aplica ao sair`;
    el.replaceChildren(spMsg);
  }

  function showUpdatedOk(version, label) {
    const el = ensurePill();
    clearTimeout(hideTimer);
    el.className = 'csar-upd-pill is-ok is-visible';
    el.dataset.fgdAtualizacao = 'ok';
    el.hidden = false;
    const okSpan = document.createElement('span');
    okSpan.className = 'csar-upd-ok-badge';
    okSpan.textContent = 'OK 👍';
    el.replaceChildren(okSpan);
    setTimeout(() => {
      if (!el.isConnected || el.hidden) return;
      const verSpan = document.createElement('span');
      verSpan.className = 'csar-upd-ver';
      verSpan.textContent = `versão ${version}${label ? ' · ' + label : ''}`;
      el.appendChild(verSpan);
    }, 600);
    hideTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => { el.hidden = true; }, 350);
    }, 5200);
  }

  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((r) => setTimeout(r, ms))]);
  }

  function broadcast(payload) {
    try {
      if (channel) channel.postMessage(payload);
    } catch { /* noop */ }
  }

  function setupTabCoordination() {
    if (typeof BroadcastChannel === 'function') {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || !msg.type) return;
          if (msg.type === 'UPDATE_APPLYING' && msg.version && msg.version !== currentVersion) {
            handleRemoteVersion({ version: msg.version, label: msg.label || '' }, true);
          } else if (msg.type === 'UPDATE_DEFERRED' && msg.version && msg.version !== currentVersion) {
            pendingUpdate = { version: msg.version, label: msg.label || '' };
            if (isMatchActive()) showDeferred(pendingUpdate);
          }
        };
      } catch {
        channel = null;
      }
    }
  }

  async function fetchRemoteVersion() {
    try {
      const res = await fetch(`version.json?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (!res.ok) return null;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) return null;
      const data = await res.json();
      return data && typeof data.version === 'string' && data.version ? data : null;
    } catch {
      return null;
    }
  }

  function handleRemoteVersion(remote, fromPeer = false) {
    if (!remote || !remote.version || updating) return false;
    if (remote.version === currentVersion) return false;

    // Durante partida ativa, adia a recarga para não interromper o jogador; aplica ao sair
    if (isMatchActive()) {
      if (!pendingUpdate || pendingUpdate.version !== remote.version) {
        pendingUpdate = remote;
        recordEvent({ event: 'deferred', fromVersion: currentVersion, toVersion: remote.version });
        if (!fromPeer) broadcast({ type: 'UPDATE_DEFERRED', version: remote.version, label: remote.label || '' });
      }
      showDeferred(remote);
      return true;
    }

    runUpdate(remote, fromPeer);
    return true;
  }

  async function runUpdate(remote, fromPeer = false) {
    if (updating) return;
    updating = true;
    pendingUpdate = null;

    const targetVersion = remote?.version || 'nova';
    writeJson(localStorage, IN_FLIGHT_KEY, {
      fromVersion: currentVersion,
      toVersion: targetVersion,
      label: remote?.label || '',
      startedAt: Date.now()
    });
    recordEvent({ event: 'started', fromVersion: currentVersion, toVersion: targetVersion });
    if (!fromPeer) broadcast({ type: 'UPDATE_APPLYING', version: targetVersion, label: remote?.label || '' });

    try {
      showUpdating(18, 'Atualizando');
      await new Promise((r) => setTimeout(r, 220));

      showUpdating(48, 'Atualizando');
      if ('caches' in window) {
        await withTimeout(
          caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k).catch(() => {})))),
          1200
        );
      }

      showUpdating(78, 'Atualizando');
      if ('serviceWorker' in navigator) {
        await withTimeout(
          navigator.serviceWorker.getRegistrations().then(async (regs) => {
            for (const reg of regs) {
              try {
                await withTimeout(reg.update(), 800);
                if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              } catch { /* noop */ }
            }
          }),
          1200
        );
      }

      showUpdating(100, 'Aplicando');
      const appliedInfo = {
        version: targetVersion,
        label: remote?.label || '',
        at: Date.now()
      };
      writeJson(sessionStorage, UPDATED_KEY, appliedInfo);
      writeJson(sessionStorage, APPLIED_KEY, appliedInfo);

      await new Promise((r) => setTimeout(r, 240));
      const u = new URL(window.location.href);
      u.searchParams.delete('_upd');
      window.location.replace(u.toString());
    } catch {
      window.location.reload();
    }
  }

  function applyPendingIfAny() {
    if (!pendingUpdate || updating || isMatchActive()) return false;
    const next = pendingUpdate;
    pendingUpdate = null;
    runUpdate(next, false);
    return true;
  }

  async function checkNow() {
    if (updating) return false;
    const remote = await fetchRemoteVersion();
    if (!remote) return false;
    if (!currentVersion) {
      currentVersion = remote.version;
      return false;
    }
    return handleRemoteVersion(remote, false);
  }

  function bindServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller && !updating) {
            fetchRemoteVersion().then((remote) => handleRemoteVersion(remote || { version: 'nova', label: '' }, false));
          }
        });
      });
    }).catch(() => {});
  }

  function reconcileLifecycleEvidence() {
    const inFlight = readJson(localStorage, IN_FLIGHT_KEY, null);
    const lastVer = readJson(localStorage, LAST_VER_KEY, null);

    if (inFlight && inFlight.toVersion) {
      removeKey(localStorage, IN_FLIGHT_KEY);
      if (currentVersion && currentVersion === inFlight.toVersion) {
        recordEvent({ event: 'applied', fromVersion: inFlight.fromVersion, toVersion: currentVersion });
      } else if (currentVersion && currentVersion === inFlight.fromVersion) {
        // Atualização não chegou a trocar de versão (aba fechada, queda de rede ou abortada)
        recordEvent({ event: 'interrupted', fromVersion: inFlight.fromVersion, toVersion: inFlight.toVersion });
      } else if (currentVersion) {
        recordEvent({ event: 'rollback', expectedVersion: inFlight.toVersion, actualVersion: currentVersion });
      }
    } else if (lastVer && lastVer.version && currentVersion && lastVer.version !== currentVersion) {
      const applied = readJson(sessionStorage, APPLIED_KEY, null);
      if (!applied || applied.version !== currentVersion) {
        recordEvent({ event: 'rollback', fromVersion: lastVer.version, toVersion: currentVersion });
      }
    }

    if (currentVersion) {
      writeJson(localStorage, LAST_VER_KEY, { version: currentVersion, at: Date.now() });
    }
  }

  function init() {
    const metaVer = document.querySelector('meta[name="fgd-versao"]')?.getAttribute('content')?.trim();
    if (metaVer) currentVersion = metaVer;

    reconcileLifecycleEvidence();

    // Proteção anti-loop: se acabou de aplicar esta versão (<60s), adota como atual
    const applied = readJson(sessionStorage, APPLIED_KEY, null);
    if (applied?.version && applied.at && Date.now() - applied.at < 60_000) {
      currentVersion = applied.version;
    }

    // Exibe confirmação se acabou de concluir atualização
    const info = readJson(sessionStorage, UPDATED_KEY, null);
    if (info?.version) {
      removeKey(sessionStorage, UPDATED_KEY);
      showUpdatedOk(info.version, info.label || '');
    }

    setupTabCoordination();
    checkNow();
    bindServiceWorker();

    window.addEventListener('csar:match-exit', () => {
      applyPendingIfAny();
    });

    setInterval(checkNow, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkNow();
    });
    window.addEventListener('focus', () => checkNow());
    window.addEventListener('online', () => checkNow());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  return {
    checkNow,
    applyPendingIfAny,
    isMatchActive,
    getVersion: () => currentVersion,
    getPendingUpdate: () => pendingUpdate,
    getHistory,
    showUpdating,
    showUpdatedOk
  };
})();
