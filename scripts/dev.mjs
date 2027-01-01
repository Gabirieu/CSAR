// Servidor local do CSAR (100% estático, zero dependências externas, sem WinError 10054).
// Aceita --dist ou FGD_SERVIR_DIST=1 para servir o artefato de publicação dist/ (paridade com produção).
// Desenvolvido pela FGDeveloper's.
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRaiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const usarDist = process.argv.includes('--dist') || process.env.FGD_SERVIR_DIST === '1';
const raiz = usarDist ? join(repoRaiz, 'dist') : join(repoRaiz, 'client');
if (usarDist && !existsSync(join(raiz, 'index.html'))) {
  console.error('erro: dist/ não encontrado. Execute "npm run build" antes de servir --dist.');
  process.exit(1);
}
const porta = Number(process.env.FGD_PORTA) || 4173;
const iniciadoEm = Date.now();
let totalReqs = 0;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const BLOQUEADOS = /^\/(\.git|\.fgd|\.github|old|scripts|docs|graphify-out|package\.json|netlify\.toml|iniciador de projetos\.bat|iniciar\.bat|instalar\.bat|validar\.bat)(\/|$)/i;

const diz = (texto) => console.log(`${new Date().toLocaleTimeString('pt-BR')}  ${texto}`);

function contarAssets(pasta, ext) {
  let qtd = 0;
  let bytes = 0;
  const alvo = join(raiz, pasta);
  if (!existsSync(alvo)) return { qtd, bytes };
  const ler = (dir) => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, ent.name);
      if (ent.isDirectory()) ler(full);
      else if (ent.isFile() && ent.name.toLowerCase().endsWith(ext)) {
        qtd++;
        bytes += statSync(full).size;
      }
    }
  };
  ler(alvo);
  return { qtd, bytes };
}

function versaoSw() {
  try {
    const m = /CACHE_NAME\s*=\s*['"]([^'"]+)['"]/.exec(readFileSync(join(raiz, 'sw.js'), 'utf8'));
    return m ? m[1] : 'desconhecida';
  } catch {
    return 'desconhecida';
  }
}

const resumoAssets = {
  modelos3d: contarAssets('assets/models', '.glb'),
  audios: contarAssets('assets/audio', '.mp3'),
  fundos: contarAssets('assets/backgrounds', '.webp'),
  sw: versaoSw(),
};

const server = createServer((req, res) => {
  const host = String(req.headers.host || '').toLowerCase();
  const hostOk = host === `localhost:${porta}` || host === `127.0.0.1:${porta}` || host.endsWith('.trycloudflare.com');
  if (!hostOk) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Host não permitido.');
  }

  const metodo = req.method || 'GET';
  if (metodo !== 'GET' && metodo !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Método não permitido.');
  }

  let caminho = '/';
  try {
    caminho = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    res.writeHead(400);
    return res.end('URL inválida.');
  }

  totalReqs++;

  if (caminho === '/health' || caminho === '/api/health') {
    const body = JSON.stringify({
      ok: true,
      app: 'CSAR',
      modo: 'estatico',
      uptimeMs: Date.now() - iniciadoEm,
      requests: totalReqs,
      assets: resumoAssets,
    });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return metodo === 'HEAD' ? res.end() : res.end(body);
  }

  if (BLOQUEADOS.test(caminho) || caminho.includes('..')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('404');
  }

  const relativo = caminho === '/' ? 'index.html' : caminho.replace(/^\/+/, '');
  const arquivo = resolve(raiz, relativo);

  if (!arquivo.startsWith(raiz) || !existsSync(arquivo)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    diz(`404  ${caminho}`);
    return res.end('404');
  }

  const st = statSync(arquivo);
  if (st.isDirectory()) {
    const idx = join(arquivo, 'index.html');
    if (!existsSync(idx)) {
      res.writeHead(404);
      return res.end('404');
    }
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
    return metodo === 'HEAD' ? res.end() : createReadStream(idx).pipe(res);
  }

  const ext = extname(arquivo).toLowerCase();
  const isNoStore = caminho === '/version.json' || caminho === '/sw.js';
  const isAsset = ext === '.glb' || ext === '.mp3' || ext === '.webp' || ext === '.png' || ext === '.jpg';
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': st.size,
    'Cache-Control': isNoStore ? 'no-store, no-cache, must-revalidate' : (isAsset ? 'public, max-age=3600' : 'no-cache'),
  });

  if (caminho === '/' || caminho === '/index.html') {
    diz(`${metodo} ${caminho} 200`);
  }

  if (metodo === 'HEAD') return res.end();

  const stream = createReadStream(arquivo);
  stream.on('error', () => { if (!res.writableEnded) res.end(); });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
});

server.on('clientError', (_err, socket) => {
  try { socket.destroy(); } catch { /* conexão fechada pelo navegador */ }
});

server.on('error', (erro) => {
  console.error(erro.code === 'EADDRINUSE' ? `erro: a porta ${porta} já está em uso.` : `erro: ${erro.message}`);
  process.exit(1);
});

server.listen(porta, '127.0.0.1', () => {
  diz(`CSAR pronto (${usarDist ? 'dist/' : 'raiz'}): ${resumoAssets.modelos3d.qtd} modelos 3D, ${resumoAssets.audios.qtd} áudios, ${resumoAssets.fundos.qtd} fundos (${resumoAssets.sw}).`);
  diz(`Local: http://127.0.0.1:${porta}`);
});
