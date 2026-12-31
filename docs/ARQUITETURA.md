# CSAR — Arquitetura Técnica

**Projeto:** CSAR (3D Tactical AR)  
**Produção:** https://csar.fgdhub.com  
**Hospedagem:** Cloudflare Pages (compatível com Netlify)  
**Assinatura:** Desenvolvido pela FGDeveloper’s

## 1. Visão Geral

O CSAR é uma aplicação web **100% estática** (HTML5, CSS3 modular, JavaScript modular e APIs nativas do navegador), sem backend próprio, sem banco de dados e sem `node_modules` em produção.

## 2. Estrutura de Diretórios

- `index.html`, `404.html`, `manifest.json`, `sw.js`, `version.json` — entrada PWA e controle de versão.
- `_headers`, `_redirects`, `netlify.toml` — políticas HTTP, CSP, CORP, HSTS e bloqueio de arquivos internos.
- `css/` — design system modular: `tokens.css`, `menus.css`, `hud.css`, `modals.css`, `effects.css`, agregados por `style.css`.
- `js/` — módulos separados por responsabilidade:
  - `shield.js` — proteções de interface (contextmenu, dragstart, anti-iframe).
  - `updater.js` — auto-atualização padrão FGD (`<meta name="fgd-versao">` + `version.json` + SW).
  - `audio.js` — Web Audio API com 29 MP3s catalogados e fallback procedural.
  - `weapons.js` — catálogo das 14 armas calibradas (subclips, transforms, tempos de recarga).
  - `weapon3d.js` — Three.js + GLTFLoader (1ª pessoa, preview 360° da loja e operador 3D do menu).
  - `multiplayer.js` — comunicação de salas via MQTT over WSS com validação estrita, rate limit e E2E AES-256-GCM em salas com senha.
  - `combat.js` — cálculo de dano, penetração de colete, deduplicação de eliminações e respawn.
  - `vision.js` — gerenciamento da câmera local, modo demonstração, detecção COCO-SSD local e radar.
  - `ui.js` — menus, loja, configurações em 8 abas, editor de HUD mobile, PWA e LGPD.
  - `game.js` — orquestrador de ciclo de vida, convites (`?room=`) e estado da partida.
- `assets/` — `audio/` (29 MP3s + `manifest.json`), `models/` (17 GLBs), `backgrounds/` (7 WebPs), `icons/`, `og/`.
- `scripts/` — automação local e CI (`dev.mjs`, `fgd-iniciar.mts`, `fgd-tunel.mts`, `mqtt-monitor.mjs`, `gerar-versao.mjs`, `validar.mjs`).
- `old/` — arquivo histórico de artefatos obsoletos (bloqueado na distribuição pública).
- `docs/` — documentação técnica centralizada.

## 3. Fluxo de Estado e Ciclo de Vida

- **Inicialização:** `shield.js` → `updater.js` → `audio.js` → `weapons.js` → `multiplayer.js` → `combat.js` → `vision.js` → `weapon3d.js` → `ui.js` → `game.js`.
- **Encerramento limpo:** ao sair da partida (`exitGame`), encerra `MediaStream` da câmera (`CSVision.stop()`), cancela recargas/timers (`CSAudio.cancelReloadSound()`), limpa estado de combate (`CSCombat.resetMatchState()`) e desconecta MQTT.

---
*Desenvolvido pela FGDeveloper’s.*
