// Validação em tempo de execução de preferências salvas e contratos de armas/glTF (TS1).
// Tolera dados legados no localStorage e garante limites seguros para o runtime.
// Desenvolvido pela FGDeveloper's.

import type { UserPreferences, ValidationResult, WeaponCatalogEntry, WeaponSoundGroup } from './types.js';
import { isWeaponCategory } from './combat.js';

const VALID_SLOTS = new Set(['primary', 'secondary']);
const VALID_SOUNDS = new Set<WeaponSoundGroup>(['pistol', 'revolver', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy']);
const VALID_QUALITIES = new Set(['low', 'medium', 'high']);
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export const DEFAULT_PREFERENCES: Readonly<UserPreferences> = {
  masterVolume: 1.0,
  musicEnabled: true,
  sfxEnabled: true,
  crosshairColor: '#ff3b30',
  crosshairSize: 1,
  reducedMotion: false,
  graphicsQuality: 'high'
};

/**
 * Normaliza preferências de usuário (incluindo formatos antigos ou parciais do localStorage).
 */
export function parseUserPreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFERENCES };
  const p = raw as Record<string, unknown>;

  const rawVol = Number(p.masterVolume ?? p.volume);
  const masterVolume = Number.isFinite(rawVol) ? Math.max(0, Math.min(1, rawVol)) : DEFAULT_PREFERENCES.masterVolume;

  const musicEnabled = typeof p.musicEnabled === 'boolean'
    ? p.musicEnabled
    : typeof p.music === 'boolean'
      ? p.music
      : DEFAULT_PREFERENCES.musicEnabled;

  const sfxEnabled = typeof p.sfxEnabled === 'boolean'
    ? p.sfxEnabled
    : typeof p.sfx === 'boolean'
      ? p.sfx
      : DEFAULT_PREFERENCES.sfxEnabled;

  const colorStr = typeof p.crosshairColor === 'string' ? p.crosshairColor.trim() : '';
  const crosshairColor = HEX_COLOR_RE.test(colorStr) ? colorStr : DEFAULT_PREFERENCES.crosshairColor;

  const rawSize = Number(p.crosshairSize);
  const crosshairSize = Number.isFinite(rawSize) ? Math.max(0.6, Math.min(2.0, rawSize)) : DEFAULT_PREFERENCES.crosshairSize;

  const reducedMotion = Boolean(p.reducedMotion);

  const q = typeof p.graphicsQuality === 'string' ? p.graphicsQuality.toLowerCase() : '';
  const graphicsQuality = VALID_QUALITIES.has(q) ? (q as UserPreferences['graphicsQuality']) : DEFAULT_PREFERENCES.graphicsQuality;

  return { masterVolume, musicEnabled, sfxEnabled, crosshairColor, crosshairSize, reducedMotion, graphicsQuality };
}

/**
 * Valida contrato de entrada do catálogo de armas e referência de modelo glTF (.glb).
 */
export function validateWeaponContract(raw: unknown): ValidationResult<WeaponCatalogEntry> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Entrada de arma inválida'] };
  }
  const w = raw as Record<string, unknown>;
  if (typeof w.id !== 'string' || !/^[a-z0-9-]+$/i.test(w.id)) errors.push('id inválido');
  if (typeof w.name !== 'string' || !w.name.trim()) errors.push('name ausente');
  if (typeof w.shortName !== 'string' || !w.shortName.trim()) errors.push('shortName ausente');
  if (!isWeaponCategory(w.category)) errors.push(`category inválida: ${String(w.category)}`);
  if (typeof w.slot !== 'string' || !VALID_SLOTS.has(w.slot)) errors.push(`slot inválido: ${String(w.slot)}`);
  if (typeof w.sound !== 'string' || !VALID_SOUNDS.has(w.sound as WeaponSoundGroup)) errors.push(`sound inválido: ${String(w.sound)}`);
  if (typeof w.model !== 'string' || !/^assets\/models\/[a-z0-9/_-]+\.glb$/i.test(w.model)) errors.push(`model glTF inválido: ${String(w.model)}`);

  for (const field of ['price', 'damage', 'mag', 'reserve', 'reloadMs', 'rpm'] as const) {
    const val = Number(w[field]);
    if (!Number.isFinite(val) || val < 0) errors.push(`${field} inválido`);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: w as unknown as WeaponCatalogEntry, errors: [] };
}
