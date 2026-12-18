import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { Activity, ArrowRight, BarChart3, Box, ChevronLeft, ChevronRight, Clock3, GraduationCap, Layers3, X } from 'lucide-react';
import { completed, diagnosis, examScore, latestError, todayDate } from './state';
import type { Exercise, Progress } from './state';
import { lessons, modules } from './content';
import './design/progress-dashboard.css';

type Point={id:string;name:string;caption:string;value:number;detail:string};
type Dataset={id:string;name:string;points:Point[];empty:string};
const percent=(passed:number,total:number)=>total>0?Math.max(0,Math.min(100,Math.round(100*passed/total))):0;

function Chart({data,yaw=0,pitch=5,selected,onSelect}: {data:Dataset;yaw?:number;pitch?:number;selected?:string;onSelect?:(id:string)=>void}) {
  if(!data.points.length)return <p className="progress-chart-empty">{data.empty}</p>;
  return <div className="prism-frame" style={{'--chart-yaw':`${yaw}deg`,'--chart-pitch':`${pitch}deg`} as CSSProperties}>
    <div className="prism-axis" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
    <div className="prism-chart" role="group" aria-label={data.name} style={{'--chart-columns':data.points.length} as CSSProperties}>
      {data.points.map((point,index)=><button type="button" className="prism-point" key={point.id} onClick={()=>onSelect?.(point.id)}
        disabled={!onSelect} aria-pressed={onSelect?selected===point.id:undefined} aria-label={`${point.name}: ${point.value}%`}
        style={{'--prism-value':`${Math.max(point.value,1)}%`,'--point-delay':`${index*34}ms`} as CSSProperties}>
        <span className="prism-column" aria-hidden="true"><i className="prism-front"/><i className="prism-side"/><i className="prism-top"/></span>
        <small aria-hidden="true">{point.caption}</small>
      </button>)}
    </div>
  </div>;
}

function ChartDialog({data,onClose,initialPoint}: {data:Dataset;onClose:()=>void;initialPoint?:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const drag=useRef<{x:number;y:number;yaw:number;pitch:number;moved:boolean}|null>(null);
  const suppressClick=useRef(false);
  const [angle,setAngle]=useState({yaw:-16,pitch:12});
  const [selected,setSelected]=useState(initialPoint??data.points[0]?.id);
  const point=data.points.find(item=>item.id===selected);
  useEffect(()=>{if(dialog.current&&!dialog.current.open)dialog.current.showModal();},[]);
  function close(){dialog.current?.close();onClose();}
  function rotate(amount:number){setAngle(value=>({...value,yaw:Math.max(-42,Math.min(42,value.yaw+amount))}));}
  function start(event:PointerEvent<HTMLDivElement>){
    if(event.button!==0||!event.isPrimary)return;
    suppressClick.current=false;
    drag.current={x:event.clientX,y:event.clientY,...angle,moved:false};
  }
  return <dialog className="progress-dialog" ref={dialog} aria-labelledby="progress-chart-title" onCancel={event=>{event.preventDefault();close();}}>
    <header><div><h2 id="progress-chart-title">{data.name}</h2><p>Arraste o gráfico ou use as setas para girar.</p></div><button type="button" className="btn" aria-label="Fechar gráfico" onClick={close}><X size={19}/></button></header>
    <div className="progress-rotate" tabIndex={0} role="group" aria-label="Controles do gráfico 3D"
      onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();rotate(event.key==='ArrowLeft'?-8:8);}}}
      onPointerDown={start} onPointerMove={event=>{
        const initial=drag.current;if(!initial)return;
        if(!initial.moved){
          if(Math.abs(event.clientX-initial.x)+Math.abs(event.clientY-initial.y)<7)return;
          initial.moved=true;suppressClick.current=true;event.currentTarget.setPointerCapture(event.pointerId);
        }
        setAngle({yaw:Math.max(-42,Math.min(42,initial.yaw+(event.clientX-initial.x)/4)),pitch:Math.max(-12,Math.min(30,initial.pitch+(event.clientY-initial.y)/5))});
      }} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}
      onClickCapture={event=>{if(suppressClick.current){event.stopPropagation();suppressClick.current=false;}}}>
      <Chart data={data} {...angle} selected={selected} onSelect={setSelected}/>
    </div>
    <div className="chart-dialog-actions"><button type="button" className="btn" onClick={()=>rotate(-8)} aria-label="Girar à esquerda"><ChevronLeft size={17}/></button>
      <button type="button" className="btn" onClick={()=>rotate(8)} aria-label="Girar à direita"><ChevronRight size={17}/></button>
      {point&&<p aria-live="polite"><strong>{point.name} · {point.value}%</strong> · {point.detail}</p>}</div>
    {data.points.length>0&&<details className="chart-data"><summary>Ver valores do gráfico</summary><table><thead><tr><th>Registro</th><th>Percentual</th><th>Detalhes</th></tr></thead><tbody>
      {data.points.map(item=><tr key={item.id}><th scope="row">{item.name}</th><td>{item.value}%</td><td>{item.detail}</td></tr>)}
    </tbody></table></details>}
  </dialog>;
}

