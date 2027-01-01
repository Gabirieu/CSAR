// Suíte determinística P08 + P09 (histerese de qualidade GPU, teto LRU com descarte,
// fallback WebXR -> arena virtual, sanitização de logs, métricas p50/p95 e health do servidor local).
// Desenvolvido pela FGDeveloper's.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const perfMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'runtime', 'perf-profile.js')).href);
const telMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'runtime', 'telemetry.js')).href);

let passou = 0;
async function teste(nome: string, fn: () => void | Promise<void>) {
  await fn();
  passou++;
  console.log(`[OK] ${nome}`);
}

await teste('P08 Histerese GPU: rebaixa após sequência lenta e promove após sequência estável', () => {
  const ctrl = perfMod.createAdaptiveQualityController({ initialTier: 'high', consecutiveSamples: 4 });
  assert.equal(ctrl.getBudget().tier, 'high');

  // 3 quadros lentos não rebaixam (histerese)
  for (let i = 0; i < 3; i++) ctrl.recordFrameMs(45);
  assert.equal(ctrl.getBudget().tier, 'high');

  // 4º quadro lento rebaixa para medium
  ctrl.recordFrameMs(45);
  assert.equal(ctrl.getBudget().tier, 'medium');

  // 4 quadros rápidos promovem de volta para high
  for (let i = 0; i < 4; i++) ctrl.recordFrameMs(14);
  assert.equal(ctrl.getBudget().tier, 'high');

  // fallback2d não volta automaticamente para 3D
  ctrl.forceFallback2D();
  assert.equal(ctrl.getBudget().enable3D, false);
  for (let i = 0; i < 10; i++) ctrl.recordFrameMs(10);
  assert.equal(ctrl.getBudget().tier, 'fallback2d');
});

await teste('P08 Cache LRU de VRAM/Áudio descarta recurso mais antigo ao exceder teto', () => {
  const disposed: string[] = [];
  const cache = perfMod.createBoundedResourceCache(2, (k: string) => disposed.push(k));

  cache.set('m1', { tris: 1000 });
  cache.set('m2', { tris: 2000 });
  cache.get('m1'); // promove m1 -> m2 passa a ser o mais antigo
  cache.set('m3', { tris: 3000 });

  assert.equal(cache.size(), 2);
  assert.deepEqual(disposed, ['m2']);

  cache.clear();
  assert.equal(cache.size(), 0);
  assert.equal(disposed.length, 3);
});

await teste('P08 WebXR probe retorna fallback virtual-arena quando indisponível', async () => {
  const none = await perfMod.probeArCapability(null);
  assert.equal(none.mode, 'virtual-arena');
  assert.equal(none.webXrAvailable, false);

  const ok = await perfMod.probeArCapability({ isSessionSupported: async () => true });
  assert.equal(ok.mode, 'webxr-hit-test');
  assert.equal(ok.webXrAvailable, true);
});

await teste('P09 Sanitização de logs remove senhas, tokens e códigos de convite', () => {
  const cleanObj = telMod.sanitizeLogPayload({
    action: 'join',
    password: 'super-secret-password',
    inviteCode: 'ABCD',
    nested: { token: 'tok_123', note: 'room=XYZ1 senha=9999' }
  });
  assert.equal(cleanObj.password, '[REDACTED]');
  assert.equal(cleanObj.inviteCode, '[REDACTED]');
  assert.equal(cleanObj.nested.token, '[REDACTED]');
  assert.ok(!JSON.stringify(cleanObj).includes('super-secret-password'));
  assert.ok(!JSON.stringify(cleanObj).includes('9999'));
  assert.ok(!JSON.stringify(cleanObj).includes('XYZ1'));
});

await teste('P09 Coletor de telemetria calcula RTT p50/p95 e contadores operacionais', () => {
  const tel = telMod.createTelemetryCollector(50);
  tel.recordAdmissionError();
  tel.recordMissingRevision();
  tel.recordReconnect();
  for (const ms of [10, 20, 30, 40, 50, 60, 70, 80, 90, 200]) tel.recordRttMs(ms);
  tel.recordRenderOpMs(8);
  tel.recordRenderOpMs(12);

  const s = tel.summary();
  assert.equal(s.admissionErrors, 1);
  assert.equal(s.missingRevisions, 1);
  assert.equal(s.reconnects, 1);
  assert.equal(s.rttP50Ms, 50);
  assert.equal(s.rttP95Ms, 200);
  assert.equal(s.renderAvgMs, 10);
});

await teste('P09 Orquestração: dev.mjs responde /health em dist/ e libera porta ao encerrar', async () => {
  const port = 43991;
  const child = spawn(process.execPath, [join(raiz, 'scripts', 'dev.mjs'), '--dist'], {
    cwd: raiz,
    env: { ...process.env, FGD_PORTA: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    let ok = false;
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/health`);
        if (res.ok) {
          const body = (await res.json()) as { ok?: boolean; app?: string };
          assert.equal(body.ok, true);
          assert.equal(body.app, 'CSAR');
          ok = true;
          break;
        }
      } catch {
        // aguarda subida
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(ok, true, 'Servidor local não respondeu /health dentro do timeout');
  } finally {
    child.kill();
    await new Promise((r) => child.once('exit', r));
  }
});

console.log(`[P08+P09] ${passou}/6 testes aprovados.`);
