# CSAR — Changelog

**Assinatura:** Desenvolvido pela FGDeveloper’s

Para a situação atual da distribuição, CSP, dependências e testes, consulte a [auditoria integral](AUDITORIA-INTEGRAL.md). Os registros abaixo preservam a descrição da época.

## v3.25 (01/01/2027) — Homologação Final P11, Mundo AR 360°, Áudio 0 ms e Shotguns Pump-Action
- **Produção homologada (`https://csar.fgdhub.com`):** Cloudflare Pages configurado com `npm run build` → `dist/` e `.node-version` (`22`); `/version.json` respondendo `200 OK` (`93c0aa521`, `116` arquivos), `CSP` + `HSTS` + `CORP` ativos e `/docs/*` bloqueado com `404`.
- **Decisão P04 encerrada (`docs/ADR-P04-AUTORIDADE.md`):** confirmado pelo proprietário que o CSAR permanece 100% estático em Cloudflare Pages (sem Workers ou Durable Objects).
- **Modo Solo AR 360° e desempenho:** espaço 360° real com giroscópio (Android + iOS) / toque / WASD, IA caótica (flanqueio, fuga de costas, portal de recuo com cura e re-emboscada), desligamento da MoveNet no Solo, radar 360° com setas direcionais, 5 filtros táticos GPU na câmera e pré-carregamento antes da partida.
- **Áudio e Shotguns:** corte PCM + detecção automática `computeShotOnsetSec()` em `audio.js` (`0 ms` de silêncio inicial em sniper/shotgun), pump-action completo em `R870`, `M500` e `SPAS12`, e recarga dupla calibrada na `Shorty` (1 cartucho tático vs. 2 cartuchos vazio).

## v3.21 (01/01/2027) — P05–P09, Solo 3D com Portal/Clipping, Recarga Dupla e Scopes Dedicados
- **P05 e P06 (Multiplayer autoritativo local):** expandidos `client/src/multiplayer/protocol.ts` e `room-authority.ts` (`countdown -> playing -> results`, compra autoritativa `buy_item` idempotente, `end_match`, `ping`, encerramento por sala vazia); criados `directory.ts` (`previewInvite` sem presença fantasma) e `client-sync.ts` (reconciliador de revisão/rodada, retorno de aba, RTT monotônico com mediana móvel/jitter e backoff exponencial). Cobertos por `npm run test:p05` e `npm run test:p06` (2, 8 e 16 clientes).
- **P07 (Acessibilidade e UX):** adicionados `aria-labelledby`, `role="button"`, `tabindex="0"` e anéis `:focus-visible` globais em `client/index.html` e `client/css/tokens.css`, mantendo `prefers-reduced-motion` e `safe-area-inset-*`.
- **P08 e P09 (GPU adaptativa, AR, observabilidade e orquestração):** criados `client/src/runtime/perf-profile.ts` (histerese `high/medium/eco/fallback2d`, cache LRU com descarte e probe WebXR com fallback `virtual-arena`) e `client/src/runtime/telemetry.ts` (sanitização de senhas/tokens/convites e métricas RTT p50/p95). Validados em `npm run test:p09` (incluindo `/health` e encerramento limpo de `scripts/dev.mjs`).
- **Armas, Scopes e Modo Solo 3D:** todas as 33 armas com `holster` explícito para frente, recarga dupla (tática vs. vazia + recarga automática + alerta de munição baixa), 6 retículos SVG exclusivos de sniper com máscara `#000` sólida e modo Solo 3D com `monster.glb` emergindo de portal giratório com plano de corte na GPU (`localClippingEnabled`).
- **Iniciador e CI:** `INICIAR.bat` unificado (instalar -> validar -> iniciar); `npm run test:all` e `.github/workflows/ci.yml` executam P01–P09 integralmente.

## v3.18 (01/01/2027) — P00–P04, TS0–TS2, 33 Armas 3D e Organização `client/`
- **P01 (Distribuição pública `dist/`):** build estrito por allowlist em `scripts/gerar-versao.mjs` sem reescrever fontes; validação de hashes SHA-256, referências locais HTML/CSS e regressões automatizadas (`npm run test:p01`).
- **P02 (Atualização e cache):** `client/sw.js` bloqueia fallback HTML em assets (`HTTP 503`) e cacheia apenas o conjunto offline acordado; `client/js/updater.js` coordena abas via `BroadcastChannel`, adia recarga durante partida ativa (`csar:match-exit`) e registra evidências de upgrade interrompido e rollback.
- **Áudio `-r2`:** 10 faixas tratadas preservadas com onset PCM `<= 15 ms` em cliques/impactos, medições frio/quente registradas em `docs/AUDIO.md` e regressão contra inversão de `target-hit`.
- **TS0, TS1, TS2, P03 e P04:** TypeScript estrito configurado em `config/tsconfig*.json`, domínio tipado (`client/src/domain/`), sessão determinística + Arena Solo (`client/src/solo/`), ADR + autoridade multiplayer 16 clientes (`client/src/multiplayer/`), e todos os scripts `scripts/**/*.mts` (incluindo Iniciador FGD v4) validados em `npm run typecheck`.
- **Arsenal 3D completo (33 armas + 2 personagens):** 19 novas armas instaladas com subclips extraídos a 30 FPS (eliminado bug da coronhada no `draw`), disparo alternado na `Double Shorty`, ciclo contínuo na `Crossbow`, `monster.glb` convertido para PBR `metallicRoughness` nativo do Three.js r169, e todos os 35 GLBs nomeados com seus nomes reais.
- **Faxina e organização (`client/` + `config/`):** raiz limpa mantendo apenas pastas oficiais e atalhos Windows; `docs/README.md` criado como índice central.

## v3.9 (31/12/2026) — Profissionalização Integral, Segurança e Homologação
- **Segurança P0:** eliminados usos de `innerHTML` com dados de rede (`game.js`, `ui.js`, `updater.js`); adicionados SRI SHA-384 nas 3 bibliotecas CDN; removido `unsafe-eval` da CSP; adicionados `CORP: same-origin`, `HSTS`, bloqueio 404 para `/old/*`, `/scripts/*`, `/docs/*`, `*.bat` em `_redirects`, validação estrita + anti-prototype-pollution + rate limit + E2E AES-256-GCM (salas com senha) em `multiplayer.js` e `js/shield.js`.
- **Auto-atualização FGD:** implementado `js/updater.js` + `scripts/gerar-versao.mjs` (`version.json`, `<meta name="fgd-versao">`, círculo vermelho girando `Atualizando` e confirmação `OK 👍 versão <hash> · data/hora`).
- **Áudio das armas:** instalados 14 áudios reais otimizados (264,8 KB totais) com corte PCM do atraso inicial (482–746 ms removidos nos tiros) e sincronização automática com recarga e animação 3D.
- **Convite de sala (`?room=`):** botões adaptativos (**Entrar na Sala** / **Sair da Sala**), painel de sala ao vivo no lugar do personagem e entrada automática em partidas já em andamento.
- **Iniciador FGD v4 e CI:** substituído o servidor Python pelo Iniciador FGD v4 (`iniciador de projetos.bat`, `scripts/fgd-iniciar.mts`, `scripts/dev.mjs`, `scripts/mqtt-monitor.mjs`, `scripts/fgd-tunel.mts`), criados `INSTALAR.bat`, `VALIDAR.bat` e `.github/workflows/ci.yml`.
- **UI/UX:** ícones do menu principal ampliados (`24px`/`28px`) e documentação técnica consolidada em `docs/`.

---
*Desenvolvido pela FGDeveloper’s.*
