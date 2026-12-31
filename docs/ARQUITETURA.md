# Arquitetura Técnica — CSAR (Tactical 3D AR)

Documentação completa das engrenagens, motores, stack e funcionamento interno do **CSAR**.

---

## 1. Stack e Motores Utilizados

| Camada | Tecnologia / Biblioteca | Versão | Função |
| --- | --- | --- | --- |
| **Interface & Design System** | HTML5 + CSS3 Modular (`css/tokens.css`, `menus.css`, `hud.css`, `modals.css`) | Nativo | Telas, HUD responsivo, Loja, Placar, Lobby, Pausa e Configurações (6 abas). |
| **Controlador de UI** | JavaScript (`js/ui.js`) | Nativo | Catálogo com filtros e inspetor, preferências persistentes (`localStorage`), mira customizável, atalhos de teclado e toasts. |
| **Motor de Jogo** | JavaScript (`js/game.js`) | Nativo | Estado da partida, economia virtual (`$16.000`), slots Primária/Secundária, Scope (zoom 2.2×), radar, kill feed, placar e loop principal. |
| **Renderização 3D** | Three.js + `GLTFLoader` (`js/weapon3d.js`) | `0.169.0` (ESM via jsDelivr) | Renderização em tempo real dos 10 modelos `.glb`, `subclip`, `crossFadeTo(0.12)`, Muzzle Flash 3D, Tracer 3D, Camera Shake, preload em segundo plano e preview 360° na Loja. |
| **Visão Computacional (IA)** | TensorFlow.js + COCO-SSD | `4.20.0` / `2.2.3` | Detecção de alvos no feed da câmera (`lite_mobilenet_v2`), com fallback automático para modo simulação sem câmera. |
| **Multiplayer em Tempo Real** | MQTT over WSS (`js/multiplayer.js`) | `5.10.1` | Salas em tempo real com failover entre 2 brokers WSS (`emqx.io` e `hivemq.com`), lobby, sincronização de eventos e heartbeat. |
| **Áudio Procedural** | Web Audio API (`js/audio.js`) | Nativo | Música de menu e efeitos sonoros (disparos por classe, recarga, compra, hitmarker, dano) com `masterGain` conectado às Configurações. |
| **Hospedagem Estática** | Cloudflare Pages / Netlify | Estático | Publicação direta da raiz (`csar.fgdhub.com`) sem backend nem banco de dados. |

---

## 2. Estrutura de Diretórios

```text
CSAR/
├── index.html          # Entrada da aplicação, meta tags OG/Twitter (csar.fgdhub.com) e todas as telas
├── manifest.json       # Manifesto PWA (ícones, orientação paisagem, theme_color)
├── _headers            # Cabeçalhos CSP, Permissions-Policy (câmera) e cache de assets (Cloudflare Pages)
├── _redirects          # Fallback de rotas estáticas
├── netlify.toml        # Configuração equivalente para Netlify
├── INICIAR.bat         # Servidor HTTP local automático (http://127.0.0.1:4173)
├── css/
│   ├── style.css       # Entrypoint CSS (@import)
│   ├── tokens.css      # Variáveis de cor, tipografia, escala de HUD, mira e botões
│   ├── menus.css       # Tela de carregamento, menu principal cinematográfico e lobby
│   ├── hud.css         # Viewport, vídeo com zoom Scope, mira customizável e controles mobile
│   └── modals.css      # Loja (catálogo + inspetor), placar, configurações, pausa e toasts
├── js/
│   ├── audio.js        # Motor de áudio procedural com controle de volume mestre
│   ├── weapons.js      # Catálogo calibrado das 10 armas 3D (.glb) e subclips 30 FPS
│   ├── weapon3d.js     # Renderizador Three.js, 5 estados de animação, efeitos 3D e preview 360°
│   ├── multiplayer.js  # Cliente MQTT over WSS com failover e heartbeat
│   ├── ui.js           # Controlador de interface, configurações persistentes e catálogo da loja
│   └── game.js         # Loop principal, câmera/IA, economia, compras, placar e eventos
├── assets/
│   ├── backgrounds/    # 9 cenários WebP responsivos (urbano, hangar, laboratorio)
│   ├── icons/          # favicon.ico, favicon.png, icon-192.png, icon-512.png, logo-square.png, logo-wide.png
│   ├── og/             # og-image.jpg (1200×630 para prévia social de csar.fgdhub.com)
│   └── models-3d/      # csar-3d-01.glb a csar-3d-10.glb + catalog.json
├── docs/               # Documentação técnica do projeto
└── old/                # Arquivo de itens obsoletos preservados para consulta futura
```

---

## 3. Como os Módulos se Conectam

1. **Inicialização:** `index.html` carrega `css/style.css` e os scripts (`audio.js`, `weapons.js`, `multiplayer.js`, `weapon3d.js` como ES Module, `ui.js` e `game.js`).
2. **Preferências (`localStorage`):** `CSUI` carrega e aplica instantaneamente escala/opacidade do HUD, tamanho de fonte, redução de animações, qualidade visual, volume/música/SFX no `CSAudio` e personalização completa da **Mira (Crosshair)**.
3. **Entrada em Partida:** No Modo Solo ou via Lobby Multiplayer, `game.js` inicia câmera (ou simulação), equipa a arma ativa via `CSWeapon3D.equip(...)` e inicia o pré-carregamento em segundo plano (`preloadWeapons`) das armas mais usadas.
4. **Loja Tática (`B` ou botão Loja):** `CSUI.renderShop` filtra por categoria e chama `CSWeapon3D.renderShopPreview(weaponId, el)`, exibindo o modelo `.glb` real girando em 360° e salvando a miniatura PNG em cache.

---

Desenvolvido pela [FGDeveloper’s](https://fgdhub.com).
