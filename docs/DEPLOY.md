# CSAR — Guia de Publicação (Cloudflare Pages e Netlify)

**Produção:** https://csar.fgdhub.com  
**Repositório:** https://github.com/Gabirieu/CSAR (`main`)  
**Assinatura:** Desenvolvido pela FGDeveloper’s

## 1. Cloudflare Pages (Principal)

No painel do projeto em **Settings → Builds & deployments**:
- **Production branch:** `main`
- **Build command:** `npm run build`
- **Build output directory:** `.`
- **Node.js version:** `22` (ou padrão >= 22.18)

O comando `npm run build` executa `scripts/gerar-versao.mjs`, que:
1. Lê `CF_PAGES_COMMIT_SHA` (hash do commit), contagem de commits e data/hora em `America/Sao_Paulo`.
2. Gera `version.json` com hashes SHA-256 dos módulos principais.
3. Atualiza `<meta name="fgd-versao">`, os `?v=<hash>` no `index.html` e `CACHE_NAME` no `sw.js`.

## 2. Netlify (Compatibilidade)

Já configurado em `netlify.toml` (`command = "npm run build"`, `publish = "."`) com todos os headers de segurança e cache equivalentes ao `_headers`.

## 3. Política de Cache em Produção

- `/version.json` e `/sw.js`: `no-store, no-cache, must-revalidate` (detecção imediata de novas versões).
- `/index.html`, `/js/*`, `/css/*`: `no-cache, must-revalidate` + query `?v=<hash>`.
- `/assets/*` (`.glb`, `.mp3`, `.webp`, `.png`): `public, max-age=604800, immutable` + `Cross-Origin-Resource-Policy: same-origin`.

## 4. Recuperação / Rollback

Em caso de regressão em produção, basta acionar **Rollback to this deployment** no painel do Cloudflare Pages (instantâneo); o `version.json` do deploy anterior dispara automaticamente a pílula de atualização nos clientes abertos.

---
*Desenvolvido pela FGDeveloper’s.*
