// Suíte determinística P04 (autoridade de sala para 16 clientes 8x8, idempotência,
// liderança determinística, senha/privacidade, revisão atrasada e expiração de lease).
// Desenvolvido pela FGDeveloper's.

import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const authMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'multiplayer', 'room-authority.js')).href);
const protoMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'multiplayer', 'protocol.js')).href);

let passou = 0;
function teste(nome: string, fn: () => void) {
  fn();
  passou++;
  console.log(`[OK] ${nome}`);
}

teste('P04 Capacidade 8x8: admite 16 clientes balanceados e rejeita o 17º com ROOM_FULL', () => {
  let clock = 10_000;
  const room = authMod.createRoomAuthority({
    roomCode: 'ARENA1',
    roomName: 'Campeonato 8x8',
    maxPlayers: 16,
    now: () => clock
  });

  for (let i = 1; i <= 16; i++) {
    const res = room.handle({
      protocolVersion: protoMod.PROTOCOL_VERSION,
      requestId: `join-${i}`,
      type: 'join',
      memberId: `p-${String(i).padStart(2, '0')}`,
      codename: `Op${i}`
    });
    assert.equal(res.ok, true, `Falhou entrada do cliente ${i}: ${res.message}`);
  }

  const snap = room.snapshot();
  assert.equal(snap.members.length, 16);
  const alpha = snap.members.filter((m: { team: string }) => m.team === 'alpha').length;
  const bravo = snap.members.filter((m: { team: string }) => m.team === 'bravo').length;
  assert.equal(alpha, 8);
  assert.equal(bravo, 8);
  assert.equal(snap.hostId, 'p-01');

  const extra = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'join-17',
    type: 'join',
    memberId: 'p-17',
    codename: 'Extra'
  });
  assert.equal(extra.ok, false);
  assert.equal(extra.errorCode, 'ROOM_FULL');
});

teste('P04 Senha e privacidade: rejeita senha errada e oculta membros no diretório público', () => {
  const room = authMod.createRoomAuthority({
    roomCode: 'PRIV1',
    roomName: 'Treino Fechado',
    password: 'segredo-local-teste',
    maxPlayers: 8
  });

  const denied = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'req-bad-pass',
    type: 'join',
    memberId: 'u1',
    codename: 'AlphaOne',
    password: 'errada'
  });
  assert.equal(denied.ok, false);
  assert.equal(denied.errorCode, 'INVALID_PASSWORD');

  const ok = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'req-ok-pass',
    type: 'join',
    memberId: 'u1',
    codename: 'AlphaOne',
    password: 'segredo-local-teste'
  });
  assert.equal(ok.ok, true);

  const dir = room.directoryEntry();
  assert.equal(dir.hasPassword, true);
  assert.equal(dir.playerCount, 1);
  assert.deepEqual(dir.membersPreview, [], 'Sala com senha nunca deve expor membros no diretório');
});

teste('P04 Idempotência, revisão atrasada, versão incompatível e eliminação sem duplicação', () => {
  const room = authMod.createRoomAuthority({ roomCode: 'SYNC1', roomName: 'Sync Test', maxPlayers: 4 });

  // Versão incompatível
  const badVer = room.handle({ protocolVersion: 99, requestId: 'req-v99', type: 'join', memberId: 'a1', codename: 'A1' });
  assert.equal(badVer.ok, false);
  assert.equal(badVer.errorCode, 'INCOMPATIBLE_VERSION');

  room.handle({ protocolVersion: 1, requestId: 'join-a1', type: 'join', memberId: 'a1', codename: 'A1' });
  room.handle({ protocolVersion: 1, requestId: 'join-b1', type: 'join', memberId: 'b1', codename: 'B1' });

  // Revisão atrasada
  const stale = room.handle({ protocolVersion: 1, requestId: 'sw-stale', type: 'switch_team', memberId: 'b1', team: 'alpha', expectedRevision: 1 });
  assert.equal(stale.ok, false);
  assert.equal(stale.errorCode, 'STALE_REVISION');

  // Apenas anfitrião inicia partida
  const notHost = room.handle({ protocolVersion: 1, requestId: 'st-no', type: 'start_match', memberId: 'b1' });
  assert.equal(notHost.ok, false);
  assert.equal(notHost.errorCode, 'NOT_AUTHORIZED');

  const started = room.handle({ protocolVersion: 1, requestId: 'st-ok', type: 'start_match', memberId: 'a1', durationSec: 120 });
  assert.equal(started.ok, true);
  assert.equal(started.snapshot.phase, 'playing');
  assert.equal(started.snapshot.roundId, 1);

  // Eliminação enviada duas vezes com o mesmo requestId conta apenas uma vez
  const e1 = room.handle({ protocolVersion: 1, requestId: 'elim-001', type: 'record_elim', memberId: 'a1', victimId: 'b1', roundId: 1 });
  const e2 = room.handle({ protocolVersion: 1, requestId: 'elim-001', type: 'record_elim', memberId: 'a1', victimId: 'b1', roundId: 1 });
  assert.equal(e1.ok, true);
  assert.equal(e2.deduplicated, true);
  const a1 = room.snapshot().members.find((m: { memberId: string }) => m.memberId === 'a1');
  assert.equal(a1.kills, 1, 'Replay do mesmo requestId não pode somar kill duplicada');
});

teste('P04 Liderança determinística e expiração de lease sem presença fantasma', () => {
  let clock = 50_000;
  const room = authMod.createRoomAuthority({
    roomCode: 'LEASE1',
    roomName: 'Lease Test',
    leaseTimeoutMs: 10_000,
    now: () => clock
  });

  room.handle({ protocolVersion: 1, requestId: 'lease-1', type: 'join', memberId: 'p1', codename: 'Host1' });
  clock += 1000;
  room.handle({ protocolVersion: 1, requestId: 'lease-2', type: 'join', memberId: 'p2', codename: 'Player2' });
  assert.equal(room.snapshot().hostId, 'p1');

  // Apenas p2 renova heartbeat; p1 expira após leaseTimeoutMs
  clock += 12_000;
  room.handle({ protocolVersion: 1, requestId: 'hb-p2', type: 'heartbeat', memberId: 'p2' });
  const removed = room.expireStaleMembers();
  assert.equal(removed, 1);
  assert.equal(room.snapshot().members.length, 1);
  assert.equal(room.snapshot().hostId, 'p2', 'Liderança deve migrar deterministicamente para p2');
});

console.log(`Suíte P04 concluída com sucesso (${passou} testes).`);
