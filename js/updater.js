// ================= CSAR 3.0 — SISTEMA DE AUTO-ATUALIZAÇÃO (SEM CACHE VELHO) =================
// Monitora /version.json (no-store) e Service Worker. Quando detecta nova versão em produção,
// exibe pílula discreta com progresso, limpa caches antigos, atualiza o SW e recarrega limpo.
// Desenvolvido por FGDeveloper's.
window.CSUpdater = (() => {
  const CHECK_INTERVAL_MS = 25_000;
  const UPDATED_KEY = 'csar_updated_ok_v1';
  let currentVersion = null;
  let updating = false;
  let pillEl = null;
  let hideTimer = null;

  function ensurePill() {
    if (pillEl) return pillEl;
    const el = document.createElement('div');
    el.id = 'csar-updater-pill';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.hidden = true;
    document.body.appendChild(el);
    pillEl = el;
    return el;
  }

  function showUpdating(pct, texto = 'Atualizando') {
    const el = ensurePill();
    clearTimeout(hideTimer);
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    const circ = 2 * Math.PI * 8;
    const dash = circ - (p / 100) * circ;
    el.className = 'csar-upd-pill is-updating is-visible';
    el.hidden = false;
    el.innerHTML =
      `<svg class="csar-upd-ring" viewBox="0 0 22 22" width="18" height="18" aria-hidden="true">` +
        `<circle class="csar-upd-track" cx="11" cy="11" r="8" fill="none" stroke-width="2.4"></circle>` +
        `<circle class="csar-upd-arc" cx="11" cy="11" r="8" fill="none" stroke-width="2.4" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dash.toFixed(1)}"></circle>` +
      `</svg>` +
      `<span class="csar-upd-pct">${p}%</span>` +
      `<span class="csar-upd-msg">${texto}</span>`;
  }

  function showUpdatedOk(version, label) {
    const el = ensurePill();
    clearTimeout(hideTimer);
    el.className = 'csar-upd-pill is-ok is-visible';
    el.hidden = false;
    el.innerHTML =
      `<span class="csar-upd-ok-badge">` +
        `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1L12.8 5"/></svg>` +
        `OK` +
      `</span>` +
      `<span class="csar-upd-ver">versão ${version}${label ? ' · ' + label : ''}</span>`;
    hideTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => { el.hidden = true; }, 350);
    }, 5500);
  }

  async function fetchRemoteVersion() {
    try {
      const res = await fetch(`version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data && data.version ? data : null;
    } catch {
      return null;
    }
  }

  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((r) => setTimeout(r, ms))]);
  }

  async function runUpdate(remote) {
    if (updating) return;
    updating = true;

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

      showUpdating(100, 'Atualizando');
      try {
        sessionStorage.setItem(UPDATED_KEY, JSON.stringify({
          version: remote?.version || 'nova',
          label: remote?.label || ''
        }));
      } catch { /* noop */ }

      await new Promise((r) => setTimeout(r, 240));
      const u = new URL(window.location.href);
      u.searchParams.delete('_upd');
      window.location.replace(u.toString());
    } catch {
      window.location.reload();
    }
  }

  async function checkNow() {
    if (updating) return false;
    const remote = await fetchRemoteVersion();
    if (!remote) return false;
    if (!currentVersion) {
      currentVersion = remote.version;
      return false;
    }
    if (remote.version !== currentVersion) {
      runUpdate(remote);
      return true;
    }
    return false;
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
            fetchRemoteVersion().then((remote) => runUpdate(remote || { version: 'nova', label: '' }));
          }
        });
      });
    }).catch(() => {});
  }

  function init() {
    // Exibe confirmação se acabou de concluir atualização
    try {
      const raw = sessionStorage.getItem(UPDATED_KEY);
      if (raw) {
        sessionStorage.removeItem(UPDATED_KEY);
        const info = JSON.parse(raw);
        if (info?.version) showUpdatedOk(info.version, info.label || '');
      }
    } catch { /* noop */ }

    // Primeira leitura da versão atual
    checkNow();
    bindServiceWorker();

    // Verificação periódica + ao voltar para a aba + ao reconectar
    setInterval(checkNow, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkNow();
    });
    window.addEventListener('online', () => checkNow());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  return {
    checkNow,
    getVersion: () => currentVersion,
    showUpdating,
    showUpdatedOk
  };
})();
