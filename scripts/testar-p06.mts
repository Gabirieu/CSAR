// Suíte determinística P06 (partida em tempo real: fases countdown->playing->results,
// compra autoritativa idempotente, carga 2/8/16 clientes, RTT com mediana móvel/jitter,
// reconciliação com revisão atrasada, lacuna de revisão e retorno de aba suspensa).
// Desenvolvido pela FGDeveloper's.

import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const authMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'multiplayer', 'room-authority.js')).href);
const syncMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'multiplayer', 'client-sync.js')).href);
const protoMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'multiplayer', 'protocol.js')).href);

let passou = 0;
function teste(nome: string, fn: () => void) {
  fn();
  passou++;
  console.log(`[OK] ${nome}`);
}

teste('P06 Fases countdown->playing->results e compra autoritativa sem cobrança dupla', () => {
  let clock = 10_000;
  const room = authMod.createRoomAuthority({ roomCode: 'MATCH1', roomName: 'Arena P06', maxPlayers: 8, now: () => clock });

  room.handle({ protocolVersion: protoMod.PROTOCOL_VERSION, requestId: 'req-j1', type: 'join', memberId: 'h1', codename: 'Host' });
  room.handle({ protocolVersion: protoMod.PROTOCOL_VERSION, requestId: 'req-j2', type: 'join', memberId: 'c2', codename: 'Guest' });

  const started = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'start-1',
    type: 'start_match',
    memberId: 'h1',
    countdownSec: 5,
    durationSec: 60
  });
  assert.equal(started.ok, true);
  assert.equal(started.snapshot.phase, 'countdown');

  // Compra durante countdown com duplicação de pacote -> cobra apenas 1 vez
  const buy1 = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'buy-m4',
    type: 'buy_item',
    memberId: 'c2',
    itemId: 'm4a1',
    price: 3100,
    roundId: 1
  });
  const buyDup = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'buy-m4',
    type: 'buy_item',
    memberId: 'c2',
    itemId: 'm4a1',
    price: 3100,
    roundId: 1
  });
  assert.equal(buy1.ok, true);
  assert.equal(buyDup.deduplicated, true);
  const c2 = buyDup.snapshot.members.find((m: { memberId: string }) => m.memberId === 'c2');
  assert.equal(c2.money, 16000 - 3100);
  assert.ok(c2.inventory.includes('m4a1'));

  // Saldo insuficiente rejeitado
  const poor = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'buy-expensive',
    type: 'buy_item',
    memberId: 'c2',
    itemId: 'vulcan',
    price: 99999,
    roundId: 1
  });
  assert.equal(poor.ok, false);
  assert.equal(poor.errorCode, 'INSUFFICIENT_FUNDS');

  // Avança countdown -> playing -> elimina -> fim do tempo -> results
  clock += 5000;
  assert.equal(room.tick().phase, 'playing');

  const elim = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'elim-1',
    type: 'record_elim',
    memberId: 'h1',
    victimId: 'c2',
    roundId: 1
  });
  assert.equal(elim.ok, true);
  assert.equal(elim.snapshot.alphaScore + elim.snapshot.bravoScore, 1);

  clock += 60_000;
  assert.equal(room.tick().phase, 'results');
});

teste('P06 Carga e convergência com 2, 8 e 16 clientes sob eventos concorrentes', () => {
  for (const count of [2, 8, 16]) {
    let clock = 20_000;
    const room = authMod.createRoomAuthority({ roomCode: `LOAD${count}`, roomName: `Carga ${count}`, maxPlayers: count, now: () => clock });
    const reconcilers = [];

    for (let i = 1; i <= count; i++) {
      const res = room.handle({
        protocolVersion: protoMod.PROTOCOL_VERSION,
        requestId: `join-${i}`,
        type: 'join',
        memberId: `u-${i}`,
        codename: `Player${i}`
      });
      assert.equal(res.ok, true);
      reconcilers.push(syncMod.createClientReconciler());
    }

    room.handle({ protocolVersion: protoMod.PROTOCOL_VERSION, requestId: 'req-go', type: 'start_match', memberId: 'u-1', durationSec: 120 });

    // Cada cliente registra uma eliminação válida no adversário seguinte
    for (let i = 1; i <= count; i++) {
      const victim = `u-${(i % count) + 1}`;
      const res = room.handle({
        protocolVersion: protoMod.PROTOCOL_VERSION,
        requestId: `k-${i}`,
        type: 'record_elim',
        memberId: `u-${i}`,
        victimId: victim,
        roundId: 1
      });
      assert.equal(res.ok, true);
    }

    const finalSnap = room.snapshot();
    for (const rec of reconcilers) {
      rec.applySnapshot(finalSnap, true);
      assert.equal(rec.getSnapshot().roomRevision, finalSnap.roomRevision);
      assert.equal(rec.getSnapshot().members.length, count);
    }
    assert.equal(finalSnap.alphaScore + finalSnap.bravoScore, count);
  }
});

teste('P06 Reconciliador: descarta revisão antiga, detecta lacuna, limpa intenções e retoma aba', () => {
  const rec = syncMod.createClientReconciler();
  const base = {
    protocolVersion: 1,
    roomCode: 'SYNC1',
    roomName: 'Sync',
    hasPassword: false,
    maxPlayers: 8,
    phase: 'playing',
    roomRevision: 10,
    roundId: 1,
    phaseEndsAt: 99999,
    hostId: 'u1',
    alphaScore: 1,
    bravoScore: 0,
    members: []
  };

  assert.equal(rec.applySnapshot(base, true).applied, true);
  rec.trackIntent({ requestId: 'buy-r1', roundId: 1, createdAt: 100 });

  // Revisão atrasada (out-of-order) é descartada
  const stale = rec.applySnapshot({ ...base, roomRevision: 8 }, false);
  assert.equal(stale.applied, false);
  assert.equal(stale.droppedStale, true);

  // Lacuna de revisão (delta 10 -> 13) pede snapshot completo
  const gap = rec.applySnapshot({ ...base, roomRevision: 13 }, false);
  assert.equal(gap.applied, true);
  assert.equal(gap.needsSnapshot, true);

  // Nova rodada limpa intenções pendentes da rodada anterior
  const nextRound = rec.applySnapshot({ ...base, roomRevision: 14, roundId: 2 }, true);
  assert.equal(nextRound.clearedIntents, 1);
  assert.equal(rec.getPendingIntents().length, 0);
  assert.equal(rec.needsSnapshot(), false);

  // Suspensão de aba marca necessidade de snapshot fresco
  rec.markVisibilityResume();
  assert.equal(rec.needsSnapshot(), true);
});

teste('P06 RTT monotônico com mediana móvel, jitter e backoff exponencial de reconexão', () => {
  let mono = 1000;
  const rtt = syncMod.createRttEstimator(5, () => mono);
  const delays = [24, 30, 26, 80, 28];

  for (const d of delays) {
    const p = rtt.startPing();
    mono += d;
    rtt.completePong(p.seq);
  }

  const st = rtt.stats();
  assert.equal(st.sampleCount, 5);
  assert.equal(st.medianMs, 28, 'Mediana móvel deve filtrar pico isolado de 80ms');
  assert.ok(st.jitterMs > 0);

  const d0 = syncMod.computeReconnectDelayMs(0, () => 0.5);
  const d3 = syncMod.computeReconnectDelayMs(3, () => 0.5);
  assert.ok(d3 > d0 && d0 >= 500 && d3 <= 20_000);
});

console.log(`[P06] ${passou}/4 testes aprovados.`);
