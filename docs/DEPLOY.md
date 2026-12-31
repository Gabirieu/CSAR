# Guia de Execução Local e Publicação — CSAR

## 1. Execução Local (Windows)

**Nunca abra `index.html` diretamente via `file://`**, pois o navegador bloqueia ES Modules (`js/weapon3d.js`) e o carregamento dos `.glb` por política de CORS.

Execute:
```bat
INICIAR.bat
```
- O script detecta automaticamente Python 3 ou Node.js, inicia o servidor HTTP em `http://127.0.0.1:4173` e abre o navegador.

---

## 2. Publicação no Cloudflare Pages (`csar.fgdhub.com`)

O projeto é 100% estático e não requer etapa de build nem backend:

- **Framework preset:** `None`
- **Build command:** *(vazio)*
- **Build output directory:** `.` (raiz do repositório)
- **Domínio personalizado:** `csar.fgdhub.com`

Arquivos aplicados automaticamente pelo Cloudflare Pages:
- **`_headers`:** CSP liberando Three.js, TensorFlow.js, COCO-SSD e brokers MQTT WSS; `Permissions-Policy: camera=(self), fullscreen=(self)`; cache imutável de 7 dias para `/assets/models-3d/*`.
- **`_redirects`:** fallback estático.
- **Open Graph:** `assets/og/og-image.jpg` (1200×630) configurado em `index.html` para `https://csar.fgdhub.com/assets/og/og-image.jpg`.

---

## 3. Compatibilidade com Netlify

O arquivo `netlify.toml` na raiz já define `publish = "."` e os cabeçalhos de segurança e cache equivalentes.

---

Desenvolvido pela [FGDeveloper’s](https://fgdhub.com).
