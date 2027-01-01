// Ciclo de vida da sessão de jogo e cancelamento seguro de recursos (P03).
// Garante isolamento entre partidas, limpeza determinística de timers/listeners/streams
// e prevenção de corridas de promises ao trocar de tela, reiniciar ou sair.
// Desenvolvido pela FGDeveloper's.

import type { MatchPhase } from '../domain/types.js';

export type SessionMode = 'solo' | 'multiplayer';

export interface Clock {
  now(): number;
  setInterval(fn: () => void, ms: number): number;
  clearInterval(id: number): void;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
}

export const SYSTEM_CLOCK: Clock = {
  now: () => Date.now(),
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms) as unknown as number,
  clearInterval: (id) => globalThis.clearInterval(id),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id) => globalThis.clearTimeout(id)
};

export interface SessionSnapshot {
  readonly sessionId: number;
  readonly mode: SessionMode;
  readonly phase: MatchPhase;
  readonly remainingSec: number;
  readonly paused: boolean;
  readonly activeResources: number;
}

export interface SessionEvents {
  onPhaseChange?: (phase: MatchPhase, snapshot: SessionSnapshot) => void;
  onTick?: (remainingSec: number, snapshot: SessionSnapshot) => void;
  onTimeUp?: (snapshot: SessionSnapshot) => void;
}

/**
 * Controlador de sessão determinístico com geração monotônica (sessionId)
 * para cancelar automaticamente promises obsoletas, timers e recursos de mídia.
 */
export function createGameSession(clock: Clock = SYSTEM_CLOCK, events: SessionEvents = {}) {
  let sessionId = 0;
  let mode: SessionMode = 'solo';
  let phase: MatchPhase = 'lobby';
  let remainingSec = 0;
  let paused = false;
  let timerId: number | null = null;
  let abortController: AbortController | null = null;
  const cleanups = new Set<() => void>();

  function snapshot(): SessionSnapshot {
    return {
      sessionId,
      mode,
      phase,
      remainingSec,
      paused,
      activeResources: cleanups.size
    };
  }

  function clearTimer() {
    if (timerId !== null) {
      clock.clearInterval(timerId);
      timerId = null;
    }
  }

  function releaseResources() {
    clearTimer();
    if (abortController) {
      try { abortController.abort(); } catch { /* noop */ }
      abortController = null;
    }
    for (const dispose of [...cleanups]) {
      cleanups.delete(dispose);
      try { dispose(); } catch { /* isolamento de falha na limpeza */ }
    }
  }

  function setPhase(next: MatchPhase) {
    if (phase === next) return;
    phase = next;
    events.onPhaseChange?.(phase, snapshot());
  }

  function start(nextMode: SessionMode, durationSec: number): { sessionId: number; signal: AbortSignal } {
    releaseResources();
    sessionId += 1;
    mode = nextMode;
    remainingSec = Math.max(1, Math.round(durationSec));
    paused = false;
    abortController = new AbortController();
    setPhase('playing');

    const activeId = sessionId;
    timerId = clock.setInterval(() => {
      if (activeId !== sessionId || paused || phase !== 'playing') return;
      remainingSec = Math.max(0, remainingSec - 1);
      events.onTick?.(remainingSec, snapshot());
      if (remainingSec <= 0) {
        clearTimer();
        setPhase('results');
        events.onTimeUp?.(snapshot());
      }
    }, 1000);

    return { sessionId, signal: abortController.signal };
  }

  function pause(): boolean {
    if (phase !== 'playing' || paused) return false;
    paused = true;
    return true;
  }

  function resume(): boolean {
    if (phase !== 'playing' || !paused) return false;
    paused = false;
    return true;
  }

  function stop(): SessionSnapshot {
    sessionId += 1;
    paused = false;
    releaseResources();
    setPhase('closed');
    return snapshot();
  }

  function restart(durationSec: number) {
    return start(mode, durationSec);
  }

  function isCurrent(id: number): boolean {
    return id === sessionId && phase === 'playing';
  }

  function registerCleanup(dispose: () => void): () => void {
    cleanups.add(dispose);
    return () => {
      if (cleanups.delete(dispose)) {
        try { dispose(); } catch { /* noop */ }
      }
    };
  }

  /**
   * Executa uma tarefa assíncrona descartando o resultado se a sessão mudou ou foi encerrada.
   */
  async function runGuarded<T>(
    id: number,
    task: (signal: AbortSignal) => Promise<T>,
    onResolved: (value: T) => void
  ): Promise<boolean> {
    if (!isCurrent(id) || !abortController) return false;
    const signal = abortController.signal;
    const value = await task(signal);
    if (!isCurrent(id) || signal.aborted) return false;
    onResolved(value);
    return true;
  }

  return {
    start,
    pause,
    resume,
    stop,
    restart,
    isCurrent,
    registerCleanup,
    runGuarded,
    snapshot
  };
}
