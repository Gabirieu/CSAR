# Plano de execução do Gemini

O [plano de TypeScript, modelos e Solo](PLANO-TS-ASSETS-SOLO.md) acrescenta a migração integral do código próprio para TS, o inventário do lote novo e a sequência de trabalho de P03 e P08. Com P01 verificado localmente, preserve suas regressões em cada mudança de build.

Desenvolvido pela FGDeveloper's. Aplicar ao repositório CSAR usando a [auditoria](AUDITORIA-INTEGRAL.md), o [inventário](INVENTARIO-AUDITORIA.md) e o [PRD](PRD-PROFISSIONALIZACAO.md). O escopo imediato é verificável no próprio projeto. Alterações de arquitetura, conta e publicação seguem as decisões do dono.

## Instrução inicial

> Trabalhe exclusivamente no CSAR. Consulte o Graphify antes de abrir código e atualize o mapa após cada grupo de mudanças. Use RTK em terminal e carregue as skills da etapa. Preserve alterações locais e não faça commit, push, túnel público, deploy ou instalação de skill sem autorização. Execute um pacote por vez na ordem de dependência. Reproduza a falha com fixture local, faça a menor mudança completa, rode o teste original e a regressão. Encaminhe apenas material confirmado para `old/`, com referência, motivo e recuperação. Entregue situação do pacote, arquivos, testes, pendências e skills antes de passar ao seguinte.

## Arquitetura proposta para revisão

```mermaid
flowchart LR
  UI["Menu, sala e HUD"] --> Sessao["Sessão do cliente"]
  Sessao --> Solo["Regras Solo e cena virtual"]
  Sessao --> Transp["Adaptador de transporte"]
  Transp --> Entrada["Admissão e diretório"]
  Transp --> Sala["Autoridade de uma sala"]
  Entrada --> Sala
  Sala --> Estado["Estado da sala e da rodada"]
  Recursos["Áudio, renderização e câmera local"] --> UI
  Recursos --> Solo
```

