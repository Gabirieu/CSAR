// Validação técnica, segurança e integridade do CSAR (fontes + artefato público dist/).
// Suporta --exigir-dist (ou CSAR_EXIGIR_DIST=1) e --dist-dir <caminho> para testes isolados de regressão.
// Desenvolvido pela FGDeveloper's.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const exigirDist = args.includes('--exigir-dist') || process.env.CSAR_EXIGIR_DIST === '1';
const distIdx = args.indexOf('--dist-dir');
const distDir = distIdx >= 0 && args[distIdx + 1] ? resolve(args[distIdx + 1]) : join(raiz, 'dist');
let falhas = 0;

function ok(msg) { console.log(`[OK] ${msg}`); }
function err(msg) { console.error(`[ERRO] ${msg}`); falhas++; }

function sha256Short(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex').slice(0, 16);
}

// 1. Arquivos obrigatórios na raiz
for (const arq of ['index.html', '404.html', 'manifest.json', 'sw.js', '_headers', '_redirects', 'netlify.toml']) {
  if (existsSync(join(raiz, arq))) ok(`Raiz: ${arq}`);
  else err(`Arquivo obrigatório ausente: ${arq}`);
}

// 2. Sintaxe JS em js/*.js
const pastaJs = join(raiz, 'js');
const jsFiles = readdirSync(pastaJs).filter((f) => f.endsWith('.js')).sort();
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
let audioRelFiles = [];
if (existsSync(audioManPath)) {
  const man = JSON.parse(readFileSync(audioManPath, 'utf8'));
  audioRelFiles = Object.values(man.catalog || {}).flatMap((entry) => entry?.files || []).map((p) => String(p).replace(/^\/+/, ''));
  let faltando = 0;
  for (const rel of audioRelFiles) {
    if (!existsSync(join(raiz, rel))) { err(`Áudio ausente: ${rel}`); faltando++; }
  }
  if (!faltando && audioRelFiles.length > 0) ok(`Áudio: ${audioRelFiles.length} faixas verificadas`);
  else if (audioRelFiles.length === 0) err('Manifesto de áudio sem faixas em catalog');
} else {
  err('Manifesto de áudio ausente: assets/audio/manifest.json');
}