export function ProgressDashboard({progress,exercises}:{progress:Progress;exercises:Exercise[]}) {
  const [dataset,setDataset]=useState('modules');
  const [details,setDetails]=useState<{data:Dataset;point?:string}>();
  const graphRef=useRef<HTMLButtonElement>(null);
  const done=completed(progress);
  const graded=progress.exams.filter(exam=>!exam.localProjects);
  const average=graded.length?graded.reduce((sum,exam)=>sum+exam.score,0)/graded.length:0;
  const passed=progress.attempts.filter(attempt=>attempt.total>0&&attempt.passed===attempt.total).length;
  const prep=Math.round(25*progress.lessons.length/lessons.flat().length+45*done.size/60+30*average/10);
  const failed=progress.attempts.filter(attempt=>attempt.passed<attempt.total);
  const problems=Object.entries(failed.reduce<Record<string,number>>((topics,attempt)=>{
    const name=diagnosis(latestError(attempt),attempt.results.find(result=>result.status!=='pass')?.status??'').topic;
    topics[name]=(topics[name]??0)+1;return topics;
  },{})).sort((a,b)=>b[1]-a[1]);
  const next=exercises.find(exercise=>exercise.id===failed[0]?.id);
  const modulePoints=modules.map((module,index)=>{
    const count=lessons[index].filter(lesson=>progress.lessons.includes(lesson.id)).length;
    const tasks=exercises.filter(exercise=>exercise.module===index);
    return {id:module.slug,name:module.title,caption:`M${index+1}`,value:percent(count,lessons[index].length),
      detail:`${count}/${lessons[index].length} aulas${tasks.length?` · ${tasks.filter(task=>done.has(task.id)).length}/${tasks.length} exercícios`:''}`};
  });
  const datasets:Dataset[]=[
    {id:'modules',name:'Progresso por módulo',points:modulePoints,empty:'Nenhum módulo disponível.'},
    {id:'practice',name:'Evolução nas entregas',empty:'A evolução aparece após sua primeira entrega corrigida.',points:progress.attempts.filter(item=>item.total>0).slice(0,8).reverse().map((item,index)=>({
      id:`${item.at}-${index}`,name:exercises.find(exercise=>exercise.id===item.id)?.title??`Entrega ${index+1}`,caption:todayDate.format(item.at).slice(0,5),
      value:percent(item.passed,item.total),detail:`${item.passed}/${item.total} testes aprovados em ${todayDate.format(item.at)}`}))},
    {id:'exams',name:'Desempenho nos simulados',empty:'Nenhum simulado entregue.',points:progress.exams.slice(0,8).reverse().map((exam,index)=>({
      id:`${exam.at}-${index}`,name:exam.name,caption:todayDate.format(exam.at).slice(0,5),
      value:percent(exam.score,exam.localProjects?2.5:10),detail:`${examScore(exam)} · ${todayDate.format(exam.at)}`}))}
  ];
  const selected=datasets.find(item=>item.id===dataset)??datasets[0];
  const metrics=[
    {label:'Preparação estimada',value:prep+'%',note:'Aulas, exercícios e simulados',icon:Activity},
    {label:'Exercícios concluídos',value:`${done.size} / 60`,note:`${Math.max(0,60-done.size)} pendentes`,icon:Layers3},
    {label:'Taxa de aprovação',value:progress.attempts.length?`${percent(passed,progress.attempts.length)}%`:'—',note:`${progress.attempts.length} tentativas`,icon:GraduationCap},
    {label:'Estudo ativo',value:`${Math.floor(progress.seconds/60)} min`,note:graded.length?`Média nos simulados: ${average.toFixed(1).replace('.',',')}/10`:'Tempo registrado no navegador',icon:Clock3}
  ];
  return <section className="performance-dashboard" aria-labelledby="performance-heading">
    <header className="performance-lead"><div><p>Progresso de estudo</p><h1 id="performance-heading">Meu desempenho</h1></div><BarChart3 size={34} aria-hidden="true"/></header>
    <div className="performance-metrics">{metrics.map(({label,value,note,icon:Icon})=><article key={label}><span><Icon size={16}/> {label}</span><strong>{value}</strong><small>{note}</small></article>)}</div>
    <div className="performance-grid">
      <article className="performance-panel performance-chart-panel">
        <header><div><h2>{selected.name}</h2><p>Percentual por registro</p></div><button ref={graphRef} className="btn" type="button" onClick={()=>setDetails({data:selected})}><Box size={17}/> Abrir em 3D</button></header>
        <div className="performance-filters" role="group" aria-label="Dados do gráfico">{datasets.map((item,index)=><button type="button" className="btn" key={item.id}
          aria-pressed={dataset===item.id} onClick={()=>setDataset(item.id)}>{['Módulos','Entregas','Simulados'][index]}</button>)}</div>
        <Chart key={selected.id} data={selected} onSelect={id=>setDetails({data:selected,point:id})}/>
      </article>
      <article className="performance-panel performance-review"><h2>Prioridades de revisão</h2>
        {problems.length?<ol>{problems.slice(0,5).map(([topic,count])=><li key={topic}><span>{topic}</span><b>{count}</b></li>)}</ol>:<p>Os pontos de revisão aparecem após as primeiras entregas com erros.</p>}
        {next&&<a className="btn" href={'#/exercicios/'+next.id}>Revisar {next.title} <ArrowRight size={16}/></a>}
        <h3>Histórico de simulados</h3>
        {progress.exams.length?<ul>{progress.exams.slice(0,5).map((exam,index)=><li key={`${exam.at}-${index}`}><b>{exam.name}</b><span>{examScore(exam)} · {todayDate.format(exam.at)}</span></li>)}</ul>:<p>Nenhum simulado entregue.</p>}
      </article>
      <article className="performance-panel performance-modules"><h2>Módulos</h2><div>{modulePoints.map(point=><button type="button" key={point.id} onClick={()=>setDetails({data:datasets[0],point:point.id})}>
        <b>{point.name}</b><span>{point.detail}</span><progress value={point.value} max={100} aria-label={point.name}/></button>)}</div></article>
    </div>
    <p className="performance-note">Dados das aulas, entregas e simulados deste navegador. A preparação estimada usa 25% de aulas, 45% de exercícios e 30% de simulados.</p>
    {details&&<ChartDialog data={details.data} initialPoint={details.point} onClose={()=>{setDetails(undefined);graphRef.current?.focus();}}/>}
  </section>;
}
