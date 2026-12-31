# CSAR — Guia de Manutenção

**Assinatura:** Desenvolvido pela FGDeveloper’s

## 1. Fluxo Diário de Desenvolvimento (Windows)

1. **Conferir ambiente:** execute `INSTALAR.bat` (valida Node.js >= 22.18, gera `version.json` e roda `npm test`).
2. **Rodar localmente:** execute `INICIAR.bat` (ou `iniciador de projetos.bat`) para abrir o **Iniciador FGD v4** em `http://127.0.0.1:4173`.
   - Tecla `[T]`: abre túnel HTTPS temporário (`*.trycloudflare.com`) para testar câmera no celular.
   - Tecla `[S]`: checa saúde de `/api/health` e status do broker MQTT.
   - Aba `Salas`: acompanha salas e jogadores online em tempo real via MQTT.
3. **Validar antes de commit:** execute `VALIDAR.bat` (ou `npm test`).
4. **Atualizar versão local:** `npm run build` (em produção no Cloudflare Pages roda automaticamente).

## 2. Adicionando Novas Armas ou Áudios

- **Armas 3D:** salve o `.glb` na categoria em `assets/models/weapons/<categoria>/`, registre em `js/weapons.js` e execute `VALIDAR.bat`.
- **Áudios:** converta para MP3 `44.1 kHz mono 96 kbps` (removendo silêncio inicial para tiros), adicione em `assets/audio/`, registre em `assets/audio/manifest.json` e `js/audio.js`, e execute `VALIDAR.bat`.
- **Arquivos obsoletos:** nunca delete sem histórico — mova para `old/` (bloqueado na distribuição pública via `_redirects`).

---
*Desenvolvido pela FGDeveloper’s.*
