# CSAR — Guia de Publicação (Cloudflare Pages e Netlify)

**Produção:** https://csar.fgdhub.com  
**Repositório:** https://github.com/Gabirieu/CSAR (`main`)  
**Assinatura:** Desenvolvido pela FGDeveloper’s

## 1. Artefato de Distribuição (`dist/`)

O comando `npm run build` (`node scripts/gerar-versao.mjs`) empacota a pasta `dist/` a partir de uma **lista explícita de arquivos públicos (allowlist)** e gera `dist/version.json`, `<meta name="fgd-versao">`, `?v=<hash>` em HTML/CSS e `CACHE_NAME` em `dist/sw.js` **sem alterar nenhum arquivo fonte**.

Artefatos internos (`old/`, `docs/`, `graphify-out/`, `scripts/`, `*.bat`, `package.json`, `netlify.toml`, `.git/`, `.fgd/`, `.github/`) ficam **fora** de `dist/`.

Para validar localmente o mesmo artefato da publicação:

```bash
npm run build
npm test
node scripts/dev.mjs --dist
```

## 2. Cloudflare Pages (Principal)

No painel do projeto em **Settings → Builds & deployments**:
- **Production branch:** `main`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node.js version:** `22` (ou superior >= 22.18)

## 3. Netlify (Compatibilidade)

Já configurado em `netlify.toml` com `command = "npm run build"`, `publish = "dist"`, CSP equivalente ao `_headers`, `CORP: same-origin` e `HSTS`.

## 4. Política de Cache em Produção

- `/version.json` e `/sw.js`: `no-store, no-cache, must-revalidate` (detecção imediata de novas versões).
- `/index.html`, `/js/*`, `/css/*`: `no-cache, must-revalidate` + query `?v=<hash>`.
- `/assets/*` (`.glb`, `.mp3`, `.webp`, `.png`, `.jpg`, `.ico`): `public, max-age=604800, immutable` + `Cross-Origin-Resource-Policy: same-origin`.

## 5. Validações Dependentes de Prévia Autorizada

A verificação de headers HTTP efetivos (CSP, CORP, HSTS, `Cache-Control`), `404.html` para caminhos ausentes e atualização de PWA em rede externa depende de uma prévia autorizada no Cloudflare Pages após atualizar o **Build output directory** para `dist`.

## 6. Recuperação / Rollback

Em caso de regressão em produção, acione **Rollback to this deployment** no painel do Cloudflare Pages; o `dist/version.json` da revisão anterior aciona a atualização nos clientes abertos.

---
*Desenvolvido pela FGDeveloper’s.*
