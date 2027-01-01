// Diretor de ritmo e máquina de estados dos NPCs virtuais na Arena Solo (P03).
// Opera 100% com semente determinística, sem câmera nem DOM, compatível com monster.glb.
// Desenvolvido pela FGDeveloper's.

export type NpcState = 'entering' | 'patrol' | 'approach' | 'strafe' | 'retreat' | 'returning' | 'eliminated';

export type PacingPhase = 'buildup' | 'peak' | 'relax';

export interface Vec2 {
  readonly x: number;
  readonly z: number;
}

export interface SpawnPoint {
  readonly id: string;
  readonly pos: Vec2;
  readonly cover: boolean;
}

export interface VirtualNpc {
  readonly id: string;
  readonly modelId: 'monster';
  state: NpcState;
  pos: Vec2;
  targetPos: Vec2;
  hp: number;
  maxHp: number;
  strafeDir: -1 | 1;
  stateTimerSec: number;
  spawnPointId: string;
}

export interface ArenaConfig {
  readonly seed: number;
  readonly maxVisibleNpcs: number;
  readonly minSpawnDist: number;
  readonly fovExcludeCos: number;
  readonly spawnPoints: readonly SpawnPoint[];
}

export const DEFAULT_ARENA_SPAWNS: readonly SpawnPoint[] = [
  { id: 'sp-norte-esq', pos: { x: -8, z: -12 }, cover: true },
  { id: 'sp-norte-dir', pos: { x: 8, z: -12 }, cover: true },
  { id: 'sp-leste', pos: { x: 11, z: -3 }, cover: false },
  { id: 'sp-oeste', pos: { x: -11, z: -3 }, cover: false },
  { id: 'sp-sul-esq', pos: { x: -7, z: 9 }, cover: true },
  { id: 'sp-sul-dir', pos: { x: 7, z: 9 }, cover: true }
];

/** PRNG determinístico (Mulberry32) para testes reproduzíveis por semente */
export function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function isInFrontFov(playerPos: Vec2, playerForward: Vec2, point: Vec2, fovExcludeCos: number): boolean {
  const dx = point.x - playerPos.x;
  const dz = point.z - playerPos.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.001) return true;
  const fLen = Math.hypot(playerForward.x, playerForward.z) || 1;
  const dot = ((dx / len) * (playerForward.x / fLen)) + ((dz / len) * (playerForward.z / fLen));
  return dot >= fovExcludeCos;
}

/**
 * Arena Solo virtual com diretor de ritmo (buildup -> peak -> relax),
 * seleção justa de pontos de spawn fora do FOV do jogador e teto rígido de NPCs.
 */
