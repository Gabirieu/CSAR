# CSAR — Arquitetura Técnica

**Projeto:** CSAR (3D Tactical AR)  
**Produção:** https://csar.fgdhub.com  
**Hospedagem:** Cloudflare Pages (compatível com Netlify)  
**Assinatura:** Desenvolvido pela FGDeveloper’s

Consulte a [auditoria integral](AUDITORIA-INTEGRAL.md) para limitações confirmadas. A evolução consta como proposta no [PRD](PRD-PROFISSIONALIZACAO.md) e no [plano de execução](PLANO-GEMINI.md).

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
  - `multiplayer.js` — descoberta e eventos entre navegadores via MQTT sobre WSS. Os clientes mantêm cópias do estado, sem serviço de admissão ou autoridade de rodada.
  - `combat.js` — cálculo de dano, penetração de colete, deduplicação de eliminações e respawn.
  - `vision.js` — gerenciamento da câmera, modo demonstração, MoveNet com fallback para COCO-SSD no fluxo atual, composição Canvas e radar.
  - `ui.js` — menus, loja, configurações em 8 abas, editor de HUD mobile, PWA e LGPD.
  - `game.js` — orquestrador de ciclo de vida, convites (`?room=`) e estado da partida.
- `assets/` — `audio/` (29 MP3s + `manifest.json`), `models/` (17 GLBs), `backgrounds/` (7 WebPs), `icons/`, `og/`.
- `scripts/` — automação local e CI (`dev.mjs`, `fgd-iniciar.mts`, `fgd-tunel.mts`, `mqtt-monitor.mjs`, `gerar-versao.mjs`, `validar.mjs`).
- `old/` — arquivo histórico. A exclusão física da publicação está pendente em P01.
- `docs/` — documentação técnica centralizada.

## 3. Fluxo de Estado e Ciclo de Vida

- **Inicialização:** `shield.js` → `updater.js` → `audio.js` → `weapons.js` → `multiplayer.js` → `combat.js` → `vision.js` → `weapon3d.js` → `ui.js` → `game.js`.
- **Encerramento:** `exitGame` desativa o renderizador de partida, chama `CSVision.stop()` para cancelar os timers e RAF conhecidos, encerra tracks já presentes, limpa o estado de combate e desconecta MQTT. Operações assíncronas tardias seguem em A08.

---
*Desenvolvido pela FGDeveloper’s.*
