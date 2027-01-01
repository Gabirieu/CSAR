// Build de distribuição pública do CSAR (P01): empacota dist/ a partir de lista explícita (allowlist)
// e injeta versão (hash, build, data BR e SHA-256) apenas no artefato final, sem reescrever os fontes.
// Desenvolvido pela FGDeveloper's.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const clientDir = join(raiz, 'client');
const distDir = join(raiz, 'dist');

function obterHash() {
  const envSha = process.env.CF_PAGES_COMMIT_SHA || process.env.COMMIT_REF || process.env.GITHUB_SHA || '';
  if (envSha && /^[0-9a-f]{7,}$/i.test(envSha.trim())) return envSha.trim().slice(0, 9).toLowerCase();
  try {
    const gitSha = execFileSync('git', ['rev-parse', '--short=9', 'HEAD'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (gitSha) return gitSha.toLowerCase();
  } catch { /* sem git */ }
  return Date.now().toString(16).slice(-9);
}

function obterBuildNumber() {
  try {
    const n = Number(execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
    if (Number.isFinite(n) && n > 0) return n;
  } catch { /* sem git */ }
  return 1;
}

function formatarDataBR(date) {
  try {
    const fmt = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    });
    return fmt.format(date).replace(',', '');
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function sha256Buffer(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

// Lista explícita (allowlist) dos arquivos públicos da distribuição
function coletarListaPublica() {
  const lista = new Set([
    // Entrada, erro e PWA
    'index.html',
    '404.html',
    'manifest.json',
    'sw.js',
    '_headers',
    // CSS modular
    'css/style.css',
    'css/tokens.css',
    'css/menus.css',
    'css/hud.css',
    'css/modals.css',
    'css/effects.css',
    // Módulos JS
    'js/shield.js',
    'js/updater.js',
    'js/audio.js',
    'js/weapons.js',
    'js/multiplayer.js',
    'js/combat.js',
    'js/vision.js',
    'js/weapon3d.js',
    'js/solo-math.js',
    'js/solo-world.js',
    'js/ui.js',
    'js/game.js',
    // Ícones, OG e modelos base
    'assets/icons/favicon.ico',
    'assets/icons/favicon.png',
    'assets/icons/icon-192.png',
    'assets/icons/icon-512.png',
    'assets/icons/logo-square.png',
    'assets/icons/logo-wide.png',
    'assets/og/og-image.jpg',
    'assets/models/characters/soldier.glb',
    'assets/models/characters/monster.glb',
    'assets/models/supplies/ammo-crate.glb',
    'assets/models/supplies/armor-kit.glb',
    // Fundos ativos
    'assets/backgrounds/csar-hangar-desktop.webp',
    'assets/backgrounds/csar-hangar-mobile-landscape.webp',
    'assets/backgrounds/csar-laboratorio-desktop.webp',
    'assets/backgrounds/csar-laboratorio-mobile-landscape.webp',
    'assets/backgrounds/csar-urbano-desktop.webp',
    'assets/backgrounds/csar-urbano-mobile-landscape.webp',
    'assets/backgrounds/csar-urbano-mobile-portrait.webp',
    // Manifesto de áudio
    'assets/audio/manifest.json',
  ]);

  // Dependências de áudio declaradas no manifesto
  const audioMan = JSON.parse(readFileSync(join(clientDir, 'assets', 'audio', 'manifest.json'), 'utf8'));
  for (const entry of Object.values(audioMan.catalog || {})) {
    for (const f of (entry?.files || [])) lista.add(String(f).replace(/^\/+/, ''));
  }

  // Dependências 3D declaradas em client/js/weapons.js
  const weaponsSrc = readFileSync(join(clientDir, 'js', 'weapons.js'), 'utf8');
  for (const m of weaponsSrc.matchAll(/assets\/models\/[^'"`\s]+\.glb/g)) {
    lista.add(m[0]);
  }

  return [...lista].sort();
}

const agora = new Date();
const version = obterHash();
const build = obterBuildNumber();
const label = formatarDataBR(agora);
const arquivosPublicos = coletarListaPublica();

// Garante ausência de referências quebradas antes de gerar dist/
const ausentes = arquivosPublicos.filter((rel) => !existsSync(join(clientDir, rel)));
if (ausentes.length > 0) {
  console.error('[ERRO] Arquivos públicos ausentes na origem (client/):', ausentes.join(', '));
  process.exit(1);
}

// Limpa e recria dist/ do zero (nunca altera arquivos fonte)
rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

for (const rel of arquivosPublicos) {
  const dst = join(distDir, rel);
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(join(clientDir, rel), dst);
}

// 1) Atualiza css/style.css apenas em dist/ (evita ?v=323 congelado)
const distCssPath = join(distDir, 'css', 'style.css');
const cssSrc = readFileSync(distCssPath, 'utf8');
const cssDist = cssSrc.replace(/(\.\/[a-z0-9_-]+\.css)(?:\?v=[^'")]*)?/gi, `$1?v=${version}`);
writeFileSync(distCssPath, cssDist, 'utf8');

// 2) Atualiza sw.js apenas em dist/
const distSwPath = join(distDir, 'sw.js');
const swSrc = readFileSync(distSwPath, 'utf8');
const swDist = swSrc.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = 'csar-pwa-${version}';`);
writeFileSync(distSwPath, swDist, 'utf8');

// 3) Atualiza index.html apenas em dist/
const distHtmlPath = join(distDir, 'index.html');
const htmlSrc = readFileSync(distHtmlPath, 'utf8');
let htmlDist = htmlSrc
  .replace(/(href="css\/style\.css)(?:\?v=[^"]*)?"/g, `$1?v=${version}"`)
  .replace(/(src="js\/[a-z0-9_-]+\.js)(?:\?v=[^"]*)?"/g, `$1?v=${version}"`)
  .replace(/<span class="footer-version">[^<]*<\/span>/, `<span class="footer-version">CSAR v3.${build} · ${version}</span>`);

if (/<meta name="fgd-versao"/.test(htmlDist)) {
  htmlDist = htmlDist.replace(/<meta name="fgd-versao" content="[^"]*"\s*\/?>/, `<meta name="fgd-versao" content="${version}" />`);
} else {
  htmlDist = htmlDist.replace(/<meta charset="UTF-8"\s*\/?>/, `<meta charset="UTF-8" />\n  <meta name="fgd-versao" content="${version}" />`);
}
writeFileSync(distHtmlPath, htmlDist, 'utf8');

// 4) Gera _redirects limpo em dist/ (caminhos inexistentes retornam 404 real via 404.html)
writeFileSync(join(distDir, '_redirects'), '# Distribuição estática CSAR — caminhos ausentes retornam 404.html\n', 'utf8');

// 5) Compila módulos TypeScript (TS0/TS1/P03) diretamente em dist/js/ts/ sem alterar os fontes
const tscBin = join(raiz, 'node_modules', 'typescript', 'bin', 'tsc');
if (!existsSync(tscBin)) {
  console.error('[ERRO] Compilador TypeScript ausente em node_modules/typescript/bin/tsc. Execute npm ci.');
  process.exit(1);
}
execFileSync(process.execPath, [tscBin, '-p', join(raiz, 'config', 'tsconfig.json')], { cwd: raiz, stdio: 'inherit' });

function listarEmitidos(dirRel) {
  const base = join(distDir, dirRel);
  if (!existsSync(base)) return [];
  const out = [];
  for (const ent of readdirSync(base, { withFileTypes: true })) {
    const rel = `${dirRel}/${ent.name}`;
    if (ent.isDirectory()) out.push(...listarEmitidos(rel));
    else if (ent.isFile() && ent.name.endsWith('.js')) out.push(rel);
  }
  return out.sort();
}
const tsEmitidos = listarEmitidos('js/ts');

// 6) Gera dist/version.json com integridade SHA-256 de todos os JS (incluindo TS emitidos) e CSS da distribuição
const integrity = {};
for (const rel of [...arquivosPublicos.filter((f) => f.startsWith('js/') || f.startsWith('css/')), ...tsEmitidos]) {
  integrity[rel] = sha256Buffer(readFileSync(join(distDir, rel)));
}
const info = { version, build, builtAt: agora.toISOString(), label, filesCount: arquivosPublicos.length + tsEmitidos.length + 2, integrity };
writeFileSync(join(distDir, 'version.json'), JSON.stringify(info, null, 2) + '\n', 'utf8');

console.log(`[OK] Distribuição dist/ gerada: v3.${build} · ${version} (${label}) · ${info.filesCount} arquivos públicos (${tsEmitidos.length} módulos TS)`);
