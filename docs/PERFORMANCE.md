# CSAR — Desempenho e Otimização Mobile

**Assinatura:** Desenvolvido pela FGDeveloper’s

Os tamanhos abaixo são de disco. Transferência, latência, FPS e memória em dispositivos físicos ainda precisam de medição. Consulte os orçamentos iniciais no [PRD](PRD-PROFISSIONALIZACAO.md).

## 1. Inventário de Peso Real dos Assets

- **Modelos 3D (17 `.glb` ativos):** 46,85 MB, aproximadamente 44,68 MiB. O operador ocupa 3,51 MB. A inicialização também dispara trabalho de miniaturas em segundo plano.
- **Áudios (29 `.mp3`, 44,1 kHz, 96 kbps):** 1,16 MB no lote ativo. Efeitos em mono e duas ambiências em estéreo. Clique, ação negada e impactos tratados. As pausas de recarga e os loops foram preservados. [Medições de áudio](AUDIO.md)
- **Backgrounds (7 `.webp`):** ~517 KB totais (arquivos de retrato excedentes arquivados em `old/backgrounds/`).
- **Código próprio:** 10 JS e 6 CSS contando a entrada `style.css`. O HTML inclui dependências de IA e MQTT no carregamento inicial.

## 2. Otimizações Aplicadas

- **Carregamento sob demanda:** áudio decodificado em `AudioBuffer` sob demanda (`warmCoreSfx` / `warmWeaponSfx`) e modelos GLB reutilizados em cache interno.
- **Gestão de ciclo de vida:** `CSVision.stop()` cancela handles conhecidos e `exitGame()` encerra tracks já presentes. `setMenuCharacterActive(false)` pausa o operador. P03 cobre operações tardias.
- **Qualidade adaptável:** configurações gráficas (qualidade, escala, redução de animações, opacidade e escala do HUD) persistidas em `localStorage`.
- **Animações suaves:** `LoopPingPong` a `timeScale = 0.25` no idle das 14 armas e `timeScale` dinâmico na recarga para sincronia exata com o áudio.

---
*Desenvolvido pela FGDeveloper’s.*
