# Documentação Técnica — CSAR

Desenvolvido pela FGDeveloper's. Índice central da documentação técnica do projeto **CSAR** (`https://csar.fgdhub.com`).

## Arquitetura e Decisões

- [ARQUITETURA.md](ARQUITETURA.md) — estrutura de diretórios (`client/`, `config/`, `dist/`, `scripts/`, `docs/`, `old/`), módulos JS/TS e fluxo de execução.
- [ADR-P04-AUTORIDADE.md](ADR-P04-AUTORIDADE.md) — decisão técnica de autoridade de sala (Cloudflare Worker + Durable Objects vs broker ACL) para homologação.
- [SEGURANCA.md](SEGURANCA.md) — políticas CSP, SRI SHA-384, CORP, HSTS, privacidade de câmera e blindagem DOM.
- [PERFORMANCE.md](PERFORMANCE.md) — otimização mobile, carregamento sob demanda e orçamento de recursos.

## Planos, Auditoria e Histórico

- [PRD-PROFISSIONALIZACAO.md](PRD-PROFISSIONALIZACAO.md) — requisitos do produto e critérios de qualidade.
- [PLANO-GEMINI.md](PLANO-GEMINI.md) — backlog ordenado (P00–P11) e matriz de validação.
- [PLANO-TS-ASSETS-SOLO.md](PLANO-TS-ASSETS-SOLO.md) — migração TypeScript (TS0–TS3), pipeline de modelos 3D e Arena Solo.
- [AUDITORIA-INTEGRAL.md](AUDITORIA-INTEGRAL.md) — auditoria de referência (`bf5d0b7`) e achados P0/P1.
- [INVENTARIO-AUDITORIA.md](INVENTARIO-AUDITORIA.md) — inventário estrutural da baseline.
- [CHANGELOG.md](CHANGELOG.md) — histórico de versões e entregas verificadas.

## Ativos (3D e Áudio)

- [AUDIO.md](AUDIO.md) — catálogo dos 24 IDs (29 MP3s, 10 faixas `-r2`), metas de onset PCM e medições frio/quente.
- [ARMAS-3D.md](ARMAS-3D.md) — calibração em primeira pessoa e subclips das armas.
- [INVENTARIO-MODELOS-3D.md](INVENTARIO-MODELOS-3D.md) — inventário de proveniência, licenças (CC BY 4.0 / CC BY-NC 4.0) e conversão PBR do `monster.glb`.

## Operação, Testes e Deploy

- [DEPLOY.md](DEPLOY.md) — publicação estática da pasta `dist/` na Cloudflare Pages e Netlify.
- [TESTES.md](TESTES.md) — comandos e suítes automatizadas (`typecheck`, `test:dist`, `test:p01`, `test:ts1`, `test:p03`, `test:p04`).
- [MANUTENCAO.md](MANUTENCAO.md) — rotinas de manutenção, limpeza e recuperação via `old/`.
