// Suíte determinística do Modo Solo AR 360° (solo-math.js): giroscópio, orientação relativa, cerco,
// colisão mínima, acerto por esferas, spawn em 360° e detector de passos.
// Desenvolvido pela FGDeveloper's.

import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const m = await import(pathToFileURL(join(raiz, 'client', 'js', 'solo-math.js')).href);

const DEG = Math.PI / 180;
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
let passou = 0;
function teste(nome: string, fn: () => void) {
  fn();
  passou++;
  console.log(`[OK] ${nome}`);
}

teste('Giroscópio: rumo cresce ao virar à direita e inclinação positiva olha para cima (retrato e paisagem)', () => {
  const portrait = m.deviceToHeadingPitch(0, 90, 0);
  near(portrait.heading, 0); near(portrait.pitch, 0);
  // alpha cresce ao virar para a ESQUERDA (anti-horário): o rumo tem que diminuir
  near(m.deviceToHeadingPitch(90, 90, 0).heading, -Math.PI / 2);
  near(m.deviceToHeadingPitch(-90, 90, 0).heading, Math.PI / 2);
  // topo do aparelho inclinado para trás: câmera traseira olha para cima
  near(m.deviceToHeadingPitch(0, 120, 0).pitch, 30 * DEG);
  near(m.deviceToHeadingPitch(0, 60, 0).pitch, -30 * DEG);
  // paisagem (gamma ±90) olhando para o horizonte, mesmo rumo
  const land = m.deviceToHeadingPitch(270, 0, 90);
  near(land.heading, 0); near(land.pitch, 0);
  near(m.deviceToHeadingPitch(0, 90, 0).heading, m.deviceToHeadingPitch(360, 90, 0).heading);
});

teste('Orientação: frente, direita, atrás e esquerda relativos ao rumo do jogador', () => {
  for (const h of [0, 0.7, -2.1, Math.PI]) {
    const f = m.forwardVector(h);
    const r = m.rightVector(h);
    near(m.relativeBearing(0, 0, h, f.x * 8, f.z * 8).angle, 0);
    near(m.relativeBearing(0, 0, h, r.x * 8, r.z * 8).angle, Math.PI / 2);
    near(m.relativeBearing(0, 0, h, -r.x * 8, -r.z * 8).angle, -Math.PI / 2);
    near(Math.abs(m.relativeBearing(0, 0, h, -f.x * 8, -f.z * 8).angle), Math.PI);
    near(m.relativeBearing(3, -2, h, 3 + f.x * 5, -2 + f.z * 5).dist, 5);
  }
  assert.equal(m.bearingLabel(0), 'FRENTE');
  assert.equal(m.bearingLabel(Math.PI / 2), 'DIREITA');
  assert.equal(m.bearingLabel(-Math.PI / 2), 'ESQUERDA');
  assert.equal(m.bearingLabel(Math.PI), 'ATRÁS');
});

teste('Rig da câmera: Ry(rumo) leva o alvo à frente para -Z (virar à direita move o mundo para a esquerda)', () => {
  for (const h of [0, 0.5, -1.3, 2.4]) {
    const f = m.forwardVector(h);
    const d = 7;
    // x' = x cos h + z sin h ; z' = -x sin h + z cos h  (Rotação Y do rig)
    const x = f.x * d, z = f.z * d;
    near(x * Math.cos(h) + z * Math.sin(h), 0);
    near(-x * Math.sin(h) + z * Math.cos(h), -d);
  }
  // alvo fixo à frente (rumo 0); jogador vira à direita (h > 0): o alvo passa a ficar à esquerda (x' < 0)
  const h = 0.4; const x = 0; const z = -7;
  assert.ok(x * Math.cos(h) + z * Math.sin(h) < 0);
});

teste('Polar e colisão: inimigo nunca entra no jogador e mantém raio mínimo', () => {
  const p = m.toPolar(1, 1, 1 + 3, 1 - 4);
  near(p.r, 5);
  const back = m.fromPolar(1, 1, p.r, p.theta);
  near(back.x, 4); near(back.z, -3);
  const dentro = m.enforceMinRadius(0, 0, 0.1, -0.2);
  assert.ok(Math.hypot(dentro.x, dentro.z) >= m.MIN_ENEMY_RADIUS - 1e-9);
  const exato = m.enforceMinRadius(5, 5, 5, 5);
  assert.ok(Math.hypot(exato.x - 5, exato.z - 5) >= m.MIN_ENEMY_RADIUS - 1e-9);
  const fora = m.enforceMinRadius(0, 0, 6, 0);
  near(fora.x, 6); near(fora.z, 0);
});

