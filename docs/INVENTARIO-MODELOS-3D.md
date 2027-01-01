# Inventário de modelos 3D novos

Desenvolvido pela FGDeveloper's. Inspeção de `C:\Users\GPCN5\Desktop\models` em comparação com `assets/models/` do CSAR. Os nomes da segunda coluna são propostas de IDs públicos. Os links da primeira coluna vêm dos metadados dos GLBs. Os arquivos de origem carregam autoria de DJMaesen. Veja o [plano de instalação e Solo](PLANO-TS-ASSETS-SOLO.md).

## Resultados do lote

- **20 GLBs, 20 hashes distintos**, 19 itens de primeira pessoa e um NPC. Nenhum hash de arquivo inteiro coincide com os 14 modelos de armas atuais ou com o operador.
- **58.573.144 bytes** no novo lote. Os 14 modelos de armas ativos somam **41.169.388 bytes**. Cada item novo tem entre 1,90 e 4,78 MB, com o monstro no menor extremo.
- **120 texturas incorporadas, 80 conteúdos distintos por hash.** Há 7.534.614 bytes repetidos entre arquivos novos no conteúdo bruto das imagens. Esse valor mede repetição, e a redução de transferência depende do formato, dos caminhos de carregamento e do cache. Na importação pelo Blender, as texturas medidas apareceram em 512×512.
- Todos os GLBs do lote abrem no Blender 5.3. Comparei 7 referências ativas do CSAR na mesma execução. Mede estrutura, timelines e caixas de pose. O aceite visual final deve rodar na câmera Three.js do jogo.
- Os 20 GLBs têm uma timeline cada, sem nomes internos dos estados. Em geral, o último quadro é estimado com a duração e o FPS. A coluna usa o intervalo importado pelo Blender a 30 FPS e não representa limites de ações. O arquivo `lmg_animated2.glb`, por exemplo, tem 15,567 s de duração e importou de 0 a 467, apesar de o sampler mais denso conter 453 chaves.

## Arquivo por arquivo

