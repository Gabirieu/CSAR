// ================= CSAR — CONTROLADOR DE INTERFACE AAA (UI/UX) =================
window.CSUI = (() => {
  const PREFS_KEY = 'csar_ui_prefs_v1';
  const DEFAULT_PREFS = {
    rotateHint: true,
    music: true,
    sfx: true,
    volume: 100,
    quality: 'high',
    fx: true,
    hudScale: 100,
    hudOpacity: 100,
    fontSize: '1',
    reduceMotion: false,
    chColor: '#22c55e',
    chLen: 8,
    chThick: 2,
    chGap: 5,
    chDot: true
  };

  let prefs = loadPrefs();
  let selectedShopCat = 'all';
  let selectedShopItemId = null;
  let toastTimer = null;

  // Silhuetas vetoriais limpas para o catálogo tático (sem emojis)
  const SILHOUETTES = {
    pistol: '<svg width="72" height="36" viewBox="0 0 72 36" fill="currentColor"><path d="M12 10h42v7H34l-3 5h-6l-4 10H11l5-14H12v-8zm44 2h5v3h-5v-3z"/></svg>',
    rifle: '<svg width="92" height="36" viewBox="0 0 92 36" fill="currentColor"><path d="M4 13h14l4-3h34v2h10l2 2h20v3H68l-2 2H50l-3 10h-7l2-10h-9l-3 7h-6l2-7H18l-8 4H4v-10z"/></svg>',
    shotgun: '<svg width="92" height="36" viewBox="0 0 92 36" fill="currentColor"><path d="M4 15h16l5-3h63v4H58v3H42l-4 4H26l-5 6h-8l5-8H4v-6z"/></svg>',
    sniper: '<svg width="96" height="36" viewBox="0 0 96 36" fill="currentColor"><path d="M32 6h22v4H32V6zm8 4h6v3h-6v-3zM4 15h16l5-2h67v3H64v3H44l-3 9h-6l2-9H24l-8 5H4v-9z"/></svg>',
    armor: '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
    ammo: '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="8" width="4" height="12" rx="1"/><path d="M4 8l2-4 2 4"/><rect x="10" y="8" width="4" height="12" rx="1"/><path d="M10 8l2-4 2 4"/><rect x="16" y="8" width="4" height="12" rx="1"/><path d="M16 8l2-4 2 4"/></svg>'
  };

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* noop */ }
  }

  function applyPrefs() {
    const root = document.documentElement;
    root.style.setProperty('--hud-scale', String((prefs.hudScale || 100) / 100));
    root.style.setProperty('--hud-opacity', String((prefs.hudOpacity || 100) / 100));
    root.style.setProperty('--ui-font-scale', String(prefs.fontSize || '1'));
    root.style.setProperty('--ch-color', prefs.chColor || '#22c55e');
    root.style.setProperty('--ch-len', `${prefs.chLen ?? 8}px`);
    root.style.setProperty('--ch-thick', `${prefs.chThick ?? 2}px`);
    root.style.setProperty('--ch-gap', `${prefs.chGap ?? 5}px`);
    root.style.setProperty('--ch-dot-display', prefs.chDot !== false ? 'block' : 'none');

    document.body.classList.toggle('reduce-motion', Boolean(prefs.reduceMotion || !prefs.fx));
    document.body.classList.toggle('low-fx', prefs.quality === 'low');

    // Conecta realmente ao motor de áudio
    if (window.CSAudio) {
      CSAudio.setMasterVolume?.((prefs.volume ?? 100) / 100);
      CSAudio.setMusicEnabled?.(Boolean(prefs.music));
      CSAudio.setSfxEnabled?.(Boolean(prefs.sfx));
    }
    const btnM = document.getElementById('btn-toggle-music');
    if (btnM) {
      btnM.classList.toggle('active', Boolean(prefs.music));
      const sp = btnM.querySelector('span');
      if (sp) sp.textContent = prefs.music ? 'Música: ON' : 'Música: OFF';
    }
    const btnS = document.getElementById('btn-toggle-sfx');
    if (btnS) {
      btnS.classList.toggle('active', Boolean(prefs.sfx));
      const sp = btnS.querySelector('span');
      if (sp) sp.textContent = prefs.sfx ? 'SFX: ON' : 'SFX: OFF';
    }
  }

  function showToast(msg, ms = 2400) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), ms);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
    if (id === 'shop-modal' && window.CSWeapon3D?.stopShopPreview) {
      window.CSWeapon3D.stopShopPreview();
    }
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
    if (window.CSWeapon3D?.stopShopPreview) window.CSWeapon3D.stopShopPreview();
  }

  function setMenuConnStatus(state, text) {
    const pill = document.getElementById('menu-conn-pill');
    const lbl = document.getElementById('menu-conn-text');
    if (!pill || !lbl) return;
    pill.className = 'conn-pill ' + (state || '');
    lbl.textContent = text;
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Tela cheia não suportada neste navegador.');
    }
  }

  // ================= LOJA VIRTUAL (CATÁLOGO + INSPETOR) =================
  function buildCatalogItems(state) {
    const weaponItems = Object.values(window.CSWeapons || {}).map(w => ({
      id: w.id,
      kind: 'weapon',
      cat: w.category,
      catLabel: w.category.toUpperCase(),
      name: w.name,
      desc: `${w.auto ? 'Disparo automático' : 'Disparo semiautomático'} • Slot ${w.slot === 'primary' ? 'Primário' : 'Secundário'}${w.scope ? ' • Mira telescópica (Scope 2.2x)' : ''}.`,
      price: w.price,
      owned: state.owned.has(w.id),
      equipped: state.slots[w.slot] === w.id,
      silhouette: SILHOUETTES[w.category] || SILHOUETTES.rifle,
      stats: [
        { label: 'Dano', val: `${w.damage}`, pct: Math.min(100, w.damage) },
        { label: 'Cadência', val: `${Math.round(1000 / w.fireRateMs)}/s`, pct: Math.min(100, Math.round((1200 / w.fireRateMs) * 10)) },
        { label: 'Carregador', val: `${w.magSize}/${w.maxReserve}`, pct: Math.min(100, Math.round((w.magSize / 30) * 100)) },
        { label: 'Recarga', val: `${(w.reloadMs / 1000).toFixed(1)}s`, pct: Math.max(15, 100 - Math.round((w.reloadMs / 2800) * 100)) }
      ]
    }));

    const supplies = [
      {
        id: 'supply_armor',
        kind: 'supply',
        supplyKey: 'armor',
        cat: 'supply',
        catLabel: 'SUPRIMENTO',
        name: 'Colete + Capacete',
        desc: 'Restaura 100% da integridade e proteção virtual do operador.',
        price: 1000,
        owned: false,
        equipped: false,
        silhouette: SILHOUETTES.armor,
        stats: [
          { label: 'Proteção', val: '100%', pct: 100 },
          { label: 'Integridade', val: '100%', pct: 100 }
        ]
      },
      {
        id: 'supply_ammo',
        kind: 'supply',
        supplyKey: 'ammo',
        cat: 'supply',
        catLabel: 'SUPRIMENTO',
        name: 'Munição Completa',
        desc: 'Reabastece carregadores e reservas de todos os modelos do catálogo.',
        price: 400,
        owned: false,
        equipped: false,
        silhouette: SILHOUETTES.ammo,
        stats: [
          { label: 'Recarga Global', val: '100%', pct: 100 }
        ]
      }
    ];

    return [...weaponItems, ...supplies];
  }

  function renderShop({ state, onBuyWeapon, onBuyItem }) {
    const balanceEl = document.getElementById('shop-balance');
    const gridEl = document.getElementById('shop-grid');
    if (!gridEl) return;

    if (balanceEl) balanceEl.textContent = `$${state.money}`;

    const allItems = buildCatalogItems(state);
    const filtered = selectedShopCat === 'all'
      ? allItems
      : allItems.filter(i => i.cat === selectedShopCat);

    if (!selectedShopItemId || !filtered.some(i => i.id === selectedShopItemId)) {
      selectedShopItemId = filtered[0]?.id || null;
    }

    gridEl.innerHTML = filtered.map(item => {
      const canAfford = item.owned || state.money >= item.price;
      const cls = [
        'shop-card',
        item.owned ? 'owned' : '',
        item.equipped ? 'equipped' : '',
        item.id === selectedShopItemId ? 'selected' : '',
        !canAfford ? 'unavailable' : ''
      ].filter(Boolean).join(' ');

      const badgeText = item.equipped ? 'EQUIPADA' : (item.owned ? 'DISPONÍVEL' : `$${item.price}`);
      const thumb = item.kind === 'weapon' && window.CSWeapon3D?.getThumbnail?.(item.id);
      const visual = thumb
        ? `<img src="${thumb}" alt="${escapeHtml(item.name)}" style="max-height:44px;max-width:100%;object-fit:contain;" />`
        : item.silhouette;
      return `
        <button type="button" class="${cls}" data-shop-id="${item.id}">
          <div class="cat">${item.catLabel}</div>
          <div class="shop-card-sil">${visual}</div>
          <div class="name">${escapeHtml(item.name)}</div>
          <div class="shop-card-foot">
            <span class="price">${badgeText}</span>
          </div>
        </button>`;
    }).join('');

    const selected = filtered.find(i => i.id === selectedShopItemId) || filtered[0];
    renderInspector(selected, state, onBuyWeapon, onBuyItem);

    gridEl.querySelectorAll('[data-shop-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedShopItemId = btn.dataset.shopId;
        renderShop({ state, onBuyWeapon, onBuyItem });
      });
    });
  }

  function renderInspector(item, state, onBuyWeapon, onBuyItem) {
    if (!item) return;
    const previewEl = document.getElementById('insp-preview');
    previewEl.innerHTML = item.silhouette;
    if (item.kind === 'weapon' && window.CSWeapon3D?.renderShopPreview) {
      window.CSWeapon3D.renderShopPreview(item.id, previewEl);
    } else if (window.CSWeapon3D?.stopShopPreview) {
      window.CSWeapon3D.stopShopPreview();
    }
    document.getElementById('insp-cat').textContent = item.catLabel;
    document.getElementById('insp-name').textContent = item.name;
    document.getElementById('insp-desc').textContent = item.desc;

    document.getElementById('insp-stats').innerHTML = item.stats.map(s => `
      <div class="stat-row">
        <div class="stat-row-head"><span>${s.label}</span><strong>${s.val}</strong></div>
        <div class="stat-track"><div class="stat-fill" style="width:${s.pct}%"></div></div>
      </div>
    `).join('');

    const btn = document.getElementById('btn-shop-action');
    const canAfford = item.owned || state.money >= item.price;
    btn.disabled = item.equipped || !canAfford;

    if (item.equipped) {
      btn.textContent = 'Item Equipado';
    } else if (item.owned) {
      btn.textContent = 'Equipar Agora';
    } else if (!canAfford) {
      btn.textContent = `Créditos Insuficientes ($${item.price})`;
    } else {
      btn.textContent = `Adquirir — $${item.price}`;
    }

    btn.onclick = () => {
      if (item.kind === 'weapon') onBuyWeapon(item.id);
      else onBuyItem(item.supplyKey);
    };
  }

  // ================= PLACAR PROFISSIONAL =================
  function renderScoreboard({ players, playerId, roomCode, timerText }) {
    const tbody = document.getElementById('sb-body');
    if (!tbody) return;
    const roomEl = document.getElementById('sb-room-label');
    const timeEl = document.getElementById('sb-time-label');
    const cntEl = document.getElementById('sb-players-label');

    const rows = Object.entries(players)
      .map(([id, p]) => ({ id, ...p }))
      .sort((a, b) => (b.kills || 0) - (a.kills || 0));

    if (roomEl) roomEl.textContent = roomCode || 'SOLO';
    if (timeEl) timeEl.textContent = timerText || '03:00';
    if (cntEl) cntEl.textContent = String(rows.length);

    tbody.innerHTML = rows.map((p, idx) => {
      const kd = p.deaths > 0 ? (p.kills / p.deaths).toFixed(2) : String(p.kills || 0);
      const lat = typeof p.latency === 'number' ? `${p.latency} ms` : '--';
      return `
        <tr class="${p.id === playerId ? 'me' : ''}">
          <td>#${idx + 1}</td>
          <td>${escapeHtml(p.name)}${p.id === playerId ? ' (Você)' : ''}</td>
          <td class="num">${p.kills || 0}</td>
          <td class="num">${p.deaths || 0}</td>
          <td class="num">${kd}</td>
          <td class="num">${lat}</td>
        </tr>`;
    }).join('');
  }

  // ================= LOBBY DEDICADO =================
  function updateLobby({ roomCode, players, playerId, isHost, statusText }) {
    const codeEl = document.getElementById('lobby-code-display');
    const countEl = document.getElementById('lobby-count');
    const listEl = document.getElementById('lobby-participants');
    const connEl = document.getElementById('lobby-conn-text');
    if (codeEl) codeEl.textContent = roomCode || '----';
    if (connEl && statusText) connEl.textContent = statusText;

    const rows = Object.entries(players || {}).map(([id, p]) => ({ id, ...p }));
    if (countEl) countEl.textContent = String(rows.length);
    if (listEl) {
      listEl.innerHTML = rows.map((p, idx) => `
        <div class="lobby-player-row ${p.id === playerId ? 'me' : ''}">
          <span><strong>${escapeHtml(p.name)}</strong>${p.id === playerId ? ' (Você)' : ''}</span>
          ${(idx === 0 || (p.id === playerId && isHost)) ? '<span class="role-tag">Anfitrião</span>' : '<span style="font-size:0.7rem;color:var(--success);">Pronto</span>'}
        </div>
      `).join('');
    }
  }

  function initSettingsBindings() {
    // Abas de configuração
    document.querySelectorAll('.settings-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const key = tab.dataset.stab;
        document.querySelectorAll('.settings-tab').forEach(t => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.settings-pane').forEach(p => p.classList.toggle('active', p.dataset.spane === key));
      });
    });

    const syncForm = () => {
      document.getElementById('set-rotate-hint').checked = prefs.rotateHint;
      document.getElementById('set-music').checked = prefs.music;
      document.getElementById('set-sfx').checked = prefs.sfx;
      document.getElementById('set-volume').value = String(prefs.volume);
      document.getElementById('set-vol-val').textContent = `${prefs.volume}%`;
      document.getElementById('set-quality').value = prefs.quality;
      document.getElementById('set-fx').checked = prefs.fx;
      document.getElementById('set-hud-scale').value = String(prefs.hudScale);
      document.getElementById('set-hud-scale-val').textContent = `${prefs.hudScale}%`;
      document.getElementById('set-hud-op').value = String(prefs.hudOpacity);
      document.getElementById('set-hud-op-val').textContent = `${prefs.hudOpacity}%`;
      document.getElementById('set-font-size').value = String(prefs.fontSize);
      document.getElementById('set-reduce-motion').checked = prefs.reduceMotion;

      document.getElementById('set-ch-color').value = prefs.chColor || '#22c55e';
      document.getElementById('set-ch-len').value = String(prefs.chLen ?? 8);
      document.getElementById('set-ch-len-val').textContent = `${prefs.chLen ?? 8}px`;
      document.getElementById('set-ch-thick').value = String(prefs.chThick ?? 2);
      document.getElementById('set-ch-thick-val').textContent = `${prefs.chThick ?? 2}px`;
      document.getElementById('set-ch-gap').value = String(prefs.chGap ?? 5);
      document.getElementById('set-ch-gap-val').textContent = `${prefs.chGap ?? 5}px`;
      document.getElementById('set-ch-dot').checked = prefs.chDot !== false;

      document.querySelectorAll('#ch-color-swatches .color-swatch').forEach(sw => {
        sw.classList.toggle('active', sw.dataset.color.toLowerCase() === (prefs.chColor || '').toLowerCase());
      });
    };

    const readAndApply = () => {
      prefs.rotateHint = document.getElementById('set-rotate-hint').checked;
      prefs.music = document.getElementById('set-music').checked;
      prefs.sfx = document.getElementById('set-sfx').checked;
      prefs.volume = Number(document.getElementById('set-volume').value);
      prefs.quality = document.getElementById('set-quality').value;
      prefs.fx = document.getElementById('set-fx').checked;
      prefs.hudScale = Number(document.getElementById('set-hud-scale').value);
      prefs.hudOpacity = Number(document.getElementById('set-hud-op').value);
      prefs.fontSize = document.getElementById('set-font-size').value;
      prefs.reduceMotion = document.getElementById('set-reduce-motion').checked;

      prefs.chColor = document.getElementById('set-ch-color').value;
      prefs.chLen = Number(document.getElementById('set-ch-len').value);
      prefs.chThick = Number(document.getElementById('set-ch-thick').value);
      prefs.chGap = Number(document.getElementById('set-ch-gap').value);
      prefs.chDot = document.getElementById('set-ch-dot').checked;

      document.getElementById('set-vol-val').textContent = `${prefs.volume}%`;
      document.getElementById('set-hud-scale-val').textContent = `${prefs.hudScale}%`;
      document.getElementById('set-hud-op-val').textContent = `${prefs.hudOpacity}%`;
      document.getElementById('set-ch-len-val').textContent = `${prefs.chLen}px`;
      document.getElementById('set-ch-thick-val').textContent = `${prefs.chThick}px`;
      document.getElementById('set-ch-gap-val').textContent = `${prefs.chGap}px`;

      document.querySelectorAll('#ch-color-swatches .color-swatch').forEach(sw => {
        sw.classList.toggle('active', sw.dataset.color.toLowerCase() === prefs.chColor.toLowerCase());
      });

      savePrefs();
      applyPrefs();
    };

    document.getElementById('ch-color-swatches')?.addEventListener('click', (e) => {
      const sw = e.target.closest('.color-swatch');
      if (!sw) return;
      document.getElementById('set-ch-color').value = sw.dataset.color;
      readAndApply();
    });

    ['set-rotate-hint', 'set-music', 'set-sfx', 'set-volume', 'set-quality', 'set-fx', 'set-hud-scale', 'set-hud-op', 'set-font-size', 'set-reduce-motion', 'set-ch-color', 'set-ch-len', 'set-ch-thick', 'set-ch-gap', 'set-ch-dot'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', readAndApply);
      if (el) el.addEventListener('change', readAndApply);
    });

    document.getElementById('btn-set-fullscreen')?.addEventListener('click', toggleFullscreen);
    document.getElementById('btn-menu-fullscreen')?.addEventListener('click', toggleFullscreen);

    document.getElementById('btn-open-settings')?.addEventListener('click', () => { syncForm(); openModal('settings-modal'); });
    document.getElementById('btn-open-settings-top')?.addEventListener('click', () => { syncForm(); openModal('settings-modal'); });
    document.getElementById('btn-close-settings')?.addEventListener('click', () => closeModal('settings-modal'));
    document.getElementById('btn-save-settings')?.addEventListener('click', () => {
      readAndApply();
      closeModal('settings-modal');
      showToast('Configurações salvas.');
    });
    document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
      prefs = { ...DEFAULT_PREFS };
      savePrefs();
      applyPrefs();
      syncForm();
      showToast('Configurações restauradas para o padrão.');
    });

    document.getElementById('btn-open-help')?.addEventListener('click', () => openModal('help-modal'));
    document.getElementById('btn-close-help')?.addEventListener('click', () => closeModal('help-modal'));
    document.getElementById('btn-open-credits')?.addEventListener('click', () => openModal('credits-modal'));
    document.getElementById('btn-close-credits')?.addEventListener('click', () => closeModal('credits-modal'));

    // Categorias da loja
    document.getElementById('shop-cats')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      selectedShopCat = btn.dataset.cat;
      document.querySelectorAll('#shop-cats .tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      window.dispatchEvent(new Event('cs-shop-refresh'));
    });

    // Atualiza miniatura do card assim que o preview 3D capturar a imagem da arma
    window.addEventListener('cs-thumb-ready', (e) => {
      const wid = e.detail?.weaponId;
      const thumb = wid && window.CSWeapon3D?.getThumbnail?.(wid);
      const cardSil = document.querySelector(`[data-shop-id="${wid}"] .shop-card-sil`);
      if (thumb && cardSil) {
        cardSil.innerHTML = `<img src="${thumb}" alt="" style="max-height:44px;max-width:100%;object-fit:contain;" />`;
      }
    });

    syncForm();
    applyPrefs();
  }

  function finishLoading() {
    const fill = document.getElementById('loading-fill');
    const text = document.getElementById('loading-text');
    const screen = document.getElementById('loading-screen');
    if (fill) fill.style.width = '100%';
    if (text) text.textContent = 'Pronto.';
    setTimeout(() => { if (screen) screen.classList.add('hidden'); }, 240);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSettingsBindings();
    finishLoading();
  });

  return {
    getPrefs: () => ({ ...prefs }),
    openModal,
    closeModal,
    closeAllModals,
    showToast,
    setMenuConnStatus,
    toggleFullscreen,
    renderShop,
    renderScoreboard,
    updateLobby
  };
})();
