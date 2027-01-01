# Graph Report - CSAR  (2026-12-31)

## Corpus Check
- 37 files · ~81,456 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 34 file(s) not represented in the graph (top: .glb 19, .bat 5, .css 5)

## Summary
- 607 nodes · 992 edges · 58 communities (51 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `be8ded98`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- fgd-iniciar.mts
- game.js
- audio.js
- Weapon3DEngine
- ui.js
- multiplayer.js
- gerar-versao.mjs
- package.json
- MonitorSalas
- validar.mjs
- manifest.json
- updater.js
- dev.mjs
- fgd-tunel.mts
- combat.js
- Índice completo
- vision.js
- testar-dist.mjs
- catalog
- menu-ambience
- Plano de execução do Gemini
- audio/manifest.json
- gear-equip
- reload-heavy
- reload-pistol
- reload-revolver
- reload-rifle
- reload-shotgun
- reload-smg
- reload-sniper
- round-start
- shop-buy
- shop-deny
- shot-heavy
- shot-pistol
- shot-revolver
- shot-rifle
- shot-shotgun
- shot-smg
- shot-sniper
- target-hit
- ui-click
- ui-select
- victory
- CSAR — Arquitetura Técnica
- CSAR — Guia de Manutenção
- CSAR — Evidências e Matriz de Testes
- CSAR — Changelog
- Pasta `old/` — Arquivo de Itens Obsoletos
- sw.js
- CSAR — Guia de Publicação (Cloudflare Pages e Netlify)
- Auditoria integral do CSAR
- PRD de profissionalização do CSAR
- CSAR — Relatório de Auditoria e Homologação
- CSAR — Desempenho e Otimização Mobile

## God Nodes (most connected - your core abstractions)
1. `Iniciador` - 30 edges
2. `catalog` - 25 edges
3. `Weapon3DEngine` - 24 edges
4. `playSample()` - 15 edges
5. `initSettingsBindings()` - 13 edges
6. `MonitorSalas` - 13 edges
7. `start()` - 12 edges
8. `triggerShot()` - 11 edges
9. `principal()` - 11 edges
10. `updateHUD()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `3. Fluxo de Estado e Ciclo de Vida` --references--> `exitGame()`  [INFERRED]
  docs/ARQUITETURA.md → js/game.js
- `1.1 Segurança do DOM e Anti-XSS` --references--> `addKillFeed()`  [INFERRED]
  docs/SEGURANCA.md → js/game.js
- `2. Otimizações Aplicadas` --references--> `exitGame()`  [INFERRED]
  docs/PERFORMANCE.md → js/game.js
- `1.1 Segurança do DOM e Anti-XSS` --references--> `startRoomsBrowser()`  [INFERRED]
  docs/SEGURANCA.md → js/game.js
- `1.1 Segurança do DOM e Anti-XSS` --references--> `renderScoreboard()`  [INFERRED]
  docs/SEGURANCA.md → js/ui.js

## Import Cycles
- None detected.

## Communities (58 total, 7 thin omitted)

### Community 0 - "fgd-iniciar.mts"
Cohesion: 0.06
Nodes (51): ABAS, acharNpm(), Ajuste, ajusteDoProjeto(), ambar, arvoreDe(), caixa(), ciano (+43 more)

### Community 1 - "game.js"
Cohesion: 0.14
Nodes (33): addKillFeed(), autoFireLoop(), buyItem(), buyOrEquipWeapon(), checkOrientation(), currentWeaponCfg(), enterInviteMode(), equipActiveWeapon() (+25 more)

### Community 2 - "audio.js"
Cohesion: 0.14
Nodes (29): 2. Otimizações Aplicadas, cancelReloadSound(), canUseAudio(), init(), loadBuffer(), markUnlocked(), noiseBuf(), outNode() (+21 more)

### Community 3 - "Weapon3DEngine"
Cohesion: 0.11
Nodes (6): 1. Catálogo v1 de referência, 2. Os 5 Estados Padronizados de Animação, 3. Saneamento e Preview 360° na Loja, Catálogo de Armas 3D e Pipeline de Animações — CSAR, createMuzzleTexture(), Weapon3DEngine

### Community 4 - "ui.js"
Cohesion: 0.09
Nodes (24): 1.1 Segurança do DOM e Anti-XSS, 1.2 Validação e Proteção de Rede (MQTT), 1.3 Headers HTTP e Distribuição Pública (`_headers` / `_redirects` / `netlify.toml`), 1.4 Cadeia de Fornecimento (SRI), 1.5 Privacidade e LGPD, 1. Controles Implementados, 2. Limitações e Riscos Residuais, CSAR — Segurança, Privacidade e Blindagem (+16 more)

### Community 5 - "multiplayer.js"
Cohesion: 0.20
Nodes (24): Faxina por evidência, announcePublicRoom(), checkRateLimit(), clampNum(), cleanId(), cleanStr(), connect(), decryptPayload() (+16 more)

### Community 6 - "gerar-versao.mjs"
Cohesion: 0.08
Nodes (19): agora, arquivosPublicos, ausentes, build, cssDist, cssSrc, distCssPath, distDir (+11 more)

### Community 7 - "package.json"
Cohesion: 0.11
Nodes (17): description, engines, node, fgdIniciador, abrir, rotulo, servicos, name (+9 more)

### Community 8 - "MonitorSalas"
Cohesion: 0.20
Nodes (7): BROKERS, encRemLen(), encStr(), MonitorSalas, PKT_PINGREQ, pktConnect(), pktSubscribe()

### Community 9 - "validar.mjs"
Cohesion: 0.11
Nodes (14): args, audioManPath, audioRelFiles, distIdx, extScripts, glbs, headersSrc, indexSrc (+6 more)

### Community 10 - "manifest.json"
Cohesion: 0.15
Nodes (12): background_color, description, display, display_override, icons, id, name, orientation (+4 more)

### Community 11 - "updater.js"
Cohesion: 0.40
Nodes (10): bindServiceWorker(), buildSpinnerSvg(), checkNow(), ensurePill(), fetchRemoteVersion(), init(), runUpdate(), showUpdatedOk() (+2 more)

### Community 12 - "dev.mjs"
Cohesion: 0.22
Nodes (6): diz(), iniciadoEm, MIME, repoRaiz, resumoAssets, server

### Community 13 - "fgd-tunel.mts"
Cohesion: 0.18
Nodes (8): acharCloudflared(), Aviso, caminhoNormalizado(), hostAceito(), liberadoNoTunel(), linkDoTunel(), PRAZO_TUNEL_MIN, Tunel

### Community 14 - "combat.js"
Cohesion: 0.36
Nodes (6): applyLocalDamage(), claimElimination(), completeRespawn(), computeDamage(), makeElimId(), showDeathScreen()

### Community 15 - "Índice completo"
Cohesion: 0.20
Nodes (10): Ativos (61), Documentação anterior (9), Estilos (6), Grafo e cache gerados (25), Histórico (7), Inventário e triagem do repositório, JavaScript e automação (16), Raiz e CI (15) (+2 more)

### Community 16 - "vision.js"
Cohesion: 0.26
Nodes (15): dist2D(), distToSegment(), drawBoxFallback(), drawPoseTarget(), drawRadar(), ensureDetectCanvas(), hitTestTarget(), loadDetector() (+7 more)

### Community 17 - "testar-dist.mjs"
Cohesion: 0.29
Nodes (4): distOrigem, raiz, rodarValidar(), testarCenario()

### Community 18 - "catalog"
Cohesion: 0.40
Nodes (5): defeat, category, channels, files, volume

### Community 19 - "menu-ambience"
Cohesion: 0.33
Nodes (6): menu-ambience, category, channels, files, loop, volume

### Community 20 - "Plano de execução do Gemini"
Cohesion: 0.22
Nodes (9): Arquitetura proposta para revisão, Backlog ordenado, Contrato a decidir em P04, Instrução inicial, Matriz mínima de execução, Operação e recuperação, Plano de execução do Gemini, Registro de entrega por pacote (+1 more)

### Community 21 - "audio/manifest.json"
Cohesion: 0.40
Nodes (4): bitrate, format, sampleRate, version

### Community 22 - "gear-equip"
Cohesion: 0.40
Nodes (5): gear-equip, category, channels, files, volume

### Community 23 - "reload-heavy"
Cohesion: 0.40
Nodes (5): reload-heavy, category, channels, files, volume

### Community 24 - "reload-pistol"
Cohesion: 0.40
Nodes (5): reload-pistol, category, channels, files, volume

### Community 25 - "reload-revolver"
Cohesion: 0.40
Nodes (5): reload-revolver, category, channels, files, volume

### Community 26 - "reload-rifle"
Cohesion: 0.40
Nodes (5): reload-rifle, category, channels, files, volume

### Community 27 - "reload-shotgun"
Cohesion: 0.40
Nodes (5): reload-shotgun, category, channels, files, volume

### Community 28 - "reload-smg"
Cohesion: 0.40
Nodes (5): reload-smg, category, channels, files, volume

### Community 29 - "reload-sniper"
Cohesion: 0.40
Nodes (5): reload-sniper, category, channels, files, volume

### Community 30 - "round-start"
Cohesion: 0.40
Nodes (5): round-start, category, channels, files, volume

### Community 31 - "shop-buy"
Cohesion: 0.40
Nodes (5): shop-buy, category, channels, files, volume

### Community 32 - "shop-deny"
Cohesion: 0.40
Nodes (5): shop-deny, category, channels, files, volume

### Community 33 - "shot-heavy"
Cohesion: 0.40
Nodes (5): shot-heavy, category, channels, files, volume

### Community 34 - "shot-pistol"
Cohesion: 0.40
Nodes (5): shot-pistol, category, channels, files, volume

### Community 35 - "shot-revolver"
Cohesion: 0.40
Nodes (5): shot-revolver, category, channels, files, volume

### Community 36 - "shot-rifle"
Cohesion: 0.40
Nodes (5): shot-rifle, category, channels, files, volume

### Community 37 - "shot-shotgun"
Cohesion: 0.40
Nodes (5): shot-shotgun, category, channels, files, volume

### Community 38 - "shot-smg"
Cohesion: 0.40
Nodes (5): shot-smg, category, channels, files, volume

### Community 39 - "shot-sniper"
Cohesion: 0.33
Nodes (6): catalog, shot-sniper, category, channels, files, volume

### Community 40 - "target-hit"
Cohesion: 0.40
Nodes (5): target-hit, category, channels, files, volume

### Community 41 - "ui-click"
Cohesion: 0.40
Nodes (5): ui-click, category, channels, files, volume

### Community 42 - "ui-select"
Cohesion: 0.40
Nodes (5): ui-select, category, channels, files, volume

### Community 43 - "victory"
Cohesion: 0.40
Nodes (5): victory, category, channels, files, volume

### Community 44 - "CSAR — Arquitetura Técnica"
Cohesion: 0.50
Nodes (4): 1. Visão Geral, 2. Estrutura de Diretórios, 3. Fluxo de Estado e Ciclo de Vida, CSAR — Arquitetura Técnica

### Community 45 - "CSAR — Guia de Manutenção"
Cohesion: 0.67
Nodes (3): 1. Fluxo Diário de Desenvolvimento (Windows), 2. Adicionando Novas Armas ou Áudios, CSAR — Guia de Manutenção

### Community 46 - "CSAR — Evidências e Matriz de Testes"
Cohesion: 0.40
Nodes (4): 1. Como Executar Localmente, 2. Matriz histórica de testes, CSAR — Evidências e Matriz de Testes, Verificação atual em `bf5d0b7`

### Community 52 - "CSAR — Guia de Publicação (Cloudflare Pages e Netlify)"
Cohesion: 0.25
Nodes (7): 1. Artefato de Distribuição (`dist/`), 2. Cloudflare Pages (Principal), 3. Netlify (Compatibilidade), 4. Política de Cache em Produção, 5. Validações Dependentes de Prévia Autorizada, 6. Recuperação / Rollback, CSAR — Guia de Publicação (Cloudflare Pages e Netlify)

### Community 53 - "Auditoria integral do CSAR"
Cohesion: 0.40
Nodes (5): Achados e critérios de correção, Auditoria integral do CSAR, Diagnóstico, Evidências desta rodada, Passagem pelo produto

### Community 54 - "PRD de profissionalização do CSAR"
Cohesion: 0.40
Nodes (5): Decisões de produto pendentes, Experiência do jogador, Interface por tela, Metas iniciais de homologação, PRD de profissionalização do CSAR

### Community 55 - "CSAR — Relatório de Auditoria e Homologação"
Cohesion: 0.50
Nodes (3): 1. Pacotes Executados, 2. Riscos Residuais Registrados, CSAR — Relatório de Auditoria e Homologação

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `catalog` connect `shot-sniper` to `catalog`, `menu-ambience`, `audio/manifest.json`, `gear-equip`, `reload-heavy`, `reload-pistol`, `reload-revolver`, `reload-rifle`, `reload-shotgun`, `reload-smg`, `reload-sniper`, `round-start`, `shop-buy`, `shop-deny`, `shot-heavy`, `shot-pistol`, `shot-revolver`, `shot-rifle`, `shot-shotgun`, `shot-smg`, `target-hit`, `ui-click`, `ui-select`, `victory`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `fgd-iniciar.mts` be split into smaller, more focused modules?**
  _Cohesion score 0.061122538936232734 - nodes in this community are weakly interconnected._
- **Why does `exitGame()` connect `game.js` to `audio.js`, `CSAR — Arquitetura Técnica`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `game.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13513513513513514 - nodes in this community are weakly interconnected._
- **Why does `Inventário e triagem do repositório` connect `Índice completo` to `AUDITORIA-INTEGRAL.md`, `multiplayer.js`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `audio.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13636363636363635 - nodes in this community are weakly interconnected._
- **Should `Weapon3DEngine` be split into smaller, more focused modules?**
  _Cohesion score 0.11290322580645161 - nodes in this community are weakly interconnected._