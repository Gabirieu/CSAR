// Matemática pura e determinística do Modo Solo AR 360° do CSAR (sem THREE, DOM ou rede).
// Convenção única de todo o Solo: "heading" (rumo) cresce ao virar para a DIREITA; rumo 0 olha para -Z;
// frente = (sin h, -cos h), direita = (cos h, sin h). Pitch positivo = olhar para CIMA.
// Centraliza giroscópio, orientação relativa, movimento polar, colisão de acerto e detecção de passos.
// Desenvolvido pela FGDeveloper's.

export const TAU = Math.PI * 2;
export const GROUND_Y = -1.68;        // altura do piso em relação à câmera (olhos a 1,68 m)
export const MIN_ENEMY_RADIUS = 2.25; // nenhum inimigo entra nesta distância do jogador
export const ATTACK_RADIUS = 2.6;

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/** Normaliza ângulo para (-PI, PI]. */
export function wrapPi(a) {
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  if (r <= -Math.PI) r += TAU;
  return r;
}

/** Aproxima `cur` de `target` pelo caminho mais curto, com passo máximo `maxStep` (radianos). */
export function approachAngle(cur, target, maxStep) {
  const diff = wrapPi(target - cur);
  if (Math.abs(diff) <= maxStep) return cur + diff;
  return cur + Math.sign(diff) * maxStep;
}

/**
 * Converte DeviceOrientation (graus, padrão W3C) em rumo e inclinação da câmera traseira.
 * Independe da rotação da tela (retrato ou paisagem): a câmera sempre olha para -Z do aparelho.
 */
export function deviceToHeadingPitch(alphaDeg, betaDeg, gammaDeg) {
  const a = (alphaDeg * Math.PI) / 180;
  const b = (betaDeg * Math.PI) / 180;
  const g = (gammaDeg * Math.PI) / 180;
  const sinA = Math.sin(a), cosA = Math.cos(a);
  const sinB = Math.sin(b), cosB = Math.cos(b);
  const sinG = Math.sin(g), cosG = Math.cos(g);
  // 3ª coluna de R = Rz(a)·Rx(b)·Ry(g); a câmera olha para -coluna (leste, norte, cima)
  const cx = sinG * cosA + cosG * sinB * sinA;
  const cy = sinG * sinA - cosG * sinB * cosA;
  const cz = cosG * cosB;
  return {
    heading: Math.atan2(-cx, -cy), // bússola horária a partir do norte: virar à direita aumenta
    pitch: Math.asin(clamp(-cz, -1, 1))
  };
}

/** Vetor de avanço no plano XZ para um rumo. */
export function forwardVector(heading) {
  return { x: Math.sin(heading), z: -Math.cos(heading) };
}

/** Vetor à direita no plano XZ para um rumo. */
export function rightVector(heading) {
  return { x: Math.cos(heading), z: Math.sin(heading) };
}

/** Posição relativa de um alvo: ângulo 0 = frente, + = direita, PI = atrás. */
export function relativeBearing(px, pz, heading, ex, ez) {
  const dx = ex - px;
  const dz = ez - pz;
  const f = forwardVector(heading);
  const r = rightVector(heading);
  const forward = dx * f.x + dz * f.z;
  const right = dx * r.x + dz * r.z;
  return { dist: Math.hypot(dx, dz), angle: Math.atan2(right, forward), forward, right };
}

/** Coordenadas polares do inimigo em torno do jogador (theta 0 = -Z, cresce para +X). */
export function toPolar(px, pz, ex, ez) {
  const dx = ex - px;
  const dz = ez - pz;
  return { r: Math.hypot(dx, dz), theta: Math.atan2(dx, -dz) };
}

export function fromPolar(px, pz, r, theta) {
  return { x: px + Math.sin(theta) * r, z: pz - Math.cos(theta) * r };
}

/** Rotação Y para que o eixo +Z do modelo encare o ponto (tx, tz). */
export function faceYaw(fromX, fromZ, tx, tz) {
  return Math.atan2(tx - fromX, tz - fromZ);
}

/** Mantém o inimigo fora do raio mínimo ao redor do jogador (nunca "entra" no jogador). */
export function enforceMinRadius(px, pz, ex, ez, minR = MIN_ENEMY_RADIUS) {
  const p = toPolar(px, pz, ex, ez);
  if (p.r >= minR) return { x: ex, z: ez };
  return fromPolar(px, pz, minR, p.r < 1e-4 ? 0 : p.theta);
}

/** Separa inimigos sobrepostos empurrando cada par ao longo da reta entre eles. */
export function separateEnemies(list, minGap = 1.5) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d >= minGap) continue;
      const nx = d < 1e-4 ? 1 : dx / d;
      const nz = d < 1e-4 ? 0 : dz / d;
      const push = (minGap - d) / 2;
      a.x -= nx * push; a.z -= nz * push;
      b.x += nx * push; b.z += nz * push;
    }
  }
}