export function createSoloArena(partial: Partial<ArenaConfig> = {}) {
  const config: ArenaConfig = {
    seed: partial.seed ?? 20270101,
    maxVisibleNpcs: Math.max(1, Math.min(8, partial.maxVisibleNpcs ?? 3)),
    minSpawnDist: partial.minSpawnDist ?? 5.5,
    fovExcludeCos: partial.fovExcludeCos ?? 0.65,
    spawnPoints: partial.spawnPoints ?? DEFAULT_ARENA_SPAWNS
  };

  const rng = createSeededRng(config.seed);
  const npcs = new Map<string, VirtualNpc>();
  const spawnUsage = new Map<string, number>();

  let nextNpcSeq = 1;
  let elapsedSec = 0;
  let pacing: PacingPhase = 'buildup';
  let threat = 0;
  let spawnCooldownSec = 0.5;
  let eliminations = 0;

  function chooseSpawn(playerPos: Vec2, playerForward: Vec2): SpawnPoint | null {
    const candidates = config.spawnPoints.filter((sp) => {
      if (dist(playerPos, sp.pos) < config.minSpawnDist) return false;
      if (isInFrontFov(playerPos, playerForward, sp.pos, config.fovExcludeCos)) return false;
      for (const npc of npcs.values()) {
        if (npc.state !== 'eliminated' && dist(npc.pos, sp.pos) < 2.2) return false;
      }
      return true;
    });
    if (candidates.length === 0) return null;

    // Prefere pontos menos usados com leve desempate determinístico
    candidates.sort((a, b) => {
      const ua = spawnUsage.get(a.id) ?? 0;
      const ub = spawnUsage.get(b.id) ?? 0;
      if (ua !== ub) return ua - ub;
      return rng() - 0.5;
    });
    return candidates[0] ?? null;
  }

  function activeNpcs(): VirtualNpc[] {
    return [...npcs.values()].filter((n) => n.state !== 'eliminated');
  }

  function spawnOne(playerPos: Vec2, playerForward: Vec2): VirtualNpc | null {
    if (activeNpcs().length >= config.maxVisibleNpcs) return null;
    const sp = chooseSpawn(playerPos, playerForward);
    if (!sp) return null;

    spawnUsage.set(sp.id, (spawnUsage.get(sp.id) ?? 0) + 1);
    const id = `npc-${nextNpcSeq++}`;
    const npc: VirtualNpc = {
      id,
      modelId: 'monster',
      state: 'entering',
      pos: { x: sp.pos.x, z: sp.pos.z },
      targetPos: { x: sp.pos.x * 0.75, z: sp.pos.z * 0.75 },
      hp: 100,
      maxHp: 100,
      strafeDir: rng() < 0.5 ? -1 : 1,
      stateTimerSec: 0.8,
      spawnPointId: sp.id
    };
    npcs.set(id, npc);
    return npc;
  }

  function updatePacing(dtSec: number, playerHp: number) {
    const alive = activeNpcs().length;
    if (pacing === 'buildup') {
      threat = Math.min(100, threat + dtSec * (4 + alive * 3));
      if (threat >= 70) pacing = 'peak';
    } else if (pacing === 'peak') {
      threat = Math.min(100, threat + dtSec * 2);
      if (playerHp < 45 || threat >= 95) pacing = 'relax';
    } else {
      threat = Math.max(0, threat - dtSec * 14);
      if (threat <= 20) pacing = 'buildup';
    }
  }

  function stepNpc(npc: VirtualNpc, dtSec: number, playerPos: Vec2) {
    if (npc.state === 'eliminated') return;
    npc.stateTimerSec = Math.max(0, npc.stateTimerSec - dtSec);
    const dPlayer = dist(npc.pos, playerPos);

    if (npc.state === 'entering' && npc.stateTimerSec <= 0) {
      npc.state = 'approach';
      npc.stateTimerSec = 2.5;
    } else if (npc.state === 'approach') {
      if (dPlayer <= 5.0) {
        npc.state = 'strafe';
        npc.stateTimerSec = 2.2;
      } else {
        const speed = 2.4;
        const dx = (playerPos.x - npc.pos.x) / (dPlayer || 1);
        const dz = (playerPos.z - npc.pos.z) / (dPlayer || 1);
        npc.pos = { x: npc.pos.x + dx * speed * dtSec, z: npc.pos.z + dz * speed * dtSec };
      }
    } else if (npc.state === 'strafe') {
      const speed = 2.1;
      const dx = (playerPos.x - npc.pos.x) / (dPlayer || 1);
      const dz = (playerPos.z - npc.pos.z) / (dPlayer || 1);
      const sx = -dz * npc.strafeDir;
      const sz = dx * npc.strafeDir;
      npc.pos = { x: npc.pos.x + sx * speed * dtSec, z: npc.pos.z + sz * speed * dtSec };
      if (npc.stateTimerSec <= 0) {
        npc.state = npc.hp < 45 ? 'retreat' : 'patrol';
        npc.stateTimerSec = 1.8;
      }
    } else if (npc.state === 'retreat') {
      const speed = 2.6;
      const dx = (npc.pos.x - playerPos.x) / (dPlayer || 1);
      const dz = (npc.pos.z - playerPos.z) / (dPlayer || 1);
      npc.pos = { x: npc.pos.x + dx * speed * dtSec, z: npc.pos.z + dz * speed * dtSec };
      if (npc.stateTimerSec <= 0) {
        npc.state = 'returning';
        npc.stateTimerSec = 1.6;
      }
    } else if (npc.state === 'patrol' || npc.state === 'returning') {
      if (npc.stateTimerSec <= 0) {
        npc.strafeDir = npc.strafeDir === 1 ? -1 : 1;
        npc.state = 'approach';
        npc.stateTimerSec = 2.4;
      }
    }
  }

  function tick(dtSec: number, playerPos: Vec2 = { x: 0, z: 0 }, playerForward: Vec2 = { x: 0, z: -1 }, playerHp = 100) {
    const dt = Math.max(0.01, Math.min(0.25, dtSec));
    elapsedSec += dt;
    updatePacing(dt, playerHp);

    spawnCooldownSec = Math.max(0, spawnCooldownSec - dt);
    const targetCount = pacing === 'relax' ? 1 : config.maxVisibleNpcs;
    if (spawnCooldownSec <= 0 && activeNpcs().length < targetCount) {
      const created = spawnOne(playerPos, playerForward);
      spawnCooldownSec = created ? (pacing === 'peak' ? 1.4 : 2.2) : 0.8;
    }

    for (const npc of npcs.values()) {
      stepNpc(npc, dt, playerPos);
    }
  }

  function damageNpc(npcId: string, damage: number): { found: boolean; eliminated: boolean; hp: number } {
    const npc = npcs.get(npcId);
    if (!npc || npc.state === 'eliminated') return { found: false, eliminated: false, hp: 0 };
    npc.hp = Math.max(0, npc.hp - Math.max(1, Math.round(damage)));
    if (npc.hp <= 0) {
      npc.state = 'eliminated';
      eliminations += 1;
      return { found: true, eliminated: true, hp: 0 };
    }
    return { found: true, eliminated: false, hp: npc.hp };
  }

  function reset() {
    npcs.clear();
    spawnUsage.clear();
    nextNpcSeq = 1;
    elapsedSec = 0;
    pacing = 'buildup';
    threat = 0;
    spawnCooldownSec = 0.5;
    eliminations = 0;
  }

  return {
    tick,
    damageNpc,
    activeNpcs,
    reset,
    getState: () => ({
      elapsedSec: Number(elapsedSec.toFixed(2)),
      pacing,
      threat: Math.round(threat),
      activeCount: activeNpcs().length,
      maxVisibleNpcs: config.maxVisibleNpcs,
      eliminations
    })
  };
}
