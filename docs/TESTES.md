# CSAR — Evidências e Matriz de Testes

**Assinatura:** Desenvolvido pela FGDeveloper's

## 1. Como Executar Localmente

- **Typecheck estrito (DOM, SW, Node):** `npm run typecheck`
- **Build de distribuição (`dist/`):** `npm run build` (`scripts/gerar-versao.mjs`)
- **Validação estática, segurança e `dist/`:** `npm run test:dist` (`scripts/validar.mjs --exigir-dist`)
- **Regressões de distribuição e ordem de áudio (`target-hit`):** `npm run test:p01` (`scripts/testar-dist.mjs`)
- **Domínio TS1 (áudio ordenado, combate, contratos):** `npm run test:ts1` (`scripts/testar-ts1.mts`)
- **Sessão e Arena Solo determinísticas (P03):** `npm run test:p03` (`scripts/testar-p03.mts`)
- **Autoridade multiplayer 16 clientes (P04):** `npm run test:p04` (`scripts/testar-p04.mts`)
- **Diretório, admissão e privacidade de convite (P05):** `npm run test:p05` (`scripts/testar-p05.mts`)
- **Partida em tempo real, compras, RTT e reconciliação (P06):** `npm run test:p06` (`scripts/testar-p06.mts`)
- **Histerese GPU, cache LRU, WebXR fallback, logs e health (P08+P09):** `npm run test:p09` (`scripts/testar-p09.mts`)
- **Suíte integral (tudo de uma vez):** `npm run test:all`
- **Ambiente local unificado (instalar + validar + iniciar):** `INICIAR.bat` (porta `4173`, `[T]` túnel HTTPS mobile)

## 2. Matriz Atual de Verificação

| Pacote / Frente | Comando / Evidência | Cobertura | Status |
|---|---|---|---|
| **TS0 / TS2** | `npm run typecheck` | `client/src/**/*.ts`, `client/sw.js` e todos os `scripts/**/*.mts` em modo estrito | **Aprovado** |
| **P01 (Build & `dist/`)** | `npm run build` + `npm run test:dist` | 116 arquivos públicos, 12 módulos TS, 24 hashes SHA-256, 33 armas + 2 personagens, 0 artefatos internos em `dist/` | **Aprovado** |
| **P01 + Áudio (Regressões)** | `npm run test:p01` | Cenário limpo + rejeição de `game.js` ausente + rejeição de `@import` antigo + rejeição de `target-hit` invertido | **Aprovado** |
| **P02 (SW & Updater)** | E2E Chrome Headless sobre `dist/` | Bloqueio `HTTP 503` em fallback HTML de `.js`/`.glb`, cache offline restrito aos 7 itens acordados, adiamento em partida, `BroadcastChannel`, evidência de `interrupted` e `rollback` | **Aprovado** |
| **Áudio `-r2` (PCM + Frio/Quente)** | `docs/AUDIO.md` | 10 faixas `-r2` preservadas, cliques/impactos `<= 15 ms` PCM, medição separada de `fetch` + `decodeAudioData` (desktop e mobile) | **Aprovado** |
| **TS1 (Domínio)** | `npm run test:ts1` | 24 IDs de áudio com ordem em `target-hit`, regras de dano/colete/deduplicação e preferências legadas | **Aprovado** |
| **P03 (Sessão & Solo)** | `npm run test:p03` | Cronômetro determinístico, pausa/retomada, cancelamento de promises, teto de 3 NPCs `monster` fora do FOV por semente | **Aprovado** |
| **P04 (Autoridade 16 clientes)** | `npm run test:p04` | Capacidade 8×8 + rejeição do 17º, senha/privacidade no diretório, idempotência, revisão atrasada, liderança determinística e expiração de lease | **Aprovado** |
| **P05 (Diretório & Admissão)** | `npm run test:p05` | Convite sem presença fantasma (`previewInvite`), sala com senha ocultando membros, 1×1, troca de time/prontidão, liderança e fechamento por vazio | **Aprovado** |
| **P06 (Partida & Reconciliação)** | `npm run test:p06` | Fases `countdown -> playing -> results`, compra autoritativa sem cobrança dupla, carga 2/8/16 clientes, RTT com mediana móvel/jitter, backoff e retorno de aba | **Aprovado** |
| **P07 (Acessibilidade & UI)** | Auditoria `client/index.html` + `client/css/*.css` | `role="dialog"`, `aria-modal`, `aria-labelledby`, `role="button"`/`tabindex="0"` no HUD, `:focus-visible` global, `prefers-reduced-motion` e `safe-area-inset-*` | **Aprovado** |
| **P08 + P09 (GPU, AR, Logs & Health)** | `npm run test:p09` + `npm run test:dist` | Histerese GPU (`high/medium/eco/fallback2d`), cache LRU com descarte, WebXR probe com fallback virtual, sanitização de senhas/tokens/convites, métricas p50/p95, paridade CSP e `/health` de `dev.mjs` | **Aprovado** |
| **P11 (Homologação em Produção)** | `https://csar.fgdhub.com` (`93c0aa521`) | `/version.json` `200 OK` (`116` arquivos, `no-store`, `CORP=same-origin`, `CSP` e `HSTS` ativos), `/` `200 OK`, `/docs/*` bloqueado com `404` | **Aprovado** |
| **Hardware físico (campo)** | Android/iOS reais (uso contínuo) | Áudio em alto-falante, giroscópio 360° e câmera traseira no aparelho do usuário | **Liberado para campo** |

---
*Desenvolvido pela FGDeveloper's.*
