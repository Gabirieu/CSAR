# Inventário e triagem do repositório

Desenvolvido pela FGDeveloper's. Snapshot de 139 caminhos rastreados em `bf5d0b7`, obtido com `git ls-tree`. As novas entregas em `docs/` e o cache regenerado nesta rodada são posteriores a esse inventário. Exclui estado local ignorado, dependências globais e infraestrutura de conta externa.

## Responsabilidades e destino

| Área | Donos, dependências e ação |
|---|---|
| Entrada e PWA | `index.html` liga UI, mídia, scripts, fontes e CDNs. `404.html` dá erro explícito. `manifest.json` fornece instalação, nome e ícones. `version.json` e `sw.js` dão versionamento e cache. Manter funções em P01/P02 com saídas geradas. |
| Jogo | `game.js` controla sessões, jogo, loja e lobby. `combat.js` guarda regra de jogo virtual, deduplicação e estado Solo. `weapons.js` é catálogo de 14 itens virtuais. Separar regras, sessão e apresentação em P03/P06. |
| UI | `ui.js` concentra preferências, modais, lista de membros, HUD, controles, loja e consentimento. `shield.js` captura interações nativas. Revisar papéis e acessibilidade em P07. |
| Rede | `multiplayer.js` conecta, procura, observa, troca mensagens e encerra. `mqtt-monitor.mjs` observa anúncios para o iniciador. Ambos têm dependência do protocolo de diretório. Migrar juntos ao contrato aprovado e retirar legado apenas após validação. |
| Mídia | `audio.js` gere AudioContext, buffers e sons alternativos. `vision.js` junta câmera, detector, simulação e Canvas. `weapon3d.js` junta carregador, cache, cena de jogo, menu, prévia e miniaturas. Separar aquisição, renderização e limpeza em P03/P08. |
| CSS | `style.css` importa `tokens.css` (tokens/controles), `menus.css` (menu/lobby), `hud.css` (jogo), `modals.css` (diálogos) e `effects.css` (movimento/efeitos). Preservar essa entrada até a migração de P07, removendo seletores mortos só depois da revisão de HTML/JS. |
| Ferramentas | `package.json` liga dev/build/test. `dev.mjs` serve a aplicação e health. `fgd-iniciar.mts` supervisiona processos e terminal. `fgd-tunel.mts` faz ponte HTTPS opcional. `gerar-versao.mjs` gera metadados. `validar.mjs` faz checagens estáticas. Os BAT dão entrada Windows, inclusive o atalho `INICIAR.bat` para `iniciador de projetos.bat`. |
| Publicação | `_headers`, `_redirects`, `netlify.toml` e CI tratam distribuição por provedor. P01 e P09 consolidam artefato e verificações. `.gitignore` determina lixo local. |
| Ativos | 61 arquivos ativos, 48.941.658 bytes brutos, incluindo 17 GLBs (46.851.324 bytes), 29 MP3s (1.179.313 bytes) e sete WebPs (517.462 bytes). Fotos de fundo por token CSS, ícones por HTML/SW/manifest e OG por metadados. Modelos de suprimento entram na loja, operador no menu, armas pelo catálogo. |
| Documentação | `ARQUITETURA`, `DEPLOY`, `MANUTENCAO`, `PERFORMANCE`, `SEGURANCA`, `ARMAS-3D` e `TESTES` descrevem operação. `CHANGELOG` e a auditoria anterior registram histórico. Atualizar estado real com a implementação de cada pacote. |
| Histórico e derivado | `old/` guarda material anterior, `graphify-out/` é derivado a partir do trabalho local. Excluir ambos do pacote de publicação. Não usar o grafo como certificado de cobertura de mídia, CSS dinâmico ou infraestrutura. |

## Faxina por evidência

