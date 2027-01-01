// Catálogo tipado de áudio do CSAR (TS1).
// Preserva os 24 IDs oficiais, as 10 faixas tratadas (-r2) e a ordem exata das variantes
// selecionadas por índice (ex.: target-hit[0]=corpo, target-hit[1]=headshot).
// Desenvolvido pela FGDeveloper's.

import type { AudioCatalogEntry, AudioEffectId, AudioManifest, ValidationResult } from './types.js';

export const INDEXED_VARIANT_EFFECTS: ReadonlySet<AudioEffectId> = new Set<AudioEffectId>([
  'target-hit'
]);

export const AUDIO_CATALOG: Readonly<Record<AudioEffectId, AudioCatalogEntry>> = {
  'ui-click': {
    id: 'ui-click', category: 'interface', channels: 'mono', vol: 0.52,
    files: ['assets/audio/interface/ui-click-r2.mp3']
  },
  'ui-select': {
    id: 'ui-select', category: 'interface', channels: 'mono', vol: 0.52,
    files: ['assets/audio/interface/ui-select.mp3']
  },
  'gear-equip': {
    id: 'gear-equip', category: 'equipment', channels: 'mono', vol: 0.72,
    files: ['assets/audio/equipment/gear-equip.mp3']
  },
  'shop-buy': {
    id: 'shop-buy', category: 'shop', channels: 'mono', vol: 0.75,
    files: ['assets/audio/shop/shop-buy.mp3']
  },
  'shop-deny': {
    id: 'shop-deny', category: 'shop', channels: 'mono', vol: 0.65,
    files: ['assets/audio/shop/shop-deny-r2.mp3']
  },
  'target-hit': {
    id: 'target-hit', category: 'virtual-targets', channels: 'mono', vol: 0.80,
    indexedVariants: true,
    // Ordem obrigatória: índice 0 = acerto comum, índice 1 = headshot
    files: [
      'assets/audio/virtual-targets/target-hit-1-r2.mp3',
      'assets/audio/virtual-targets/target-hit-2-r2.mp3'
    ]
  },
  'round-start': {
    id: 'round-start', category: 'notifications', channels: 'mono', vol: 0.78,
    files: [
      'assets/audio/notifications/round-start-1.mp3',
      'assets/audio/notifications/round-start-2.mp3'
    ]
  },
  'victory': {
    id: 'victory', category: 'notifications', channels: 'mono', vol: 0.82,
    files: [
      'assets/audio/notifications/victory-1.mp3',
      'assets/audio/notifications/victory-2.mp3'
    ]
  },
  'defeat': {
    id: 'defeat', category: 'notifications', channels: 'mono', vol: 0.80,
    files: [
      'assets/audio/notifications/defeat-1.mp3',
      'assets/audio/notifications/defeat-2.mp3'
    ]
  },
  'menu-ambience': {
    id: 'menu-ambience', category: 'ambience', channels: 'stereo', vol: 0.42, loop: true,
    files: [
      'assets/audio/ambience/menu-ambience-1.mp3',
      'assets/audio/ambience/menu-ambience-2.mp3'
    ]
  },
  'shot-pistol': {
    id: 'shot-pistol', category: 'weapons/pistols', channels: 'mono', vol: 0.88,
    files: ['assets/audio/weapons/pistols/pistol_shot.mp3']
  },
  'reload-pistol': {
    id: 'reload-pistol', category: 'weapons/pistols', channels: 'mono', vol: 0.82,
    files: ['assets/audio/weapons/pistols/pistol_reload-r2.mp3']
  },
  'shot-revolver': {
    id: 'shot-revolver', category: 'weapons/pistols', channels: 'mono', vol: 0.94,
    files: ['assets/audio/weapons/pistols/revolver_shot.mp3']
  },
  'reload-revolver': {
    id: 'reload-revolver', category: 'weapons/pistols', channels: 'mono', vol: 0.84,
    files: ['assets/audio/weapons/pistols/revolver_reload.mp3']
  },
  'shot-smg': {
    id: 'shot-smg', category: 'weapons/smgs', channels: 'mono', vol: 0.84,
    files: ['assets/audio/weapons/smgs/smg_shot.mp3']
  },
  'reload-smg': {
    id: 'reload-smg', category: 'weapons/smgs', channels: 'mono', vol: 0.82,
    files: ['assets/audio/weapons/smgs/smg_reload-r2.mp3']
  },
  'shot-shotgun': {
    id: 'shot-shotgun', category: 'weapons/shotguns', channels: 'mono', vol: 0.95,
    files: ['assets/audio/weapons/shotguns/shotgun_shot.mp3']
  },
  'reload-shotgun': {
    id: 'reload-shotgun', category: 'weapons/shotguns', channels: 'mono', vol: 0.84,
    files: ['assets/audio/weapons/shotguns/shotgun_reload-r2.mp3']
  },
  'shot-rifle': {
    id: 'shot-rifle', category: 'weapons/rifles', channels: 'mono', vol: 0.88,
    files: ['assets/audio/weapons/rifles/rifle_shot.mp3']
  },
  'reload-rifle': {
    id: 'reload-rifle', category: 'weapons/rifles', channels: 'mono', vol: 0.82,
    files: ['assets/audio/weapons/rifles/rifle_reload-r2.mp3']
  },
  'shot-sniper': {
    id: 'shot-sniper', category: 'weapons/snipers', channels: 'mono', vol: 0.98,
    files: ['assets/audio/weapons/snipers/sniper_shot.mp3']
  },
  'reload-sniper': {
    id: 'reload-sniper', category: 'weapons/snipers', channels: 'mono', vol: 0.85,
    files: ['assets/audio/weapons/snipers/sniper_reload-r2.mp3']
  },
  'shot-heavy': {
    id: 'shot-heavy', category: 'weapons/heavy', channels: 'mono', vol: 0.88,
    files: ['assets/audio/weapons/heavy/heavy_shot.mp3']
  },
  'reload-heavy': {
    id: 'reload-heavy', category: 'weapons/heavy', channels: 'mono', vol: 0.85,
    files: ['assets/audio/weapons/heavy/heavy_reload-r2.mp3']
  }
};

