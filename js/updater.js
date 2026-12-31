// ================= CSAR 3.0 — SISTEMA DE AUTO-ATUALIZAÇÃO (PADRÃO OFICIAL FGD) =================
// Baseado no fgd-kit · pwa/atualizacao:
// - Compara <meta name="fgd-versao"> com /version.json (no-store) ao abrir, a cada 25s, ao voltar para a aba e ao reconectar.
// - Exibe pílula no canto superior esquerdo com círculo vermelho (#E0312B) girando + percentual + "Atualizando".
// - Limpa caches antigos, ativa o novo Service Worker (com timeout anti-travamento) e recarrega limpo.
// - Após atualizar, exibe "OK 👍" e, em seguida, "versão <hash> · DD/MM/AAAA HH:MM".
// Desenvolvido por FGDeveloper's.
window.CSUpdater = (() => {
  const CHECK_INTERVAL_MS = 25_000;
  const UPDATED_KEY = 'csar_fgd_updated_v1';
  const APPLIED_KEY = 'csar_fgd_applied_v1';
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
    el.hidden = false;
    const spPct = document.createElement('span');
    spPct.className = 'csar-upd-pct';
    spPct.textContent = `${p}%`;
    const spMsg = document.createElement('span');
    spMsg.className = 'csar-upd-msg';
    spMsg.textContent = texto;
    el.replaceChildren(buildSpinnerSvg(), spPct, spMsg);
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

  async function fetchRemoteVersion() {
    try {
      const res = await fetch(`version.json?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data && data.version ? data : null;
    } catch {
      return null;
    }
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

      showUpdating(100, 'Aplicando');
      try {
        const appliedInfo = JSON.stringify({
          version: remote?.version || 'nova',
          label: remote?.label || '',
          at: Date.now()
        });
        sessionStorage.setItem(UPDATED_KEY, appliedInfo);
        sessionStorage.setItem(APPLIED_KEY, appliedInfo);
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
    const metaVer = document.querySelector('meta[name="fgd-versao"]')?.getAttribute('content')?.trim();
    if (metaVer) currentVersion = metaVer;

    // Proteção anti-loop: se acabou de aplicar esta versão (<60s), adota como atual
    try {
      const applied = JSON.parse(sessionStorage.getItem(APPLIED_KEY) || 'null');
      if (applied?.version && applied.at && Date.now() - applied.at < 60_000) {
        currentVersion = applied.version;
      }
    } catch { /* noop */ }

    // Exibe confirmação se acabou de concluir atualização
    try {
      const raw = sessionStorage.getItem(UPDATED_KEY);
      if (raw) {
        sessionStorage.removeItem(UPDATED_KEY);
        const info = JSON.parse(raw);
        if (info?.version) showUpdatedOk(info.version, info.label || '');
      }
    } catch { /* noop */ }

    checkNow();
    bindServiceWorker();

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
    getVersion: () => currentVersion,
    showUpdating,
    showUpdatedOk
  };
})();
