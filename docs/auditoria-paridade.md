# Praça · auditoria de paridade e uso

**12/12/2026 — manter produção no Sites.** Para ensaiar com parceiros, isolar contas, dados, arquivos, e-mail e agendamentos. Prévia não garante isolamento.

## Inventário

Sites 39d6970d e GitHub 0d75c53a. Caminhos do App Router confrontados com o build e arquivos homônimos no GitHub. Presença não garante equivalência. Outro caminho pode cumprir a função, como /conexoes?view=circles para /circulos.

| Sites | Total | Localizados | Sem mesmo caminho |
| --- | ---: | ---: | ---: |
| Páginas | 32 | 27 | 5 |
| Rotas /api | 81 | 42 | 39 |
| Outros manipuladores | 5 | 3 | 2 |

- Páginas — `/admin`, `/admin/celo`, `/circulos`, `/notificacoes`, `/perfil/configuracoes`
- Convites — `/convite/[username]`, `/convite/sem-indicacao`
- API — `/api/admin/celo`, `/api/admin/export`, `/api/admin/file`, `/api/auth/external-wallet`, `/api/auth/waap`, `/api/chat/activities`, `/api/chat/channels`, `/api/chat/general`, `/api/circles/[id]/agenda`, `/api/circles/[id]/analysis`, `/api/circles/[id]/celo`, `/api/circles/[id]/credentials`, `/api/circles/[id]/structure`, `/api/circles/[id]/work/draft`, `/api/circles/celo`, `/api/editor/access`, `/api/good-dollar`, `/api/identity`, `/api/mural`, `/api/needs/[id]`, `/api/nft`, `/api/nft/[id]`, `/api/nft/collection`, `/api/nft/media/[id]`, `/api/notebook`, `/api/notebook/[id]`, `/api/notebook/[id]/media`, `/api/notebook/[id]/transcribe`, `/api/notebook/diagram`, `/api/notifications/preferences`, `/api/notifications/push`, `/api/notifications/test`, `/api/peers`, `/api/peers/[id]`, `/api/peers/keys`, `/api/profile/activities`, `/api/profile/territories`, `/api/users/username-availability`, `/api/wallet/balances`

## Dados

Migrações SQLite em memória conforme drizzle/meta/_journal.json. A ordem alfabética falhou em 0023 porque o ALTER precede a criação da tabela. Comparação com pgTable em db/schema.ts. Há 88 tabelas no esquema reconstruído, 50 no modelo PostgreSQL e 49 nomes comuns. Sem inspeção do Neon real. Nomes iguais não asseguram colunas, chaves ou dados iguais.

Só no esquema reconstruído — `circle_activities`, `circle_analysis_runs`, `circle_analysis_sources`, `circle_chain_accounts`, `circle_chain_deployments`, `circle_chain_grants`, `circle_chain_operations`, `circle_core`, `circle_credentials`, `circle_role_holders`, `circle_roles`, `credential_events`, `external_wallet_access`, `external_wallet_challenges`, `good_dollar_challenges`, `good_dollar_transfers`, `good_dollar_wallets`, `identity_wallet_challenges`, `identity_wallet_links`, `nft_collection`, `notebook_ai_jobs`, `notebook_media_cleanup`, `notebook_sources`, `notification_deliveries`, `notification_preferences`, `peer_e2ee_identity`, `peer_e2ee_keys`, `peer_help`, `peer_messages`, `plaza_ai_jobs`, `plaza_channel_reads`, `plaza_messages`, `portrait_nfts`, `post_media_bindings`, `profile_activities`, `profile_needs`, `profile_territories`, `push_subscriptions`, `waap_auth_challenges`.

Só no modelo PostgreSQL — `poke_mutes`.

Preservar identidade, histórico e permissões. Não copiar desafios temporários. Conciliar mídias e testar restauração. Confirmar acesso às mensagens após mudança de origem com contas descartáveis. Nunca solicitar chaves a participantes.

## Triagem dos 14 sinais

Duas páginas de common_signals. Estados do Sites preservados. A prioridade proposta indica o que validar antes de habilitar cada função.

| Prioridade | Quantidade | Tema e estado no Sites | Decisão e teste |
| --- | ---: | --- | --- |
| P0 | 1 | Voto ambíguo, resolvido | Manter rótulos bilíngues fixos. Validar mudança de voto em ambos os idiomas. |
| P0 | 1 | Senha de privacidade com login social, aberto | O Sites usa senha própria da cópia de chaves. Testar restauração em outro navegador e endereço. |
| P0 | 2 | Ativação Safe, um em andamento e um resolvido | Verificar se são o mesmo caso e testar retomada sem duplicar conta em rede de teste. |
| P1 | 2 | Janela de conversas e tradução de mensagens, abertos | Revisão cobre conversa de círculo. Testar dispositivos com e sem suporte, reabertura e erros. Canais e conversas privadas exigem revisão própria. |
| P1 | 2 | Sobreposições abertas e tradução reversa em andamento | Testar diálogos em ambos os idiomas, conteúdo dinâmico, rótulos acessíveis e exclusão de material privado. |
| P1 | 1 | Flexão do papel, resolvido | Confirmar preservação da escolha após editar e reentrar. |
| P2 | 1 | Placar, precisa de detalhes | Identificar aba, período e resultado esperado. |
| P2 | 1 | Vídeos, resolvido | Distinguir links reproduzíveis em Histórias de upload de vídeo. |
| P2 | 1 | Créditos por colocação, aberto | Avaliar custo e incentivo a spam antes de oferecer recompensa. |
| Triagem | 2 | Observação sobre coincidências registrada e comentário visual sobre a arara aberto | Manter como relatos até surgir ação reproduzível. |

## Ensaios

- Visitante na prévia inicial — Mural oferece escrever e explorar círculos. Escrever leva ao cadastro e Conexões oferece entrada. Testar se a intenção original é recuperada após autenticação.
- Prévia atual — Mural e Histórias responderam HTTP 200. Três testes do agendador passaram. Em campanha sintética de seis membros, contra → a favor → contra preservou só o voto atual. Tradução simulada com API ausente, erro, duas direções e ocultação. Falta validar pacote de idiomas real.
- Aplicar [roteiro de usabilidade](consolidacao.md) com cinco parceiros após isolamento. Registrar conclusão sem ajuda, tempo para reencontrar a conversa, navegação por teclado e inconsistências em celular. Antes do corte, reconciliar as tabelas por domínio, ensaiar restauração e definir reversão.
