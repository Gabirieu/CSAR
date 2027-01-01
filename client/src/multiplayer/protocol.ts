// Contrato versionado de protocolo multiplayer autoritativo do CSAR (P04).
// Define comandos, eventos, erros tipados e validação de entrada sem dependência de rede ou DOM.
// Desenvolvido pela FGDeveloper's.

import type { MatchPhase, ValidationResult } from '../domain/types.js';

export const PROTOCOL_VERSION = 1 as const;
export const MAX_ROOM_PLAYERS = 16 as const;
export const MAX_COMMAND_BYTES = 2048 as const;

export type TeamId = 'alpha' | 'bravo';
export type MemberRole = 'host' | 'player';

export type ProtocolErrorCode =
  | 'INCOMPATIBLE_VERSION'
  | 'INVALID_PAYLOAD'
  | 'ROOM_FULL'
  | 'INVALID_PASSWORD'
  | 'ROOM_CLOSED'
  | 'NOT_AUTHORIZED'
  | 'NOT_FOUND'
  | 'STALE_REVISION'
  | 'INVALID_PHASE'
  | 'INSUFFICIENT_FUNDS'
  | 'RATE_LIMITED';

export interface MemberState {
  readonly memberId: string;
  readonly codename: string;
  team: TeamId;
  role: MemberRole;
  ready: boolean;
  connected: boolean;
  joinedOrder: number;
  lastSeenAt: number;
  kills: number;
  deaths: number;
  money: number;
  inventory: string[];
}

export interface RoomSnapshot {
  readonly protocolVersion: typeof PROTOCOL_VERSION;
  readonly roomCode: string;
  readonly roomName: string;
  readonly hasPassword: boolean;
  readonly maxPlayers: number;
  readonly phase: MatchPhase;
  readonly roomRevision: number;
  readonly roundId: number;
  readonly phaseEndsAt: number | null;
  readonly hostId: string | null;
  readonly alphaScore: number;
  readonly bravoScore: number;
  readonly members: readonly MemberState[];
}

export interface PublicDirectoryEntry {
  readonly roomCode: string;
  readonly roomName: string;
  readonly hasPassword: boolean;
  readonly phase: MatchPhase;
  readonly playerCount: number;
  readonly maxPlayers: number;
  // Salas protegidas por senha nunca expõem lista de membros no diretório público
  readonly membersPreview: readonly string[];
}

export type ClientCommand =
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'join';
      readonly memberId: string;
      readonly codename: string;
      readonly team?: TeamId;
      readonly password?: string;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'switch_team';
      readonly memberId: string;
      readonly team: TeamId;
      readonly expectedRevision?: number;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'set_ready';
      readonly memberId: string;
      readonly ready: boolean;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'start_match';
      readonly memberId: string;
      readonly durationSec?: number;
      readonly countdownSec?: number;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'buy_item';
      readonly memberId: string;
      readonly itemId: string;
      readonly price: number;
      readonly roundId: number;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'record_elim';
      readonly memberId: string;
      readonly victimId: string;
      readonly roundId: number;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'end_match';
      readonly memberId: string;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'ping';
      readonly memberId: string;
      readonly seq: number;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'heartbeat';
      readonly memberId: string;
    }
  | {
      readonly protocolVersion: number;
      readonly requestId: string;
      readonly type: 'leave';
      readonly memberId: string;
    };

export interface CommandReply {
  readonly ok: boolean;
  readonly requestId: string;
  readonly deduplicated?: boolean;
  readonly errorCode?: ProtocolErrorCode;
  readonly message?: string;
  readonly pongSeq?: number;
  readonly serverTime?: number;
  readonly snapshot?: RoomSnapshot;
}

const VALID_TYPES = new Set([
  'join',
  'switch_team',
  'set_ready',
  'start_match',
  'buy_item',
  'record_elim',
  'end_match',
  'ping',
  'heartbeat',
  'leave'
]);

export function sanitizeCodename(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/[^\p{L}\p{N}_ -]/gu, '').trim() : '';
  return s.slice(0, 20) || 'Operador';
}

export function validateClientCommand(raw: unknown): ValidationResult<ClientCommand> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Comando deve ser um objeto JSON'] };
  }
  const c = raw as Record<string, unknown>;
  const errors: string[] = [];

  if (typeof c.protocolVersion !== 'number' || !Number.isInteger(c.protocolVersion)) {
    errors.push('protocolVersion ausente ou inválido');
  }
  if (typeof c.requestId !== 'string' || c.requestId.trim().length < 3 || c.requestId.length > 64) {
    errors.push('requestId inválido (3..64 chars)');
  }
  if (typeof c.type !== 'string' || !VALID_TYPES.has(c.type)) {
    errors.push(`type desconhecido: ${String(c.type)}`);
  }
  if (typeof c.memberId !== 'string' || c.memberId.trim().length < 2 || c.memberId.length > 64) {
    errors.push('memberId inválido');
  }
  if (c.type === 'join' && (typeof c.codename !== 'string' || !c.codename.trim())) {
    errors.push('codename obrigatório em join');
  }
  if (c.type === 'switch_team' && c.team !== 'alpha' && c.team !== 'bravo') {
    errors.push('team inválido em switch_team');
  }
  if (c.type === 'record_elim' && (typeof c.victimId !== 'string' || typeof c.roundId !== 'number')) {
    errors.push('victimId e roundId obrigatórios em record_elim');
  }
  if (
    c.type === 'buy_item' &&
    (typeof c.itemId !== 'string' || !c.itemId.trim() || typeof c.price !== 'number' || c.price < 0 || !Number.isFinite(c.price) || typeof c.roundId !== 'number')
  ) {
    errors.push('itemId, price válido e roundId obrigatórios em buy_item');
  }
  if (c.type === 'ping' && (typeof c.seq !== 'number' || !Number.isInteger(c.seq) || c.seq < 0)) {
    errors.push('seq inteiro não negativo obrigatório em ping');
  }

  return errors.length === 0
    ? { ok: true, value: raw as ClientCommand, errors: [] }
    : { ok: false, errors };
}
