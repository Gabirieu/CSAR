# CSAR — Arquitetura Técnica

**Projeto:** CSAR (3D Tactical AR)  
**Produção:** https://csar.fgdhub.com  
**Hospedagem:** Cloudflare Pages (`Build output directory: dist`, compatível com Netlify)  
**Assinatura:** Desenvolvido pela FGDeveloper's

Consulte o [índice da documentação](README.md), o [plano de execução](PLANO-GEMINI.md) e o [plano TypeScript/Solo](PLANO-TS-ASSETS-SOLO.md).

## 1. Visão Geral

O CSAR é uma aplicação web **estática** construída em HTML5, CSS3 modular, JavaScript + TypeScript estrito (compilado com `tsc` para ESM) e APIs nativas do navegador, sem `node_modules` nem arquivos internos na distribuição pública `dist/`.

## 2. Estrutura de Diretórios

```text
CSAR/
├── client/                # Fontes públicos da aplicação web
│   ├── index.html, 404.html, manifest.json, sw.js, _headers, _redirects
│   ├── assets/
│   │   ├── audio/         # 29 MP3s ativos (10 faixas -r2) + manifest.json
│   │   ├── backgrounds/   # 7 WebPs (desktop, mobile landscape/portrait)
│   │   ├── icons/ e og/   # Ícones PWA, logos e Open Graph
│   │   └── models/        # 33 armas (.glb), characters (soldier.glb, monster.glb) e supplies
│   ├── css/               # tokens, menus, hud, modals, effects, style
│   ├── js/                # Módulos runtime (shield, updater, audio, weapons, weapon3d, multiplayer, combat, vision, ui, game)
│   └── src/               # Módulos TypeScript estritos (domain/, solo/, multiplayer/)
├── config/                # tsconfig.base.json, tsconfig.json, tsconfig.sw.json, tsconfig.node.json
├── dist/                  # Artefato público gerado por npm run build (ignorado no Git)
├── docs/                  # Documentação técnica e ADRs
├── graphify-out/          # Mapa arquitetural Graphify
├── old/                   # Arquivos históricos preservados com guia de restauração (fora de dist/)
├── scripts/               # Build, dev, validação, testes (P01/TS1/P03/P04) e Iniciador FGD v4
├── .github/workflows/     # CI (typecheck, build, test:dist, test:p01, test:ts1, test:p03, test:p04)
├── INICIAR.bat            # Fluxo unificado: instalar -> validar -> abrir Iniciador FGD v4
├── netlify.toml, package.json, package-lock.json, .gitignore
```

## 3. Módulos TypeScript (`client/src/` -> `dist/js/ts/`)

- `domain/types.ts` — unions para categorias, slots, clipes glTF, fases de partida e 24 IDs de áudio.
- `domain/audio-catalog.ts` — catálogo oficial ordenado (rejeita inversão de `target-hit`).
- `domain/combat.ts` e `domain/contracts.ts` — regras puras de dano/colete/alvos Solo e validadores de runtime.
- `solo/session.ts` e `solo/director.ts` — ciclo de sessão com cancelamento de promises e Arena Solo determinística com `monster.glb`.
- `multiplayer/protocol.ts` e `multiplayer/room-authority.ts` — contrato versionado e autoridade local para até 16 clientes (8×8), aguardando homologação em [ADR-P04-AUTORIDADE.md](ADR-P04-AUTORIDADE.md).

## 4. Ciclo de Build e Distribuição

- `npm run typecheck`: valida `client/src/**/*.ts`, `client/sw.js` e todos os `scripts/**/*.mts` em modo estrito.
- `npm run build`: empacota `dist/` a partir de lista explícita em `client/`, compila TS para `dist/js/ts/` e injeta versão + hashes SHA-256 em `dist/version.json` sem alterar nenhum fonte.
- `npm run test:dist`: audita integridade SHA-256, SRI, CSP, paridade ordenada de áudio e ausência total de `client/`, `config/`, `old/`, `docs/`, `scripts/` e `node_modules/` em `dist/`.

---
*Desenvolvido pela FGDeveloper's.*