- **Stack existente**. HTML, CSS, JS nativo e PWA. Three.js 0.169.0 e GLTFLoader para renderização. Web Audio API e MP3 para som. TF.js 4.20.0, pose-detection 2.1.3 e COCO-SSD 2.2.3 no fluxo legado de visão. MQTT 5.10.1 para transporte atual. Node.js ≥22.18 para automação. Cloudflare Pages primário, Netlify configurado, GitHub Actions para CI.
- **Client**. Separar bootstrap e shell, sessão, domínio Solo, UI de menu/lobby/HUD/loja e adaptadores de mídia. Manter CSS nativo e assets do projeto. Adotar ES Modules por fronteira e migrar `window.CS*` dos pontos de entrada com contrato de transição. Avaliar `client/` ao organizar a árvore, preservando atalhos, caminhos públicos e build que o projeto usa.
- **Regras compartilhadas**. Contrato versionado, validação por tipo, erros tipados, estados puros e relógio injetável. O domínio aplica regras sem navegador, armazenamento ou rede. Extensões passam por evidência de uso.
- **Autoridade multiplayer**. Uma instância responsável pelo estado mutável de cada sala. Um Worker com WebSocket e um Durable Object por sala é candidato coerente com o Pages existente. Experimentar em ambiente local e avaliar custo por sala, armazenamento, latência e reidratação antes da aprovação. Outra opção é broker operado com ACL e serviço de sala autoritativo. MQTT público continua identificado como legado; um segundo broker não garante continuidade de sala. [WebSockets e hibernação em Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- **Persistência**. Guardar apenas revisão, fase, parâmetros e membros necessários à retomada. Capturas e sinais de câmera ficam no dispositivo. D1 ou R2 entram apenas se surgir requisito aprovado que a persistência de sala e o armazenamento atual não atendam. Confirmar ferramenta e configuração Cloudflare do projeto ao implementar a opção escolhida.

## Contrato a decidir em P04

| Área | Proposta para a especificação |
|---|---|
| Admissão | Criar e entrar por operações idempotentes. Validar capacidade, regras de visibilidade e fase na mesma fronteira que registra o membro. Confirmar identidade de sessão antes de inscrever em dados privados. Status com códigos que a UI localiza. |
| Estado | Fases `lobby`, `countdown`, `playing`, `results`, `closed`. Membro com ID estável, time, papel, prontidão e presença independentes. Separar o estado da tentativa de conexão do estado da sala. |
| Comandos e eventos | Entrada em formato versionado com `requestId`. ID da sala, do membro e permissão verificados no contexto de sessão. Saída com `roomRevision`, `roundId` e snapshot ou evento, conforme a operação. Aceite e rejeição correlacionados. Restringir tamanho e taxa antes de acionar domínio. |
| Conciliação | Revisões crescentes por sala, idempotência por sessão e solicitação, duração limitada da janela de deduplicação. Falta de revisão ou geração incompatível pede snapshot. Cliente descarta revisão antiga, limpa intenções pendentes quando a rodada muda e evita repetir compra ou placar. |
| Tempo e latência | Prazo autoritativo de fase. RTT por ping/resposta correlacionados usando relógio monotônico local, com mediana móvel e indicação de variação. Não usar relógios de clientes para ordenar eventos. Snapshot ao voltar de aba suspensa, reconexão com espera progressiva e jitter. |
| Liderança e presença | Um líder por revisão, seleção determinística por ordem de entrada e ID em empate. Definir prazo de tolerância, renovação de presença e política de encerramento por vazio. Recuperação de papel somente se ainda válido. |
| Privacidade e controle | Dados por evento reduzidos ao mínimo, logs sem senhas, convites ou identificadores sensíveis e diretório sem membros de sala protegida. Transportes e bibliotecas estabelecidos, configuração de acesso por ambiente. Rejeitar versão incompatível com mensagem recuperável. |
| Resiliência | Priorizar fase, confirmação e snapshot sobre efeitos efêmeros. Limitar fila de saída e dividir telemetria de estado de jogo. Retomar do estado persistido após reinício, sem consolidar situação puramente visual. |

## Backlog ordenado

| Pacote | Dependência | Entrega e critérios de saída |
|---|---|---|
| P00 · Congelar a baseline | Nenhuma | Fixar SHA e registrar trabalho local. Confirmar Node e CI. Capturar HTML/DOM dos fluxos atuais, peso e perfil de dispositivo. Adicionar fixtures determinísticas de relógio, mídia e transporte quando cobrirem regressões. Criar suíte mínima sem brokers públicos. |
| P01 · Empacotar a distribuição | P00 | A04/A12. Gerar `dist/` a partir de lista explícita de entrada e dependências. Incluir assets, manifest, headers e 404 só quando necessários. Validar ausência de `old/`, `docs/`, grafo, scripts, BAT, logs e configs internas. Um build não deve alterar as fontes. Local e CI validam o mesmo artefato. Prévia externa para HTTP real depende de autorização. |
| P02 · Atualização e cache | P01 | A11. Unificar origem da versão, detectar referências ausentes e impedir fallback HTML em JS/GLB. Cachear apenas o conjunto offline acordado. Coordenar abas, ativar atualização ao sair, guardar evidência de upgrade interrompido e rollback. |
| P03 · Sessão, cancelamento e regra Solo | P00 | A08/A13. Extrair ciclo de sessão e limite de recursos. Separar regras puras, cronômetro, entrada do usuário, HUD e adaptadores. Corrigir tempo pendente e limpeza de câmera, áudio e loops. Usar alvos virtuais em testes. Validar reinício, troca de tela e corrida de promises. |
| P04 · Definir e homologar autoridade | P00 | A01/A02/A03/A05/A07. Registrar decisão técnica no repo, avaliar canal autoritativo e contrato do PRD incluindo compatibilidade com convites. Protótipo local, fakes para testes e capacidade de 16 clientes. Fechar sem definir stack externa como aprovada por padrão. |
| P05 · Admissão, diretório e lobby confiável | P04 e P03 | A01/A03/A06/A14. Implementar criar/entrar/retomar/sair, senha, timeout, capacidade, lease, troca e prontidão, liderança e diretório público mínimo. Testar simultaneidade, expiração, 1×1, 8×8 e convite sem presença fantasma. Tela mostra status da autoridade. |
| P06 · Partida em tempo real | P05 | A02/A05/A07. Fase, compra de itens virtuais, rodada, resultado, tempo, RTT e recuperação. Testar dois navegadores, 2/8/16 clientes, duplicação, atraso, reversão de ordem, suspensão da aba e substituição de papel. Reconciliar visual local sem duplicar estado confirmado. |
| P07 · Experiência desktop e móvel | P01, P03 e contrato P05 | A06/A10/A17. Componentes de sala e modal acessíveis, menos blocos CSS duplicados, HUD sem obstrução, rótulos e ícones de uma família, configuração e movimento reduzido. Conferir desktop, paisagem/retrato, toque, teclado, viewport curto, leitor de tela e safe area. Passar pela loja, resultados, pausa, PWA e privacidade. |
| P08 · Mídia, GPU, áudio e AR | P03 e P07 | A08/A09/A16/A17. Carregar dependências por ação, adiar GLBs, limitar cache VRAM/áudio, validar tamanhos e disposal, unificar catálogo de áudio. Perfis por medição com histerese e fallback 2D. AR de marcadores ou objetos locais com fallback virtual, sem controle de resultado. Medir em Android e iOS físicos. |
| P09 · Orquestração, segurança e observabilidade | P01 e P06 | A04/A12/A14/A15. Políticas equivalentes onde o produto suporta os dois hosts. CSP testada, dependências verificadas, filtros de logs, métricas de erro de admissão, revisão ausente, RTT e reconexão. Validar PID, portas, cancelamento, rotação de log e health. Ambiente local e prévia com identidades, dados e origem distintos. |
| P10 · Faxina e navegação da documentação | P01–P09 conforme componente | Rastrear referências HTML, JS, CSS, manifest, SW, CLI, CI, deploy, docs e caminhos dinâmicos. Após substituir e testar, mover arquivos comprovados para `old/`. Registrar crédito FGDeveloper's nos arquivos autorais e atualizar docs em cada pacote. |
| P11 · Homologação e entrega | P01–P10 | Rodar matriz, capturar evidência, registrar risco aceito e plano de rollback. Publicar ou acionar mudanças em conta somente mediante autorização. Verificar pós-deploy apenas após autorização e registrar resultados de campo. |

## Regras de implementação e faxina

1. Extrair por responsabilidade, reduzindo cruzamentos. Começar por regras puras e ciclo de vida. Só depois mover paths, transformando imports, validador, CSS, SW e docs no mesmo pacote.
2. Manter inventário de origem, destino, motivo, referências verificadas, teste antes/depois e ação de restauração por item arquivado. Usar fixtures também para catálogos dinâmicos e convenções, como favicon e manifest. Artefato gerado tem dono, entrada e comando de regeneração.
3. Colocar crédito “Desenvolvido pela FGDeveloper's” e comentário curto de propósito, responsabilidades e invariantes em arquivos autorais comentáveis. Formatos sem comentários, mídias e terceiros recebem a ficha correspondente no inventário ou manifesto. Conservar licenças e proveniência de assets. Documentar decisões e contratos onde ajudam manutenção, evitando comentários que repetem sintaxe.
4. Atualizar arquitetura, performance, segurança, deploy e testes à medida que o estado real mudar. Usar changelog para histórico, ADR para decisão aprovada e documentação de cada pacote para evidência.
5. Preservar trabalho local. Commit é autorização separada. Atualizar Graphify após cada alteração e após commit autorizado. Antes desse commit, passar Ponytail Review e revisar o diff do pacote.

## Operação e recuperação

- **Ambientes**. Documentar desenvolvimento, prévia e produção com origem, namespace, versão de protocolo e senhas de teste independentes. O health local existente atesta o servidor de arquivos. A futura prontidão do multiplayer exige verificar admissão e armazenamento com dados sintéticos.
- **Indicadores**. Medir tempo de conectar e de admitir separadamente, RTT p50/p95, atraso do snapshot, taxa de recuperação, ocupação, incompatibilidade de versão e falhas de atualização. Medir câmera e renderização apenas por tempo de operação, sem incluir quadros ou conteúdo. Revisar indicadores no baseline antes de definir limites de alerta.
- **Capacidade**. No protótipo, registrar mensagens, bytes e armazenamento por sala de 2, 8 e 16 clientes, tempo ocioso e ativo, pressão de fila e custo projetado com os parâmetros da conta aprovada. Definir duração de sala vazia e janela de dados conforme o PRD.
- **Rotina de incidente**. Dentro da prévia autorizada, reproduzir com sessões sintéticas, distinguir falha de distribuição, admissão, sincronização ou mídia, preservar o estado compatível e registrar horário e versão. Planejar rollback de frontend e protocolo juntos. Se um cliente antigo precisar atualizar, mostrar ação explícita fora da partida.
- **CI**. Bloquear integração se o artefato não respeitar a lista pública, se contratos de sala falharem ou se o caso de atualização falhar. Atribuir fiscalização de dependências e permissões a um responsável. Guardar evidências de navegador, carga e regressão por revisão.

## Matriz mínima de execução

| Tipo | Casos e saída |
|---|---|
| Regras e protocolo | Relógio e transporte falsos. Validar transições, capacidade, uma liderança, prontidão, duplicação, concorrência e revisão atrasada. |
| Integração | Dois contextos de navegador com permissões diferentes. Criar, convidar, entrar, trocar time, preparar, iniciar, pausar, cair, retomar, concluir e sair. Acrescentar rodadas sem câmera e sem 3D. |
| Navegadores e hardware | Edge/Chromium, Firefox e Safari, conforme política aprovada. Android de entrada e iOS físico, toque e teclado, PWA instalado e aba. Rodar em 360, 768, 1024 e desktop, com paisagem e retrato. |
| Rede e carga | 2, 8 e 16 clientes de teste, uma sala e várias isoladas. Introduzir perda, RTT e jitter controlados. Gravar convergência, erro de comando, RTT e fila. Sem brokers públicos nos testes automatizados. |
| Mídia e privacidade | Câmera simulada e marcadores. Negar, revogar e bloquear modelo, rotacionar a tela e sair durante permissão. Verificar requisições, tracks, RAF, WebGL, áudio e armazenamento. |
| Artefato e atualização | Inspecionar lista de saída, HTTP, CSP, 404, tipos MIME, SRI e versão. Duas abas, build parcial, atualização durante partida, retorno offline e cuidado com rollback de protocolo. |
| Orquestração | Porta ocupada, falha de filho, Ctrl+C, reinício limitado, encerramento por proprietário e devolução da porta. Simular túnel sem iniciar link público. |

## Registro de entrega por pacote

Registrar SHA de entrada e hash da saída, referências aos achados, arquivos alterados, comandos e resultado. Anexar métricas calculadas com o ambiente de teste. Apontar quais casos físicos e externos continuam pendentes e como desfazer a alteração. Indicar as skills efetivamente utilizadas e liberar a próxima dependência apenas quando o aceite tiver evidência.
