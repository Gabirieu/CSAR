// Gera version.json a partir do commit atual (Cloudflare Pages, Netlify ou git local)
// e atualiza CACHE_NAME em sw.js + query ?v=<hash> em index.html.
// Desenvolvido por FGDeveloper's.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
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

const agora = new Date();
const version = obterHash();
const label = formatarDataBR(agora);
const info = { version, builtAt: agora.toISOString(), label };

writeFileSync(join(raiz, 'version.json'), JSON.stringify(info, null, 2) + '\n', 'utf8');

// Atualiza CACHE_NAME no sw.js
const swPath = join(raiz, 'sw.js');
const swSrc = readFileSync(swPath, 'utf8');
const swNew = swSrc.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = 'csar-pwa-${version}';`);
if (swNew !== swSrc) writeFileSync(swPath, swNew, 'utf8');

// Atualiza ?v=... nos scripts locais e CSS principal no index.html
const htmlPath = join(raiz, 'index.html');
const htmlSrc = readFileSync(htmlPath, 'utf8');
const htmlNew = htmlSrc
  .replace(/(href="css\/style\.css)\?v=[^"]*"/g, `$1?v=${version}"`)
  .replace(/(src="js\/[a-z0-9_-]+\.js)\?v=[^"]*"/g, `$1?v=${version}"`);
if (htmlNew !== htmlSrc) writeFileSync(htmlPath, htmlNew, 'utf8');

console.log(`[OK] Versão gerada: ${version} (${label})`);
