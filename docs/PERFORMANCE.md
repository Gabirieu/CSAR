# CSAR — Desempenho e Otimização Mobile

**Assinatura:** Desenvolvido pela FGDeveloper’s

## 1. Inventário de Peso Real dos Assets

- **Modelos 3D (17 `.glb`):** ~44,7 MB totais no repositório — **carregados sob demanda** (`js/weapon3d.js` carrega apenas o operador no menu e a arma equipada + pré-carregamento seletivo em segundo plano).
- **Áudios (29 `.mp3`, 44.1 kHz mono 96 kbps):** ~1,19 MB totais (15 UI/mapa + 14 armas; redução de 94,6% nos áudios de armas frente aos 4,9 MB WAV originais, com corte de 482–746 ms de silêncio inicial nos tiros).
- **Backgrounds (7 `.webp`):** ~517 KB totais (arquivos de retrato excedentes arquivados em `old/backgrounds/`).
- **Código próprio (10 JS + 5 CSS):** leve, sem frameworks pesados e sem bundle monolítico.

## 2. Otimizações Aplicadas

- **Carregamento sob demanda:** áudio decodificado em `AudioBuffer` sob demanda (`warmCoreSfx` / `warmWeaponSfx`) e modelos GLB reutilizados em cache interno.
- **Gestão de ciclo de vida:** `CSVision.stop()` interrompe tracks da câmera e o loop de detecção ao sair da partida; `setMenuCharacterActive(false)` pausa a renderização do operador 3D durante o jogo e em modo convite.
- **Qualidade adaptável:** configurações gráficas (qualidade, escala, redução de animações, opacidade e escala do HUD) persistidas em `localStorage`.
- **Animações suaves:** `LoopPingPong` a `timeScale = 0.25` no idle das 14 armas e `timeScale` dinâmico na recarga para sincronia exata com o áudio.

---
*Desenvolvido pela FGDeveloper’s.*
