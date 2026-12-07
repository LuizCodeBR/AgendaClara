# Agenda Clara — piloto local 0.16.0

Para testar a recepção, abra o iniciador em uma pasta nova. Em Meu negócio → Acessos da equipe → Gerenciar recepção, o responsável gera um convite. A pessoa convidada abre o link em uma janela privada e define a própria senha. Ela consulta todos os atendimentos da empresa. Para trocar uma senha perdida da recepção, o responsável revoga o acesso e gera um novo convite. Cada profissional continua usando Minha agenda. O responsável prepara e envia o resumo em Resumo diário, confirmando no WhatsApp. O piloto usa o esquema V14. Para voltar à 0.15.1, restaure o backup anterior em outra pasta.

1. Instale Java 21 ou mais recente até a versão 27, caso ainda não possua.
2. Extraia todos os arquivos deste ZIP em uma pasta gravável.
3. No Windows, execute iniciar-demo.cmd. No Linux/macOS, execute bash iniciar-demo.sh.
4. Abra http://localhost:8080 no Chrome ou Edge.
5. Mantenha o servidor aberto enquanto usa o sistema. Use Ctrl+C para encerrar.

Não é necessário instalar Node.js, Maven, Docker ou banco de dados. O banco H2 é criado na pasta data e guarda as reservas entre reinícios. Arquivos temporários ficam na pasta tmp.

Para experimentar o painel, clique em Meu negócio e escolha uma conta fictícia:

- Barbearia Horizonte: marina@demo.agendaclara.dev / Demo@12345
- Estúdio Aurora: rafael@demo.agendaclara.dev / Demo@12345

Todos os dados são exemplos. Use somente informações fictícias nesta demonstração.

Para instalar como aplicativo, use a opção de instalação no Chrome ou Edge. Essa instalação cria um acesso em janela própria; o servidor Java continua necessário.

Se a porta 8080 estiver ocupada:
- Windows: iniciar-demo.cmd --server.port=8081
- Linux/macOS: bash iniciar-demo.sh --server.port=8081

Depois abra http://localhost:8081.

O sistema local escuta apenas neste computador. Para instalar em outro aparelho, use o site publicado: https://agenda-clara-luizcodebr.onrender.com

Esta versão inclui reservas, bloqueios, remarcação, cancelamento, serviços, cadastro e edição de profissionais e expediente semanal, com isolamento entre estabelecimentos. Para configurar a equipe, entre em Meu negócio e abra Equipe e horários. Novos profissionais precisam de horários configurados antes de receber reservas. Para criar uma empresa e conta próprias, escolha Cadastrar meu negócio. Configure serviços, equipe e horários e publique em Página de reservas. A cópia local preserva esses cadastros na pasta data; a demonstração online atual usa PostgreSQL persistente no Neon Free, dentro das cotas do plano gratuito. Confirmação de e-mail e recuperação de senha podem ser testadas pela caixa de e-mails privada do navegador. Nenhuma mensagem real é enviada no modo de demonstração. Configure um provedor para envio real; instruções em EMAIL-ACESSO.md no repositório. Use senha exclusiva para testes.

Abra E-mails e envios no painel para acompanhar as mensagens de acesso da sua empresa. No modo demo, elas ficam na caixa simulada e nenhum e-mail real é enviado.

Banco e mensagens protegidas são preservados na pasta data, que inclui a chave mail-outbox.key. Para backup, encerre o servidor e copie a pasta data completa para um local protegido. Não apague nem substitua a chave: sem a original, a aplicação não consegue recuperar os conteúdos. Ao atualizar de uma versão anterior, preserve data. Consulte docs/FILA-EMAILS.md no repositório para detalhes.

Para manter arquivos desta cópia no D:, extraia o pacote nesse disco. Não é necessária extensão do VS Code.

A versão 0.8.1 acrescenta a rotina operacional sob demanda. Execute operacao.cmd (ou bash operacao.sh) para gerar um relatório sem nova cópia; use --operations=backup para criar e verificar o backup com o H2 encerrado. O relatório operations/latest.html não publica dados e não se atualiza sozinho. Consumos não informados exigem conferência no provedor. Nenhuma tarefa recorrente é criada. Encerre a cópia local anterior antes de atualizar e preserve data. O arquivo mail-outbox.key.lock é gerenciado automaticamente para coordenar inicializações; não o remova enquanto o aplicativo estiver em execução.

Backups: com o Java encerrado, abra um terminal nesta pasta e execute backup.cmd, ou bash backup.sh. Informe e confirme uma senha exclusiva. O arquivo criptografado .acbackup é criado em backups e reúne banco e chave. Limite do conjunto: 64 MiB; o processo reserva até 512 MiB de memória.

Para verificar: backup.cmd --backup=verify --input="D:\Backups\copia.acbackup"
Para restaurar: backup.cmd --backup=restore --input="D:\Backups\copia.acbackup" --target-dir="D:\AgendaRestaurada\data"
O destino deve ser uma pasta nova. Preserve a senha fora do arquivo e mantenha outra cópia protegida fora do disco do banco. As instruções completas estão em docs/ARMAZENAMENTO-BACKUPS.md no repositório.

