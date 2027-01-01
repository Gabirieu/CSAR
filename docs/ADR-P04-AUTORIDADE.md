# ADR P04 — Autoridade de Sala e Transporte Multiplayer

Desenvolvido pela FGDeveloper's. Registro técnico para homologação do pacote **P04** do [Plano de Execução](PLANO-GEMINI.md) e do [PRD](PRD-PROFISSIONALIZACAO.md).

> **Status:** **Decisão registrada pelo proprietário (01/01/2027):** **não utilizar Cloudflare Workers nem Durable Objects.** O CSAR permanece 100% estático em **Cloudflare Pages** (`npm run build` → `dist/`), mantendo custo operacional mínimo. Os contratos e testes determinísticos em `client/src/multiplayer/` ficam prontos e independentes de provedor caso se adote futuramente um serviço próprio ou broker com ACL.

## Problema (Achados A01, A02, A03, A05, A07)

O transporte legado usa broker MQTT público (`js/multiplayer.js`) sem autenticação de sala, sem autoridade única para placar/vida/compra e sem controle real de presença. Isso permite falsificação de mensagens, contagem dupla, presença fantasma e divergência entre clientes.

## Opções avaliadas

| Critério | Opção A — Cloudflare Worker + Durable Object por sala (WebSocket com hibernação) | Opção B — Broker operado com ACL + serviço autoritativo dedicado |
|---|---|---|
| Alinhamento com CSAR | Nativo na mesma conta Cloudflare do Pages (`csar.fgdhub.com`) | Exige segundo provedor/infraestrutura para broker + serviço de sala |
| Isolamento por sala | 1 instância de Durable Object por código de sala (estado em memória + storage transacional) | Exige roteamento e particionamento manual por sala |
| Custo ocioso | Hibernação de WebSocket reduz custo quando a sala está parada | Custo fixo mínimo do servidor/broker contínuo |
| Compatibilidade com convites (`?room=XXXX`) | Total: URL aponta para admissão HTTP/WS com código + senha opcional | Total, mediante API de admissão separada |
| Privacidade | Apenas estado de jogo (fase, time, placar, compras virtuais). Zero frames de câmera | Igual, mas exige governança de logs em dois componentes |
| Complexidade operacional | Baixa (um único `wrangler.toml`, ambiente `dev`/`preview`/`prod` separados) | Média/alta (dois serviços, rotação de credenciais ACL e monitoramento duplo) |

## Recomendação técnica (para homologação)

Adotar **Opção A (Cloudflare Worker + Durable Object por sala)** com o contrato versionado já implementado localmente em:

- [client/src/multiplayer/protocol.ts](file:///c:/Users/GPCN5/Documents/GitHub/CSAR/client/src/multiplayer/protocol.ts) — comandos/eventos tipados com `protocolVersion: 1`, `requestId`, `roomRevision`, `roundId` e validação de tamanho/formato.
- [client/src/multiplayer/room-authority.ts](file:///c:/Users/GPCN5/Documents/GitHub/CSAR/client/src/multiplayer/room-authority.ts) — autoridade pura e determinística (1×1 até 8×8 = **16 clientes**), idempotência por `(memberId, requestId)`, liderança determinística por ordem de entrada + ID em empate, proteção por senha sem expor segredos no diretório, controle de presença por *lease* e reidratação por snapshot.

## Critérios de decisão pendentes do proprietário

1. Confirmar aprovação da **Opção A (Cloudflare Worker + Durable Objects)** ou optar pela **Opção B**.
2. Definir política de encerramento de sala vazia (proposta padrão: `120 s` após o último jogador sair) e janela de tolerância de desconexão (*lease* padrão: `15 s`).
3. Autorizar criação de ambiente de prévia separado antes de qualquer deploy.