export const AUDIO_EFFECT_IDS = Object.keys(AUDIO_CATALOG) as readonly AudioEffectId[];

function normalizePath(p: string): string {
  return p.trim().replace(/^\/+/, '');
}

/**
 * Compara a lista de arquivos de um efeito contra o catálogo oficial.
 * Para efeitos com variantes selecionadas por índice (como target-hit), a ordem exata é obrigatória.
 */
export function compareVariantFiles(
  effectId: AudioEffectId,
  expectedFiles: readonly string[],
  actualFiles: readonly string[]
): { ok: boolean; reason?: string } {
  const exp = expectedFiles.map(normalizePath);
  const act = actualFiles.map(normalizePath);
  if (exp.length !== act.length) {
    return { ok: false, reason: `Quantidade divergente em '${effectId}': esperado=${exp.length} atual=${act.length}` };
  }

  if (INDEXED_VARIANT_EFFECTS.has(effectId)) {
    for (let i = 0; i < exp.length; i++) {
      if (exp[i] !== act[i]) {
        return {
          ok: false,
          reason: `Ordem de variante por índice violada em '${effectId}'[${i}]: esperado='${exp[i]}' atual='${act[i]}'`
        };
      }
    }
    return { ok: true };
  }

  const expSorted = [...exp].sort();
  const actSorted = [...act].sort();
  for (let i = 0; i < expSorted.length; i++) {
    if (expSorted[i] !== actSorted[i]) {
      return {
        ok: false,
        reason: `Conjunto de arquivos divergente em '${effectId}': esperado=[${expSorted.join(', ')}] atual=[${actSorted.join(', ')}]`
      };
    }
  }
  return { ok: true };
}

/**
 * Valida em tempo de execução o manifesto JSON de áudio contra o catálogo tipado.
 */
export function validateAudioManifest(raw: unknown): ValidationResult<AudioManifest> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Manifesto de áudio inválido: esperado objeto JSON'] };
  }
  const obj = raw as Record<string, unknown>;
  const catalog = obj.catalog;
  if (!catalog || typeof catalog !== 'object') {
    return { ok: false, errors: ['Manifesto de áudio sem campo catalog'] };
  }
  const catObj = catalog as Record<string, unknown>;

  for (const id of AUDIO_EFFECT_IDS) {
    const entry = catObj[id];
    if (!entry || typeof entry !== 'object') {
      errors.push(`ID ausente no manifesto de áudio: '${id}'`);
      continue;
    }
    const files = (entry as Record<string, unknown>).files;
    if (!Array.isArray(files) || files.length === 0 || !files.every((f) => typeof f === 'string')) {
      errors.push(`Campo files inválido em '${id}'`);
      continue;
    }
    const cmp = compareVariantFiles(id, AUDIO_CATALOG[id].files, files);
    if (!cmp.ok && cmp.reason) errors.push(cmp.reason);
  }

  return errors.length === 0
    ? { ok: true, value: raw as AudioManifest, errors: [] }
    : { ok: false, errors };
}

// Ponte de transição para o runtime legado no navegador (js/audio.js)
const g = globalThis as Record<string, unknown>;
if (typeof g.window !== 'undefined') {
  g.CSAudioCatalog = {
    AUDIO_CATALOG,
    INDEXED_VARIANT_EFFECTS,
    compareVariantFiles,
    validateAudioManifest
  };
}