| Item | Evidência encontrada | Destino proposto |
|---|---|---|
| `old/INICIAR-python.bat`, `old/catalog-v1.json`, dois fundos de retrato e dois GLBs | Já arquivados. Catálogo atual, scripts e tokens usam outros caminhos. `old/README.md` é o índice de preservação. | Manter no histórico com versão de origem e justificativa. Testar que a saída pública ignora a pasta. |
| `escapeHtml` em `game.js` | Declaração sem chamada encontrada no código. `ui.js` usa a sua própria função em HTML interno. | P10 retira a declaração ociosa após teste. Arquivar o registro da decisão, sem mover o módulo ativo. |
| `setPlayersCount` e `getRoomMeta` no adaptador MQTT | Só aparecem na declaração/exportação atual. `game.js` usa `setRoomState`. O adaptador expõe API global e pode ter usos fora da busca estática. | P05/P10 confirma consumidores, retira APIs substituídas e guarda contrato legado se necessário. |
| `.ca-team-box` | CSS e listeners referenciam a classe, mas o HTML usa `.ca-team-col`. A troca por botão é outro fluxo. | P07 unifica controle de troca com semântica de botão. Retirar seletores e handlers obsoletos junto da prova de toque e teclado. |
| Dois caminhos de placar e de loja em `game.js`/`ui.js` | Existem caminhos delegados e alternativas. `index.html` inclui `ui.js` antes do jogo. | P03/P07 define contrato de falha e caracteriza os caminhos antes de consolidar. |
| Manifesto de áudio e catálogo JS | Dois pontos para atualizar a mesma família de mídia. Ambos têm consumidores. | P08 converge para uma fonte e retira duplicação só após prova de cobertura e fallback. |
| `graphify-out/cache/` e relatório | Arquivos derivados, lidos pelo workflow de auditoria. Atualizar altera hashes e entradas do cache. | P10 decide política de versionamento do derivado. Manter fora do pacote público em P01. |
| Favicon ICO e PNG, ícones PWA, dois BAT de início e Netlify | Referências diretas ou compatibilidade declarada. Binários comparados sem duplicação byte a byte. | Preservar enquanto usuários, manifesto e deploy dependerem deles. |

Nesta rodada, nenhum arquivo inteiro fora de `old/` foi confirmado como seguro para mover isoladamente. Os candidatos são trechos, APIs, artefatos derivados ou documentos com consumidores ativos. Cada mudança de pasta exige prova de uso real e de build após a migração.

## Índice completo

### Raiz e CI (15)

```text
.github/workflows/ci.yml
.gitignore
404.html
INICIAR.bat
INSTALAR.bat
VALIDAR.bat
_headers
_redirects
index.html
iniciador de projetos.bat
manifest.json
netlify.toml
package.json
sw.js
version.json
```

### JavaScript e automação (16)

```text
js/audio.js
js/combat.js
js/game.js
js/multiplayer.js
js/shield.js
js/ui.js
js/updater.js
js/vision.js
js/weapon3d.js
js/weapons.js
scripts/dev.mjs
scripts/fgd-iniciar.mts
scripts/fgd-tunel.mts
scripts/gerar-versao.mjs
scripts/mqtt-monitor.mjs
scripts/validar.mjs
```

### Estilos (6)

```text
css/effects.css
css/hud.css
css/menus.css
css/modals.css
css/style.css
css/tokens.css
```

### Documentação anterior (9)

```text
docs/ARMAS-3D.md
docs/ARQUITETURA.md
docs/AUDITORIA.md
docs/CHANGELOG.md
docs/DEPLOY.md
docs/MANUTENCAO.md
docs/PERFORMANCE.md
docs/SEGURANCA.md
docs/TESTES.md
```

### Ativos (61)

