# CSAR — Segurança, Privacidade e Blindagem

**Assinatura:** Desenvolvido pela FGDeveloper’s

A [auditoria integral](AUDITORIA-INTEGRAL.md) identifica limites de admissão, privacidade, distribuição e testes nos achados A01–A05, A12 e A14.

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
- **Artefatos internos:** `_redirects` tenta devolver 404, mas o Pages não suporta essa reescrita. A saída por lista de inclusão está pendente. [Redirects do Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/redirects/)

### 1.4 Cadeia de Fornecimento (SRI)
- Os quatro scripts clássicos por CDN em `index.html` declaram versão e SRI SHA-384 com `crossorigin="anonymous"`. O validador verifica presença do atributo. A verificação dos bytes recebidos exige navegador com acesso ao CDN.
  - `@tensorflow/tfjs@4.20.0`
  - `@tensorflow-models/pose-detection@2.1.3`
  - `@tensorflow-models/coco-ssd@2.2.3`
  - `mqtt@5.10.1`
- `three@0.169.0` carregado via ES Module importmap com versão fixa.

### 1.5 Privacidade e LGPD
- Imagens da câmera permanecem **100% locais** na memória do dispositivo; nunca são gravadas, armazenadas ou enviadas a servidores externos.
- Sem coleta de biometria, sem contas de usuário e sem banco de dados externo.
- Preferências, codinome e HUD têm rotinas próprias de `localStorage`. A relação dessas chaves com o aceite e o envio de metadados ao diretório MQTT precisam de revisão.

## 2. Limitações e Riscos Residuais
- **Brokers MQTT públicos:** inscrição em tópico e validação de mensagem não estabelecem admissão nem papel. O fluxo de entrada por senha está incompleto e a listagem pública contém metadados de salas protegidas.
- **`unsafe-inline` na CSP:** mantido apenas para o `<script type="importmap">` e estilos inline pontuais do HUD; pode ser eliminado futuramente se o importmap e os estilos forem externalizados.
- **Proteção de assets em WebGL estático:** `CORP: same-origin` e `js/shield.js` bloqueiam hotlinking e cópia casual, mas qualquer arquivo renderizado pelo navegador é tecnicamente acessível a usuários avançados via DevTools (limitação inerente à Web sem DRM).

---
*Desenvolvido pela FGDeveloper’s.*
