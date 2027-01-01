# CSAR — Desempenho e Otimização Mobile

**Assinatura:** Desenvolvido pela FGDeveloper’s

Os tamanhos abaixo são de disco. Transferência, latência, FPS e memória em dispositivos físicos ainda precisam de medição. Consulte os orçamentos iniciais no [PRD](PRD-PROFISSIONALIZACAO.md).

## 1. Inventário de Peso Real dos Assets

- **Modelos 3D (17 `.glb` ativos):** 46,85 MB, aproximadamente 44,68 MiB. O operador ocupa 3,51 MB. A inicialização também dispara trabalho de miniaturas em segundo plano.
- **Áudios (29 `.mp3`, 44.1 kHz mono 96 kbps):** ~1,19 MB totais (15 UI/mapa + 14 armas; redução de 94,6% nos áudios de armas frente aos 4,9 MB WAV originais, com corte de 482–746 ms de silêncio inicial nos tiros).
- **Backgrounds (7 `.webp`):** ~517 KB totais (arquivos de retrato excedentes arquivados em `old/backgrounds/`).
- **Código próprio:** 10 JS e 6 CSS contando a entrada `style.css`. O HTML inclui dependências de IA e MQTT no carregamento inicial.

## 2. Otimizações Aplicadas

- **Carregamento sob demanda:** áudio decodificado em `AudioBuffer` sob demanda (`warmCoreSfx` / `warmWeaponSfx`) e modelos GLB reutilizados em cache interno.
- **Gestão de ciclo de vida:** `CSVision.stop()` cancela handles conhecidos e `exitGame()` encerra tracks já presentes. `setMenuCharacterActive(false)` pausa o operador. P03 cobre operações tardias.
- **Qualidade adaptável:** configurações gráficas (qualidade, escala, redução de animações, opacidade e escala do HUD) persistidas em `localStorage`.
- **Animações suaves:** `LoopPingPong` a `timeScale = 0.25` no idle das 14 armas e `timeScale` dinâmico na recarga para sincronia exata com o áudio.

---
*Desenvolvido pela FGDeveloper’s.*
