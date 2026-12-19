import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUpRight, FolderOpen, ListChecks, Plus } from 'lucide-react';
import type { StudyProject } from './study-types';

type Props = {
  projects: StudyProject[];
  selected?: string;
  onSelect: (id?: string) => void;
  onSave: (project: StudyProject) => void;
  onStudy: (topic: string) => void;
  onPlan: (project: StudyProject) => void;
  onGenerate?: (project: StudyProject) => void;
  disabled: boolean;
};

const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(36)).join('-');

export function StudyProjects({ projects, selected, onSelect, onSave, onStudy, onPlan, onGenerate, disabled }: Props) {
  const [creating, setCreating] = useState(false);
  const project = projects.find(item => item.id === selected);
  const finished = project?.steps.filter(step => step.done).length ?? 0;

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const title = String(values.get('title') ?? '').trim();
    const goal = String(values.get('goal') ?? '').trim();
    if (!title) return;
    const id = newId();
    onSave({id, title, goal, steps:[]});
    onSelect(id);
    setCreating(false);
  }

  function addStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get('step') ?? '').trim();
    if (!project || !title || project.steps.length >= 30) return;
    onSave({...project, steps:[...project.steps,{id:newId(),title,done:false}]});
    event.currentTarget.reset();
  }

  return <section className="studio-sessions studio-projects" id="projetos" tabIndex={-1} aria-labelledby="studio-projects-heading" data-study-reveal>
    <div><h2 id="studio-projects-heading"><FolderOpen size={17}/> Projetos e trilhas</h2>
      <button type="button" aria-label="Novo projeto" aria-expanded={creating} disabled={disabled} onClick={() => setCreating(open=>!open)}><Plus size={18}/></button>
    </div>
    {creating && <form className="project-form" onSubmit={createProject}>
      <label>Nome do projeto<input name="title" maxLength={100} required placeholder="Ex.: Preparação para o ENEM"/></label>
      <label>Objetivo<input name="goal" maxLength={300} placeholder="Ex.: Revisar matemática em quatro semanas"/></label>
      <button className="btn tiny" type="submit" disabled={disabled}>Criar projeto</button>
    </form>}
    {(projects.length > 0 || project) && <label className="project-select">Projeto ativo<select value={selected ?? ''} disabled={disabled} onChange={event=>onSelect(event.target.value || undefined)}>
      <option value="">Estudo livre</option>
      {projects.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
    </select></label>}
    {!projects.length && !creating && <p>Organize conversas e monte uma trilha com as suas próprias etapas.</p>}
    {project && <div className="project-trail" key={project.id}>
      {project.goal && <p>{project.goal}</p>}
      <h3><ListChecks size={16}/> Minha trilha</h3>
      {project.steps.length > 0 && <><progress value={finished} max={project.steps.length} aria-label="Etapas concluídas"/>
        <p>{finished} de {project.steps.length} etapas concluídas</p></>}
      <ul>{project.steps.map(step => <li key={step.id}>
        <label><input type="checkbox" checked={step.done} disabled={disabled} onChange={event=>onSave({...project,
          steps:project.steps.map(item=>item.id===step.id?{...item,done:event.target.checked}:item)})}/>{step.title}</label>
        <button type="button" disabled={disabled} title="Estudar etapa" aria-label={'Estudar '+step.title} onClick={()=>onStudy(step.title)}><ArrowUpRight size={15}/></button>
        {step.activity&&<details><summary>Atividade</summary><p>{step.activity}</p></details>}
      </li>)}</ul>
      {project.steps.length < 30 && <form className="project-form project-add-step" onSubmit={addStep}>
        <input name="step" maxLength={140} aria-label="Nome da nova etapa" required placeholder="Próxima etapa da trilha"/>
        <button className="btn tiny" type="submit" disabled={disabled}>Adicionar</button>
      </form>}
      <button className="btn tiny" type="button" disabled={disabled} onClick={()=>onPlan(project)}>Pedir sugestões à IA <ArrowUpRight size={14}/></button>
      {onGenerate&&project.steps.length<30&&<button className="btn tiny" type="button" disabled={disabled} onClick={()=>onGenerate(project)}>Gerar etapas na trilha</button>}
    </div>}
  </section>;
}
