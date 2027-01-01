# PRD de profissionalização do CSAR

Desenvolvido pela FGDeveloper's. Proposta de produto baseada na [auditoria](AUDITORIA-INTEGRAL.md). Metas numéricas, política de entrada tardia e arquitetura futura dependem de homologação.

## Experiência do jogador

O jogador abre o CSAR e consegue entrar no Solo ou criar e acessar uma sala sem esperar pela carga de IA e 3D. Ao jogar em grupo, todos veem os mesmos membros, times, líder, fase, tempo restante e placar. Na reconexão, o jogo recupera o lugar e o estado que ainda forem válidos. Em dispositivo abaixo dos requisitos para 3D ou câmera, a apresentação reduz a carga e continua oferecendo Solo com alvos virtuais.

| Requisito | Comportamento esperado | Aceite |
|---|---|---|
| R01 · Entrada | Menu com Criar sala, Lista de salas, Solo e Configurações. Mostrar progresso de dependência quando realmente necessário. Preservar codinome e preferências válidas. | Menu, lista e ajustes acessíveis em retrato e paisagem. Solo continua disponível quando o serviço de salas falha. |
| R02 · Criar sala | Escolher nome, capacidade e visibilidade. Capacidade de 2, 4, 6, 8, 12 ou 16. Propriedades “com senha” e “não listada” independentes. | Autoridade cria e devolve código, papel e snapshot. Cliques repetidos produzem a mesma criação. Convite sem senha nem credencial de sessão. |
| R03 · Entrar | Lista, código digitado e URL de convite usam a mesma admissão. Antes de entrar, mostrar estado disponível da sala. Solicitar senha quando aplicável e permitir cancelar. | Estados distinguíveis para procura, autenticação, confirmação, sala inexistente, lotada, fechada, senha incorreta e rede indisponível. Ocupação só aumenta após aceitação. |
| R04 · Liderança | Líder destacado com ícone e texto “Anfitrião”. “Você” é identificação independente. Permissões verificadas no serviço. | Uma liderança por revisão. Saída voluntária transfere ao membro elegível mais antigo. Queda conserva a liderança durante tolerância de reconexão e transfere ao expirar. Sem membros elegíveis, encerrar. |
| R05 · Presença e times | Membro tem time, presença e disponibilidade. Alternar “Pronto” exige confirmação. Troca de time invalida a prontidão e respeita capacidade. Dois times com vagas coerentes. | “Aguardando”, “Pronto”, “Jogando” e “Reconectando” distinguíveis por texto. Uma ação confirmada aparece para todos. |
| R06 · Iniciar e jogar | Início permitido ao líder com membros conectados, mínimo de um por time, ambos os times representados e jogadores prontos. O servidor define fase, início e fim. Treino individual continua em Solo. | Clique repetido converge para uma rodada. Contagem, itens virtuais, HUD e placar convergem nos clientes. Erro de requisito aparece ao lado da ação. |
| R07 · Retorno e rodada seguinte | Após queda, recuperar membro, time e estado da rodada dentro da janela. Jogador novo numa rodada ativa aguarda a próxima no lobby na política proposta. Final de partida leva a resultados e retorno explícito à sala. | Sem membro duplicado, prontidão reaproveitada indevidamente ou resultado antigo sobrepondo rodada nova. |
| R08 · Latência | Exibir RTT em ms, amostra recente e variação em painel com rótulo acessível. Distinguir conectado, conexão instável e reconectando. | Primeira medida sem exibir 0 fictício. Amostra expirada aparece indisponível. Troca de qualidade e suspensão da aba preservam a leitura correta de rede. |
| R09 · Solo e AR | Solo com cena ou alvos virtuais. Se AR estiver habilitado por escolha do jogador, detecção local de marcadores ou objetos para posicionar a cena virtual. O uso da câmera fica limitado à apresentação e não define identidade, pontuação ou permissões. | Câmera negada, perdida ou lenta oferece percurso sem câmera. Medir tempo e estabilidade com marcadores e cenas sintéticas. Imagem, áudio e sinais da câmera ficam no dispositivo. |
| R10 · Interação | Lojas, pause, resultados, configurações, placar e editor de HUD usam uma política consistente de foco, toque, contraste, feedback e saída. Aplicar movimento reduzido em CSS e em efeitos 3D. | Tab navega, Escape fecha o modal ativo, foco volta à origem e zoom continua utilizável. Toda ação principal tem nome e área de toque de 44×44 CSS px quando o espaço permite. |
| R11 · Preferências e mídia | Armazenamento validado e versão de esquema. Falhas de áudio/WebGL não bloqueiam regra de jogo. Oferecer qualidade Automática, Econômica e Alta, respeitando escolha explícita. | Preferência antiga migra com valores faltantes tratados. Falha de storage é recuperável. Stop/Start não deixa streams, timers ou vozes duplicados. |
| R12 · Atualização | Artefato versionado, mensagem de atualização e aplicação em ponto seguro. Solo em cache tem contrato explícito. Multiplayer anuncia quando a rede está indisponível. | Duas abas convergem sem reload em partida. O fallback offline funciona após instalação verificada, com gravação do shell e dependências de Solo. Versão anterior abre após rollback. |

