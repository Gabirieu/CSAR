# Tratamento e validação do áudio

Desenvolvido pela FGDeveloper's. Foram decodificados os 29 MP3 ativos do CSAR. Cortei a espera inicial em quatro efeitos e reduzi o ganho em seis recargas com picos PCM acima de 0 dBFS. O lote ativo ocupa 1.163.012 bytes. Os originais tratados estão em [old/audio](../old/audio/originais-antes-do-tratamento). Os arquivos novos têm o sufixo `-r2` e constam no [manifesto](../assets/audio/manifest.json) e no [catálogo de execução](../js/audio.js). A URL mudou para que o cache imutável não devolva a edição antiga.

## Como foi medido

Decodificação em ponto flutuante com FFmpeg, à frequência e ao número de canais de cada arquivo. O início é a primeira janela de aproximadamente 1 ms com RMS acima de −50 dBFS, confirmada pela janela seguinte ou por um transiente isolado mais forte. A tabela mede presença de sinal no arquivo, sem rede, buffer, alto-falante ou Bluetooth. Em faixas de mais de uma ação, a pausa interna faz parte do ritmo. O primeiro sinal de `target-hit-1` acima de −50 dBFS só surgia depois de 282 ms, apesar de um resíduo mais fraco no começo.

Os cortes incluíram uma rampa de entrada de 1,5 ms. A codificação preserva MP3 a 44,1 kHz, 96 kbps e mono nos arquivos tratados. As duas ambiências originais são estéreo e ficaram byte a byte iguais. As seis recargas mantiveram a duração decodificada e seus intervalos, pois o motor calcula a taxa de reprodução usando essa duração.

## Medições por arquivo

| Arquivo ativo | Primeiro sinal em ms | Duração em ms | Pico em dBFS | Tratamento |
|---|---:|---:|---:|---|
| `ui-click-r2.mp3` | 369 → 1 | 606,5 → 229,5 | -2,2 → -2,8 | Corte de 377 ms |
| `ui-select.mp3` | 0 → 0 | 486,5 → 486,5 | -9,9 → -9,9 | Preservado |
| `gear-equip.mp3` | 0 → 0 | 606,5 → 606,5 | -10,9 → -10,9 | Preservado |
| `shop-buy.mp3` | 0 → 0 | 606,5 → 606,5 | -4,9 → -4,9 | Preservado |
| `shop-deny-r2.mp3` | 365 → 8 | 606,5 → 249,5 | -5,0 → -5,0 | Corte de 357 ms |
| `target-hit-1-r2.mp3` | 282 → 9 | 606,5 → 331,5 | -8,9 → -8,7 | Corte de 275 ms |
| `target-hit-2-r2.mp3` | 324 → 9 | 606,5 → 290,5 | -14,4 → -13,7 | Corte de 316 ms |
| `round-start-1.mp3` | 0 → 0 | 606,5 → 606,5 | -3,7 → -3,7 | Preservado |
| `round-start-2.mp3` | 0 → 0 | 2.000,0 → 2.000,0 | -1,6 → -1,6 | Preservado |
| `victory-1.mp3` | 0 → 0 | 2.880,0 → 2.880,0 | -6,1 → -6,1 | Preservado |
| `victory-2.mp3` | 1 → 1 | 2.880,0 → 2.880,0 | -9,4 → -9,4 | Preservado |
| `defeat-1.mp3` | 0 → 0 | 2.000,0 → 2.000,0 | -11,8 → -11,8 | Preservado |
| `defeat-2.mp3` | 8 → 8 | 2.000,0 → 2.000,0 | -16,0 → -16,0 | Preservado |
| `menu-ambience-1.mp3` | 0 → 0 | 30.000,0 → 30.000,0 | -16,6 → -16,6 | Loop preservado |
| `menu-ambience-2.mp3` | 0 → 0 | 30.000,0 → 30.000,0 | -21,2 → -21,2 | Loop preservado |
| `pistol_shot.mp3` | 0 → 0 | 518,0 → 518,0 | -2,8 → -2,8 | Preservado |
| `pistol_reload-r2.mp3` | 0 → 0 | 1.663,3 → 1.663,3 | 3,0 → -3,0 | Atenuação de -5,0 dB |
| `revolver_shot.mp3` | 0 → 0 | 1.330,8 → 1.330,8 | -3,5 → -3,5 | Preservado |
| `revolver_reload.mp3` | 64 → 64 | 2.024,4 → 2.024,4 | -0,8 → -0,8 | Preservado |
| `smg_shot.mp3` | 0 → 0 | 578,5 → 578,5 | -1,0 → -1,0 | Preservado |
| `smg_reload-r2.mp3` | 0 → 0 | 1.623,6 → 1.623,6 | 2,2 → -2,9 | Atenuação de -4,3 dB |
| `shotgun_shot.mp3` | 0 → 0 | 935,6 → 935,6 | -1,7 → -1,7 | Preservado |
| `shotgun_reload-r2.mp3` | 0 → 0 | 1.953,0 → 1.953,0 | 2,4 → -3,1 | Atenuação de -4,4 dB |
| `rifle_shot.mp3` | 0 → 0 | 544,5 → 544,5 | -3,4 → -3,4 | Preservado |
| `rifle_reload-r2.mp3` | 0 → 0 | 1.900,1 → 1.900,1 | 1,9 → -2,5 | Atenuação de -3,9 dB |
| `sniper_shot.mp3` | 0 → 0 | 1.391,0 → 1.391,0 | -1,1 → -1,1 | Ataque já imediato |
| `sniper_reload-r2.mp3` | 0 → 0 | 2.270,1 → 2.270,1 | 2,8 → -2,0 | Atenuação de -4,9 dB |
| `heavy_shot.mp3` | 0 → 0 | 534,1 → 534,1 | -1,8 → -1,8 | Preservado |
| `heavy_reload-r2.mp3` | 0 → 0 | 2.495,0 → 2.495,0 | 2,6 → -2,9 | Atenuação de -4,6 dB |

