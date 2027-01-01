# Graph Report - CSAR  (2027-01-01)

## Corpus Check
- 58 files · ~97,381 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 54 file(s) not represented in the graph (top: .glb 39, .bat 5, .css 5)

## Summary
- 850 nodes · 1345 edges · 69 communities (63 shown, 6 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 52 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `cba4d7f2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- fgd-iniciar.mts
- types.ts
- protocol.ts
- Weapon3DEngine
- ui.js
- game.js
- gerar-versao.mjs
- package.json
- MonitorSalas
- validar.mjs
- audio.js
- createGameSession
- dev.mjs
- fgd-tunel.mts
- updater.js
- multiplayer.js
- vision.js
- ref_node_path
- client/manifest.json
- compilerOptions
- Plano de execução do Gemini
- compilerOptions
- compilerOptions
- compilerOptions
- combat.js
- testar-dist.mjs
- catalog
- menu-ambience
- defeat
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
- CSAR — Arquitetura Técnica
- CSAR — Guia de Manutenção
- CSAR — Evidências e Matriz de Testes
- CSAR — Changelog
- shot-shotgun
- shot-smg
- shot-sniper
- target-hit
- director.ts
- Auditoria integral do CSAR
- PRD de profissionalização do CSAR
- CSAR — Relatório de Auditoria e Homologação
- Inventário de modelos 3D novos
- inventariar-modelos.mts
- Plano do TypeScript, dos modelos e do modo Solo
- ui-click
- ui-select
- victory
- sw.js
- MonitorSalas
- PLANO-TS-ASSETS-SOLO.md
- ADR P04 — Autoridade de Sala e Transporte Multiplayer

## God Nodes (most connected - your core abstractions)
1. `Iniciador` - 30 edges
2. `catalog` - 25 edges
3. `Weapon3DEngine` - 24 edges
4. `playSample()` - 15 edges
5. `initSettingsBindings()` - 13 edges
6. `createGameSession()` - 13 edges
7. `MonitorSalas` - 13 edges
8. `start()` - 12 edges
9. `triggerShot()` - 11 edges
10. `createRoomAuthority()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `3. Fluxo de Estado e Ciclo de Vida` --references--> `exitGame()`  [INFERRED]
  docs/ARQUITETURA.md → client/js/game.js
- `Verificação registrada em `dist/` (PCM + cache frio e quente)` --references--> `warmCoreSfx()`  [INFERRED]
  docs/AUDIO.md → client/js/audio.js
- `1.1 Segurança do DOM e Anti-XSS` --references--> `addKillFeed()`  [INFERRED]
  docs/SEGURANCA.md → client/js/game.js
- `2. Otimizações Aplicadas` --references--> `exitGame()`  [INFERRED]
  docs/PERFORMANCE.md → client/js/game.js
- `1.1 Segurança do DOM e Anti-XSS` --references--> `startRoomsBrowser()`  [INFERRED]
  docs/SEGURANCA.md → client/js/game.js

## Import Cycles
- None detected.

## Communities (69 total, 6 thin omitted)

### Community 0 - "fgd-iniciar.mts"
Cohesion: 0.06
Nodes (51): ABAS, acharNpm(), Ajuste, ajusteDoProjeto(), ambar, arvoreDe(), caixa(), ciano (+43 more)

### Community 1 - "types.ts"
Cohesion: 0.07
Nodes (32): AUDIO_CATALOG, AUDIO_EFFECT_IDS, compareVariantFiles(), g, INDEXED_VARIANT_EFFECTS, normalizePath(), validateAudioManifest(), ARMOR_ABSORB (+24 more)

### Community 2 - "protocol.ts"
Cohesion: 0.11
Nodes (28): MatchPhase, ClientCommand, CommandReply, MAX_COMMAND_BYTES, MAX_ROOM_PLAYERS, MemberRole, MemberState, PROTOCOL_VERSION (+20 more)

### Community 3 - "Weapon3DEngine"
Cohesion: 0.14
Nodes (3): createMuzzleTexture(), Weapon3DEngine, 3. Saneamento e Preview 360° na Loja

### Community 4 - "ui.js"
Cohesion: 0.09
Nodes (24): applyPrefs(), buildCatalogItems(), closeModal(), escapeHtml(), initPwaFullscreenAndLgpd(), initSettingsBindings(), openModal(), renderInspector() (+16 more)

### Community 5 - "game.js"
Cohesion: 0.14
Nodes (33): addKillFeed(), autoFireLoop(), buyItem(), buyOrEquipWeapon(), checkOrientation(), currentWeaponCfg(), enterInviteMode(), equipActiveWeapon() (+25 more)

### Community 6 - "gerar-versao.mjs"
Cohesion: 0.07
Nodes (23): agora, arquivosPublicos, ausentes, build, clientDir, cssDist, cssSrc, distCssPath (+15 more)

### Community 7 - "package.json"
Cohesion: 0.07
Nodes (26): description, devDependencies, @types/node, typescript, engines, node, fgdIniciador, abrir (+18 more)

### Community 8 - "MonitorSalas"
Cohesion: 0.22
Nodes (7): BROKERS, encRemLen(), encStr(), MonitorSalas, PKT_PINGREQ, pktConnect(), pktSubscribe()

### Community 9 - "validar.mjs"
Cohesion: 0.11
Nodes (15): args, audioManPath, audioRelFiles, clientDir, distIdx, extScripts, glbs, headersSrc (+7 more)

### Community 10 - "audio.js"
Cohesion: 0.08
Nodes (40): cancelReloadSound(), canUseAudio(), init(), loadBuffer(), markUnlocked(), noiseBuf(), outNode(), playBuy() (+32 more)

### Community 11 - "createGameSession"
Cohesion: 0.18
Nodes (11): Clock, createGameSession(), clearTimer(), isCurrent(), releaseResources(), restart(), runGuarded(), setPhase() (+3 more)

### Community 12 - "dev.mjs"
Cohesion: 0.22
Nodes (6): diz(), iniciadoEm, MIME, repoRaiz, resumoAssets, server

### Community 13 - "fgd-tunel.mts"
Cohesion: 0.22
Nodes (8): acharCloudflared(), Aviso, caminhoNormalizado(), hostAceito(), liberadoNoTunel(), linkDoTunel(), PRAZO_TUNEL_MIN, Tunel

### Community 14 - "updater.js"
Cohesion: 0.24
Nodes (22): applyPendingIfAny(), bindServiceWorker(), broadcast(), buildSpinnerSvg(), checkNow(), ensurePill(), fetchRemoteVersion(), getHistory() (+14 more)

### Community 15 - "multiplayer.js"
Cohesion: 0.12
Nodes (34): announcePublicRoom(), checkRateLimit(), clampNum(), cleanId(), cleanStr(), connect(), decryptPayload(), deriveRoomKey() (+26 more)

### Community 16 - "vision.js"
Cohesion: 0.26
Nodes (15): dist2D(), distToSegment(), drawBoxFallback(), drawPoseTarget(), drawRadar(), ensureDetectCanvas(), hitTestTarget(), loadDetector() (+7 more)

### Community 17 - "ref_node_path"
Cohesion: 0.17
Nodes (4): raiz, raiz, manifestReal, raiz

### Community 18 - "client/manifest.json"
Cohesion: 0.15
Nodes (12): background_color, description, display, display_override, icons, id, name, orientation (+4 more)

### Community 19 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, declaration, lib, module, moduleResolution, outDir, rootDir, sourceMap (+3 more)

### Community 20 - "Plano de execução do Gemini"
Cohesion: 0.22
Nodes (9): Arquitetura proposta para revisão, Backlog ordenado, Contrato a decidir em P04, Instrução inicial, Matriz mínima de execução, Operação e recuperação, Plano de execução do Gemini, Registro de entrega por pacote (+1 more)

### Community 21 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowImportingTsExtensions, lib, module, moduleResolution, noEmit, types, extends (+2 more)

### Community 22 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, allowJs, checkJs, lib, module, moduleResolution, noEmit, extends (+2 more)

### Community 23 - "compilerOptions"
Cohesion: 0.20
Nodes (9): compilerOptions, forceConsistentCasingInFileNames, isolatedModules, noFallthroughCasesInSwitch, noImplicitOverride, noUncheckedIndexedAccess, skipLibCheck, strict (+1 more)

### Community 24 - "combat.js"
Cohesion: 0.36
Nodes (6): applyLocalDamage(), claimElimination(), completeRespawn(), computeDamage(), makeElimId(), showDeathScreen()

### Community 25 - "testar-dist.mjs"
Cohesion: 0.33
Nodes (4): distOrigem, raiz, rodarValidar(), testarCenario()

### Community 26 - "catalog"
Cohesion: 0.33
Nodes (5): bitrate, catalog, format, sampleRate, version

### Community 27 - "menu-ambience"
Cohesion: 0.33
Nodes (6): menu-ambience, category, channels, files, loop, volume

### Community 28 - "defeat"
Cohesion: 0.40
Nodes (5): defeat, category, channels, files, volume

### Community 29 - "gear-equip"
Cohesion: 0.40
Nodes (5): gear-equip, category, channels, files, volume

### Community 30 - "reload-heavy"
Cohesion: 0.40
Nodes (5): reload-heavy, category, channels, files, volume

### Community 31 - "reload-pistol"
Cohesion: 0.40
Nodes (5): reload-pistol, category, channels, files, volume

### Community 32 - "reload-revolver"
Cohesion: 0.40
Nodes (5): reload-revolver, category, channels, files, volume

### Community 33 - "reload-rifle"
Cohesion: 0.40
Nodes (5): reload-rifle, category, channels, files, volume

### Community 34 - "reload-shotgun"
Cohesion: 0.40
Nodes (5): reload-shotgun, category, channels, files, volume

### Community 35 - "reload-smg"
Cohesion: 0.40
Nodes (5): reload-smg, category, channels, files, volume

### Community 36 - "reload-sniper"
Cohesion: 0.40
Nodes (5): reload-sniper, category, channels, files, volume

### Community 37 - "round-start"
Cohesion: 0.40
Nodes (5): round-start, category, channels, files, volume

### Community 38 - "shop-buy"
Cohesion: 0.40
Nodes (5): shop-buy, category, channels, files, volume

### Community 39 - "shop-deny"
Cohesion: 0.40
Nodes (5): shop-deny, category, channels, files, volume

### Community 40 - "shot-heavy"
Cohesion: 0.40
Nodes (5): shot-heavy, category, channels, files, volume

### Community 41 - "shot-pistol"
Cohesion: 0.40
Nodes (5): shot-pistol, category, channels, files, volume

### Community 42 - "shot-revolver"
Cohesion: 0.40
Nodes (5): shot-revolver, category, channels, files, volume

### Community 43 - "shot-rifle"
Cohesion: 0.40
Nodes (5): shot-rifle, category, channels, files, volume

### Community 44 - "CSAR — Arquitetura Técnica"
Cohesion: 0.50
Nodes (4): 1. Visão Geral, 2. Estrutura de Diretórios, 3. Fluxo de Estado e Ciclo de Vida, CSAR — Arquitetura Técnica

### Community 45 - "CSAR — Guia de Manutenção"
Cohesion: 0.67
Nodes (3): 1. Fluxo Diário de Desenvolvimento (Windows), 2. Adicionando Novas Armas ou Áudios, CSAR — Guia de Manutenção

### Community 46 - "CSAR — Evidências e Matriz de Testes"
Cohesion: 0.40
Nodes (4): 1. Como Executar Localmente, 2. Matriz histórica de testes, CSAR — Evidências e Matriz de Testes, Verificação atual em `bf5d0b7`

### Community 48 - "shot-shotgun"
Cohesion: 0.40
Nodes (5): shot-shotgun, category, channels, files, volume

### Community 49 - "shot-smg"
Cohesion: 0.40
Nodes (5): shot-smg, category, channels, files, volume

### Community 50 - "shot-sniper"
Cohesion: 0.40
Nodes (5): shot-sniper, category, channels, files, volume

### Community 51 - "target-hit"
Cohesion: 0.40
Nodes (5): target-hit, category, channels, files, volume

### Community 52 - "director.ts"
Cohesion: 0.10
Nodes (24): ArenaConfig, createSeededRng(), createSoloArena(), activeNpcs(), chooseSpawn(), spawnOne(), stepNpc(), tick() (+16 more)

### Community 53 - "Auditoria integral do CSAR"
Cohesion: 0.40
Nodes (5): Achados e critérios de correção, Auditoria integral do CSAR, Diagnóstico, Evidências desta rodada, Passagem pelo produto

### Community 54 - "PRD de profissionalização do CSAR"
Cohesion: 0.40
Nodes (5): Decisões de produto pendentes, Experiência do jogador, Interface por tela, Metas iniciais de homologação, PRD de profissionalização do CSAR

### Community 55 - "CSAR — Relatório de Auditoria e Homologação"
Cohesion: 0.50
Nodes (3): 1. Pacotes Executados, 2. Riscos Residuais Registrados, CSAR — Relatório de Auditoria e Homologação

### Community 57 - "Inventário de modelos 3D novos"
Cohesion: 0.33
Nodes (6): Aceite individual, Arquivo por arquivo, Comparação de enquadramento, Inventário de modelos 3D novos, Resultados do lote, Status de instalação (lote integrado)

### Community 58 - "inventariar-modelos.mts"
Cohesion: 0.20
Nodes (9): Accessor, BufferView, files, Gltf, inspect(), listModels(), paths, Primitive (+1 more)

### Community 59 - "Plano do TypeScript, dos modelos e do modo Solo"
Cohesion: 0.29
Nodes (7): Alternativas para o Solo, Como o Solo deve se comportar, Ordem de trabalho para o Gemini, Pipeline de instalação dos modelos, Plano do TypeScript, dos modelos e do modo Solo, Ponto de partida, TypeScript integral, em etapas

### Community 60 - "ui-click"
Cohesion: 0.40
Nodes (5): ui-click, category, channels, files, volume

### Community 61 - "ui-select"
Cohesion: 0.40
Nodes (5): ui-select, category, channels, files, volume

### Community 62 - "victory"
Cohesion: 0.40
Nodes (5): victory, category, channels, files, volume

### Community 67 - "PLANO-TS-ASSETS-SOLO.md"
Cohesion: 0.40
Nodes (3): 1. Catálogo v1 de referência, 2. Os 5 Estados Padronizados de Animação, Catálogo de Armas 3D e Pipeline de Animações — CSAR

### Community 68 - "ADR P04 — Autoridade de Sala e Transporte Multiplayer"
Cohesion: 0.40
Nodes (5): ADR P04 — Autoridade de Sala e Transporte Multiplayer, Critérios de decisão pendentes do proprietário, Opções avaliadas, Problema (Achados A01, A02, A03, A05, A07), Recomendação técnica (para homologação)

## Knowledge Gaps
- **5 isolated node(s):** `./tsconfig.base.json`, `./tsconfig.base.json`, `./tsconfig.base.json`, `@types/node`, `typescript`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 407 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `exitGame()` connect `game.js` to `audio.js`, `CSAR — Arquitetura Técnica`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **What connects `./tsconfig.base.json`, `./tsconfig.base.json`, `./tsconfig.base.json` to the rest of the system?**
  _5 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `fgd-iniciar.mts` be split into smaller, more focused modules?**
  _Cohesion score 0.060240963855421686 - nodes in this community are weakly interconnected._
- **Why does `Inventário e triagem do repositório` connect `multiplayer.js` to `AUDITORIA-INTEGRAL.md`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07179487179487179 - nodes in this community are weakly interconnected._
- **Why does `catalog` connect `catalog` to `menu-ambience`, `defeat`, `gear-equip`, `reload-heavy`, `reload-pistol`, `reload-revolver`, `reload-rifle`, `reload-shotgun`, `reload-smg`, `reload-sniper`, `round-start`, `shop-buy`, `shop-deny`, `shot-heavy`, `shot-pistol`, `shot-revolver`, `shot-rifle`, `shot-shotgun`, `shot-smg`, `shot-sniper`, `target-hit`, `ui-click`, `ui-select`, `victory`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `protocol.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11491935483870967 - nodes in this community are weakly interconnected._