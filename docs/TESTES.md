# CSAR — Evidências e Matriz de Testes

**Assinatura:** Desenvolvido pela FGDeveloper's

## 1. Como Executar Localmente

- **Typecheck estrito (DOM, SW, Node):** `npm run typecheck`
- **Build de distribuição (`dist/`):** `npm run build` (`scripts/gerar-versao.mjs`)
- **Validação estática, segurança e `dist/`:** `npm run test:dist` ou `VALIDAR.bat` (`scripts/validar.mjs --exigir-dist`)
- **Regressões de distribuição e ordem de áudio (`target-hit`):** `npm run test:p01` (`scripts/testar-dist.mjs`)
- **Domínio TS1 (áudio ordenado, combate, contratos):** `npm run test:ts1` (`scripts/testar-ts1.mts`)
- **Sessão e Arena Solo determinísticas (P03):** `npm run test:p03` (`scripts/testar-p03.mts`)
- **Autoridade multiplayer 16 clientes (P04):** `npm run test:p04` (`scripts/testar-p04.mts`)
- **Ambiente local (Iniciador FGD v4):** `INICIAR.bat` (porta `4173`, `[T]` túnel HTTPS mobile)

## 2. Matriz Atual de Verificação

| Pacote / Frente | Comando / Evidência | Cobertura | Status |
|---|---|---|---|
| **TS0 / TS2** | `npm run typecheck` | `client/src/**/*.ts`, `client/sw.js` e todos os `scripts/**/*.mts` em modo estrito | **Aprovado** |
| **P01 (Build & `dist/`)** | `npm run build` + `npm run test:dist` | 112 arquivos públicos, 8 módulos TS, 24 hashes SHA-256, 33 armas + 2 personagens, 0 artefatos internos em `dist/` | **Aprovado** |
| **P01 + Áudio (Regressões)** | `npm run test:p01` | Cenário limpo + rejeição de `game.js` ausente + rejeição de `@import` antigo + rejeição de `target-hit` invertido | **Aprovado** |
| **P02 (SW & Updater)** | E2E Chrome Headless sobre `dist/` | Bloqueio `HTTP 503` em fallback HTML de `.js`/`.glb`, cache offline restrito aos 7 itens acordados, adiamento em partida, `BroadcastChannel`, evidência de `interrupted` e `rollback` | **Aprovado** |
| **Áudio `-r2` (PCM + Frio/Quente)** | `docs/AUDIO.md` | 10 faixas `-r2` preservadas, cliques/impactos `<= 15 ms` PCM, medição separada de `fetch` + `decodeAudioData` (desktop e mobile) | **Aprovado** |
| **TS1 (Domínio)** | `npm run test:ts1` | 24 IDs de áudio com ordem em `target-hit`, regras de dano/colete/deduplicação e preferências legadas | **Aprovado** |
| **P03 (Sessão & Solo)** | `npm run test:p03` | Cronômetro determinístico, pausa/retomada, cancelamento de promises, teto de 3 NPCs `monster` fora do FOV por semente | **Aprovado** |
| **P04 (Autoridade 16 clientes)** | `npm run test:p04` | Capacidade 8×8 + rejeição do 17º, senha/privacidade no diretório, idempotência, revisão atrasada, liderança determinística e expiração de lease | **Aprovado** |
| **P09 (Paridade HTTP)** | `npm run test:dist` | Paridade exata de CSP entre `client/_headers` (Cloudflare Pages) e `netlify.toml`, 4/4 CDNs com SRI SHA-384, zero `innerHTML` em rede | **Aprovado** |
| **Dispositivos físicos & Prévia HTTP** | Android/iOS reais + Cloudflare Preview | Áudio em alto-falante real, câmera traseira física e HTTP/2 em nuvem | **Pendente de autorização / hardware** |

---
*Desenvolvido pela FGDeveloper's.*
