# Praça em homologação no K3s

Ensaio descartável de até quatro horas, em um único nó x86_64. Use apenas as duas contas sintéticas. A sessão não substitui um ambiente de produção nem testa a capacidade para mil usuários.

## Antes de iniciar

Execute na máquina Linux que já acessa a VPS com `ssh br`. É preciso Git, Bash, OpenSSL, tar, acesso ao repositório e permissão para criar um namespace no K3s. Para compilar localmente use Node.js 24 com npm em Linux x86_64 ou Docker. Se o GitHub CLI estiver autenticado, o instalador tenta baixar primeiro o pacote aprovado pelo workflow do mesmo commit. Sem artefato, compila no computador a partir de uma cópia limpa. Requer acesso às dependências npm e às fontes do Next.js. Não copie nenhum arquivo .env.

```bash
git clone --single-branch --branch review/praca-consolidacao-01 https://github.com/growecosys/praca-social.git praca-lab
cd praca-lab
bash ops/lab/start.sh
```

O instalador exige namespace livre, pelo menos 2 GiB disponíveis e 5 GiB de disco em /var/lib. Cria praca-lab, um Secret aleatório, uma política de rede e um pod com PostgreSQL 16 e Node 24, sem Ingress, Service ou volume persistente. Limites agregados de 1152 MiB e 1,5 CPU. O isolamento de rede requer que o controlador de políticas do cluster esteja funcionando. Os processos escutam no loopback do pod. Não são configurados Neon, Blob, Resend nem IA. O navegador continua capaz de carregar conteúdo externo, por isso não utilize dados reais.

Depois de testar o Mural, login de duas contas, privacidade e repetição de envio, o terminal mostra as senhas temporárias. Não envie capturas dessas linhas. Abra http://127.0.0.1:3000/entrar?modo=login em dois perfis separados de navegador. Mantenha a URL exata e o terminal aberto. Se o navegador rejeitar o cookie Secure em loopback, interrompa o ensaio e configure TLS antes de continuar. Não desative Secure.

## Teste manual

1. Entre como lia_lab e rui_lab em perfis diferentes. Confira se a Horta do bairro aparece em Conversas recentes.
2. Envie uma mensagem fictícia e confirme o recebimento no segundo perfil. Volte ao Mural e reabra a conversa.
3. Saia da conta. Confirme que o grupo privado deixou de aparecer. Registre só navegador, etapa, resultado e dificuldade.
4. Verifique consumo durante a sessão com `ssh br 'k3s kubectl top pod -n praca-lab --containers'`.

## Encerrar e limpar

Ctrl+C encerra o túnel. Para reabri-lo enquanto o pod estiver ativo, execute `bash ops/lab/start.sh tunnel` no diretório da cópia. A porta local 3000 e a porta remota 17361 precisam estar livres.

O prazo de quatro horas encerra o pod. O namespace e o Secret permanecem até limpeza explícita. Se houver erro após a criação, inspecione antes de reiniciar.

```bash
ssh br 'k3s kubectl -n praca-lab get pods'
ssh br 'k3s kubectl -n praca-lab logs ensaio -c web --tail=25'
```

Após confirmar que o namespace contém apenas recursos descartáveis deste ensaio, este comando remove permanentemente as contas, mensagens e demais recursos de teste.

```bash
ssh br 'k3s kubectl delete namespace praca-lab'
```
