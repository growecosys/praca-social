# Praça • revisão antes da VPS

A primeira hipótese é que o caminho Mural → Círculos → Conversa → retorno ajuda a encontrar pessoas e voltar à atividade. A revisão de código identifica riscos. Só a observação do uso pode confirmar quais são os obstáculos principais.

## Inventário inicial e decisões abertas

| Área | Evidência e decisão proposta | Como validar |
| --- | --- | --- |
| Mural | app/mural/page.tsx consultava todos os perfis para 60 textos. Esta revisão usa uma junção à esquerda, ordenação estável e duas ações. | Comparar 0, 1 e 61 textos, autor ausente, empate de data, imagem e perfil sem nome de usuário. Medir tempo e linhas antes/depois. |
| Conversa do círculo | components/circle-chat.tsx consultava a cada 6 s mesmo fora da tela. Esta revisão separa o agendamento e diferencia histórico fechado, vazio e erro. | Duas contas fictícias. Após sair da tela por 60 s, zero novas consultas automáticas após a já iniciada. Voltar, receber sem duplicar, testar rascunho, envio lento, revogação, histórico e links diretos. |
| Navegação e identidade visual | PageBack e SiteHeader coexistem com retornos locais e cores fixas. | Comparar início, Mural, texto, perfil, Conexões, círculo e conversa em 360 e 1280 px. Registrar destino de retorno, foco, contraste e ação seguinte. Padronizar uma tela por vez. |
| Conversas e canais | Sites contém community-dock, peer-conversation e channel-conversation. Arquivos equivalentes não localizados nesses caminhos na main. | Mapear permissões e notificações por tipo. Reaproveitar agendamento somente após testar privacidade e leitura. |
| Conta e território | Sites contém acesso por carteira, Human e mapa. O esquema GitHub inspecionado não confirmou paridade. | Antes de importar, reconciliar IDs, vínculos, consentimento de localização e exclusão. Testar com identidades sintéticas. Bloquear corte se houver perda ou duplicação. |
| Atividade comunitária | Hipótese de destacar conversas recentes e próximas ações autorizadas. | Testar primeiro com links existentes. Medir retorno e participação. Não revelar atividade privada nem simular presença. |
| Jogos, Histórias, Espaço Comum, IA | Candidatos a revisão de relevância. Preservar histórico, direitos e compromissos. | Para cada recurso registrar responsável, propósito, uso observado, custo e dependências. Decidir manter, simplificar, ocultar ou arquivar com os parceiros. Sem exclusão nesta fase. |

## Ensaio moderado

Convidar cinco parceiros, incluindo quem nunca usou a Praça. Primeiro testar sem orientar o percurso. Usar a mesma base fictícia na main e na revisão, alternar a ordem. Começar com uma conta de teste já vinculada a um círculo. Em separado, verificar visitante, cadastro incompleto e pedido de ingresso.

1. Encontre seu grupo a partir do Mural, escreva uma mensagem e volte ao Mural.
2. Reencontre a conversa e confira uma resposta enviada pela segunda conta.
3. Registre versão, aparelho, resultado, tempo, pedidos de ajuda, ponto de hesitação e expectativa. Não coletar mensagens pessoais.

Meta inicial de usabilidade por tarefa na revisão — pelo menos 4 de 5 sem ajuda. Uma falha de privacidade, perda ou duplicação de mensagem bloqueia avanço. Amostra exploratória. Corrigir o primeiro bloqueio recorrente e repetir. A proposta no portal capta interesse pelo perfil existente.

## Antes de publicar ou migrar

- [ ] Confirmar a origem de cada conjunto de dados. Confrontar docs/vercel-migration.md com os registros de importação. Nenhum ensaio escreve em produção.
- [ ] Em ambiente isolado com Node 24 e PostgreSQL de teste, executar npm ci, npm run typecheck, npm run lint e npm test. Validar Blob separado, links de acesso e IA sem consumo real.
- [ ] Comparar telas e permissões com Sites. Inventariar rotas e cada sinal pendente, com prioridade, responsável e reprodução. Registrar decisões de paridade.
- [ ] Compilar fora da VPS. Configurar ambiente isolado com limites, sem cron duplicado de Histórias e Espaço Comum. Verificar domínio de teste, TLS, segredos e alertas.
- [ ] Medir com 5, 20 e 50 sessões de teste, observando latência p95, erros, memória, CPU e conexões. Interromper com degradação dos serviços atuais. Definir metas com a equipe antes do ensaio.
- [ ] Restaurar backup em cópia separada, validar contagens, arquivos e acesso. Ensaiar reversão e conciliar escritas. Só então decidir sobre DNS e corte.
