# Pasta `old/` — Arquivo de Itens Obsoletos

Esta pasta preserva arquivos antigos, experimentos desativados, versões anteriores de assets ou código legado que deixaram de ser usados em produção.

## Regra de Uso
- **Não excluir definitivamente** arquivos substituídos que possam ter valor de referência futura: movê-los para `old/` mantendo a organização.
- Nenhum arquivo dentro de `old/` deve ser importado ou referenciado pelo jogo em produção (`index.html`, `js/`, `css/`).
- `audio/originais-antes-do-tratamento/` preserva as dez versões de origem dos efeitos editados. [Medições e recuperação](../docs/AUDIO.md)

---

Desenvolvido pela [FGDeveloper’s](https://fgdhub.com).

## Reorganização em `client/` e `config/`
- `old/version-raiz-obsoleto.json`: antigo `version.json` estático da raiz. Motivo: a versão agora é gerada exclusivamente em `dist/version.json` por `npm run build` (`scripts/gerar-versao.mjs`), evitando sujar a raiz e os fontes. Restauração: copiar de volta para a raiz se necessário em ferramentas legadas.
- `old/bats/INSTALAR.bat` e `old/bats/VALIDAR.bat`: unificados em `INICIAR.bat` na raiz (fluxo único: instalar dependências -> validar TypeScript/build/segurança -> abrir Iniciador FGD v4). Restauração: copiar de volta para a raiz se desejado.
