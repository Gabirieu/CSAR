// Gera version.json com hash do commit, número crescente de build, data/hora BR e integridade SHA-256
// dos módulos críticos; atualiza <meta name="fgd-versao">, ?v=<hash> no index.html e CACHE_NAME no sw.js.
// Desenvolvido por FGDeveloper's.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));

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

function sha256File(rel) {
  const p = join(raiz, rel);
  if (!existsSync(p)) return null;
  return createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16);
}

const agora = new Date();
const version = obterHash();
const build = obterBuildNumber();
const label = formatarDataBR(agora);

const integrity = {};
for (const f of ['js/game.js', 'js/multiplayer.js', 'js/audio.js', 'js/weapon3d.js', 'js/weapons.js', 'js/updater.js', 'js/shield.js']) {
  const h = sha256File(f);
  if (h) integrity[f] = h;
}

const info = { version, build, builtAt: agora.toISOString(), label, integrity };
writeFileSync(join(raiz, 'version.json'), JSON.stringify(info, null, 2) + '\n', 'utf8');

// Atualiza CACHE_NAME no sw.js
const swPath = join(raiz, 'sw.js');
const swSrc = readFileSync(swPath, 'utf8');
const swNew = swSrc.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = 'csar-pwa-${version}';`);
if (swNew !== swSrc) writeFileSync(swPath, swNew, 'utf8');

// Atualiza <meta name="fgd-versao">, ?v=... e versão do rodapé no index.html
const htmlPath = join(raiz, 'index.html');
const htmlSrc = readFileSync(htmlPath, 'utf8');
let htmlNew = htmlSrc
  .replace(/(href="css\/style\.css)\?v=[^"]*"/g, `$1?v=${version}"`)
  .replace(/(src="js\/[a-z0-9_-]+\.js)\?v=[^"]*"/g, `$1?v=${version}"`)
  .replace(/<span class="footer-version">[^<]*<\/span>/, `<span class="footer-version">CSAR v3.${build} · ${version}</span>`);

if (/<meta name="fgd-versao"/.test(htmlNew)) {
  htmlNew = htmlNew.replace(/<meta name="fgd-versao" content="[^"]*"\s*\/?>/, `<meta name="fgd-versao" content="${version}" />`);
} else {
  htmlNew = htmlNew.replace(/<meta charset="UTF-8"\s*\/?>/, `<meta charset="UTF-8" />\n  <meta name="fgd-versao" content="${version}" />`);
}

if (htmlNew !== htmlSrc) writeFileSync(htmlPath, htmlNew, 'utf8');

console.log(`[OK] Versão gerada: v3.${build} · ${version} (${label})`);
