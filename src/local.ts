import { localReply } from '../server/study.mjs';
import { localJavaNotice } from './state';
import type { Exercise, Files } from './state';
import type { StudyMode } from './study-types';

type LocalCatalog = { exercises: Exercise[]; solutions: Record<string, Files> };
let catalog: Promise<LocalCatalog> | undefined;

function loadCatalog() {
  catalog ??= fetch(new URL('local-catalog.json', document.baseURI)).then(response=>{
    if (!response.ok) throw new Error('Não foi possível carregar o material de Java desta edição.');
    return response.json() as Promise<LocalCatalog>;
  }).catch((error: unknown)=>{
    catalog=undefined;
    throw error;
  });
  return catalog;
}

export async function localRequest<T>(path: string, body?: object): Promise<T> {
  if (path==='exercises') return (await loadCatalog()).exercises as T;
  if (path==='solution') {
    const id=(body as { id?: string })?.id;
    const { solutions }=await loadCatalog();
    if (!id || !Object.hasOwn(solutions,id)) throw new Error('Solução indisponível.');
    return solutions[id] as T;
  }
  if (path==='study/status') return { source:'library' } as T;
  if (path==='study') {
    const request=body as { mode: StudyMode; messages: { role: string; content: string }[] };
    return localReply(request.mode,request.messages) as T;
  }
  throw new Error(localJavaNotice);
}