```text
assets/audio/ambience/menu-ambience-1.mp3
assets/audio/ambience/menu-ambience-2.mp3
assets/audio/equipment/gear-equip.mp3
assets/audio/interface/ui-click.mp3
assets/audio/interface/ui-select.mp3
assets/audio/manifest.json
assets/audio/notifications/defeat-1.mp3
assets/audio/notifications/defeat-2.mp3
assets/audio/notifications/round-start-1.mp3
assets/audio/notifications/round-start-2.mp3
assets/audio/notifications/victory-1.mp3
assets/audio/notifications/victory-2.mp3
assets/audio/shop/shop-buy.mp3
assets/audio/shop/shop-deny.mp3
assets/audio/virtual-targets/target-hit-1.mp3
assets/audio/virtual-targets/target-hit-2.mp3
assets/audio/weapons/heavy/heavy_reload.mp3
assets/audio/weapons/heavy/heavy_shot.mp3
assets/audio/weapons/pistols/pistol_reload.mp3
assets/audio/weapons/pistols/pistol_shot.mp3
assets/audio/weapons/pistols/revolver_reload.mp3
assets/audio/weapons/pistols/revolver_shot.mp3
assets/audio/weapons/rifles/rifle_reload.mp3
assets/audio/weapons/rifles/rifle_shot.mp3
assets/audio/weapons/shotguns/shotgun_reload.mp3
assets/audio/weapons/shotguns/shotgun_shot.mp3
assets/audio/weapons/smgs/smg_reload.mp3
assets/audio/weapons/smgs/smg_shot.mp3
assets/audio/weapons/snipers/sniper_reload.mp3
assets/audio/weapons/snipers/sniper_shot.mp3
assets/backgrounds/csar-hangar-desktop.webp
assets/backgrounds/csar-hangar-mobile-landscape.webp
assets/backgrounds/csar-laboratorio-desktop.webp
assets/backgrounds/csar-laboratorio-mobile-landscape.webp
assets/backgrounds/csar-urbano-desktop.webp
assets/backgrounds/csar-urbano-mobile-landscape.webp
assets/backgrounds/csar-urbano-mobile-portrait.webp
assets/icons/favicon.ico
assets/icons/favicon.png
assets/icons/icon-192.png
assets/icons/icon-512.png
assets/icons/logo-square.png
assets/icons/logo-wide.png
assets/models/characters/operator.glb
assets/models/supplies/ammo-crate.glb
assets/models/supplies/armor-kit.glb
assets/models/weapons/heavy/lmg-saw.glb
assets/models/weapons/heavy/minigun-x.glb
assets/models/weapons/pistols/deagle-mk2.glb
assets/models/weapons/pistols/revolver-44.glb
assets/models/weapons/pistols/usps-mk1.glb
assets/models/weapons/rifles/ak-delta.glb
assets/models/weapons/rifles/carbine-m4.glb
assets/models/weapons/rifles/m4-nova.glb
assets/models/weapons/rifles/scar-echo.glb
assets/models/weapons/rifles/vektor.glb
assets/models/weapons/shotguns/shotgun-tactical.glb
assets/models/weapons/smgs/mp-tactical.glb
assets/models/weapons/snipers/awp-orion1.glb
assets/models/weapons/snipers/intervention-orion2.glb
assets/og/og-image.jpg
```

### Histórico (7)

```text
old/INICIAR-python.bat
old/README.md
old/backgrounds/csar-hangar-mobile-portrait.webp
old/backgrounds/csar-laboratorio-mobile-portrait.webp
old/catalog-v1.json
old/models-3d/csar-3d-03.glb
old/models-3d/csar-3d-08.glb
```

### Grafo e cache gerados (25)

```text
graphify-out/.graphify_labels.json
graphify-out/.graphify_labels.json.sig
graphify-out/.graphify_labels.pending.json
graphify-out/.graphify_root
graphify-out/GRAPH_REPORT.md
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/1436c032cd62193a94f47e81ca2ee0e3b1aad8ded1833eb9b9ea3749421b2a74.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/1a0d74877bef821823091b2e8fd6c01afc968114aa9f72690c20f08c9c65eb87.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/22d05eb6d95caad095ccf5f430d3213b391662f328f61c3a099a0ef32ffd7a6d.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/29f2bc9b587ea8908d67442d8df9ce90ccf1875ec06ba3c3cc76f84f1a9d26c2.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/2b673328f64b7aaaa42a3c35730150d3e48b20eab3ff1c25f0559df9d5b68d67.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/48e2ee43a716a265ebc6cf498b5ef87110eb2a168877311c5fa2d24f6a418a22.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/592b292a18d7d98c3fae053caa1fa548e509460c19b3045df862fced80ea6960.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/9265c055a982532208c48fc4b4950fd7e84ca1469ec8e8fa0ec54f45da12f677.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/a1680c7efb7ff239d1bf9e00b464d9b16948c772fdf0c139a12d8c1160d85b07.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/a4e9a0e193baeb7d51604406e838e9eb39384db79be41fb7100e5d882b8dc5b1.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/b2e8062a6d86f197822a428b64d9ba12775a6f947c01d0bcce933546f7744e40.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/d826c35b4e1f087808d62a56708e4ef23d159edbbf163d3ed569733e156b7fde.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/f6653754752ab02f86a9e04279a73f1ac66eec3e3b7fc1797e1a8e723779029a.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/f9bb3e0f00690bdb803fbb5da17f1a73ca34ef15ae0826f103c89630eef11b98.json
graphify-out/cache/ast/v0.9.92-s17-g84a7849c22e5/fae536b3779d43bb333f76b85a5c99fbd09ff97d5743e8fdcc13d5bd4ca16db8.json
graphify-out/cache/last_query_stamp
graphify-out/cache/stat-index.json
graphify-out/graph.html
graphify-out/graph.json
graphify-out/manifest.json
```
