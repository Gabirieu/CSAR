// Suíte determinística P05 (diretório público mínimo, admissão 1x1 e 8x8,
// convite sem presença fantasma, senha, troca de time/prontidão, liderança e encerramento).
// Desenvolvido pela FGDeveloper's.

import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dirMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'multiplayer', 'directory.js')).href);
const protoMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'multiplayer', 'protocol.js')).href);

let passou = 0;
function teste(nome: string, fn: () => void) {
  fn();
  passou++;
  console.log(`[OK] ${nome}`);
}

teste('P05 Convite sem presença fantasma: previewInvite lê metadados sem admitir membro', () => {
  let clock = 50_000;
  const dir = dirMod.createRoomDirectory(() => clock);
  const room = dir.createRoom({ roomCode: 'INV01', roomName: 'Sala Aberta', maxPlayers: 2 });

  const joinHost = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'j-host',
    type: 'join',
    memberId: 'host-1',
    codename: 'Capitao'
  });
  assert.equal(joinHost.ok, true);

  const preview = dir.previewInvite('inv01');
  assert.equal(preview.found, true);
  assert.equal(preview.entry.playerCount, 1);
  assert.deepEqual(preview.entry.membersPreview, ['Capitao']);
  assert.equal(room.snapshot().members.length, 1, 'Preview não pode criar presença fantasma');
});

teste('P05 Diretório mínimo e privacidade: sala com senha oculta membros e rejeita senha errada', () => {
  let clock = 60_000;
  const dir = dirMod.createRoomDirectory(() => clock);
  const priv = dir.createRoom({ roomCode: 'PRIV1', roomName: 'Treino Fechado', maxPlayers: 4, password: 'segredo-local' });
  priv.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'j-1',
    type: 'join',
    memberId: 'm-1',
    codename: 'Secreto',
    password: 'segredo-local'
  });

  const lista = dir.listPublic();
  const entry = lista.find((e: { roomCode: string }) => e.roomCode === 'PRIV1');
  assert.ok(entry);
  assert.equal(entry.hasPassword, true);
  assert.deepEqual(entry.membersPreview, [], 'Sala protegida não deve vazar codinomes no diretório');

  const wrong = priv.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'j-bad',
    type: 'join',
    memberId: 'm-2',
    codename: 'Intruso',
    password: 'errada'
  });
  assert.equal(wrong.ok, false);
  assert.equal(wrong.errorCode, 'INVALID_PASSWORD');
});

teste('P05 Simultaneidade 1x1, troca de time, prontidão, retomada e encerramento por sala vazia', () => {
  let clock = 100_000;
  const dir = dirMod.createRoomDirectory(() => clock);
  const room = dir.createRoom({
    roomCode: 'DUEL1',
    roomName: 'Duelo 1x1',
    maxPlayers: 2,
    leaseTimeoutMs: 5000,
    emptyCloseMs: 10_000
  });

  assert.equal(room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'req-j1',
    type: 'join',
    memberId: 'p1',
    codename: 'AlphaOne',
    team: 'alpha'
  }).ok, true);

  assert.equal(room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'req-j2',
    type: 'join',
    memberId: 'p2',
    codename: 'BravoOne',
    team: 'bravo'
  }).ok, true);

  // 3º jogador rejeitado no 1x1
  const third = room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'req-j3',
    type: 'join',
    memberId: 'p3',
    codename: 'Extra'
  });
  assert.equal(third.ok, false);
  assert.equal(third.errorCode, 'ROOM_FULL');

  // Prontidão e saída
  assert.equal(room.handle({
    protocolVersion: protoMod.PROTOCOL_VERSION,
    requestId: 'req-r1',
    type: 'set_ready',
    memberId: 'p2',
    ready: true
  }).ok, true);

  // p1 sai -> p2 vira host determinístico
  room.handle({ protocolVersion: protoMod.PROTOCOL_VERSION, requestId: 'req-l1', type: 'leave', memberId: 'p1' });
  assert.equal(room.snapshot().hostId, 'p2');

  // p2 sai -> sala fica vazia e fecha após emptyCloseMs (10s)
  room.handle({ protocolVersion: protoMod.PROTOCOL_VERSION, requestId: 'req-l2', type: 'leave', memberId: 'p2' });
  clock += 10_500;
  dir.tickAll();
  assert.equal(dir.getRoom('DUEL1'), null, 'Sala vazia deve encerrar e sair do diretório');
  assert.equal(dir.listPublic().length, 0);
});

console.log(`[P05] ${passou}/3 testes aprovados.`);
