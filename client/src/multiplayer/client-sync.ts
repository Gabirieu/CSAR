// Reconciliador de estado cliente e estimador monotônico de RTT/Jitter (P06).
// Descarta revisões antigas, detecta lacunas de revisão/rodada, limpa intenções pendentes
// ao mudar a rodada e calcula reconexão com backoff exponencial + jitter.
// Desenvolvido pela FGDeveloper's.

import type { RoomSnapshot } from './protocol.js';

export interface PendingIntent {
  readonly requestId: string;
  readonly roundId: number;
  readonly createdAt: number;
}

export interface RttStats {
  readonly medianMs: number;
  readonly jitterMs: number;
  readonly sampleCount: number;
}

export interface ReconcileResult {
  readonly applied: boolean;
  readonly needsSnapshot: boolean;
  readonly droppedStale: boolean;
  readonly clearedIntents: number;
}

export function createRttEstimator(windowSize = 9, monotonicNow: () => number = () => Date.now()) {
  const inflight = new Map<number, number>();
  const samples: number[] = [];
  let nextSeq = 1;

  function startPing(): { seq: number; sentAt: number } {
    const seq = nextSeq++;
    const sentAt = monotonicNow();
    inflight.set(seq, sentAt);
    if (inflight.size > 32) {
      const oldest = inflight.keys().next().value;
      if (oldest !== undefined) inflight.delete(oldest);
    }
    return { seq, sentAt };
  }

  function completePong(seq: number): RttStats | null {
    const sentAt = inflight.get(seq);
    if (sentAt === undefined) return null;
    inflight.delete(seq);
    const rtt = Math.max(0, monotonicNow() - sentAt);
    samples.push(rtt);
    if (samples.length > windowSize) samples.shift();
    return stats();
  }

  function stats(): RttStats {
    if (samples.length === 0) return { medianMs: 0, jitterMs: 0, sampleCount: 0 };
    const sorted = [...samples].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const medianMs = sorted.length % 2 === 1
      ? sorted[mid]!
      : Math.round(((sorted[mid - 1]! + sorted[mid]!) / 2) * 10) / 10;
    let absDiff = 0;
    for (const s of sorted) absDiff += Math.abs(s - medianMs);
    const jitterMs = Math.round((absDiff / sorted.length) * 10) / 10;
    return { medianMs, jitterMs, sampleCount: sorted.length };
  }

  return { startPing, completePong, stats };
}

export function computeReconnectDelayMs(attempt: number, rng: () => number = Math.random): number {
  const clamped = Math.max(0, Math.min(8, Math.floor(attempt)));
  const base = Math.min(16_000, 500 * Math.pow(2, clamped));
  const jitter = Math.round(base * 0.25 * rng());
  return base + jitter;
}

export function createClientReconciler() {
  let latest: RoomSnapshot | null = null;
  let pendingIntents: PendingIntent[] = [];
  let needsSnapshot = false;

  function trackIntent(intent: PendingIntent): void {
    if (pendingIntents.some((p) => p.requestId === intent.requestId)) return;
    pendingIntents.push(intent);
  }

  function confirmIntent(requestId: string): void {
    pendingIntents = pendingIntents.filter((p) => p.requestId !== requestId);
  }

  function applySnapshot(snap: RoomSnapshot, isFullSnapshot = true): ReconcileResult {
    if (latest && snap.roomRevision < latest.roomRevision) {
      return { applied: false, needsSnapshot, droppedStale: true, clearedIntents: 0 };
    }
    if (latest && snap.roomRevision === latest.roomRevision && snap.roundId === latest.roundId) {
      return { applied: false, needsSnapshot, droppedStale: true, clearedIntents: 0 };
    }

    const hadGap = latest !== null && !isFullSnapshot && snap.roomRevision > latest.roomRevision + 1;
    const roundChanged = latest !== null && snap.roundId !== latest.roundId;

    let clearedIntents = 0;
    if (roundChanged) {
      const before = pendingIntents.length;
      pendingIntents = pendingIntents.filter((p) => p.roundId === snap.roundId);
      clearedIntents = before - pendingIntents.length;
    }

    latest = snap;
    needsSnapshot = hadGap;
    return { applied: true, needsSnapshot, droppedStale: false, clearedIntents };
  }

  /**
   * Ao retornar de suspensão de aba/app, força solicitação de snapshot fresco.
   */
  function markVisibilityResume(): void {
    needsSnapshot = true;
  }

  return {
    trackIntent,
    confirmIntent,
    applySnapshot,
    markVisibilityResume,
    getSnapshot: () => latest,
    getPendingIntents: () => [...pendingIntents],
    needsSnapshot: () => needsSnapshot
  };
}