teste('Cerco: 3 monstros no mesmo ângulo recebem slots a 120° e separam sobreposição', () => {
  const slots = m.assignSurroundSlots([{ id: 'a', theta: 1 }, { id: 'b', theta: 1 }, { id: 'c', theta: 1 }]);
  const ang = [...slots.values()].sort((x: number, y: number) => x - y);
  assert.equal(ang.length, 3);
  const gap = Math.abs(m.wrapPi(ang[1] - ang[0]));
  assert.ok(gap > 2.0 && gap < 2.2, `gap=${gap}`);
  assert.equal(m.assignSurroundSlots([{ id: 'solo', theta: 0.4 }]).get('solo'), 0.4);
  const lista = [{ x: 0, z: 0 }, { x: 0.3, z: 0 }] as const;
  m.separateEnemies(lista, 1.5);
  assert.ok(Math.hypot(lista[1].x - lista[0].x, lista[1].z - lista[0].z) >= 1.5 - 1e-9);
  near(m.approachAngle(0, 3.0, 0.5), 0.5);
  near(m.wrapPi(m.approachAngle(3.0, -3.0, 0.5) - -3.0), 0); // caminho curto cruzando PI
  near(m.approachAngle(0, 0.2, 0.5), 0.2);
});

teste('Acerto: esferas do corpo recebem dano na mira certa, cabeça é headshot e erro lateral falha', () => {
  const h = 1.65;
  const target = { id: 'm1', spheres: m.bodySpheres(0, -6, h, 1.05) };
  const o = { x: 0, y: 0, z: 0 };
  const dirTo = (y: number, x = 0) => {
    const dx = x, dy = y, dz = -6;
    const n = Math.hypot(dx, dy, dz);
    return { x: dx / n, y: dy / n, z: dz / n };
  };
  const chest = m.pickHit(o, dirTo(m.GROUND_Y + h * 0.66), [target]);
  assert.equal(chest?.id, 'm1'); assert.equal(chest?.headshot, false);
  const head = m.pickHit(o, dirTo(m.GROUND_Y + h * 0.86), [target]);
  assert.equal(head?.headshot, true);
  assert.equal(m.pickHit(o, dirTo(m.GROUND_Y + h * 0.66, 3), [target]), null);
  assert.equal(m.pickHit(o, { x: 0, y: 0, z: 1 }, [target]), null, 'alvo atrás do jogador não pode ser atingido');
  const perto = { id: 'p', spheres: m.bodySpheres(0, -3, h, 1.05) };
  assert.equal(m.pickHit(o, dirTo(m.GROUND_Y + h * 0.5), [target, perto])?.id, 'p', 'o alvo mais próximo vence');
});

teste('Spawn 360°: distância 8,5–12,5 m, respeita viés frontal e distância entre monstros', () => {
  let seed = 7;
  const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const others = [{ x: 0, z: -10 }];
  for (let i = 0; i < 60; i++) {
    const sp = m.pickSpawnPoint({ px: 2, pz: -3, heading: 1.2, rng, others });
    const d = Math.hypot(sp.x - 2, sp.z + 3);
    assert.ok(d >= 8.5 - 1e-6 && d <= 12.5 + 1e-6, `dist=${d}`);
  }
  let atras = 0;
  for (let i = 0; i < 200; i++) {
    const sp = m.pickSpawnPoint({ px: 0, pz: 0, heading: 0, rng });
    if (Math.abs(m.wrapPi(sp.relAngle)) > Math.PI / 2) atras++;
  }
  assert.ok(atras > 40, 'spawns precisam aparecer também atrás do jogador');
  for (let i = 0; i < 40; i++) {
    const sp = m.pickSpawnPoint({ px: 0, pz: 0, heading: 0, rng, frontBias: true });
    assert.ok(Math.abs(sp.relAngle) <= 0.56, `relAngle=${sp.relAngle}`);
  }
});

teste('Passos: caminhada vira deslocamento, parado e tremor isolado não', () => {
  const walk = m.createStepDetector();
  let passos = 0;
  for (let i = 0; i < 150; i++) {
    const t = i * 20;
    const mag = 9.8 + 4 * Math.pow(Math.max(0, Math.sin(2 * Math.PI * 2 * (t / 1000))), 2);
    if (walk(mag, t)) passos++;
  }
  assert.ok(passos >= 3, `passos=${passos}`);
  const parado = m.createStepDetector();
  for (let i = 0; i < 150; i++) assert.equal(parado(9.8 + (i % 2 ? 0.05 : -0.05), i * 20), false);
  const tremor = m.createStepDetector();
  let n = 0;
  for (let i = 0; i < 150; i++) {
    const t = i * 20;
    if (tremor(i >= 40 && i <= 43 ? 15 : 9.8, t)) n++;
  }
  assert.equal(n, 0);
});

console.log(`Suíte Solo 360° concluída com sucesso (${passou} testes).`);
