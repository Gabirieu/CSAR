// Controlador de perfil adaptativo de desempenho (GPU/VRAM/Áudio) e detecção de AR (P08).
// Aplica histerese sobre tempo de quadro para evitar oscilação de qualidade,
// limita cache de modelos/áudio com descarte LRU e oferece fallback virtual quando WebXR não existe.
// Desenvolvido pela FGDeveloper's.

export type QualityTier = 'high' | 'medium' | 'eco' | 'fallback2d';

export interface QualityBudget {
  readonly tier: QualityTier;
  readonly maxPixelRatio: number;
  readonly maxActiveMonsters: number;
  readonly maxCachedModels: number;
  readonly maxCachedAudioBuffers: number;
  readonly enable3D: boolean;
}

export const QUALITY_BUDGETS: Readonly<Record<QualityTier, QualityBudget>> = {
  high: {
    tier: 'high',
    maxPixelRatio: 1.5,
    maxActiveMonsters: 3,
    maxCachedModels: 8,
    maxCachedAudioBuffers: 32,
    enable3D: true
  },
  medium: {
    tier: 'medium',
    maxPixelRatio: 1.25,
    maxActiveMonsters: 3,
    maxCachedModels: 6,
    maxCachedAudioBuffers: 24,
    enable3D: true
  },
  eco: {
    tier: 'eco',
    maxPixelRatio: 1.0,
    maxActiveMonsters: 2,
    maxCachedModels: 4,
    maxCachedAudioBuffers: 16,
    enable3D: true
  },
  fallback2d: {
    tier: 'fallback2d',
    maxPixelRatio: 1.0,
    maxActiveMonsters: 2,
    maxCachedModels: 0,
    maxCachedAudioBuffers: 12,
    enable3D: false
  }
};

const TIER_ORDER: readonly QualityTier[] = ['high', 'medium', 'eco', 'fallback2d'];

export interface HysteresisOptions {
  readonly initialTier?: QualityTier;
  readonly downgradeFrameMs?: number;
  readonly upgradeFrameMs?: number;
  readonly consecutiveSamples?: number;
}

export function createAdaptiveQualityController(opts: HysteresisOptions = {}) {
  let tierIndex = TIER_ORDER.indexOf(opts.initialTier ?? 'high');
  if (tierIndex < 0) tierIndex = 0;

  const downgradeMs = opts.downgradeFrameMs ?? 38;
  const upgradeMs = opts.upgradeFrameMs ?? 19;
  const needed = Math.max(3, opts.consecutiveSamples ?? 6);

  let slowStreak = 0;
  let fastStreak = 0;

  function recordFrameMs(frameMs: number): QualityBudget {
    if (!Number.isFinite(frameMs) || frameMs < 0) return getBudget();

    if (frameMs >= downgradeMs) {
      slowStreak++;
      fastStreak = 0;
      if (slowStreak >= needed && tierIndex < TIER_ORDER.length - 1) {
        tierIndex++;
        slowStreak = 0;
      }
    } else if (frameMs <= upgradeMs) {
      fastStreak++;
      slowStreak = 0;
      // Nunca sai automaticamente de fallback2d (evita loop quando WebGL falhou)
      if (fastStreak >= needed && tierIndex > 0 && TIER_ORDER[tierIndex] !== 'fallback2d') {
        tierIndex--;
        fastStreak = 0;
      }
    } else {
      slowStreak = 0;
      fastStreak = 0;
    }

    return getBudget();
  }

  function forceFallback2D(): QualityBudget {
    tierIndex = TIER_ORDER.indexOf('fallback2d');
    slowStreak = 0;
    fastStreak = 0;
    return getBudget();
  }

  function getBudget(): QualityBudget {
    return QUALITY_BUDGETS[TIER_ORDER[tierIndex]!]!;
  }

  return { recordFrameMs, forceFallback2D, getBudget };
}

/**
 * Cache LRU genérico com teto rígido e callback de descarte (VRAM / AudioBuffer).
 */
export function createBoundedResourceCache<T>(maxEntries: number, onDispose: (key: string, value: T) => void) {
  const cap = Math.max(1, maxEntries);
  const store = new Map<string, T>();

  function get(key: string): T | undefined {
    const val = store.get(key);
    if (val === undefined) return undefined;
    store.delete(key);
    store.set(key, val);
    return val;
  }

  function set(key: string, value: T): void {
    if (store.has(key)) {
      const prev = store.get(key)!;
      if (prev !== value) onDispose(key, prev);
      store.delete(key);
    }
    store.set(key, value);
    while (store.size > cap) {
      const oldestKey = store.keys().next().value;
      if (oldestKey === undefined) break;
      const oldestVal = store.get(oldestKey)!;
      store.delete(oldestKey);
      onDispose(oldestKey, oldestVal);
    }
  }

  function clear(): void {
    for (const [k, v] of store.entries()) onDispose(k, v);
    store.clear();
  }

  return { get, set, clear, size: () => store.size };
}

export type ArMode = 'webxr-hit-test' | 'virtual-arena';

export interface ArCapability {
  readonly mode: ArMode;
  readonly webXrAvailable: boolean;
  readonly reason: string;
}

/**
 * Detecta suporte WebXR 'immersive-ar' em runtime sem abrir câmera automaticamente.
 * Quando indisponível, retorna 'virtual-arena' como fallback determinístico.
 */
export async function probeArCapability(xrLike?: { isSessionSupported?: (mode: string) => Promise<boolean> } | null): Promise<ArCapability> {
  if (!xrLike || typeof xrLike.isSessionSupported !== 'function') {
    return { mode: 'virtual-arena', webXrAvailable: false, reason: 'WebXR indisponível neste navegador' };
  }
  try {
    const supported = await xrLike.isSessionSupported('immersive-ar');
    if (supported) {
      return { mode: 'webxr-hit-test', webXrAvailable: true, reason: 'WebXR immersive-ar suportado' };
    }
    return { mode: 'virtual-arena', webXrAvailable: false, reason: 'Sessão immersive-ar não suportada' };
  } catch {
    return { mode: 'virtual-arena', webXrAvailable: false, reason: 'Falha ao consultar WebXR; usando arena virtual' };
  }
}