Na versão 0.12.0, escolha os Serviços atendidos de cada profissional em Equipe e horários. Novos profissionais começam sem vínculos; novos serviços precisam ser vinculados à equipe. A migração preserva as combinações anteriores e as reservas existentes. Retirar um serviço com atendimento confirmado futuro ou em andamento exige resolver esse atendimento primeiro. Preço e duração continuam definidos no catálogo.

## Minha reserva

O comprovante oferece um link privado para consultar, cancelar ou remarcar o próprio atendimento. Guarde esse link; quem o possui pode alterar a reserva. O responsável pode gerar ou revogar acessos na agenda. Preço e duração são preservados. Não há envio automático por mensagem.

A cópia local tem banco próprio. Um link localhost funciona somente no computador onde o servidor está acessível; para uso no celular, prefira o site online. Ao atualizar, preserve a pasta data e mail-outbox.key; faça backup com o servidor encerrado e use a ferramenta nova para banco migrado.

## Regras de agendamento por empresa
No painel, abra Regras de agendamento para definir a antecedência mínima e os prazos de cancelamento e remarcação do cliente. Alterações valem para novas reservas; as já confirmadas preservam as condições anteriores. O responsável pode atender exceções futuras. O backup novo inclui essas regras e aceita esquemas 6 a 9.

Na versão 0.12.0, após o término previsto, use Concluir atendimento ou Registrar falta em Minha agenda. Corrigir resultado exige justificativa e preserva o registro anterior. Histórico mostra as mudanças feitas a partir desta versão; reservas antigas continuam preservadas, sem classificação automática. A ferramenta de backup aceita esquemas 6 a 10. Consulte RESULTADOS-ATENDIMENTOS.md no repositório.

A revisão 0.12.1 reforçou a validação dos resultados, as transações e o carregamento do histórico. Preserva o esquema V10, os dados e o formato de backup. Consulte REVISAO-RESULTADOS-0.12.1.md no repositório. Use a mesma pasta de dados e a chave original ao atualizar; faça backup com o servidor local encerrado.

Resumo diário (0.13.0): em Meu negócio, abra Resumo diário, escolha profissional/data e confira a prévia. Salve telefone com DDI para abrir a conversa, ou copie o texto. Confirme o envio no WhatsApp; a aplicação não envia automaticamente. V11 acrescenta contato privado vazio nos registros antigos. Use as ferramentas 0.13.0 para backups de esquemas 6 a 11. Guia RESUMO-DIARIO.md no repositório.

Na 0.13.1, confirmar a prévia faz nova consulta à agenda/contato e exige nova conferência se houver mudança. Atualize ao retornar de outra aba/aplicativo, perder conexão ou após cinco minutos. Falha ao salvar telefone exige consultar o cadastro atual; a resposta pode ter se perdido depois da gravação. Esquema V11 preservado, sem nova instalação. Veja REVISAO-RESUMO-0.13.1.md no repositório.

## Indicadores e relatórios (0.14.0)
Em Meu negócio, abra Indicadores e relatórios. Consulte até 90 dias, filtre profissional/serviço, acompanhe concluídos, faltas, cancelamentos e pendências e baixe o CSV. Valor concluído usa o preço da reserva e não comprova pagamento. O CSV contém totais e grupos, sem nomes/telefones de clientes; use a coluna Tipo para não somar TOTAL com seus detalhes. No celular, deslize as tabelas horizontalmente. Guia docs/RELATORIOS.md no repositório.

V12 adiciona somente um índice. Faça backup, encerre a versão anterior e preserve data e mail-outbox.key. As ferramentas 0.14.0 aceitam esquemas 6 a 12. Sem instalação adicional ou serviço pago. Site/PWA usam o banco online; a cópia local continua independente.

Revisão 0.14.1: consulta/CSV conferem a empresa exibida, interrompem operações após acesso negado e recusam arquivo de formato inesperado. Tempo esgotado apresenta orientação; controles Unicode são normalizados. Recarregue a página/PWA após atualizar. V12 e backups permanecem compatíveis, sem nova instalação. Preserve data/mail-outbox.key. Guia REVISAO-RELATORIOS-0.14.1.md no repositório.

Acesso profissional: entre como responsável, abra Acessos da equipe, gere um convite e compartilhe o link privadamente. O profissional define a própria senha e entra no mesmo painel, que mostra somente Minha agenda. Convites valem 24 horas e podem ser revogados. Na demonstração, use dados fictícios. Um convite localhost vale apenas na instalação local; para outro aparelho, utilize a versão HTTPS. Ao atualizar, encerre a anterior e preserve data/mail-outbox.key. Ferramentas 0.15.1 aceitam esquemas 6 a 13.

Revisão 0.15.1: a revogação invalida também caixa demo e recuperação. Reativação mantém a identidade, renova a senha e a caixa na mesma transação. Sem nova migração (V13). Nunca execute 0.14.1 ou anterior sobre banco V13: esse código antigo não reconhece contas profissionais. Use backup compatível em destino separado para recuperar uma versão anterior.