// 4. Modelos 3D referenciados em js/weapons.js
const weaponsSrc = readFileSync(join(pastaJs, 'weapons.js'), 'utf8');
const glbs = [...new Set([...weaponsSrc.matchAll(/assets\/models\/[^'"`\s]+\.glb/g)].map((m) => m[0]))].sort();
let glbFaltando = 0;
for (const g of glbs) {
  if (!existsSync(join(raiz, g))) { err(`Modelo 3D ausente: ${g}`); glbFaltando++; }
}
if (!glbFaltando) ok(`Modelos 3D: ${glbs.length} armas verificadas`);

// 5. Verificação de segurança: SRI em scripts externos, CSP, CORP e HSTS
const indexSrc = readFileSync(join(raiz, 'index.html'), 'utf8');
const extScripts = [...indexSrc.matchAll(/<script\b[^>]*src="https:\/\/[^"]+"[^>]*>/g)].map((m) => m[0]);
const semSri = extScripts.filter((tag) => !/integrity="sha384-[A-Za-z0-9+/=]+"/.test(tag));
if (semSri.length === 0 && extScripts.length > 0) ok(`Segurança SRI: ${extScripts.length} scripts CDN protegidos com SHA-384`);
else err(`Scripts externos sem SRI SHA-384: ${semSri.length}`);

const headersSrc = readFileSync(join(raiz, '_headers'), 'utf8');
if (/object-src 'none'/i.test(headersSrc) && /Cross-Origin-Resource-Policy:\s*same-origin/i.test(headersSrc) && /Strict-Transport-Security:/i.test(headersSrc)) {
  ok('Segurança HTTP (_headers): CSP ativa, CORP same-origin e HSTS ativos');
} else {
  err('Configuração de segurança incompleta em _headers');
}

const netlifySrc = readFileSync(join(raiz, 'netlify.toml'), 'utf8');
if (/publish\s*=\s*"dist"/.test(netlifySrc) && /Content-Security-Policy\s*=/.test(netlifySrc)) {
  ok('Netlify (netlify.toml): publish="dist" e CSP declarada');
} else {
  err('netlify.toml sem publish="dist" ou sem CSP');
}

// 6. Validação estrita da distribuição pública dist/ (P01)
if (!existsSync(distDir)) {
  if (exigirDist) err(`Distribuição obrigatória ausente: ${distDir} (execute npm run build)`);
  else ok('Distribuição dist/: ainda não gerada (use --exigir-dist após npm run build)');
} else {
  // 6.1 Proibidos fora de dist/
  const proibidos = ['old', 'docs', 'graphify-out', 'scripts', 'package.json', 'netlify.toml', 'INICIAR.bat', 'INSTALAR.bat', 'VALIDAR.bat', 'iniciador de projetos.bat', '.git', '.fgd', '.github'];
  const vazados = proibidos.filter((p) => existsSync(join(distDir, p)));
  if (vazados.length === 0) ok('Distribuição dist/: zero artefatos internos (old/, docs/, graphify-out/, scripts/, *.bat)');
  else err(`Artefatos internos vazaram em dist/: ${vazados.join(', ')}`);

  // 6.2 Arquivos públicos obrigatórios em dist/
  const cssFiles = readdirSync(join(raiz, 'css')).filter((f) => f.endsWith('.css')).sort();
  const obrigatoriosDist = [
    'index.html', '404.html', 'manifest.json', 'sw.js', 'version.json', '_headers', '_redirects',
    ...jsFiles.map((f) => `js/${f}`),
    ...cssFiles.map((f) => `css/${f}`),
    'assets/audio/manifest.json',
    ...audioRelFiles,
    'assets/models/characters/operator.glb',
    'assets/models/supplies/ammo-crate.glb',
    'assets/models/supplies/armor-kit.glb',
    ...glbs,
    'assets/icons/favicon.ico', 'assets/icons/favicon.png', 'assets/icons/icon-192.png',
    'assets/icons/icon-512.png', 'assets/icons/logo-square.png', 'assets/icons/logo-wide.png',
    'assets/og/og-image.jpg'
  ];
  const faltandoDist = obrigatoriosDist.filter((rel) => !existsSync(join(distDir, rel)));
  if (faltandoDist.length === 0) ok(`Arquivos obrigatórios dist/: ${obrigatoriosDist.length} itens presentes`);
  else err(`Arquivos obrigatórios ausentes em dist/: ${faltandoDist.join(', ')}`);

  // 6.3 Coerência de versão, referências locais HTML/CSS e hashes SHA-256
  const verPath = join(distDir, 'version.json');
  if (existsSync(verPath)) {
    const ver = JSON.parse(readFileSync(verPath, 'utf8'));
    const v = String(ver.version || '');
    const dHtml = existsSync(join(distDir, 'index.html')) ? readFileSync(join(distDir, 'index.html'), 'utf8') : '';
    const dSw = existsSync(join(distDir, 'sw.js')) ? readFileSync(join(distDir, 'sw.js'), 'utf8') : '';
    const dStyle = existsSync(join(distDir, 'css', 'style.css')) ? readFileSync(join(distDir, 'css', 'style.css'), 'utf8') : '';

    const metaVer = /<meta name="fgd-versao" content="([^"]+)"/.exec(dHtml)?.[1];
    const swVer = /CACHE_NAME\s*=\s*'csar-pwa-([^']+)'/.exec(dSw)?.[1];
    if (v && metaVer === v && swVer === v) {
      ok(`Coerência dist/: version.json, index.html e sw.js alinhados em ${v}`);
    } else {
      err(`Incoerência de versão em dist/: json=${v} meta=${metaVer} sw=${swVer}`);
    }

    // Referências locais em dist/index.html
    const htmlRefs = [...dHtml.matchAll(/\b(?:src|href)="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((u) => u && !/^(?:https?:|data:|blob:|mailto:|#)/i.test(u));
    let htmlRefErrs = 0;
    for (const ref of htmlRefs) {
      const [cleanPath, query = ''] = ref.split('?');
      const rel = cleanPath.replace(/^\/+/, '');
      if (!rel) continue;
      if (!existsSync(join(distDir, rel))) {
        err(`Referência HTML quebrada em dist/index.html: ${ref}`);
        htmlRefErrs++;
      }
      if (/^(?:js\/[a-z0-9_-]+\.js|css\/style\.css)$/i.test(rel) && query !== `v=${v}`) {
        err(`Versão divergente em dist/index.html (${ref}, esperado ?v=${v})`);
        htmlRefErrs++;
      }
    }
    if (htmlRefErrs === 0) ok(`Referências locais dist/index.html: ${htmlRefs.length} verificadas`);

    // Todos os @import de dist/css/style.css devem existir e usar exatamente ?v=<versao>
    const imports = [...dStyle.matchAll(/@import\s+url\(['"]?([^'")]+)['"]?\)\s*;/gi)].map((m) => m[1]);
    let cssImportErrs = 0;
    if (imports.length === 0) {
      err('Nenhum @import encontrado em dist/css/style.css');
      cssImportErrs++;
    }
    for (const imp of imports) {
      const [cleanPath, query = ''] = imp.split('?');
      const target = resolve(join(distDir, 'css'), cleanPath);
      if (!target.startsWith(distDir) || !existsSync(target)) {
        err(`Import CSS quebrado em dist/css/style.css: ${imp}`);
        cssImportErrs++;
      }
      if (query !== `v=${v}`) {
        err(`Import CSS com versão antiga/divergente em dist/css/style.css: ${imp} (esperado ?v=${v})`);
        cssImportErrs++;
      }
    }
    if (cssImportErrs === 0) ok(`Imports CSS dist/css/style.css: ${imports.length}/${imports.length} alinhados em ?v=${v}`);

    // Referências url(...) locais nos arquivos dist/css/*.css
    let cssUrlErrs = 0;
    let cssUrlTotal = 0;
    for (const cf of cssFiles) {
      const cp = join(distDir, 'css', cf);
      if (!existsSync(cp)) continue;
      const csrc = readFileSync(cp, 'utf8');
      for (const m of csrc.matchAll(/url\(['"]?([^'")]+)['"]?\)/gi)) {
        const rawUrl = m[1].trim();
        if (!rawUrl || /^(?:https?:|data:|blob:|#)/i.test(rawUrl) || rawUrl.endsWith('.css') || rawUrl.includes('.css?')) continue;
        const cleanPath = rawUrl.split('?')[0];
        const target = cleanPath.startsWith('/') ? join(distDir, cleanPath.slice(1)) : resolve(dirname(cp), cleanPath);
        cssUrlTotal++;
        if (!target.startsWith(distDir) || !existsSync(target)) {
          err(`Referência CSS quebrada em dist/css/${cf}: ${rawUrl}`);
          cssUrlErrs++;
        }
      }
    }
    if (cssUrlErrs === 0) ok(`Referências url() locais em dist/css/*.css: ${cssUrlTotal} verificadas`);

    // Integridade SHA-256 de todos os JS e CSS em dist/version.json
    const integ = ver.integrity || {};
    const expectedCodeFiles = [...jsFiles.map((f) => `js/${f}`), ...cssFiles.map((f) => `css/${f}`)];
    let hashErrs = 0;
    for (const rel of expectedCodeFiles) {
      if (!integ[rel]) { err(`Hash ausente em dist/version.json.integrity para: ${rel}`); hashErrs++; continue; }
      const fp = join(distDir, rel);
      if (!existsSync(fp)) { err(`Arquivo de integridade ausente em dist/: ${rel}`); hashErrs++; continue; }
      const actual = sha256Short(fp);
      if (actual !== integ[rel]) {
        err(`Hash SHA-256 divergente em dist/${rel}: esperado=${integ[rel]} atual=${actual}`);
        hashErrs++;
      }
    }
    if (hashErrs === 0) ok(`Integridade SHA-256 dist/: ${expectedCodeFiles.length}/${expectedCodeFiles.length} arquivos conferidos`);
  }
}

// 7. Segurança DOM: sem innerHTML em arquivos de rede/atualização (game.js, multiplayer.js, updater.js)
let domErr = 0;
for (const f of ['game.js', 'multiplayer.js', 'updater.js']) {
  const src = readFileSync(join(pastaJs, f), 'utf8');
  if (/\.\s*innerHTML\s*=/.test(src)) {
    err(`Uso de innerHTML detectado em js/${f}`);
    domErr++;
  }
}
if (!domErr) ok('Segurança DOM: zero innerHTML em game.js, multiplayer.js e updater.js');

// 8. Varredura anti-segredos versionados
const secretRe = /(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|cloudflare[_-]?api[_-]?token\s*[:=]\s*['"][^'"]{12,})/i;
let segredos = 0;
for (const arq of ['index.html', '_headers', ...jsFiles.map((f) => `js/${f}`)]) {
  const txt = readFileSync(join(raiz, arq), 'utf8');
  if (secretRe.test(txt)) { err(`Possível segredo exposto em ${arq}`); segredos++; }
}
if (!segredos) ok('Segredos: nenhum segredo hardcoded detectado');

// 9. Verificação de emojis na UI (proibido pelo padrão FGD, exceto selo oficial OK do fgd-kit em updater.js)
const emojiRe = /[\u{1F300}-\u{1FAFF}]/u;
let comEmoji = 0;
for (const arq of ['index.html', ...jsFiles.filter((f) => f !== 'updater.js').map((f) => `js/${f}`)]) {
  const txt = readFileSync(join(raiz, arq), 'utf8');
  if (emojiRe.test(txt)) { err(`Emoji encontrado em ${arq}`); comEmoji++; }
}
if (!comEmoji) ok('Padrão visual FGD: zero emojis na interface');

console.log(falhas === 0 ? 'Validação concluída sem erros.' : `Validação finalizada com ${falhas} erro(s).`);
process.exit(falhas === 0 ? 0 : 1);
