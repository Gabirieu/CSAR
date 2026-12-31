# CSAR — Segurança, Privacidade e Blindagem

**Assinatura:** Desenvolvido pela FGDeveloper’s

## 1. Controles Implementados

### 1.1 Segurança do DOM e Anti-XSS
- Todos os fluxos alimentados por rede (MQTT) — `addKillFeed`, `renderScoreboard`, `updateLobby`, `renderInvitePanel`, `startRoomsBrowser` e `updater.js` — foram migrados de `innerHTML` para APIs seguras (`document.createElement`, `document.createElementNS`, `textContent`, `replaceChildren`).

### 1.2 Validação e Proteção de Rede (MQTT)
- `js/multiplayer.js` aplica validação rigorosa em todas as mensagens recebidas:
  - Limite máximo de payload: **4.096 bytes**.
  - Proteção contra **Prototype Pollution** (rejeição de `__proto__`, `constructor`, `prototype` e uso de `Object.create(null)`).
  - Whitelist de tipos (`JOIN`, `SYNC`, `START_MATCH`, `HIT`, `ELIMINATED`, `PING`, `LEAVE`).
  - Limites estritos de strings e faixas numéricas (`damage`, `kills`, `deaths`, `maxPlayers`).
  - Rate limit por remetente (**25 eventos/s**).
- **Criptografia em trânsito:** TLS/WSS obrigatório nos brokers (`wss://`).
- **Criptografia E2E (salas com senha):** `AES-256-GCM` nativo (Web Crypto API) com chave derivada via `PBKDF2-SHA256` (100.000 iterações) a partir da senha + código da sala; pacotes não cifrados são descartados quando a sala possui senha.

### 1.3 Headers HTTP e Distribuição Pública (`_headers` / `_redirects` / `netlify.toml`)
- **CSP:** `object-src 'none'`, `form-action 'self'`, `frame-ancestors 'none'`, `base-uri 'self'` e `upgrade-insecure-requests` (`'unsafe-eval'` mantido estritamente por exigência comprovada do runtime `@tensorflow/tfjs@4.20.0`).
- **CORP:** `Cross-Origin-Resource-Policy: same-origin` em `/assets/*`, `/js/*`, `/css/*` e `/version.json` (bloqueia hotlink direto por terceiros).
- **HSTS:** `max-age=31536000; includeSubDomains; preload`.
- **Bloqueio de artefatos internos:** `/old/*`, `/scripts/*`, `/docs/*`, `/.github/*`, `/package.json` e `*.bat` retornam `404` via `_redirects`.

### 1.4 Cadeia de Fornecimento (SRI)
- As 3 bibliotecas carregadas por CDN em `index.html` possuem versão fixa e **Subresource Integrity (SHA-384)** com `crossorigin="anonymous"`:
  - `@tensorflow/tfjs@4.20.0`
  - `@tensorflow-models/coco-ssd@2.2.3`
  - `mqtt@5.10.1`
- `three@0.169.0` carregado via ES Module importmap com versão fixa.

### 1.5 Privacidade e LGPD
- Imagens da câmera permanecem **100% locais** na memória do dispositivo; nunca são gravadas, armazenadas ou enviadas a servidores externos.
- Sem coleta de biometria, sem contas de usuário e sem banco de dados externo.
- Preferências locais salvas apenas em `localStorage` após consentimento LGPD.

## 2. Limitações e Riscos Residuais
- **Brokers MQTT públicos:** salas abertas sem senha trafegam em brokers públicos (EMQX/HiveMQ) sem autenticação central de contas; para maior privacidade, utilize salas com senha (E2E AES-256-GCM) ou um broker privado autenticado no futuro.
- **`unsafe-inline` na CSP:** mantido apenas para o `<script type="importmap">` e estilos inline pontuais do HUD; pode ser eliminado futuramente se o importmap e os estilos forem externalizados.
- **Proteção de assets em WebGL estático:** `CORP: same-origin` e `js/shield.js` bloqueiam hotlinking e cópia casual, mas qualquer arquivo renderizado pelo navegador é tecnicamente acessível a usuários avançados via DevTools (limitação inerente à Web sem DRM).

---
*Desenvolvido pela FGDeveloper’s.*