## L96 e integração

A L96 usa `sniper_shot.mp3`. O tiro começa em 0 ms pelo critério de medição e o ataque mais forte já está no começo. O impacto é um segundo efeito, disparado quando o jogo registra acerto. A espera de 282–324 ms estava nesses arquivos de impacto. Mantive o tiro da L96 original e removi a espera dos dois impactos. A recarga da sniper caiu de +2,81 para −2,00 dBFS de pico PCM com os mesmos 2.270 ms de duração.

O build limpo em pasta temporária, a validação estrita de `dist/` e os cenários de regressão P01 passaram. No Edge em 1440×900 e 812×375, conferi clique do menu, compra/equipar a L96, disparo, recarga, efeitos de impacto e ação negada. O navegador decodificou o clique com início de 1 ms, a ação negada com 8 ms, os impactos com 7 e 9 ms e o tiro da L96 com 0 ms. Nenhuma exceção JS no recorte. CDN e câmera foram bloqueados no teste. A latência até o alto-falante em dispositivos físicos segue pendente.

## Manutenção

Para comparar e restaurar uma edição, use a mesma hierarquia relativa dentro de `old/audio/originais-antes-do-tratamento/`. Atualize juntos manifesto e catálogo de execução. Preserve ataques, pausas de recarga e emendas de loop. Valide o início em PCM e a reprodução em jogo com cache frio e quente. O objetivo inicial para cliques e impactos usados na jogabilidade é até 15 ms de início no arquivo pelo critério acima.

## Verificação registrada em `dist/` (PCM + cache frio e quente)

Auditoria executada sobre o artefato público `dist/` servido localmente (`scripts/dev.mjs --dist`) em Chrome Headless — Desktop (`1440x900`) e Mobile (`812x375`, `dpr: 2`), separando início do sinal no arquivo (PCM 44,1 kHz mono, janela 1 ms, limiar -50 dBFS) de espera de rede (`fetch`) e decodificação (`decodeAudioData`):

| Evento / ID | Arquivo ativo | Início PCM | Cache frio (`fetch` + `decode`) | Cache quente (disparo em `bufferCache`) | Observação |
| --- | --- | ---: | --- | --- | --- |
| Primeiro clique (`ui-click`) | `assets/audio/interface/ui-click-r2.mp3` | `1 ms` | Desktop: `26.5 + 6.2 ms` (`32.7 ms`)<br>Mobile: `46.6 + 6.5 ms` (`53.1 ms`) | Desktop: `0.1 ms`<br>Mobile: `0.7 ms` | Meta `<= 15 ms` em PCM atendida; `warmCoreSfx()` pré-carrega após o 1º gesto. |
| Primeiro tiro L96 (`shot-sniper`) | `assets/audio/weapons/snipers/sniper_shot.mp3` | `0 ms` | Fallback sintético imediato (`7.4 ms` desk / `10.1 ms` mob) + MP3 pronto em `29.2 ms` desk (`23.6 + 5.4 ms`) / `41.3 ms` mob (`33.0 + 7.7 ms`) | Desktop: `0.1 ms`<br>Mobile: `0.2 ms` | A pré-carga (`warmWeaponSfx('sniper')`) inicia ao equipar a L96, mas o primeiro tiro ainda pode usar o fallback sintetizado caso o MP3 ainda esteja carregando ou decodificando. |
| Recarga L96 (`reload-sniper`) | `assets/audio/weapons/snipers/sniper_reload-r2.mp3` | `0 ms` | Desktop: `6.1 + 8.1 ms` (`14.2 ms`)<br>Mobile: `17.5 + 10.1 ms` (`27.6 ms`) | Desktop: `0.5 ms`<br>Mobile: `0.6 ms` | `2270 ms` a `playbackRate 0.987` = `2300 ms` exatos (sincronizado com `w.reloadMs` e `CSWeapon3D.triggerReload`). |
| Impactos (`target-hit`) e negação (`shop-deny`) | `target-hit-1-r2.mp3`, `target-hit-2-r2.mp3`, `shop-deny-r2.mp3` | `7 ms`, `9 ms`, `8 ms` | Pré-aquecidos em `warmCoreSfx()` | Em `bufferCache` | Todos dentro da meta `<= 15 ms`. |
| Ambiências (`menu-ambience`) | `menu-ambience-1.mp3`, `menu-ambience-2.mp3` | `0 ms` | Sob demanda no menu | Loop `30000 ms` preservado | Emendas de loop intactas. |

Paridade garantida por `scripts/validar.mjs`: os 24 IDs e 29 arquivos de `assets/audio/manifest.json` (incluindo as 10 faixas `-r2`) são verificados contra `js/audio.js` e `dist/`, com `old/audio/` bloqueado fora de `dist/`.

