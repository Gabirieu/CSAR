// Regras puras de combate virtual do CSAR (TS1).
// Sem dependência de DOM, rede ou navegador — determinísticas e testáveis isoladamente.
// Desenvolvido pela FGDeveloper's.

import type { ValidationResult, WeaponCategory } from './types.js';

export const ARMOR_ABSORB: Readonly<Record<WeaponCategory, number>> = {
  pistol: 0.55,
  smg: 0.55,
  shotgun: 0.50,
  rifle: 0.40,
  heavy: 0.38,
  sniper: 0.22
};

export interface DamageResult {
  readonly hpLoss: number;
  readonly armorLoss: number;
}

export interface SoloTargetHitResult {
  readonly eliminated: boolean;
  readonly remainingHp: number;
}

export interface DamagePayload {
  readonly damage: number;
  readonly category: WeaponCategory;
  readonly isHeadshot: boolean;
  readonly shooterId: string;
  readonly shooterName: string;
  readonly weaponShort: string;
}

const VALID_CATEGORIES = new Set<string>(Object.keys(ARMOR_ABSORB));

export function isWeaponCategory(value: unknown): value is WeaponCategory {
  return typeof value === 'string' && VALID_CATEGORIES.has(value);
}

/**
 * Calcula dano real considerando categoria da arma, headshot e colete restante.
 */
export function computeDamage(
  rawDamage: number,
  armor: number,
  category: WeaponCategory = 'rifle',
  isHeadshot = false
): DamageResult {
  const base = Math.max(1, Math.round(Number(rawDamage) || 25));
  const safeArmor = Math.max(0, Math.round(Number(armor) || 0));
  if (safeArmor <= 0) {
    return { hpLoss: base, armorLoss: 0 };
  }
  const baseRatio = ARMOR_ABSORB[category] ?? 0.40;
  const ratio = isHeadshot ? Math.min(0.30, baseRatio * 0.7) : baseRatio;
  const absorbed = Math.min(safeArmor, Math.round(base * ratio));
  const hpLoss = Math.max(1, base - absorbed);
  return { hpLoss, armorLoss: absorbed };
}

/**
 * Valida payload de dano recebido de evento local ou de rede.
 */
export function validateDamagePayload(raw: unknown): ValidationResult<DamagePayload> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Payload de dano inválido'] };
  }
  const p = raw as Record<string, unknown>;
  const dmg = Number(p.damage);
  if (!Number.isFinite(dmg) || dmg <= 0 || dmg > 500) {
    errors.push('damage fora do intervalo permitido (1..500)');
  }
  const category: WeaponCategory = isWeaponCategory(p.category) ? p.category : 'rifle';
  const isHeadshot = Boolean(p.isHeadshot);
  const shooterId = typeof p.shooterId === 'string' && p.shooterId.trim() ? p.shooterId.trim().slice(0, 64) : 'env';
  const shooterName = typeof p.shooterName === 'string' && p.shooterName.trim() ? p.shooterName.trim().slice(0, 32) : 'Operador';
  const weaponShort = typeof p.weaponShort === 'string' && p.weaponShort.trim() ? p.weaponShort.trim().slice(0, 24) : 'AR';

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { damage: Math.round(dmg), category, isHeadshot, shooterId, shooterName, weaponShort },
    errors: []
  };
}

/**
 * Controlador puro de HP de alvos virtuais no Modo Solo.
 */
export function createSoloTargetTracker(initialHp = 100) {
  const hpByKey = new Map<string, number>();

  return {
    hit(targetKey: string | number, damage: number, isHeadshot: boolean): SoloTargetHitResult {
      const key = String(targetKey ?? '0');
      const cur = hpByKey.get(key) ?? initialHp;
      const next = Math.max(0, cur - Math.max(1, Math.round(damage)));
      if (next <= 0 || (isHeadshot && damage >= initialHp)) {
        hpByKey.set(key, initialHp);
        return { eliminated: true, remainingHp: 0 };
      }
      hpByKey.set(key, next);
      return { eliminated: false, remainingHp: next };
    },
    reset() {
      hpByKey.clear();
    }
  };
}

/**
 * Deduplicador com teto fixo para evitar contagem dupla de eliminações.
 */
export function createEliminationDeduplicator(maxEntries = 200) {
  const seen = new Set<string>();

  return {
    claim(elimId: string): boolean {
      const id = String(elimId || '').trim();
      if (!id) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      if (seen.size > maxEntries) {
        const first = seen.values().next().value;
        if (first !== undefined) seen.delete(first);
      }
      return true;
    },
    reset() {
      seen.clear();
    }
  };
}
