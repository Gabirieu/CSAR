// Observabilidade segura e sanitização de logs do CSAR (P09).
// Remove senhas, códigos de convite e segredos antes de registrar eventos;
// consolida indicadores operacionais (RTT p50/p95, erros de admissão, revisões ausentes e reconexões)
// sem jamais capturar frames ou dados biométricos.
// Desenvolvido pela FGDeveloper's.

const SENSITIVE_KEY_RE = /(pass(word)?|senha|token|secret|auth|cookie|invite|convite|credential)/i;
const SENSITIVE_TEXT_RE = /((?:password|senha|token|secret|room|invite)\s*[=:]\s*)([^\s&;,]+)/gi;

export function sanitizeLogString(input: string): string {
  return input.replace(SENSITIVE_TEXT_RE, '$1[REDACTED]');
}

export function sanitizeLogPayload(input: unknown, depth = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH]';
  if (typeof input === 'string') return sanitizeLogString(input);
  if (input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) return input.map((v) => sanitizeLogPayload(v, depth + 1));

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = sanitizeLogPayload(v, depth + 1);
    }
  }
  return out;
}

export interface TelemetrySummary {
  readonly admissionErrors: number;
  readonly missingRevisions: number;
  readonly reconnects: number;
  readonly rttP50Ms: number;
  readonly rttP95Ms: number;
  readonly renderAvgMs: number;
  readonly sampleCounts: {
    readonly rtt: number;
    readonly render: number;
  };
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx]! * 10) / 10;
}

export function createTelemetryCollector(maxSamples = 120) {
  let admissionErrors = 0;
  let missingRevisions = 0;
  let reconnects = 0;
  const rttSamples: number[] = [];
  const renderSamples: number[] = [];

  function pushCapped(arr: number[], value: number): void {
    if (!Number.isFinite(value) || value < 0) return;
    arr.push(value);
    if (arr.length > maxSamples) arr.shift();
  }

  return {
    recordAdmissionError: () => { admissionErrors++; },
    recordMissingRevision: () => { missingRevisions++; },
    recordReconnect: () => { reconnects++; },
    recordRttMs: (ms: number) => pushCapped(rttSamples, ms),
    recordRenderOpMs: (ms: number) => pushCapped(renderSamples, ms),
    summary(): TelemetrySummary {
      const sortedRtt = [...rttSamples].sort((a, b) => a - b);
      const renderAvg = renderSamples.length
        ? Math.round((renderSamples.reduce((a, b) => a + b, 0) / renderSamples.length) * 10) / 10
        : 0;
      return {
        admissionErrors,
        missingRevisions,
        reconnects,
        rttP50Ms: percentile(sortedRtt, 50),
        rttP95Ms: percentile(sortedRtt, 95),
        renderAvgMs: renderAvg,
        sampleCounts: { rtt: rttSamples.length, render: renderSamples.length }
      };
    }
  };
}
