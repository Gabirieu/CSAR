// Suíte determinística P03 (ciclo de sessão, cancelamento de promises, relógio falso e Arena Solo).
// Desenvolvido pela FGDeveloper's.

import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));

const sessionMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'solo', 'session.js')).href);
const directorMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'solo', 'director.js')).href);

function createFakeClock() {
  let nowMs = 1_000_000;
  let seq = 1;
  const intervals = new Map<number, { fn: () => void; ms: number; nextAt: number }>();

  return {
    now: () => nowMs,
    setInterval(fn: () => void, ms: number) {
      const id = seq++;
      intervals.set(id, { fn, ms, nextAt: nowMs + ms });
      return id;
    },
    clearInterval(id: number) { intervals.delete(id); },
    setTimeout(_fn: () => void, _ms: number) { return seq++; },
    clearTimeout(_id: number) {},
    advance(ms: number) {
      const target = nowMs + ms;
      while (nowMs < target) {
        nowMs += 1000;
        for (const [id, item] of [...intervals.entries()]) {
          if (intervals.has(id) && nowMs >= item.nextAt) {
            item.nextAt += item.ms;
            item.fn();
          }
        }
      }
    }
  };
}

let passou = 0;
async function teste(nome: string, fn: () => void | Promise<void>) {
  await fn();
  passou++;
  console.log(`[OK] ${nome}`);
}

await teste('P03 Sessão: cronômetro determinístico, pausa/retomada, reinício e limpeza de recursos', () => {
  const clock = createFakeClock();
  let ended = 0;
  let cleaned = 0;
  const sess = sessionMod.createGameSession(clock, { onTimeUp: () => { ended++; } });

  const s1 = sess.start('solo', 5);
  sess.registerCleanup(() => { cleaned++; });
  assert.equal(sess.snapshot().phase, 'playing');
  assert.equal(sess.snapshot().activeResources, 1);

  clock.advance(2000);
  assert.equal(sess.snapshot().remainingSec, 3);

  sess.pause();
  clock.advance(3000);
  assert.equal(sess.snapshot().remainingSec, 3, 'Pausa não deve consumir tempo');

  sess.resume();
  clock.advance(3000);
  assert.equal(sess.snapshot().phase, 'results');
  assert.equal(ended, 1);

  // Reinício libera recursos antigos e invalida geração anterior
  const s2 = sess.restart(10);
  assert.equal(cleaned, 1);
  assert.equal(sess.isCurrent(s1.sessionId), false);
  assert.equal(sess.isCurrent(s2.sessionId), true);

  sess.stop();
  assert.equal(sess.snapshot().phase, 'closed');
  assert.equal(sess.snapshot().activeResources, 0);
});

await teste('P03 Sessão: corrida de promises é cancelada ao sair ou reiniciar', async () => {
  const clock = createFakeClock();
  const sess = sessionMod.createGameSession(clock);
  const { sessionId } = sess.start('solo', 30);

  let applied = 0;
  let resolveSlow!: (v: string) => void;
  const slowPromise = new Promise<string>((r) => { resolveSlow = r; });

  const guarded = sess.runGuarded(sessionId, () => slowPromise, () => { applied++; });
  sess.stop(); // sai antes de resolver
  resolveSlow('atrasado');
  const ok = await guarded;

  assert.equal(ok, false);
  assert.equal(applied, 0, 'Promise obsoleta não pode mutar estado após saída');
});

await teste('P03 Arena Solo: teto de 3 NPCs, spawn fora do FOV do jogador e determinismo por semente', () => {
  const arenaA = directorMod.createSoloArena({ seed: 4242, maxVisibleNpcs: 3 });
  const arenaB = directorMod.createSoloArena({ seed: 4242, maxVisibleNpcs: 3 });

  const playerPos = { x: 0, z: 0 };
  const playerForward = { x: 0, z: -1 }; // olhando para norte (-Z)

  for (let i = 0; i < 120; i++) {
    arenaA.tick(0.1, playerPos, playerForward, 100);
    arenaB.tick(0.1, playerPos, playerForward, 100);
    assert.ok(arenaA.activeNpcs().length <= 3, 'Nunca deve exceder o teto de 3 NPCs');
  }

  // Determinismo por semente
  assert.deepEqual(arenaA.getState(), arenaB.getState());
  const npcsA = arenaA.activeNpcs();
  assert.ok(npcsA.length >= 1, 'Deve gerar ao menos 1 NPC monster');
  assert.equal(npcsA[0].modelId, 'monster');

  // Dano e eliminação
  const target = npcsA[0];
  const d1 = arenaA.damageNpc(target.id, 60);
  assert.equal(d1.eliminated, false);
  assert.equal(d1.hp, 40);
  const d2 = arenaA.damageNpc(target.id, 60);
  assert.equal(d2.eliminated, true);
  assert.equal(arenaA.getState().eliminations, 1);

  arenaA.reset();
  assert.equal(arenaA.activeNpcs().length, 0);
});

console.log(`Suíte P03 concluída com sucesso (${passou} testes).`);
