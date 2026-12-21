import { createContext, useContext, useEffect, useState } from 'react';

export type Files = Record<string,string>;
export type Diagram = {
  boxes:{name:string;fields:string[];methods:string[]}[];
  relation:'associação'|'herança';from:string;to:string;other?:string;left?:string;right?:string;
};
export type Exercise = {
  id:string;title:string;context:string;prompt:string;group:number;module:number;
  difficulty:string;minutes:number;concepts:string[];criteria:string[];hints:string[];
  files:string[];example:{input:string;expected:string};tests:string[];hidden:number;diagram?:Diagram;
};
export type TestResult = {name:string;hidden:boolean;status:string;input?:string;expected?:string;actual?:string;error?:string};
export type Grade = {passed:number;total:number;results:TestResult[]};
export type Run = {out:string;err:string;status:string};
export type Attempt = {id:string;at:number;passed:number;total:number;files:Files;results:TestResult[];mode:string};
export type ExamRecord={name:string;at:number;score:number;localProjects?:Record<string,Files>;review:{label:string;earned:number;max:number;detail:string;exerciseId?:string}[]};
export type ExamSession={index:number;mode:string;end:number;minutes:number;answers:string[];projects:Record<string,Files>};
export type Progress = {lessons:string[];attempts:Attempt[];exams:ExamRecord[];seconds:number;exam?:ExamSession};
export const initial:Progress = {lessons:[],attempts:[],exams:[],seconds:0};
export const StudyStorage = createContext('javalab.');
export const localEdition = import.meta.env.MODE === 'live';
export const browserJava = !localEdition && import.meta.env.VITE_JAVA_IN_BROWSER === '1';
export const localJavaNotice = 'A execução e a correção automática de Java estão disponíveis na edição com servidor.';

export function useStored<T>(key:string,initial:T) {
  const prefix=useContext(StudyStorage);
  const storageKey=(key==='theme'?'javalab.':prefix)+key;
  const [value,setValue] = useState<T>(() => {
    try { const saved=localStorage.getItem(storageKey); return saved===null?initial:JSON.parse(saved); }
    catch { return initial; }
  });
  useEffect(()=>{
    try { localStorage.setItem(storageKey,JSON.stringify(value)); }
    catch { window.dispatchEvent(new Event('javalab.storage')); }
  },[value,storageKey]);
  return [value,setValue] as const;
}

export class ApiError extends Error {
  constructor(message:string,readonly status:number) {super(message);}
}

export async function api<T>(path:string,body?:object,signal?:AbortSignal):Promise<T> {
  if (import.meta.env.MODE==='live') {
    const { localRequest }=await import('./local');
    return localRequest<T>(path,body);
  }
  const response = await fetch('/api/'+path,body?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal
  }:{signal});
  if (!response.ok) {
    if (response.status===401&&!path.startsWith('auth/')) window.dispatchEvent(new Event('estudyng.session.expired'));
    const json=await response.json().catch(()=>({error:'Servidor indisponível.'}));
    throw new ApiError(json.error || 'Servidor indisponível.',response.status);
  }
  return response.json();
}
export const statusNames:Record<string,string> = {
  ok:'Execução concluída',pass:'Aprovado',wrong:'Saída incorreta',requirement:'Requisito não atendido',
  compile_error:'Erro de compilação',runtime_error:'Erro de execução',timeout:'Tempo limite excedido',
  output_limit:'Limite de saída excedido',unavailable:'Executor indisponível'
};
export const todayDate = new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short'});
export const examScore=(record:ExamRecord)=>record.score.toFixed(2).replace('.',',')+(record.localProjects?' / 2,5 na revisão teórica':' / 10');
export const daysToExam = () => Math.max(0,Math.ceil((Date.UTC(2026,11,7)-Date.parse(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date())+'T00:00:00Z'))/86400000));
export const completed = (p:Progress) => new Set(p.attempts.filter(a=>a.passed===a.total && a.total>0).map(a=>a.id));
export const latestError = (a:Attempt) => a.results.find(r=>r.status!=='pass'&&r.error)?.error ?? '';
export function diagnosis(error:string,status:string) {
  const patterns: [RegExp,string,string,string][] = [
    [/';' expected|semicolon/i,'Ponto e vírgula','A instrução está sem o terminador que o compilador esperava.','Confira atribuições, chamadas e return na linha indicada e na anterior.'],
    [/reached end of file|illegal start|class, interface, enum/i,'Chaves','Os blocos do código podem estar abertos, fechados cedo ou em posição inválida.','Associe cada { à sua } e revise a indentação.'],
    [/missing return/i,'Retornos','Há um caminho sem resultado em um método com retorno.','Verifique o caso em que todas as condições são falsas.'],
    [/private access/i,'Encapsulamento','O código tentou acessar um membro privado fora do seu contexto.','Use uma operação pública da classe responsável.'],
    [/super\(|constructor|invalid method declaration/i,'Construtores','A declaração ou chamada do construtor não corresponde ao tipo ou aos argumentos disponíveis.','Confira nome, ausência de retorno, this e parâmetros enviados a super.'],
    [/incompatible types/i,'Tipos','O tipo do valor não combina com o destino ou com o retorno declarado.','Anote o tipo de cada expressão antes de considerar uma conversão.'],
    [/cannot find symbol|NoSuchField|NoSuchMethod/i,'Identificadores','O Java não encontrou o nome ou assinatura usados no contexto.','Compare as maiúsculas, o escopo e a assinatura com o enunciado.'],
    [/IndexOutOfBounds/i,'Índices','O índice solicitado está fora dos limites da estrutura.','Faça um teste com a estrutura vazia e outro com um só elemento.'],
    [/InputMismatch|NoSuchElement/i,'Scanner','O tipo ou a quantidade de dados lidos não corresponde à entrada.','Confira a ordem dos tokens, as quebras de linha e o separador decimal.']
  ];
  const match=patterns.find(([re])=>re.test(error));
  if (match) return {topic:match[1],why:match[2],tip:match[3]};
  if (status==='wrong') return {topic:'Regras de negócio',why:'A saída divergiu do resultado esperado.',tip:'Compare os valores linha a linha e revise as condições de fronteira.'};
  if (status==='requirement') return {topic:'Estrutura de classes',why:'Uma assinatura, visibilidade ou regra da classe divergiu do contrato.',tip:'Confira os tipos e o comportamento solicitado ao instanciar as classes.'};
  if (status==='timeout') return {topic:'Laços',why:'O tempo limite do executor foi atingido.',tip:'Verifique se o laço modifica a condição de parada a cada passo.'};
  return {topic:statusNames[status]||'Revisão',why:'O executor registrou este resultado na última tentativa.',tip:'Confira o diagnóstico original e reproduza o caso com a menor entrada possível.'};
}