| Entrada e origem | ID sugerido e classe | MB | Triângulos / primitivas | Duração / frames importados | Hash curto e referência |
|---|---|---:|---:|---|---|
| [`crossbow_animated.glb`](https://sketchfab.com/3d-models/crossbow-animated-0716aa86b0d1433ea9e4689d06b37ae7) | `besta-arc` · Besta | 2,63 | 12.869 / 7 | 5,67 s · 0–170 | `4ee24e01` · `awp-orion1` só para leitura de tela, calibrar dois rigs |
| [`dual_smgs.glb`](https://sketchfab.com/3d-models/dual-smgs-faf517bf83fd4029b4814f28f09881bb) | `dupla-pulso` · SMG dupla | 2,71 | 17.424 / 13 | 4,10 s · 0–123 | `d84ab4e9` · `mp-tactical` para enquadramento, testar dois emissores |
| [`fps_50cal.glb`](https://sketchfab.com/3d-models/fps-50cal-8f9b2ed393f7445995dbb02ff40d462f) | `orion-impacto` · Sniper pesada | 3,07 | 24.632 / 8 | 7,23 s · 0–217 | `bb4813e4` · `awp-orion1`, verificar lente e enquadramento longo |
| [`fps_ak_animated.glb`](https://sketchfab.com/3d-models/fps-ak-animated-b0b1bae40337449189483f6187cf7af7) | `delta-74` · Rifle | 3,13 | 22.089 / 7 | 8,10 s · 0–243 | `4c3ec60e` · `ak-delta`, manter variante em ID novo |
| [`fps_pistol_animated.glb`](https://sketchfab.com/3d-models/fps-pistol-animated-a8cdd6c2e936484aaf67e1786c8320d9) | `pulso-mk2` · Pistola | 2,71 | 18.523 / 10 | 7,80 s · 0–234 | `5183dbb6` · `deagle-mk2`, conferir movimentos das mãos |
| [`fps_smg9_animated.glb`](https://sketchfab.com/3d-models/fps-smg9-animated-e77e2cd81dc048b998fd4652da644eb0) | `pulso-9` · SMG | 3,01 | 22.168 / 10 | 7,37 s · 0–221 | `3b5839d8` · `mp-tactical`, verificar lente e links de animação |
| [`lmg_animated.glb`](https://sketchfab.com/3d-models/lmg-animated-c02dc6663f344008a502148e751c9974) | `saw-vigia` · Pesada | 3,76 | 26.630 / 15 | 14,93 s · 0–448 | `711f293d` · `lmg-saw`, revisar timeline longa |
| [`lmg_animated2.glb`](https://sketchfab.com/3d-models/lmg-animated-50d67a9e586148a49c086fe3127e7abb) | `saw-tambor` · Pesada | 4,78 | 30.383 / 23 | 15,57 s · 0–467 | `56bbaa13` · `lmg-saw`, revisar escala, variantes e as 23 primitivas |
| [`monster.glb`](https://sketchfab.com/3d-models/monster-4cb82518b83e4176a4b131273b6294c5) | `monstro-vigia` · NPC Solo | 1,90 | 5.802 / 1 | 17,33 s · 0–520 | `dfe40133` · `operator` apenas como referência de estrutura, pivô no chão e material PBR |
| [`persuader_animated.glb`](https://sketchfab.com/3d-models/persuader-animated-c915c024e4e44d9fad250242d094d4e2) | `persuader` · Categoria em revisão | 3,67 | 25.842 / 6 | 7,73 s · 0–232 | `c28a1caf` · Confirmar pelo viewport, uso não comercial declarado |
| [`pistol_animated.glb`](https://sketchfab.com/3d-models/pistol-animated-cbe1e14b09094a09b8b59deca84e2922) | `pulso-mk1` · Pistola | 2,35 | 14.257 / 6 | 7,13 s · 0–214 | `4c386fcf` · `usps-mk1`, calibrar pose de idle |
| [`revolver_animated.glb`](https://sketchfab.com/3d-models/revolver-animated-a34b6d0ddc774744bc3567d6afc0878f) | `revolver-vigia` · Revólver | 2,82 | 20.416 / 13 | 10,67 s · 0–320 | `dec71820` · `revolver-44`, proporções iniciais próximas, clipes próprios |
| [`sawnoffs_animated.glb`](https://sketchfab.com/3d-models/sawnoffs-animated-001bec4277414a62bb8ad9b2a1a7abcb) | `cano-curto-dupla` · Shotgun dupla | 2,66 | 17.000 / 17 | 5,00 s · 0–150 | `40e38f0e` · `shotgun-tactical`, dois modelos e timeline própria |
| [`sawnoff_animated.glb`](https://sketchfab.com/3d-models/sawnoff-animated-806f8327bed34fc3b0e3911d01f0566d) | `cano-curto` · Shotgun curta | 2,65 | 18.424 / 9 | 9,00 s · 0–270 | `9708760e` · `shotgun-tactical`, escala própria |
| [`shotgun_animated (1).glb`](https://sketchfab.com/3d-models/shotgun-animated-226237e0f49c4f69a9fc5a78df6a236c) | `escopeta-vigia` · Shotgun | 3,04 | 22.556 / 6 | 6,00 s · 0–180 | `37078bde` · `shotgun-tactical`, distinguir da outra variante |
| [`shotgun_animated.glb`](https://sketchfab.com/3d-models/shotgun-animated-c3d3cf425869463a84d650c15e3af0d2) | `escopeta-patrulha` · Shotgun | 2,75 | 16.725 / 6 | 4,67 s · 0–140 | `b1189684` · `shotgun-tactical`, clipe mais curto |
| [`smg_animated (1).glb`](https://sketchfab.com/3d-models/smg-animated-482f72f27d614e9b8de3ac1ad0cbb96e) | `subcompacta-vigia` · SMG | 2,60 | 15.548 / 7 | 6,17 s · 0–185 | `ff05f751` · `mp-tactical`, variante de maior comprimento |
| [`smg_animated.glb`](https://sketchfab.com/3d-models/smg-animated-d5309f6b1e364ff7a7dd2e266756e722) | `subcompacta-patrulha` · SMG | 2,64 | 14.867 / 6 | 8,47 s · 0–253 | `7a58aff5` · `mp-tactical`, escala inicial por pose |
| [`sniper_animated (1).glb`](https://sketchfab.com/3d-models/sniper-animated-b48999a250b2433da59f705c371a49b2) | `orion-precision` · Sniper | 3,15 | 24.838 / 11 | 6,67 s · 0–200 | `d5fdcbb9` · `intervention-orion2`, verificar lente e fim do ciclo |
| [`sniper_animated.glb`](https://sketchfab.com/3d-models/sniper-animated-d6b5bccd148540f0b722d05998c9af38) | `orion-scout` · Sniper | 2,53 | 14.534 / 7 | 5,27 s · 0–158 | `4d4de31f` · `awp-orion1`, revisar variação vertical na timeline |

A licença declarada é **CC BY 4.0** em 19 arquivos e **CC BY-NC 4.0** em `persuader_animated.glb`. FGDeveloper's assina calibração, integração e código. A distribuição deve explicitar atribuição, fonte, licença e modificações. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)

## Comparação de enquadramento

Caixa agregada do primeiro quadro importado, em unidades do Blender nos eixos X, Y e Z. A seleção de malhas, pose de idle, perspectiva do jogo e posição de pivôs exigem inspeção por item. Essas medidas não são os metros do Solo.

| Família | Nova | Referência ativa |
|---|---|---|
| Revólver | `revolver_animated.glb` · 52,7 × 94,5 × 37,2 | `revolver-44.glb` · 51,6 × 94,6 × 38,5 |
| Pistola | `fps_pistol_animated.glb` · 69,0 × 94,8 × 55,2 | `usps-mk1.glb` · 55,3 × 85,9 × 49,3 |
| SMG | `fps_smg9_animated.glb` · 55,4 × 96,5 × 40,5 | `mp-tactical.glb` · 56,6 × 99,5 × 45,1 |
| Shotgun | `shotgun_animated.glb` · 43,6 × 151,1 × 39,1 | `shotgun-tactical.glb` · 46,1 × 141,0 × 39,9 |
| Sniper | `sniper_animated (1).glb` · 56,4 × 160,0 × 42,9 | `awp-orion1.glb` · 42,3 × 174,5 × 41,2 |
| Pesada | `lmg_animated.glb` · 54,0 × 132,2 × 44,8 | `lmg-saw.glb` · 45,5 × 170,4 × 50,8 |
| Personagem | `monster.glb` · 177,7 × 116,6 × 296,9 | `operator.glb` · 199,9 × 33,6 × 185,4 |

O revólver é um bom piloto de reaproveitamento de enquadramento. Já o sniper comparado é mais largo e mais curto no primeiro quadro. A besta usa dois armatures. `lmg_animated2.glb` e `persuader_animated.glb` retornaram caixas de aproximadamente 1,90 × 2,00 × 2,00 nas três poses amostradas. Revisar o que essas caixas incluem e a unidade da importação antes de aplicar um perfil de outra arma. O monstro tem 5.802 triângulos, uma primitiva, 69 juntas e um material que exige conversão/teste no carregador atual.

Renderizei e conferi seis amostras no Blender. O revólver novo e o ativo têm proporções gerais próximas, com punhos, silhuetas e posição da mão diferentes. A SMG dupla ocupa mais espaço lateral que a referência individual. A besta tem partes móveis distribuídas em dois rigs. Essas diferenças exigem calibração própria na câmera FPS e no HUD. A amostra do monstro confirma a pose de referência, mas a conversão de material precisa de comparação no Three.js.

## Aceite individual

Para cada entrada aprovada, anexar captura do modelo no jogo em desktop e mobile, clipes exportados e seus limites, teste de loop e transição, configuração de escala/rotação/posição e prova de carregamento de cada recurso. Conferir alinhamento do efeito visual e sincronismo de áudio/HUD. Registrar peso e tempo de carga do artefato otimizado e comparar aparência e pose com o original. Adições de categoria, como besta e variantes duplas, precisam passar também pelo filtro da loja e pelo catálogo do build.

O inventário estrutural pode ser regenerado com `rtk node scripts/inventariar-modelos.mts "C:\Users\GPCN5\Desktop\models" assets/models`.

## Status de instalação (lote integrado)

- **19 novas armas virtuais instaladas** em `client/assets/models/weapons/{pistols,smgs,shotguns,rifles,heavy,snipers}/` e registradas em [client/js/weapons.js](file:///c:/Users/GPCN5/Documents/GitHub/CSAR/client/js/weapons.js) com subclips extraídos a 30 FPS (`fire`, `reload`, `idle`, `draw`) e transformações calibradas por família — total de **33 armas** no catálogo (6 pistolas, 6 SMGs incluindo `persuader`, 5 shotguns, 6 rifles, 4 pesadas, 6 snipers).
- **1 NPC (`monstro-vigia.glb`) convertido e instalado** em `assets/models/characters/monstro-vigia.glb` (`1.900.384 bytes`, SHA-256 `60445820...`, `5.802 triângulos`, `69 juntas`, `114 canais / 17,33 s`), com conversão do material `KHR_materials_pbrSpecularGlossiness` para PBR `metallicRoughness` nativo do Three.js r169 (`requiredExtensions: ["EXT_texture_webp"]`), preservando texturas WebP, mapa normal, oclusão e metadados de autoria DJMaesen (CC BY 4.0).
- **Atribuição e licença:** 19 ativos sob **CC BY 4.0** e `persuader.glb` sob **CC BY-NC 4.0** (uso não comercial; revisar política antes de eventual uso comercial). Os originais em `C:\Users\GPCN5\Desktop\models` permanecem intocados.

