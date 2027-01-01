// Contratos de tipos centrais do domínio do CSAR (TS1).
// Define unions para categorias, slots, clipes glTF, fases de partida e IDs de áudio.
// Desenvolvido pela FGDeveloper's.

export type WeaponCategory = 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'sniper' | 'heavy';

export type WeaponSlot = 'primary' | 'secondary';

export type WeaponSoundGroup = 'pistol' | 'revolver' | 'smg' | 'shotgun' | 'rifle' | 'sniper' | 'heavy';

export type ClipName = 'idle' | 'draw' | 'fire' | 'reload' | 'holster';

export type MatchPhase = 'lobby' | 'countdown' | 'playing' | 'results' | 'closed';

export type AudioEffectId =
  | 'ui-click'
  | 'ui-select'
  | 'gear-equip'
  | 'shop-buy'
  | 'shop-deny'
  | 'target-hit'
  | 'round-start'
  | 'victory'
  | 'defeat'
  | 'menu-ambience'
  | 'shot-pistol'
  | 'reload-pistol'
  | 'shot-revolver'
  | 'reload-revolver'
  | 'shot-smg'
  | 'reload-smg'
  | 'shot-shotgun'
  | 'reload-shotgun'
  | 'shot-rifle'
  | 'reload-rifle'
  | 'shot-sniper'
  | 'reload-sniper'
  | 'shot-heavy'
  | 'reload-heavy';

export interface AudioCatalogEntry {
  readonly id: AudioEffectId;
  readonly category: string;
  readonly channels: 'mono' | 'stereo';
  readonly vol: number;
  readonly loop?: boolean;
  readonly indexedVariants?: boolean;
  readonly files: readonly string[];
}

export interface AudioManifestEntry {
  readonly category: string;
  readonly channels: 'mono' | 'stereo';
  readonly volume: number;
  readonly loop?: boolean;
  readonly files: readonly string[];
}

export interface AudioManifest {
  readonly version: string;
  readonly format: 'mp3';
  readonly sampleRate: number;
  readonly bitrate: string;
  readonly catalog: Readonly<Record<AudioEffectId, AudioManifestEntry>>;
}

export interface GltfClipRange {
  readonly startFrame: number;
  readonly endFrame: number;
  readonly fps?: number;
}

export interface GltfAssetContract {
  readonly id: string;
  readonly modelPath: string;
  readonly scale: number;
  readonly pos: readonly [number, number, number];
  readonly rot: readonly [number, number, number];
  readonly clips?: Partial<Record<ClipName, GltfClipRange | string>>;
}

export interface WeaponCatalogEntry {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly category: WeaponCategory;
  readonly slot: WeaponSlot;
  readonly sound: WeaponSoundGroup;
  readonly price: number;
  readonly damage: number;
  readonly mag: number;
  readonly reserve: number;
  readonly reloadMs: number;
  readonly rpm: number;
  readonly model: string;
}

export interface UserPreferences {
  readonly masterVolume: number;
  readonly musicEnabled: boolean;
  readonly sfxEnabled: boolean;
  readonly crosshairColor: string;
  readonly crosshairSize: number;
  readonly reducedMotion: boolean;
  readonly graphicsQuality: 'low' | 'medium' | 'high';
}

export interface ValidationResult<T> {
  readonly ok: boolean;
  readonly value?: T;
  readonly errors: readonly string[];
}
