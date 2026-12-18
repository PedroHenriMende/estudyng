import { useEffect } from 'react';
import { BookOpen } from 'lucide-react';

const titles={sobre:'Sobre o Estudyng',privacidade:'Política de privacidade',termos:'Termos de uso'} as const;
type Page=keyof typeof titles;

export function PublicInfo({page}:{page:Page}) {
  const title=titles[page];
  useEffect(()=>{document.title=`${title} · Estudyng`;},[title]);
  return <main className="auth-page public-info">
    <article className="auth-pane">
      <a className="auth-brand" href="/sobre"><span><BookOpen size={21} aria-hidden="true"/></span><b>estudyng<i>.</i></b></a>
      <h1>{title}</h1>
      {page==='sobre'&&<>
        <p>O Estudyng é uma plataforma de estudo para alunos e professores. No tutor, você pode tirar dúvidas, pesquisar fontes, montar trilhas e usar trechos de apostilas para criar atividades.</p>
        <p>Alunos podem praticar com exercícios, uma IDE Java no navegador e minijogos. Professores podem preparar slides, questionários, provas e jogos com link para a turma.</p>
        <a className="btn primary" href="/#/entrar">Entrar no Estudyng</a>
      </>}
      {page==='privacidade'&&<>
        <h2>Login com Google</h2>
        <p>Ao escolher esse acesso, recebemos do Google o identificador da conta, o nome, o endereço de e-mail e a confirmação do endereço. Usamos esses dados para criar ou localizar sua conta verificada, iniciar a sessão e recuperar seus estudos salvos. O Estudyng não lê mensagens do Gmail, arquivos do Drive ou contatos. Os tokens do Google usados para o login não são armazenados.</p>
        <h2>Conta e estudos</h2>
        <p>Guardamos os dados do seu perfil, conversas, trilhas e materiais no banco do Estudyng. A senha, quando cadastrada, é guardada como hash. O navegador usa um cookie de sessão e pode guardar preferências, código e progresso de exercícios localmente.</p>
        <h2>Serviços usados pelo Estudyng</h2>
        <p>O Render hospeda a aplicação e o Neon hospeda o banco. A Brevo recebe o endereço necessário para enviar confirmações, recuperação e links de acesso. Quando você usa a IA, sua solicitação, contexto da conversa e trechos de documentos selecionados podem ser enviados à Cloudflare Workers AI. Na busca de fontes, a consulta é enviada à Wikipédia e ao Crossref.</p>
        <h2>Exclusão e contato</h2>
        <p>Você pode pedir acesso, correção ou exclusão dos dados da conta pelo e-mail de suporte. A exclusão da conta remove as conversas, trilhas e materiais armazenados no servidor. Para limpar os dados locais, use as configurações do navegador.</p>
        <p>Contato do Estudyng <a href="mailto:pittpetteri@gmail.com">pittpetteri@gmail.com</a>.</p>
      </>}
      {page==='termos'&&<>
        <p>O Estudyng oferece ferramentas para estudo e preparação de aulas. Confira as fontes, respostas e gabaritos antes de usar materiais gerados por IA em aulas ou avaliações.</p>
        <p>Envie apenas documentos que você pode usar e compartilhar. Quem receber um link de jogo da turma pode abri-lo sem entrar. Revise o conteúdo antes de compartilhar o link.</p>
        <p>Para dúvidas sobre o acesso ou os materiais, escreva para <a href="mailto:pittpetteri@gmail.com">pittpetteri@gmail.com</a>.</p>
      </>}
      <nav aria-label="Informações públicas">
        <a href="/sobre" aria-current={page==='sobre'?'page':undefined}>Sobre</a>
        <a href="/privacidade" aria-current={page==='privacidade'?'page':undefined}>Privacidade</a>
        <a href="/termos" aria-current={page==='termos'?'page':undefined}>Termos de uso</a>
      </nav>
    </article>
  </main>;
}
