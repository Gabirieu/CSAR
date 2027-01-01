# CSAR — Changelog

**Assinatura:** Desenvolvido pela FGDeveloper’s

Para a situação atual da distribuição, CSP, dependências e testes, consulte a [auditoria integral](AUDITORIA-INTEGRAL.md). Os registros abaixo preservam a descrição da época.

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
