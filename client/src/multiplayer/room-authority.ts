// Autoridade determinística de sala multiplayer (P04 — protótipo local sem rede externa).
// Suporta 1x1 até 8x8 (16 clientes), idempotência por (memberId, requestId), liderança
// determinística por ordem de entrada + ID, lease de presença e reidratação via snapshot.
// Desenvolvido pela FGDeveloper's.

import type { MatchPhase } from '../domain/types.js';
import {
  MAX_ROOM_PLAYERS,
  PROTOCOL_VERSION,
  sanitizeCodename,
  validateClientCommand,
  type ClientCommand,
  type CommandReply,
  type MemberState,
  type PublicDirectoryEntry,
  type RoomSnapshot,
  type TeamId
} from './protocol.js';

export interface RoomOptions {
  readonly roomCode: string;
  readonly roomName: string;
  readonly maxPlayers?: number;
  readonly password?: string;
  readonly leaseTimeoutMs?: number;
  readonly emptyCloseMs?: number;
  readonly now?: () => number;
}

/**
 * Instância autoritativa de uma única sala (pronta para rodar em Durable Object ou serviço local).
 */
export function createRoomAuthority(opts: RoomOptions) {
  const now = opts.now ?? (() => Date.now());
  const roomCode = opts.roomCode.trim().toUpperCase().slice(0, 8) || 'CSAR';
  const roomName = opts.roomName.trim().slice(0, 32) || 'Arena Tática';
  const maxPlayers = Math.max(2, Math.min(MAX_ROOM_PLAYERS, opts.maxPlayers ?? MAX_ROOM_PLAYERS));
  const password = (opts.password ?? '').trim();
  const leaseTimeoutMs = Math.max(3000, opts.leaseTimeoutMs ?? 15_000);
  const emptyCloseMs = Math.max(5000, opts.emptyCloseMs ?? 120_000);

  let phase: MatchPhase = 'lobby';
  let roomRevision = 1;
  let roundId = 0;
  let phaseEndsAt: number | null = null;
  let pendingPlayDurationMs = 180_000;
  let emptySince: number | null = null;
  let alphaScore = 0;
  let bravoScore = 0;
  let joinSeq = 0;

  const members = new Map<string, MemberState>();
  const dedupReplies = new Map<string, CommandReply>();
  const MAX_DEDUP = 256;

  function electHostId(): string | null {
    const active = [...members.values()].filter((m) => m.connected);
    if (active.length === 0) return null;
    active.sort((a, b) => (a.joinedOrder !== b.joinedOrder ? a.joinedOrder - b.joinedOrder : a.memberId.localeCompare(b.memberId)));
    const winner = active[0]!.memberId;
    for (const m of members.values()) {
      m.role = m.memberId === winner ? 'host' : 'player';
    }
    return winner;
  }

  function snapshot(): RoomSnapshot {
    const hostId = electHostId();
    const list = [...members.values()]
      .sort((a, b) => a.joinedOrder - b.joinedOrder)
      .map((m) => ({ ...m, inventory: [...m.inventory] }));
    return {
      protocolVersion: PROTOCOL_VERSION,
      roomCode,
      roomName,
      hasPassword: password.length > 0,
      maxPlayers,
      phase,
      roomRevision,
      roundId,
      phaseEndsAt,
      hostId,
      alphaScore,
      bravoScore,
      members: list
    };
  }

  function directoryEntry(): PublicDirectoryEntry {
    const active = [...members.values()].filter((m) => m.connected);
    return {
      roomCode,
      roomName,
      hasPassword: password.length > 0,
      phase,
      playerCount: active.length,
      maxPlayers,
      // Privacidade P04: salas protegidas não expõem codinomes no diretório público
      membersPreview: password.length > 0 ? [] : active.slice(0, 4).map((m) => m.codename)
    };
  }

  function chooseBalancedTeam(preferred?: TeamId): TeamId {
    const capPerTeam = Math.ceil(maxPlayers / 2);
    let alpha = 0;
    let bravo = 0;
    for (const m of members.values()) {
      if (m.team === 'alpha') alpha++;
      else bravo++;
    }
    if (preferred === 'alpha' && alpha < capPerTeam) return 'alpha';
    if (preferred === 'bravo' && bravo < capPerTeam) return 'bravo';
    return alpha <= bravo ? 'alpha' : 'bravo';
  }

  function rememberReply(dedupKey: string, reply: CommandReply): CommandReply {
    dedupReplies.set(dedupKey, reply);
    if (dedupReplies.size > MAX_DEDUP) {
      const oldest = dedupReplies.keys().next().value;
      if (oldest !== undefined) dedupReplies.delete(oldest);
    }
    return reply;
  }

  function fail(requestId: string, errorCode: CommandReply['errorCode'], message: string): CommandReply {
    return { ok: false, requestId, errorCode, message };
  }

  function expireStaleMembers(): number {
    const ts = now();
    const cutoff = ts - leaseTimeoutMs;
    let removed = 0;
    for (const [id, m] of [...members.entries()]) {
      if (m.lastSeenAt < cutoff) {
        members.delete(id);
        removed++;
      }
    }
    if (removed > 0) {
      roomRevision++;
      electHostId();
      if (members.size === 0 && emptySince === null) {
        emptySince = ts;
      }
    }
    return removed;
  }

  /**
   * Avança relógio autoritativo da sala: expira leases, transita countdown->playing->results
   * e encerra salas vazias após emptyCloseMs.
   */
  function tick(): RoomSnapshot {
    const ts = now();
    expireStaleMembers();
    if (phase === 'countdown' && phaseEndsAt !== null && ts >= phaseEndsAt) {
      phase = 'playing';
      phaseEndsAt = ts + pendingPlayDurationMs;
      roomRevision++;
    } else if (phase === 'playing' && phaseEndsAt !== null && ts >= phaseEndsAt) {
      phase = 'results';
      phaseEndsAt = null;
      roomRevision++;
    }
    if (members.size === 0 && emptySince !== null && phase !== 'closed' && ts - emptySince >= emptyCloseMs) {
      phase = 'closed';
      phaseEndsAt = null;
      roomRevision++;
    }
    return snapshot();
  }

  function handle(raw: unknown): CommandReply {
    const parsed = validateClientCommand(raw);
    if (!parsed.ok || !parsed.value) {
      const reqId = (raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).requestId === 'string')
        ? String((raw as Record<string, unknown>).requestId)
        : 'invalid';
      return fail(reqId, 'INVALID_PAYLOAD', parsed.errors.join('; '));
    }

    const cmd: ClientCommand = parsed.value;
    if (cmd.protocolVersion !== PROTOCOL_VERSION) {
      return fail(cmd.requestId, 'INCOMPATIBLE_VERSION', `Versão suportada: ${PROTOCOL_VERSION}`);
    }
    if (phase === 'closed') {
      return fail(cmd.requestId, 'ROOM_CLOSED', 'Sala encerrada');
    }

    const dedupKey = `${cmd.memberId}:${cmd.requestId}`;
    const prev = dedupReplies.get(dedupKey);
    if (prev) return { ...prev, deduplicated: true };

    const ts = now();

    if (cmd.type === 'join') {
      const existing = members.get(cmd.memberId);
      if (existing) {
        existing.connected = true;
        existing.lastSeenAt = ts;
        roomRevision++;
        return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
      }
      if (password && (cmd.password ?? '') !== password) {
        return fail(cmd.requestId, 'INVALID_PASSWORD', 'Senha da sala incorreta');
      }
      if (members.size >= maxPlayers) {
        return fail(cmd.requestId, 'ROOM_FULL', `Sala lotada (${maxPlayers}/${maxPlayers})`);
      }

      const member: MemberState = {
        memberId: cmd.memberId,
        codename: sanitizeCodename(cmd.codename),
        team: chooseBalancedTeam(cmd.team),
        role: 'player',
        ready: false,
        connected: true,
        joinedOrder: ++joinSeq,
        lastSeenAt: ts,
        kills: 0,
        deaths: 0,
        money: 16000,
        inventory: ['deagle']
      };
      members.set(cmd.memberId, member);
      emptySince = null;
      roomRevision++;
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    const actor = members.get(cmd.memberId);
    if (!actor) {
      return fail(cmd.requestId, 'NOT_FOUND', 'Membro não admitido na sala');
    }
    actor.lastSeenAt = ts;
    actor.connected = true;

    if (cmd.type === 'heartbeat') {
      return { ok: true, requestId: cmd.requestId, serverTime: ts, snapshot: snapshot() };
    }

    if (cmd.type === 'ping') {
      return { ok: true, requestId: cmd.requestId, pongSeq: cmd.seq, serverTime: ts };
    }

    if (cmd.type === 'switch_team') {
      if (cmd.expectedRevision !== undefined && cmd.expectedRevision < roomRevision) {
        return fail(cmd.requestId, 'STALE_REVISION', `Revisão atrasada (atual=${roomRevision})`);
      }
      const capPerTeam = Math.ceil(maxPlayers / 2);
      const countTarget = [...members.values()].filter((m) => m.team === cmd.team && m.memberId !== actor.memberId).length;
      if (countTarget >= capPerTeam) {
        return fail(cmd.requestId, 'ROOM_FULL', `Time ${cmd.team} lotado`);
      }
      actor.team = cmd.team;
      roomRevision++;
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    if (cmd.type === 'set_ready') {
      actor.ready = Boolean(cmd.ready);
      roomRevision++;
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    if (cmd.type === 'start_match') {
      const hostId = electHostId();
      if (actor.memberId !== hostId) {
        return fail(cmd.requestId, 'NOT_AUTHORIZED', 'Apenas o anfitrião pode iniciar a partida');
      }
      if (phase !== 'lobby' && phase !== 'results') {
        return fail(cmd.requestId, 'INVALID_PHASE', `Não é possível iniciar na fase ${phase}`);
      }
      const durMs = Math.max(30, Math.min(900, Math.round(cmd.durationSec ?? 180))) * 1000;
      const cdSec = Math.max(0, Math.min(15, Math.round(cmd.countdownSec ?? 0)));
      pendingPlayDurationMs = durMs;
      roundId += 1;
      alphaScore = 0;
      bravoScore = 0;
      if (cdSec > 0) {
        phase = 'countdown';
        phaseEndsAt = ts + cdSec * 1000;
      } else {
        phase = 'playing';
        phaseEndsAt = ts + durMs;
      }
      roomRevision++;
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    if (cmd.type === 'buy_item') {
      if ((phase !== 'playing' && phase !== 'countdown') || cmd.roundId !== roundId) {
        return fail(cmd.requestId, 'INVALID_PHASE', 'Compra permitida apenas na rodada ativa');
      }
      const price = Math.round(cmd.price);
      if (actor.money < price) {
        return fail(cmd.requestId, 'INSUFFICIENT_FUNDS', `Saldo insuficiente ($${actor.money} < $${price})`);
      }
      actor.money -= price;
      if (!actor.inventory.includes(cmd.itemId)) {
        actor.inventory.push(cmd.itemId);
      }
      roomRevision++;
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    if (cmd.type === 'record_elim') {
      if (phase !== 'playing' || cmd.roundId !== roundId) {
        return fail(cmd.requestId, 'INVALID_PHASE', 'Rodada inativa ou divergente');
      }
      const victim = members.get(cmd.victimId);
      if (!victim || victim.memberId === actor.memberId) {
        return fail(cmd.requestId, 'NOT_FOUND', 'Alvo inválido');
      }
      actor.kills += 1;
      actor.money += 300;
      victim.deaths += 1;
      if (actor.team === 'alpha') alphaScore += 1;
      else bravoScore += 1;
      roomRevision++;
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    if (cmd.type === 'end_match') {
      const hostId = electHostId();
      if (actor.memberId !== hostId) {
        return fail(cmd.requestId, 'NOT_AUTHORIZED', 'Apenas o anfitrião pode encerrar a rodada');
      }
      if (phase !== 'playing' && phase !== 'countdown') {
        return fail(cmd.requestId, 'INVALID_PHASE', `Não há partida ativa (${phase})`);
      }
      phase = 'results';
      phaseEndsAt = null;
      roomRevision++;
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    if (cmd.type === 'leave') {
      members.delete(actor.memberId);
      roomRevision++;
      if (members.size === 0) {
        phase = 'lobby';
        phaseEndsAt = null;
        emptySince = ts;
      }
      return rememberReply(dedupKey, { ok: true, requestId: cmd.requestId, snapshot: snapshot() });
    }

    return fail((cmd as { requestId?: string }).requestId || 'unknown', 'INVALID_PAYLOAD', 'Comando não suportado');
  }

  return {
    handle,
    tick,
    expireStaleMembers,
    snapshot,
    directoryEntry
  };
}
