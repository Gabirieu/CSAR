# CSAR — Guia de Manutenção

**Assinatura:** Desenvolvido pela FGDeveloper’s

Use o [inventário](INVENTARIO-AUDITORIA.md) para localizar os componentes e o [plano de execução](PLANO-GEMINI.md) para atualizar seus contratos. O túnel cria um endereço público. Mantenha-o desligado nos testes locais comuns.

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
- **Áudios:** siga o [protocolo de medição](AUDIO.md), adicione a edição em `assets/audio/`, mantenha os paths coerentes em `assets/audio/manifest.json` e `js/audio.js` e valide o artefato. Ao substituir áudio com cache imutável, use uma URL da nova edição.
- **Arquivos obsoletos:** mova para `old/` após verificar referências e registrar a forma de recuperação. O pacote P01 cobre a exclusão física da pasta do artefato público.

---
*Desenvolvido pela FGDeveloper’s.*
