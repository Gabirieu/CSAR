# CSAR — Changelog

**Assinatura:** Desenvolvido pela FGDeveloper’s

Para a situação atual da distribuição, CSP, dependências e testes, consulte a [auditoria integral](AUDITORIA-INTEGRAL.md). Os registros abaixo preservam a descrição da época.

## v3.9 (31/12/2026) — Profissionalização Integral, Segurança e Homologação
- **Segurança P0:** eliminados usos de `innerHTML` com dados de rede (`game.js`, `ui.js`, `updater.js`); adicionados SRI SHA-384 nas 3 bibliotecas CDN; removido `unsafe-eval` da CSP; adicionados `CORP: same-origin`, `HSTS`, bloqueio 404 para `/old/*`, `/scripts/*`, `/docs/*`, `*.bat` em `_redirects`, validação estrita + anti-prototype-pollution + rate limit + E2E AES-256-GCM (salas com senha) em `multiplayer.js` e `js/shield.js`.
- **Auto-atualização FGD:** implementado `js/updater.js` + `scripts/gerar-versao.mjs` (`version.json`, `<meta name="fgd-versao">`, círculo vermelho girando `Atualizando` e confirmação `OK 👍 versão <hash> · data/hora`).
- **Áudio das armas:** instalados 14 áudios reais otimizados (264,8 KB totais) com corte PCM do atraso inicial (482–746 ms removidos nos tiros) e sincronização automática com recarga e animação 3D.
- **Convite de sala (`?room=`):** botões adaptativos (**Entrar na Sala** / **Sair da Sala**), painel de sala ao vivo no lugar do personagem e entrada automática em partidas já em andamento.
- **Iniciador FGD v4 e CI:** substituído o servidor Python pelo Iniciador FGD v4 (`iniciador de projetos.bat`, `scripts/fgd-iniciar.mts`, `scripts/dev.mjs`, `scripts/mqtt-monitor.mjs`, `scripts/fgd-tunel.mts`), criados `INSTALAR.bat`, `VALIDAR.bat` e `.github/workflows/ci.yml`.
- **UI/UX:** ícones do menu principal ampliados (`24px`/`28px`) e documentação técnica consolidada em `docs/`.

---
*Desenvolvido pela FGDeveloper’s.*
