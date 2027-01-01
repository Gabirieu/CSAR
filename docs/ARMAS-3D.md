# Catálogo de Armas 3D e Pipeline de Animações — CSAR

O catálogo atual tem 14 modelos de armas virtuais em `assets/models/weapons/`, configurados em [js/weapons.js](../js/weapons.js). O [inventário](INVENTARIO-AUDITORIA.md#ativos-61) lista também o operador do menu e os dois suprimentos.

O [inventário do novo lote](INVENTARIO-MODELOS-3D.md) e o [pipeline TypeScript, ativos e Solo](PLANO-TS-ASSETS-SOLO.md) detalham a calibração planejada e a verificação exigida para ampliar o catálogo.

## 1. Catálogo v1 de referência

Os IDs e caminhos desta tabela são históricos. Há dois GLBs legados em `old/models-3d/` e um registro em `old/catalog-v1.json`.

| ID | Nome no Jogo | Categoria | Slot | Preço | Animações |
| --- | --- | --- | --- | --- | --- |
| `csar-3d-01` | USP-S MK-I | Pistola | Secundária | $0 | Subclips 30 FPS (`allanims`) |
| `csar-3d-02` | Deagle MK-II | Pistola | Secundária | $700 | Subclips 30 FPS (`allanimations`) |
| `csar-3d-04` | Para FAL | Rifle | Primária | $3100 | Subclips 30 FPS (`allanims`) |
| `csar-3d-05` | G41w | Rifle | Primária | $2700 | Subclips 30 FPS (`allanims`) |
| `csar-3d-06` | Vepr | Rifle | Primária | $3300 | Subclips 30 FPS (`allanimationsloop`) |
| `csar-3d-07` | Monitor *(padrão)* | Rifle | Primária | $2900 | Subclips 30 FPS (`allanims`) |
| `csar-3d-09` | L96 | Sniper (Scope) | Primária | $4750 | Subclips 30 FPS (`allanims`) |
| `csar-3d-10` | Enfield 303 | Sniper (Scope) | Primária | $5000 | Subclips 30 FPS (`allanims`) |

---

## 2. Os 5 Estados Padronizados de Animação

O motor `js/weapon3d.js` restringe todas as armas exclusivamente a **5 estados**:

1. **`draw`** — Saque da arma ao equipar.
2. **`idle`** — Pose de repouso em loop contínuo.
3. **`fire`** — Disparo com recuo, Muzzle Flash 3D, Tracer 3D e Camera Shake proporcional.
4. **`reload`** — Recarga sincronizada com a barra de progresso do HUD.
5. **`holster`** — Guardar a arma antes de trocar para o próximo modelo (clipe nativo `Hide` na Shotgun; `draw` em reverso nas demais).

Clipes extras contidos nos `.glb` (como `PostFire`, `PriorToReload`, `ReloadLastOne`, walk ou inspect) são ignorados para manter transições limpas via `crossFadeTo(0.12)`.

---

## 3. Saneamento e Preview 360° na Loja

- `_sanitizeModel()` oculta malhas auxiliares de rig (`Plane.*`, `Circle.*`) presentes em `csar-3d-03.glb`.
- `_computeVisibleBox()` aplica a pose `idle` e atualiza os ossos (`skeleton.update()`) antes de calcular o enquadramento, garantindo escala correta para `SkinnedMesh` como `csar-3d-08.glb`.
- A loja carrega GLBs para miniaturas e prévia. `stopShopPreview()` interrompe o loop da prévia. Liberação de recursos, tamanho de cache e custo de GPU ainda exigem o perfil de P08.

---

Desenvolvido pela [FGDeveloper’s](https://fgdhub.com).
