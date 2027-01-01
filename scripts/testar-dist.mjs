// Verificação reproduzível de regressão do artefato dist/ (P01):
// 1) Confirma aprovação do dist/ limpo;
// 2) Confirma falha quando dist/js/game.js é removido;
// 3) Confirma falha quando um único @import em dist/css/style.css fica com versão antiga.
// Roda sobre cópias temporárias sem alterar os fontes nem o dist/ original.
// Desenvolvido pela FGDeveloper's.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const distOrigem = join(raiz, 'dist');

if (!existsSync(distOrigem)) {
  console.error('[ERRO] dist/ não existe. Execute "npm run build" antes de rodar scripts/testar-dist.mjs.');
  process.exit(1);
}

function rodarValidar(distAlvo) {
  const r = spawnSync(process.execPath, [join(raiz, 'scripts', 'validar.mjs'), '--exigir-dist', '--dist-dir', distAlvo], {
    cwd: raiz,
    encoding: 'utf8'
  });
  return { status: r.status ?? 1, out: `${r.stdout || ''}\n${r.stderr || ''}`.trim() };
}

let falhas = 0;
function testarCenario(nome, preparar, esperarFalha, padraoEsperado) {
  const tmp = mkdtempSync(join(tmpdir(), 'csar-p01-reg-'));
  try {
    cpSync(distOrigem, tmp, { recursive: true });
    preparar(tmp);
    const res = rodarValidar(tmp);
    const bateStatus = esperarFalha ? res.status !== 0 : res.status === 0;
    const bateMsg = !padraoEsperado || padraoEsperado.test(res.out);
    if (bateStatus && bateMsg) {
      console.log(`[OK] ${nome} (exit=${res.status})`);
    } else {
      console.error(`[ERRO] ${nome} (exit=${res.status})\n${res.out}`);
      falhas++;
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

testarCenario(
  'Cenário 0 — dist/ limpo aprovado',
  () => {},
  false,
  /Validação concluída sem erros\./
);

testarCenario(
  'Regressão 1 — falha quando dist/js/game.js está ausente',
  (dir) => { rmSync(join(dir, 'js', 'game.js')); },
  true,
  /js\/game\.js/
);

testarCenario(
  'Regressão 2 — falha quando um único @import CSS está com versão antiga',
  (dir) => {
    const p = join(dir, 'css', 'style.css');
    const src = readFileSync(p, 'utf8');
    const alt = src.replace(/(\.\/hud\.css)\?v=[^'")]+/, '$1?v=323');
    if (alt === src) throw new Error('Não encontrou @import de hud.css para mutação de teste');
    writeFileSync(p, alt, 'utf8');
  },
  true,
  /Import CSS com versão antiga\/divergente.*hud\.css\?v=323/
);

testarCenario(
  'Regressão 3 — falha quando a ordem das variantes de target-hit é invertida',
  (dir) => {
    const p = join(dir, 'assets', 'audio', 'manifest.json');
    const man = JSON.parse(readFileSync(p, 'utf8'));
    man.catalog['target-hit'].files = [...man.catalog['target-hit'].files].reverse();
    writeFileSync(p, JSON.stringify(man, null, 2) + '\n', 'utf8');
  },
  true,
  /target-hit/
);

console.log(falhas === 0 ? 'Testes de regressão P01 concluídos sem erros.' : `Testes de regressão P01 falharam (${falhas}).`);
process.exit(falhas === 0 ? 0 : 1);
