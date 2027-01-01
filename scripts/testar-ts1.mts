// Suíte automatizada de domínio TS1 e regressão de ordem de variantes de áudio.
// Executa diretamente sobre os módulos TypeScript compilados em dist/js/ts/domain/.
// Desenvolvido pela FGDeveloper's.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));

const audioMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'domain', 'audio-catalog.js')).href);
const combatMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'domain', 'combat.js')).href);
const contractsMod = await import(pathToFileURL(join(raiz, 'dist', 'js', 'ts', 'domain', 'contracts.js')).href);

let passou = 0;
function teste(nome: string, fn: () => void) {
  fn();
  passou++;
  console.log(`[OK] ${nome}`);
}

const manifestReal = JSON.parse(readFileSync(join(raiz, 'client', 'assets', 'audio', 'manifest.json'), 'utf8'));

teste('TS1 Audio: manifesto oficial passa com 24 IDs e 10 faixas -r2', () => {
  const res = audioMod.validateAudioManifest(manifestReal);
  assert.equal(res.ok, true, `Erros inesperados: ${res.errors.join('; ')}`);
  assert.equal(audioMod.AUDIO_EFFECT_IDS.length, 24);
});

teste('TS1 Audio Regressão: rejeita inversão da ordem de target-hit', () => {
  const invertido = structuredClone(manifestReal);
  invertido.catalog['target-hit'].files = [...invertido.catalog['target-hit'].files].reverse();
  const res = audioMod.validateAudioManifest(invertido);
  assert.equal(res.ok, false, 'Deveria rejeitar target-hit invertido');
  assert.ok(
    res.errors.some((e: string) => /target-hit/i.test(e) && /índice|ordem/i.test(e)),
    `Mensagem esperada sobre ordem de índice em target-hit, obtido: ${res.errors.join('; ')}`
  );
});

teste('TS1 Audio: variantes aleatórias (round-start) aceitam outra ordem mantendo mesmos arquivos', () => {
  const trocado = structuredClone(manifestReal);
  trocado.catalog['round-start'].files = [...trocado.catalog['round-start'].files].reverse();
  const res = audioMod.validateAudioManifest(trocado);
  assert.equal(res.ok, true, `Não deveria rejeitar pool aleatório: ${res.errors.join('; ')}`);
});

teste('TS1 Combat: cálculo de dano com colete, penetração sniper e deduplicação', () => {
  const sniperHit = combatMod.computeDamage(100, 100, 'sniper', false);
  assert.equal(sniperHit.armorLoss, 22);
  assert.equal(sniperHit.hpLoss, 78);

  const tracker = combatMod.createSoloTargetTracker(100);
  const h1 = tracker.hit('bot-1', 45, false);
  assert.equal(h1.eliminated, false);
  assert.equal(h1.remainingHp, 55);
  const h2 = tracker.hit('bot-1', 60, false);
  assert.equal(h2.eliminated, true);
  assert.equal(h2.remainingHp, 0);

  const dedup = combatMod.createEliminationDeduplicator(2);
  assert.equal(dedup.claim('e1'), true);
  assert.equal(dedup.claim('e1'), false);
  assert.equal(dedup.claim('e2'), true);
  assert.equal(dedup.claim('e3'), true);
});

teste('TS1 Contracts: preferências legadas e payload de dano validados com segurança', () => {
  const prefs = contractsMod.parseUserPreferences({ volume: 0.4, music: false, crosshairSize: 99, crosshairColor: 'invalido' });
  assert.equal(prefs.masterVolume, 0.4);
  assert.equal(prefs.musicEnabled, false);
  assert.equal(prefs.crosshairSize, 2.0);
  assert.equal(prefs.crosshairColor, '#ff3b30');

  const okDmg = combatMod.validateDamagePayload({ damage: 85, category: 'sniper', isHeadshot: true, shooterId: 'p1', shooterName: 'Alpha', weaponShort: 'L96' });
  assert.equal(okDmg.ok, true);
  const badDmg = combatMod.validateDamagePayload({ damage: 9999 });
  assert.equal(badDmg.ok, false);
});

console.log(`Suíte TS1 concluída com sucesso (${passou} testes).`);
