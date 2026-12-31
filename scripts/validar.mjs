// Validação rápida do CSAR (sintaxe JS, manifesto de áudio, modelos 3D e regras FGD).
// Desenvolvido por FGDeveloper's.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
let falhas = 0;

function ok(msg) { console.log(`[OK] ${msg}`); }
function err(msg) { console.error(`[ERRO] ${msg}`); falhas++; }

// 1. Arquivos obrigatórios na raiz
for (const arq of ['index.html', 'manifest.json', 'sw.js', '_headers', '_redirects', 'netlify.toml']) {
  if (existsSync(join(raiz, arq))) ok(`Raiz: ${arq}`);
  else err(`Arquivo obrigatório ausente: ${arq}`);
}

// 2. Sintaxe JS em js/*.js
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

// 5. Verificação de emojis na UI (proibido pelo padrão FGD, exceto selo oficial OK do fgd-kit em updater.js)
const emojiRe = /[\u{1F300}-\u{1FAFF}]/u;
let comEmoji = 0;
for (const arq of ['index.html', ...jsFiles.filter((f) => f !== 'updater.js').map((f) => `js/${f}`)]) {
  const txt = readFileSync(join(raiz, arq), 'utf8');
  if (emojiRe.test(txt)) { err(`Emoji encontrado em ${arq}`); comEmoji++; }
}
if (!comEmoji) ok('Padrão visual FGD: zero emojis na interface');

console.log(falhas === 0 ? 'Validação concluída sem erros.' : `Validação finalizada com ${falhas} erro(s).`);
process.exit(falhas === 0 ? 0 : 1);
