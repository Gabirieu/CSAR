// ================= CSAR 3.0 — MÓDULO DE COMBATE, DANO, COLETE E RESPAWN =================
window.CSCombat = (() => {
  // Taxa de absorção do colete por categoria de arma (penetracao real por classe)
  const ARMOR_ABSORB = {
    pistol: 0.55,
    smg: 0.55,
    shotgun: 0.50,
    rifle: 0.40,
    heavy: 0.38,
    sniper: 0.22
  };

  const processedElims = new Set();
  const soloTargetHp = new Map();
  let respawnTimerId = null;

  function resetMatchState() {
    processedElims.clear();
    soloTargetHp.clear();
    if (respawnTimerId) {
      clearInterval(respawnTimerId);
      respawnTimerId = null;
    }
  }

  /**
   * Calcula dano real considerando categoria da arma, headshot e colete restante.
   */
  function computeDamage(rawDamage, armor, category = 'rifle', isHeadshot = false) {
    const base = Math.max(1, Math.round(Number(rawDamage) || 25));
    if (armor <= 0) {
      return { hpLoss: base, armorLoss: 0 };
    }
    const baseRatio = ARMOR_ABSORB[category] ?? 0.40;
    const ratio = isHeadshot ? Math.min(0.30, baseRatio * 0.7) : baseRatio;
    const absorbed = Math.min(armor, Math.round(base * ratio));
    const hpLoss = Math.max(1, base - absorbed);
    return { hpLoss, armorLoss: absorbed };
  }

  /**
   * Aplica dano em alvo virtual no Modo Solo com HP real (100 HP por alvo).
   * Retorna { eliminated, remainingHp }.
   */
  function applySoloTargetHit(targetKey, damage, isHeadshot) {
    const key = String(targetKey ?? '0');
    const cur = soloTargetHp.has(key) ? soloTargetHp.get(key) : 100;
    const next = Math.max(0, cur - damage);
    if (next <= 0 || isHeadshot && damage >= 100) {
      soloTargetHp.set(key, 100);
      return { eliminated: true, remainingHp: 0 };
    }
    soloTargetHp.set(key, next);
    return { eliminated: false, remainingHp: next };
  }

  /**
   * Deduplica eventos de eliminação (evita contagem dupla de kill/morte no multiplayer).
   */
  function claimElimination(elimId) {
    const id = String(elimId || '');
    if (!id) return true;
    if (processedElims.has(id)) return false;
    processedElims.add(id);
    if (processedElims.size > 200) {
      const first = processedElims.values().next().value;
      processedElims.delete(first);
    }
    return true;
  }

  /**
   * Gera identificador único por eliminação para sincronização segura via MQTT.
   */
  function makeElimId(shooterId, victimId) {
    return `${shooterId}_${victimId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  }

  /**
   * Aplica dano ao jogador local com proteção contra morte duplicada e proteção de spawn.
   */
  function applyLocalDamage(state, payload, callbacks) {
    const now = Date.now();
    if (!state.inGame || state.lockedOut || state.hp <= 0) return false;
    if (state.invulnUntil && now < state.invulnUntil) return false;

    const { damage, category, shooterId, shooterName, weaponShort, isHeadshot } = payload;
    const { hpLoss, armorLoss } = computeDamage(damage, state.armor, category, isHeadshot);

    state.armor = Math.max(0, state.armor - armorLoss);
    state.hp = Math.max(0, state.hp - hpLoss);
    callbacks.onDamaged?.({ hpLoss, armorLoss });

    if (state.hp <= 0) {
      state.lockedOut = true;
      state.deaths = (state.deaths || 0) + 1;
      if (state.players[state.playerId]) {
        state.players[state.playerId].deaths = state.deaths;
      }

      const elimId = makeElimId(shooterId || 'env', state.playerId);
      // Marca como já contabilizado localmente para nunca somar morte duplicada no eco MQTT
      claimElimination(elimId);

      callbacks.onEliminated?.({ elimId, shooterId, shooterName, weaponShort, isHeadshot });
      showDeathScreen(state, { shooterName, weaponShort, isHeadshot }, callbacks);
    }
    return true;
  }

  /**
   * Exibe a tela cinematográfica "SE FODEU" com contagem de cooldown e botão manual de RESPAWN.
   */
  function showDeathScreen(state, info, callbacks) {
    const overlay = document.getElementById('respawn-overlay');
    const sub = document.getElementById('respawn-sub');
    const countEl = document.getElementById('respawn-countdown');
    const btnRespawn = document.getElementById('btn-respawn');
    if (!overlay) return;

    if (respawnTimerId) {
      clearInterval(respawnTimerId);
      respawnTimerId = null;
    }

    const hsTag = info.isHeadshot ? ' • HEADSHOT' : '';
    if (sub) sub.textContent = `Eliminado por ${info.shooterName || 'Adversário'} [${info.weaponShort || 'ARMA'}]${hsTag}`;

    let sec = 3;
    if (countEl) countEl.textContent = `Aguarde ${sec}s...`;
    if (btnRespawn) {
      btnRespawn.disabled = true;
      btnRespawn.textContent = `Respawn (${sec}s)`;
    }
    overlay.style.display = 'flex';

    respawnTimerId = setInterval(() => {
      sec--;
      if (sec <= 0) {
        clearInterval(respawnTimerId);
        respawnTimerId = null;
        if (countEl) countEl.textContent = 'Pronto para retornar ao combate';
        if (btnRespawn) {
          btnRespawn.disabled = false;
          btnRespawn.textContent = 'RESPAWN';
        }
      } else {
        if (countEl) countEl.textContent = `Aguarde ${sec}s...`;
        if (btnRespawn) btnRespawn.textContent = `Respawn (${sec}s)`;
      }
    }, 1000);

    if (btnRespawn) {
      btnRespawn.onclick = () => {
        if (btnRespawn.disabled) return;
        completeRespawn(state, callbacks);
      };
    }
  }

  function completeRespawn(state, callbacks) {
    if (respawnTimerId) {
      clearInterval(respawnTimerId);
      respawnTimerId = null;
    }
    const overlay = document.getElementById('respawn-overlay');
    if (overlay) overlay.style.display = 'none';

    state.hp = 100;
    state.armor = 100;
    state.lockedOut = false;
    // 2.5 segundos de proteção de spawn contra morte instantânea duplicada
    state.invulnUntil = Date.now() + 2500;
    callbacks?.onRespawn?.();
  }

  return {
    resetMatchState,
    computeDamage,
    applySoloTargetHit,
    claimElimination,
    makeElimId,
    applyLocalDamage,
    showDeathScreen,
    completeRespawn
  };
})();
