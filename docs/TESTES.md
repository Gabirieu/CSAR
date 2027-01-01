# CSAR — Evidências e Matriz de Testes

**Assinatura:** Desenvolvido pela FGDeveloper’s

## Verificação atual em `bf5d0b7`

`npm test` e a sintaxe de 17 arquivos passaram no Windows. O build de versão rodou em cópia temporária. O Edge verificou menu e convite em seis viewports com tráfego externo bloqueado. Com MQTT simulado, desktop e mobile confirmaram a abertura prematura de lobby, prontidão sem confirmação e foco atrás do modal. Consulte a [auditoria integral](AUDITORIA-INTEGRAL.md) para o recorte e as pendências.

## 1. Como Executar Localmente

- **Validação estática e segurança:** `VALIDAR.bat` ou `npm test` (`node scripts/validar.mjs`).
- **Build de versionamento:** `npm run build` (`node scripts/gerar-versao.mjs`).
- **Ambiente local (Iniciador FGD v4):** `INICIAR.bat` ou `iniciador de projetos.bat` (porta `4173`, com tecla `[T]` para túnel HTTPS mobile).

## 2. Matriz histórica de testes

| Teste | Tipo | Resultado | Observação |
|---|---|---|---|
| Sintaxe dos 10 módulos `js/*.js` | Automatizado (`node --check`) | **Aprovado** | 0 erros |
| Verificação dos 29 áudios (`assets/audio/manifest.json`) | Automatizado + HTTP 200 | **Aprovado** | 29/29 presentes, 14/14 tiros/recargas `audio/mpeg` |
| Verificação dos 14 modelos GLB de armas | Automatizado (`validar.mjs`) | **Aprovado** | 14/14 presentes |
| Segurança SRI (SHA-384), CSP sem `unsafe-eval`, `_redirects`, zero segredos | Automatizado (`validar.mjs`) | **Aprovado** | 3/3 CDNs com SRI |
| Zero `innerHTML` dinâmico em rede (`game.js`, `multiplayer.js`, `updater.js`) | Automatizado (`validar.mjs`) | **Aprovado** | Migrado para DOM seguro |
| Auto-atualização PWA (`version.json` + reload + `OK 👍`) | E2E Chrome Headless | **Aprovado** | Sem travamento e sem loop |
| Fluxo de convite (`?room=QN4S` → Entrar/Sair + painel da sala) | E2E + Visual Chrome Headless | **Aprovado** | Botões e painel validados |
| Responsividade mobile paisagem (`812x375` e `915x412`) | Visual Chrome Headless (20 telas) | **Aprovado** | 0 overflows |
| Carregamento com CSP sem `unsafe-eval` + SRI em navegador real | E2E Chrome Headless | **Aprovado** | 0 erros de console |
| Teste físico em iOS Safari / Android 4G real pós-deploy | Manual (dispositivo físico) | **Não executado aqui** | Pendente após push na `main` |

---
*Desenvolvido pela FGDeveloper’s.*
