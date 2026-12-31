// Validação técnica, segurança e integridade do CSAR (sintaxe, assets, SRI, CSP, DOM e anti-segredos).
// Desenvolvido pela FGDeveloper's.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
let falhas = 0;

function ok(msg) { console.log(`[OK] ${msg}`); }
function err(msg) { console.error(`[ERRO] ${msg}`); falhas++; }

// 1. Arquivos obrigatórios na raiz
for (const arq of ['index.html', '404.html', 'manifest.json', 'sw.js', 'version.json', '_headers', '_redirects', 'netlify.toml']) {
  if (existsSync(join(raiz, arq))) ok(`Raiz: ${arq}`);
  else err(`Arquivo obrigatório ausente: ${arq}`);
}

// 2. Sintaxe JS em js/*.js e scripts/*.mjs
const pastaJs = join(raiz, 'js');
const jsFiles = readdirSync(pastaJs).filter((f) => f.endsWith('.js'));
for (const f of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', join(pastaJs, f)], { stdio: 'pipe' });
    ok(`Sintaxe JS: js/${f}`);
  } catch (e) {
    err(`Erro de sintaxe em js/${f}: ${e.stderr?.toString() || e.message}`);
  }
}

// 3. Manifesto de áudio e MP3s
const audioManPath = join(raiz, 'assets', 'audio', 'manifest.json');
if (existsSync(audioManPath)) {
  const man = JSON.parse(readFileSync(audioManPath, 'utf8'));
  const files = Object.values(man.catalog || {}).flatMap((entry) => entry?.files || []);
  let faltando = 0;
  for (const p of files) {
    const rel = String(p).replace(/^\/+/, '');
    if (!existsSync(join(raiz, rel))) { err(`Áudio ausente: ${rel}`); faltando++; }
  }
  if (!faltando && files.length > 0) ok(`Áudio: ${files.length} faixas verificadas`);
  else if (files.length === 0) err('Manifesto de áudio sem faixas em catalog');
} else {
  err('Manifesto de áudio ausente: assets/audio/manifest.json');
}

// 4. Modelos 3D referenciados em js/weapons.js
const weaponsSrc = readFileSync(join(pastaJs, 'weapons.js'), 'utf8');
const glbs = [...new Set([...weaponsSrc.matchAll(/assets\/models\/[^'"`\s]+\.glb/g)].map((m) => m[0]))];
let glbFaltando = 0;
for (const g of glbs) {
  if (!existsSync(join(raiz, g))) { err(`Modelo 3D ausente: ${g}`); glbFaltando++; }
}
if (!glbFaltando) ok(`Modelos 3D: ${glbs.length} armas verificadas`);

// 5. Verificação de segurança: SRI em scripts externos, CSP sem unsafe-eval, _redirects bloqueando /scripts/* e /old/*
const indexSrc = readFileSync(join(raiz, 'index.html'), 'utf8');
const extScripts = [...indexSrc.matchAll(/<script\b[^>]*src="https:\/\/[^"]+"[^>]*>/g)].map((m) => m[0]);
const semSri = extScripts.filter((tag) => !/integrity="sha384-[A-Za-z0-9+/=]+"/.test(tag));
if (semSri.length === 0 && extScripts.length > 0) ok(`Segurança SRI: ${extScripts.length} scripts CDN protegidos com SHA-384`);
else err(`Scripts externos sem SRI SHA-384: ${semSri.length}`);

const headersSrc = readFileSync(join(raiz, '_headers'), 'utf8');
if (!/unsafe-eval/i.test(headersSrc) && /Cross-Origin-Resource-Policy:\s*same-origin/i.test(headersSrc) && /Strict-Transport-Security:/i.test(headersSrc)) {
  ok('Segurança HTTP (_headers): CSP sem unsafe-eval, CORP same-origin e HSTS ativos');
} else {
  err('Configuração de segurança incompleta em _headers');
}

const redirectsSrc = readFileSync(join(raiz, '_redirects'), 'utf8');
if (/\/old\/\*\s+\/404\.html\s+404/.test(redirectsSrc) && /\/scripts\/\*\s+\/404\.html\s+404/.test(redirectsSrc)) {
  ok('Distribuição pública (_redirects): /old/* e /scripts/* bloqueados com 404');
} else {
  err('Bloqueio de arquivos internos ausente em _redirects');
}

// 6. Segurança DOM: sem innerHTML em arquivos de rede/atualização (game.js, multiplayer.js, updater.js)
let domErr = 0;
for (const f of ['game.js', 'multiplayer.js', 'updater.js']) {
  const src = readFileSync(join(pastaJs, f), 'utf8');
  if (/\.\s*innerHTML\s*=/.test(src)) {
    err(`Uso de innerHTML detectado em js/${f}`);
    domErr++;
  }
}
if (!domErr) ok('Segurança DOM: zero innerHTML em game.js, multiplayer.js e updater.js');

// 7. Varredura anti-segredos versionados
const secretRe = /(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|cloudflare[_-]?api[_-]?token\s*[:=]\s*['"][^'"]{12,})/i;
let segredos = 0;
for (const arq of ['index.html', '_headers', ...jsFiles.map((f) => `js/${f}`)]) {
  const txt = readFileSync(join(raiz, arq), 'utf8');
  if (secretRe.test(txt)) { err(`Possível segredo exposto em ${arq}`); segredos++; }
}
if (!segredos) ok('Segredos: nenhum segredo hardcoded detectado');

// 8. Verificação de emojis na UI (proibido pelo padrão FGD, exceto selo oficial OK do fgd-kit em updater.js)
const emojiRe = /[\u{1F300}-\u{1FAFF}]/u;
let comEmoji = 0;
for (const arq of ['index.html', ...jsFiles.filter((f) => f !== 'updater.js').map((f) => `js/${f}`)]) {
  const txt = readFileSync(join(raiz, arq), 'utf8');
  if (emojiRe.test(txt)) { err(`Emoji encontrado em ${arq}`); comEmoji++; }
}
if (!comEmoji) ok('Padrão visual FGD: zero emojis na interface');

console.log(falhas === 0 ? 'Validação concluída sem erros.' : `Validação finalizada com ${falhas} erro(s).`);
process.exit(falhas === 0 ? 0 : 1);