## Interface por tela

| Tela | Antes de homologar |
|---|---|
| Menu e configurações | Marca, paleta e assets atuais. Menu funcional em retrato, sem bloquear acesso com rotação. Reduzir competição entre operador 3D e ação principal. Navegar pelas abas em teclado e toque. |
| Criação, navegador de salas e convite | Nome e fase primeiro. Capacidade, tipo de acesso e RTT quando houver sinal suficiente. Lista compacta no celular. Mensagens localizadas mantêm o conteúdo do formulário em erro recuperável. |
| Lobby | Código copiável com confirmação real de clipboard. Cards Alpha e Bravo com vagas reais. Anfitrião, Você, Pronto e Reconectando com texto e ícone. Botão de início somente para papel elegível. |
| Partida e HUD | Controles com safe area e prevenção de sobreposição, placar sob demanda, rede visível sem dominar a tela, pausa alcançável, câmera e áudio opcionais. Alertas legíveis em fundo claro ou escuro. |
| Pausa, loja, placar e resultados | O modal ativo domina foco e leitura. Voltar, fechar e sair são ações distintas. Tela de resultados usa o placar confirmado da rodada. |
| Instalação, privacidade e atualização | Usar mensagens do sistema previsíveis e interruptivas apenas quando a pessoa solicita ou há decisão material. Disponibilizar revisão das preferências e informações de dados. |

Direção visual pela identidade existente. Para ícones novos, escolher uma família e usar o catálogo indicado pelo Better Icons. `lucide:crown` foi verificado como candidato para o líder. O texto “Anfitrião” continua sendo a informação principal. Nenhuma dependência de animação é requisito do produto.

## Metas iniciais de homologação

São orçamentos a validar com baseline e equipamentos identificados. Registrar versão, viewport, hardware, navegador, conexão, cenário, amostras e percentis. Falha em um estrato exige ajustar o perfil de execução ou declarar o limite suportado.

| Metrificação | Meta proposta |
|---|---|
| Menu em perfil mobile controlado | Interativo em até 3 s no p75 em rede de teste de 1,6 Mb/s de download e RTT de 150 ms. Transferência inicial de até 450 KiB comprimidos para a rota do menu, sem download de modelo de IA, GLB ou catálogo completo antes da ação. |
| Acessibilidade e layout | Menus com 200% de zoom e sem corte funcional em larguras de 360, 768 e 1024 CSS px. Conferir também 812×375 e 915×412, paisagem e recortes. Prática de teclado e revisão sem dependência exclusiva de cor. |
| Sessão econômica | Em Android de entrada identificado, teste de 10 min com p95 de intervalo de frames até 40 ms. Em dispositivo médio, até 22 ms no modo padrão. Usar cenário virtual e medir no aparelho, com a tela em primeiro plano. |
| Sala e rede | Com 2, 8 e 16 clientes, confirmação de comando no p95 em até 500 ms sob RTT emulado de 150 ms e 1% de perda. Testar jitter de 30 ms separadamente. Controlar o ritmo de renderização sem exigir mais mensagens por frame. |
| Reconexão e tempo | Com rede restabelecida, snapshot em até 3 s no p95 em ambiente de teste. Tolerância inicial sugerida de 20 s para manter vaga. Diferença no tempo exibido entre clientes até 250 ms após sincronizar em rede de teste. |
| Vazamentos e estado | Dez ciclos criar/entrar/sair ou iniciar/pausar/reiniciar. Zero streams, sockets ou RAF da sessão encerrada. Medir memória estabilizada após quadros, reentrada e coleta, reportando qualquer crescimento sustentado. |
| PWA e privacidade | Zero reload involuntário durante partida ativa. Zero imagem, áudio ou pose em rede ou armazenamento persistente. Zero arquivo interno no pacote público. |

## Decisões de produto pendentes

Homologar a política sugerida para início mínimo, tolerância de 20 s, liderança e fila de próxima rodada. Confirmar quais navegadores e classes de dispositivo serão oficialmente suportados, qual alcance do Solo offline e quais ambientes do provedor estão disponíveis. A decisão técnica sobre autoridade, formato e migração está no [plano](PLANO-GEMINI.md).