/**
 * Distribui ângulos-alvo (slots) igualmente ao redor do jogador, mantendo o primeiro inimigo no
 * lugar e ordenando pelos ângulos atuais para evitar que atravessem uns aos outros.
 * Retorna Map id -> thetaSlot.
 */
export function assignSurroundSlots(enemies) {
  const out = new Map();
  const n = enemies.length;
  if (n === 0) return out;
  const sorted = [...enemies].sort((a, b) => wrapPi(a.theta - enemies[0].theta) - wrapPi(b.theta - enemies[0].theta));
  const base = sorted[0].theta;
  for (let k = 0; k < n; k++) out.set(sorted[k].id, wrapPi(base + (k * TAU) / n));
  return out;
}

/** Rótulo curto em português para avisos de spawn e setas direcionais. */
export function bearingLabel(angle) {
  const deg = ((wrapPi(angle) * 180) / Math.PI + 360) % 360;
  const names = ['FRENTE', 'FRENTE-DIREITA', 'DIREITA', 'TRÁS-DIREITA', 'ATRÁS', 'TRÁS-ESQUERDA', 'ESQUERDA', 'FRENTE-ESQUERDA'];
  return names[Math.round(deg / 45) % 8];
}

/** Interseção raio-esfera. Retorna distância t >= 0 ou -1. Direção deve ser normalizada. */
export function raySphere(o, d, s) {
  const lx = s.cx - o.x, ly = s.cy - o.y, lz = s.cz - o.z;
  const tca = lx * d.x + ly * d.y + lz * d.z;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  const r2 = s.r * s.r;
  if (d2 > r2) return -1;
  const thc = Math.sqrt(r2 - d2);
  const t0 = tca - thc;
  const t1 = tca + thc;
  if (t1 < 0) return -1;
  return t0 >= 0 ? t0 : t1;
}

/** Esferas de acerto (cabeça, tronco, abdômen, pernas) em espaço local do mundo do jogador. */
export function bodySpheres(x, z, height, radiusScale = 1) {
  const k = radiusScale;
  return [
    { part: 'head', cx: x, cy: GROUND_Y + height * 0.86, cz: z, r: height * 0.16 * k },
    { part: 'chest', cx: x, cy: GROUND_Y + height * 0.66, cz: z, r: height * 0.25 * k },
    { part: 'belly', cx: x, cy: GROUND_Y + height * 0.44, cz: z, r: height * 0.23 * k },
    { part: 'legs', cx: x, cy: GROUND_Y + height * 0.20, cz: z, r: height * 0.21 * k }
  ];
}

/**
 * Procura o inimigo mais próximo atingido por um raio. `targets`: [{ id, spheres }].
 * Retorna { id, part, headshot, t } ou null.
 */
export function pickHit(origin, dir, targets) {
  let best = null;
  for (const tg of targets) {
    for (const sp of tg.spheres) {
      const t = raySphere(origin, dir, sp);
      if (t < 0) continue;
      // cabeça tem prioridade sobre o tronco quando ambos são atingidos a distâncias quase iguais
      const score = t + (sp.part === 'head' ? -0.35 : 0);
      if (!best || score < best.score) {
        best = { id: tg.id, part: sp.part, headshot: sp.part === 'head', t, score };
      }
    }
  }
  return best;
}

/** Escolhe ponto de spawn em 360° relativo ao rumo, respeitando distância mínima entre inimigos. */
export function pickSpawnPoint({ px, pz, heading, rng, frontBias = false, minDist = 8.5, maxDist = 12.5, others = [], minGap = 3.2 }) {
  let best = null;
  for (let tries = 0; tries < 10; tries++) {
    const rel = frontBias ? (rng() - 0.5) * 1.1 : rng() * TAU;
    const theta = heading + rel;
    const dist = minDist + rng() * (maxDist - minDist);
    const p = fromPolar(px, pz, dist, theta);
    const ok = others.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= minGap);
    best = { x: p.x, z: p.z, theta, dist, relAngle: wrapPi(rel) };
    if (ok) break;
  }
  return best;
}

/**
 * Detector de passos por acelerômetro (aproxima "correr e se distanciar" sem WebXR).
 * Recebe magnitude da aceleração com gravidade (m/s²) e timestamp em ms; retorna true por passo.
 */
export function createStepDetector({ threshold = 2.4, minIntervalMs = 300, maxIntervalMs = 950 } = {}) {
  let baseline = 9.8;
  let prev = 9.8;
  let rising = false;
  let lastStepAt = -1e9;
  let streak = 0;
  return function onSample(magnitude, tMs) {
    baseline += (magnitude - baseline) * 0.02;
    const dev = magnitude - baseline;
    let step = false;
    if (dev > threshold && magnitude > prev) rising = true;
    if (rising && magnitude < prev && prev - baseline > threshold) {
      const gap = tMs - lastStepAt;
      if (gap >= minIntervalMs) {
        streak = gap <= maxIntervalMs ? streak + 1 : 1;
        lastStepAt = tMs;
        step = streak >= 2; // exige 2 passos seguidos para não confundir com tremor ou recuo
      }
      rising = false;
    }
    prev = magnitude;
    return step;
  };
}
