# Catálogo de Armas 3D e Pipeline de Animações — CSAR

## 1. Os 8 Modelos `.glb` Ativos e Calibrados

Todos os arquivos ativos ficam em `assets/models-3d/` e são configurados em `js/weapons.js` (os antigos `csar-3d-03.glb` e `csar-3d-08.glb` foram arquivados em `old/models-3d/`):

| ID | Nome no Jogo | Categoria | Slot | Preço | Animações |
| --- | --- | --- | --- | --- | --- |
| `csar-3d-01` | USP-S MK-I | Pistola | Secundária | $0 | Subclips 30 FPS (`allanims`) |
| `csar-3d-02` | Deagle MK-II | Pistola | Secundária | $700 | Subclips 30 FPS (`allanimations`) |
| `csar-3d-04` | Vektor Battle Rifle | Rifle | Primária | $3100 | Subclips 30 FPS (`allanims`) |
| `csar-3d-05` | AK-Delta | Rifle | Primária | $2700 | Subclips 30 FPS (`allanims`) |
| `csar-3d-06` | SCAR Echo | Rifle | Primária | $3300 | Subclips 30 FPS (`allanimationsloop`) |
| `csar-3d-07` | M4 Nova *(padrão)* | Rifle | Primária | $2900 | Subclips 30 FPS (`allanims`) |
| `csar-3d-09` | AWP Orion-I | Sniper (Scope) | Primária | $4750 | Subclips 30 FPS (`allanims`) |
| `csar-3d-10` | Intervention Orion-II | Sniper (Scope) | Primária | $5000 | Subclips 30 FPS (`allanims`) |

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
- Na Loja Tática, `renderShopPreview()` renderiza o `.glb` real girando 360° e captura a miniatura PNG para o card; `stopShopPreview()` interrompe o loop ao fechar a loja para consumo zero de GPU durante a partida.

---

Desenvolvido pela [FGDeveloper’s](https://fgdhub.com).
