# Estudyng

Ambiente de estudo com explicações, questões comentadas e planos. A área de preparação para a prova de Desenvolvimento Backend Java do SENAI Ribeirão Preto reúne as trilhas, a IDE, os exercícios e os simulados.

## Edição com servidor

Requer Node.js 22.13 ou superior e npm. O executor Java também requer Docker ativo e a imagem eclipse-temurin:21-jdk. Login, trilhas e a biblioteca do tutor funcionam sem o executor.

```sh
npm ci
docker pull eclipse-temurin:21-jdk
npm run build
npm start
```

Abra [localhost:3000](http://localhost:3000) e crie sua conta. No primeiro npm start, o backend cria data/estudyng.sqlite e aplica as migrações. Mantenha a pasta data/ para preservar usuários e sessões ao reiniciar.

Abra **Estudo → Experiências** para ver o painel Bento, a tinta interativa, as partículas, o caderno ilustrado e a mesa com fitas. Os templates de Kedhareswer Naidu foram adaptados para o Estudyng. A licença MIT está em `src/design/LICENSE`. O registro de interesse em **Estudo → Estudyng Pro** fica no navegador, vinculado à conta que o registrou.

### Render com Neon e Cloudflare Workers AI

Publique o código em um repositório Git privado e use o `render.yaml` como Blueprint no Render. O Blueprint cria um serviço Node no plano **Free**. No Neon, crie um projeto no plano gratuito e use a URL de conexão com pool como `DATABASE_URL`. Em uma conta Cloudflare no plano **Workers Free**, copie o ID da conta e crie um token no painel do Workers AI. No Render, preencha `CLOUDFLARE_ACCOUNT_ID` com o ID e `CLOUDFLARE_AI_TOKEN` com o token. Guarde os dados de conexão como segredos do serviço. O Render informa o endereço `onrender.com` após o deploy.

Na primeira inicialização, o servidor cria as tabelas de usuários e sessões no Postgres. O banco do ambiente local permanece em SQLite. O serviço só inicia com Postgres e a IA na nuvem configurados. Para provisionar um gerente no Neon, execute `node server/create-manager.mjs` com `DATABASE_URL` no ambiente e o cadastro em JSON pela entrada padrão. O chat usa o modelo GPT-OSS 20B do Workers AI, a busca consulta Wikipédia e Crossref, e o OCR lê PDFs no navegador. A Cloudflare recebe os trechos selecionados para responder à atividade. A Groq continua disponível para instalações que já usam `GROQ_API_KEY`.

Para enviar a confirmação de e-mail, verifique um remetente na Brevo e adicione as três variáveis juntas em **Environment** no Render. Guarde `BREVO_API_KEY` como segredo, use o remetente verificado em `ESTUDYNG_EMAIL_FROM` e informe a origem pública, sem barra final, em `ESTUDYNG_PUBLIC_ORIGIN` (`https://estudyng.onrender.com`). O link vence em 30 minutos e só pode ser usado uma vez. O cadastro na nuvem cria a conta após a confirmação. Contas antigas sem confirmação precisam usar **Esqueci minha senha** para comprovar acesso à caixa de entrada e redefinir a senha. A limpeza apaga pedidos expirados e contas de estudo sem confirmação com mais de 30 dias e sem itens gravados no banco. [Configuração de e-mail transacional da Brevo](https://developers.brevo.com/docs/send-a-transactional-email)

Para exibir **Continuar com Google**, crie um cliente OAuth do tipo **Aplicativo da Web** e registre `https://estudyng.onrender.com/api/auth/google/callback` em **URIs de redirecionamento autorizados**. Salve `GOOGLE_OAUTH_CLIENT_ID` e `GOOGLE_OAUTH_CLIENT_SECRET` em **Environment** no Render. O acesso usa contas `@gmail.com` verificadas pelo Google. Se o endereço já estiver confirmado no Estudyng, o Google abre a mesma conta e preserva conversas, trilhas e materiais. [Configuração do OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)

Na versão publicada, **Estudo → IDE Java** compila código compatível com Java 21 e o executa no navegador. A IDE aceita vários arquivos e entrada padrão. O primeiro uso carrega os arquivos do compilador. A distribuição usa o [java-web 0.1.3](https://github.com/Project516/java-web/tree/b875737a0100280959461560296c0467c28d5921), com as [licenças do pacote e do JDK](https://github.com/Project516/java-web/blob/b875737a0100280959461560296c0467c28d5921/README.md#license). O runtime usa a biblioteca padrão do Java 25. A correção automática com testes ocultos exige a edição com Docker. Nos simulados publicados, a entrega corrige a parte teórica e guarda o código para revisão.

O servidor escuta em 127.0.0.1. Atrás de um proxy HTTPS, configure ESTUDYNG_HTTPS=1 e preserve o cabeçalho Host da origem pública. Isso ativa Secure no cookie de sessão. PORT altera a porta local.

Para usar o executor no Docker Desktop no Windows, execute no PowerShell com o Docker aberto:

```powershell
$env:JAVALAB_DOCKER_HOST = docker context inspect --format '{{.Endpoints.docker.Host}}'
npm.cmd start
```

JAVA_IMAGE permite escolher outra imagem JDK. O progresso, os rascunhos e as sessões de estudo ficam no navegador, separados por conta. O progresso anterior permanece no armazenamento local legado. A edição com login não atribui esses registros a uma nova conta.

### Alunos e gerentes

O cadastro público cria contas de aluno. A tela de entrada tem acessos separados para **Aluno** e **Gerente**. O gerente consulta contas, sessões válidas e perfis com atividade nos últimos dois minutos. O painel usa dados de conta e sessão do SQLite. Os exercícios e o histórico de estudo pessoal continuam na área do aluno.

Na demonstração publicada pelo túnel, o banco fica em `/app/data/estudyng.sqlite` no volume Docker `estudyng-demo_sqlite`. Para configurar uma conta de gerente nesse volume, execute `node deploy/setup-manager.mjs URL_HTTPS_DO_TUNEL` e abra `http://127.0.0.1:3011/` no mesmo computador. O formulário local fecha após criar a conta ou após uma hora. Use um endereço de e-mail diferente do da conta de aluno. No navegador, encerre a sessão de aluno antes de entrar como gerente ou use uma janela privada.

Para desenvolver, execute `npm run server` e, em outro terminal, `npm run dev`. O Vite serve o frontend na porta 5173 e encaminha as chamadas da API para a porta 3000.

## Edição Live Server

Rode npm run build:live e abra dist-live/index.html com **Open with Live Server** no VS Code. Esta edição usa o material e o progresso local do navegador. Cadastros, contas, IA conectada e execução de Java pertencem à edição com servidor. No Live Server, você pode revisar o catálogo e os gabaritos, escrever no editor e entregar simulados com correção teórica e revisão manual do código. Use o mesmo host e a mesma porta para acessar o progresso legado já salvo nesse navegador.

## Publicar em uma VPS

Use uma VPS Linux dedicada com Docker Compose e um domínio ou subdomínio apontando para ela. O Caddy recebe conexões nas portas TCP 80 e 443 e obtém os certificados HTTPS. O processo do Estudyng escuta somente na rede interna do Compose. O volume sqlite mantém contas, sessões e migrações entre atualizações.

Use o mesmo daemon Docker para o Compose e para os contêineres Java. Para um servidor público, use o Docker em [modo rootless](https://docs.docker.com/engine/security/rootless/) com cgroup v2, systemd e limites de CPU, memória e processos habilitados. Configure o host para permitir que esse daemon publique as portas 80 e 443. O socket montado no aplicativo permite que ele inicie os contêineres do executor. As submissões Java rodam em contêineres sem rede e sem acesso a esse socket.

```sh
cp .env.deploy.example .env.deploy
docker pull eclipse-temurin:21-jdk
docker compose --env-file .env.deploy up -d --build --wait
```

Após copiar o exemplo, edite .env.deploy antes de subir. Preencha ESTUDYNG_DOMAIN com o domínio real e ajuste ESTUDYNG_DOCKER_SOCKET para o socket do daemon. Em modo rootless, normalmente é /run/user/ID_DO_USUÁRIO/docker.sock e ESTUDYNG_DOCKER_SOCKET_GID fica em 0, o grupo do socket dentro do contêiner. A configuração usa apenas uma execução Java simultânea para reduzir o consumo em VPS pequenas. JAVA_MAX_CONCURRENT aceita 1 a 3.

Abra o domínio pelo HTTPS e teste cadastro, login e uma execução curta de Java. Deixe OPENAI_API_KEY vazio para usar a biblioteca local. Faça backup do SQLite antes de atualizações e preserve os volumes sqlite e caddy_data. O primeiro deploy começa com o banco do volume. O arquivo SQLite e o progresso do navegador do ambiente local não são enviados ao servidor automaticamente.

## Estudar

- **Tutor de estudos.** Escolha um nível e peça uma explicação, questões ou um plano. O tutor recebe o histórico recente e os acertos da sessão para adaptar a próxima atividade. Na edição com servidor, as conversas sincronizam com a conta e reaparecem após entrar em outro navegador. Em **Conversas**, use **Mostrar todas as conversas** para incluir outros projetos e **Baixar backup** para exportar conversas e trilhas em JSON.
- **Conversa e fontes.** Use **Conversar com a IA** para tirar dúvidas e fazer perguntas de continuidade. Ative **Pesquisar fontes** e escreva o tema para incluir resultados da Wikipédia em português e referências acadêmicas do Crossref. Somente o tema digitado nesse campo é enviado às bases de busca. O histórico e os anexos não são enviados às bases. A busca precisa de internet e o chat local com Ollama pode ser usado com a busca desativada.
- **Projetos, trilhas e histórico.** Em **Estudo → Meus projetos e trilhas**, crie um projeto com um objetivo, adicione etapas e marque o que já foi concluído. O tutor pode sugerir etapas. As conversas do projeto, as buscas efetuadas e o progresso da trilha ficam vinculados à conta de aluno no banco de dados. No primeiro acesso do perfil, o sistema importa as conversas que já estavam salvas naquele navegador para a mesma conta. A edição Live Server mantém estes dados apenas no navegador.
- **Perfil e senha.** Na edição com servidor, abra **Conta → Editar perfil** para salvar seu nome, uma foto JPG, PNG ou WebP de até 5 MB ou um ícone. Com a Brevo configurada, **Esqueci minha senha** envia um link de uso único válido por 30 minutos. A redefinição encerra as sessões anteriores e exige um novo login.
- **Gerência.** O painel permite buscar alunos, alterar o nome de exibição, encerrar sessões e excluir uma conta de aluno com confirmação pelo endereço cadastrado. A exclusão também remove conversas e projetos daquela conta no banco. O painel de auditoria mostra as ações registradas após a ativação do recurso. A visão de saúde consulta as contagens do banco e permite testar a IA e a busca de fontes.
- **Primeiro acesso da gerência no Render.** Use `ESTUDYNG_MANAGER_BOOTSTRAP_EMAIL` com um endereço cuja caixa você controla e mantenha a Brevo configurada. No próximo deploy, o servidor provisiona a conta se o e-mail estiver livre. Abra **Gerente → Esqueci minha senha** para definir a senha pelo link. Você pode remover a variável após o provisionamento. O endereço de uma conta de aluno existente nunca é promovido por esse mecanismo.
- **Entrar por e-mail.** Contas de estudo podem pedir um link de uso único em **Entrar com link por e-mail**. Ele funciona com Gmail e outros provedores por meio da Brevo, usando a conta já cadastrada. O acesso da gerência continua separado.
- **Estúdio do professor.** Escolha **Professor** antes do cadastro. As abas **Tutor**, **Apresentações**, **Materiais**, **Provas** e **Sala 3D** abrem ferramentas próprias. Você pode gerar slides com IA ou montar uma apresentação, editar texto e imagens por URL HTTPS, reordenar slides e apresentar na tela. Em **Provas**, escolha questões objetivas, discursivas ou mistas e revise o gabarito antes de aplicar. Use **Gerar link para a turma** para compartilhar um quiz com pontuação e correção.
- **Planeta da página inicial.** Gire pelo arraste ou pelos botões. Os pontos geográficos vêm do [Natural Earth](https://www.naturalearthdata.com/), em domínio público, e são carregados junto com o projeto.
- **Panorama de estudos.** Use a rolagem para mover a galeria orbital na diagonal. Você também pode arrastar ou usar as setas. Em **Preferências**, escolha a cor, troque o idioma ou desligue as animações.
- **Jogos de estudo.** Abra o portátil na aba **Jogos** e escolha **Memória** ou **Quiz**. Use o clique ou as setas e o botão **A** para entrar e **B** para voltar. Monte seus pares ou crie perguntas com gabarito. A biblioteca é vinculada à conta na edição com servidor. Em **Progresso**, alterne entre módulos, entregas e simulados e abra o gráfico em 3D para consultar os valores.
- **Geração de apresentações e jogos.** Em **Materiais**, informe o tema, o nível da turma e a quantidade de slides. Os slides de exercício exibem a resolução nas notas do apresentador. Você também pode anexar um PDF ou colar referências para orientar os exemplos. No portátil, **Gerar com IA** monta um rascunho de memória ou quiz. Revise os pares, as alternativas e o gabarito, depois salve na sua biblioteca.
- **Sala de aula 3D.** No perfil de professor, abra **Sala 3D** e selecione uma apresentação salva. Use a sala para ensaiar ou clique em **Iniciar sala ao vivo** e compartilhe o convite. Os convidados acompanham o slide atual e podem trocar de carteira ou ampliar a lousa. As notas ficam na visão do professor. O convite expira em até quatro horas e pode ser revogado em **Encerrar sala**.
- **Tutor multidisciplinar.** Selecione a etapa de ensino, o nível de dificuldade e o objetivo. O modo para professores oferece uma lista para a turma e uma versão com gabarito comentado. Com a IA conectada, as listas podem incluir questões objetivas e discursivas.
- **IA local gratuita.** No Windows, instale o Ollama e baixe o modelo com `ollama pull qwen3:4b-instruct-2507-q4_K_M`. Adicione `ESTUDYNG_OLLAMA_MODEL=qwen3:4b-instruct-2507-q4_K_M` ao `.env`, deixe o Ollama aberto e reinicie o servidor do Estudyng. A integração usa o serviço local do Ollama em `127.0.0.1:11434`. O rótulo **IA local · Ollama** indica essa configuração. A primeira atividade pode demorar enquanto o modelo é carregado.
- **Material de referência.** Em uma sessão com IA, use **Adicionar material de referência** para colar até 6.000 caracteres de anotações, conteúdo programático ou texto da apostila. O tutor combina o material com a etapa de ensino e usa os erros recentes para orientar a revisão.
- **Apostilas e editais em PDF.** Use **Anexar PDF** no tutor e escolha a matéria ou o capítulo. O navegador lê PDFs de até 20 MB e 200 páginas, reconhece texto em páginas digitalizadas (português e inglês) e envia ao servidor até seis trechos relevantes. A leitura de digitalizações é local, mostra a página em processamento e pode ser cancelada. O arquivo fica na memória da página enquanto a sessão está aberta. Reanexe ao recarregar a página ou trocar de sessão. Com Ollama, o processamento fica no computador que roda o Estudyng. Com a OpenAI configurada, os trechos seguem para o provedor. Confira números, fórmulas e gabaritos quando a digitalização estiver pouco nítida.
- **IA opcional.** Configure `OPENAI_API_KEY` no ambiente do servidor ou no arquivo `.env` e reinicie o processo. `ESTUDYNG_MODEL` permite escolher o modelo, com `gpt-5-mini` como padrão. O servidor envia o pedido, o histórico recente e o desempenho da sessão à API. Sem a chave, a Biblioteca local oferece atividades prontas de Java, matemática, português, história e ciências.

- **Trilhas.** 15 aulas em quatro módulos, com exemplos, leitura linha a linha, síntese e atividades relacionadas.
- **Prática.** 60 exercícios, incluindo os dez enunciados do professor e o sistema de contas. A correção executa casos públicos e ocultos. Nos exercícios com contrato de classes, também usa reflexão e testes comportamentais em Java.
- **IDE.** CodeMirror com abas, arquivos múltiplos, entrada padrão, seleção de classe principal, terminal e marcações do compilador. O nome do arquivo Java deve corresponder ao nome da classe pública.
- **UML.** 15 diagramas com implementação validada pelo mesmo executor. O sentido inverso fornece código, espaço para registrar uma interpretação e um diagrama de referência para revisão manual.
- **Simulados.** Cinco provas de 0 a 10, com cronômetro, histórico e distribuição de 10% teórico e 90% prático. O modo manuscrito libera a execução na entrega. A resposta discursiva usa uma rubrica de termos e a questão de correção usa um fragmento esperado.
- **Programação no papel.** Editor vazio e avaliação ao entregar. Os erros voltam ao histórico e abastecem as sugestões do tutor.
- **Revisão.** O Professor Virtual usa regras locais para explicar mensagens reais do compilador e resultados dos testes. As soluções são abertas sob demanda. A folha de consulta tem frente, verso, edição de blocos e impressão A4 em duas colunas.

O navegador salva projetos, respostas, entregas, aulas concluídas e histórico em armazenamento local. Navegação anônima, limpeza dos dados do site e mudança de navegador ou de origem afetam o acesso ao progresso. O tempo de estudo conta intervalos com a página visível e em foco. O simulado é um ambiente individual de treino. O modo manuscrito controla as ferramentas na interface, sem fiscalização externa.

## Arquitetura

`src/` contém o frontend React/TypeScript, as aulas, a interface de exercícios e a persistência local. `server/catalog.mjs` mantém os exercícios, saídas esperadas e programas de verificação. A API autenticada do catálogo omite soluções e casos ocultos. `server/index.mjs` serve o build e recebe as requisições de compilação e correção. `server/auth.mjs` cuida do SQLite, dos hashes scrypt com sal individual, dos limites de tentativas e das sessões de 14 dias.

Cada execução inicia um contêiner descartável com JDK 21. O arquivo de entrada é entregue ao contêiner sem montar diretórios do host. A execução usa usuário sem privilégios, rede desabilitada, raiz somente leitura, sistema temporário limitado, descarte de capabilities, limite de memória, CPU, processos, tempo e saída. O servidor limita envios e concorrência e retorna indisponibilidade quando o Docker falha. O serviço foi preparado para uso pessoal e deve ficar atrás da prévia autenticada ou em um ambiente local privado.

## Verificar

O [Estudyng publicado](https://estudyng.onrender.com/) tem uma [rota de disponibilidade](https://estudyng.onrender.com/healthz). O [histórico de deploys no GitHub](https://github.com/PedroHenriMende/estudyng/deployments) mostra qual commit foi publicado.

| Serviço | Onde conferir |
| --- | --- |
| Render | [Painel](https://dashboard.render.com/), serviço `estudyng`, abas **Events** e **Logs**. A configuração do serviço está no [Blueprint](render.yaml). |
| Neon | [Console](https://console.neon.tech/). O Postgres de produção guarda contas, sessões e itens de estudo. O [esquema e as consultas](server/auth-store.mjs) estão no repositório. |
| Cloudflare Workers AI | [Painel](https://dash.cloudflare.com/), área **Workers AI**. A [integração](server/study.mjs) usa o GPT-OSS 20B na edição publicada. |
| Brevo | [Painel](https://app.brevo.com/), área de e-mails transacionais. A [integração](server/email.mjs) envia os links de confirmação e acesso. |
| Ollama | [Modelos instalados neste computador](http://127.0.0.1:11434/api/tags), com o Ollama rodando. A edição local pode usar o Qwen3. |

Para conferir o histórico em outro dispositivo, entre como aluno, envie uma pergunta e crie uma trilha com uma etapa concluída. Entre com a mesma conta em outro navegador ou em uma janela privada e abra **Tutor → Mostrar todas as conversas** e **Projetos e trilhas**. A conversa, a resposta e a etapa devem reaparecer depois da sincronização.

Para conferir a IA em produção, entre como professor e gere uma apresentação, um guia e uma prova com um tema fictício. Em cada aba, abra a seção **Seus materiais** após recarregar e confira os slides, as seções do guia e o gabarito da prova.

Na validação em produção da revisão `493dd9e`, as contas de teste receberam os e-mails de confirmação. Uma segunda sessão autenticada, sem dados locais, recuperou a conversa com resposta do Workers AI e a trilha com a etapa concluída. O Workers AI gerou e salvou uma apresentação de cinco slides, um guia de cinco seções e provas objetivas, mistas e discursivas com gabarito. A segunda sessão foi testada pela API, sem acesso a outro computador físico.

```sh
npm run build
npm run build:live
npm test
```

A suíte valida cadastro, e-mail duplicado, limite de tentativas, sessão após reconexão ao banco, expiração, logout e proteção de rotas. Também cobre o tutor, a execução de Java e os casos das 60 soluções de referência. A execução completa inclui várias inicializações de contêiner e pode levar alguns minutos.
