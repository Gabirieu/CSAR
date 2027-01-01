// Diretório autoritativo e admissão de salas multiplayer (P05).
// Gerencia criação, listagem pública mínima (sem vazar senhas ou membros privados)
// e pré-visualização de convite sem gerar presença fantasma antes da admissão.
// Desenvolvido pela FGDeveloper's.

import { createRoomAuthority, type RoomOptions } from './room-authority.js';
import type { PublicDirectoryEntry } from './protocol.js';

export type RoomAuthorityInstance = ReturnType<typeof createRoomAuthority>;

export interface CreateRoomInput {
  readonly roomCode: string;
  readonly roomName: string;
  readonly maxPlayers?: number;
  readonly password?: string;
  readonly leaseTimeoutMs?: number;
  readonly emptyCloseMs?: number;
}

export interface InvitePreview {
  readonly found: boolean;
  readonly entry?: PublicDirectoryEntry;
}

export function createRoomDirectory(now: () => number = () => Date.now()) {
  const rooms = new Map<string, RoomAuthorityInstance>();

  function normalizeCode(code: string): string {
    return code.trim().toUpperCase().slice(0, 8);
  }

  function createRoom(input: CreateRoomInput): RoomAuthorityInstance {
    const code = normalizeCode(input.roomCode);
    if (!code) throw new Error('roomCode obrigatório');
    const existing = rooms.get(code);
    if (existing && existing.snapshot().phase !== 'closed') {
      return existing;
    }
    const opts: RoomOptions = {
      roomCode: code,
      roomName: input.roomName,
      maxPlayers: input.maxPlayers,
      password: input.password,
      leaseTimeoutMs: input.leaseTimeoutMs,
      emptyCloseMs: input.emptyCloseMs,
      now
    };
    const instance = createRoomAuthority(opts);
    rooms.set(code, instance);
    return instance;
  }

  function getRoom(roomCode: string): RoomAuthorityInstance | null {
    const room = rooms.get(normalizeCode(roomCode)) ?? null;
    if (!room) return null;
    if (room.snapshot().phase === 'closed') return null;
    return room;
  }

  /**
   * Pré-visualização de link de convite (?room=XXXX): consulta o diretório sem registrar
   * o convidado na sala (evita presença fantasma antes de clicar em Entrar).
   */
  function previewInvite(roomCode: string): InvitePreview {
    const room = getRoom(roomCode);
    if (!room) return { found: false };
    return { found: true, entry: room.directoryEntry() };
  }

  function listPublic(): PublicDirectoryEntry[] {
    const out: PublicDirectoryEntry[] = [];
    for (const [code, room] of [...rooms.entries()]) {
      const snap = room.tick();
      if (snap.phase === 'closed') {
        rooms.delete(code);
        continue;
      }
      out.push(room.directoryEntry());
    }
    out.sort((a, b) => b.playerCount - a.playerCount || a.roomCode.localeCompare(b.roomCode));
    return out;
  }

  function tickAll(): void {
    for (const [code, room] of [...rooms.entries()]) {
      if (room.tick().phase === 'closed') {
        rooms.delete(code);
      }
    }
  }

  return {
    createRoom,
    getRoom,
    previewInvite,
    listPublic,
    tickAll
  };
}
