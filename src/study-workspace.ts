import { useContext, useEffect, useRef, useState } from 'react';
import { api, ApiError, localEdition, StudyStorage, useStored } from './state';

type Item = { id: string };
type Kind = 'sessions' | 'projects' | 'materials' | 'games';
type Write<T>={item:T;previous:string|null};

function loadPending<T extends Item>(key:string) {
  try {
    const entries=JSON.parse(localStorage.getItem(key)??'[]') as Write<T>[];
    return new Map(entries.filter(entry=>typeof entry.item?.id==='string'&&(entry.previous===null||typeof entry.previous==='string'))
      .map(entry=>[entry.item.id,entry]));
  } catch {return new Map<string,Write<T>>();}
}

export function useStudyWorkspace<T extends Item>(kind: Kind, storageKey: string) {
  const [local, setLocal] = useStored<T[]>(storageKey, []);
  const backupKey=useContext(StudyStorage)+storageKey+'.outbox';
  const legacy = useRef(local);
  const [initialPending]=useState(()=>localEdition?new Map<string,Write<T>>():loadPending<T>(backupKey));
  const [remote, setRemote] = useState<T[]>(()=>[...initialPending.values()].map(entry=>entry.item));
  const saved = useRef(new Map<string,T>());
  const pending = useRef(initialPending);
  const writing = useRef(false);
  const lifetime = useRef<AbortController>(null);
  const [ready, setReady] = useState(localEdition);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [reloading, reload] = useState(0);
  const path = 'study/workspace/' + kind;

  useEffect(() => {
    if (localEdition) return;
    const controller = new AbortController();
    lifetime.current = controller;
    let loaded = false;
    async function load() {
      setError('');
      try {
        const items = await api<T[]>(path, undefined, controller.signal);
        const itemsById = new Map(items.map(item => [item.id,item]));
        for (const item of [...legacy.current].reverse()) {
          if (itemsById.has(item.id)) continue;
          await api(path, {item, previous:null}, controller.signal);
          itemsById.set(item.id,item);
        }
        controller.signal.throwIfAborted();
        saved.current = itemsById;
        const drafts=new Map([...pending.current].map(([id,entry])=>[id,entry.item]));
        setRemote([...drafts.values(),...[...itemsById.values()].filter(item=>!drafts.has(item.id))]);
        loaded = true;
        setReady(true);
        void flush();
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os dados da conta.');
      }
    }
    void load();
    const retryOnline=()=>void (loaded?flush():load());
    window.addEventListener('online',retryOnline);
    return () => {controller.abort();window.removeEventListener('online',retryOnline);};
  }, [path, reloading]);

  function persist(id:string,entry?:Write<T>,expected?:Write<T>) {
    try {
      const disk=loadPending<T>(backupKey);
      if(expected&&JSON.stringify(disk.get(id))!==JSON.stringify(expected))return true;
      if(entry)disk.set(id,entry);
      else disk.delete(id);
      localStorage.setItem(backupKey,JSON.stringify([...disk.values()]));
      return true;
    }
    catch {return false;}
  }

  async function flush() {
    if (writing.current||!pending.current.size) return;
    writing.current = true;
    setSyncing(true);
    setError('');
    try {
      while (pending.current.size) {
        const [id, entry] = pending.current.entries().next().value!;
        const signal = lifetime.current?.signal;
        signal?.throwIfAborted();
        try {await api(path,entry,signal);}
        catch(reason) {
          if(!(reason instanceof ApiError)||reason.status!==409||kind!=='sessions')throw reason;
          const remoteVersion=(await api<T[]>(path,undefined,signal)).find(item=>item.id===id);
          signal?.throwIfAborted();
          const latest=pending.current.get(id)??entry;
          const copy={...latest.item,id:crypto.randomUUID()};
          pending.current.delete(id);
          pending.current.set(copy.id,{item:copy,previous:null});
          if(remoteVersion)saved.current.set(id,remoteVersion);
          setRemote(items=>[copy,...(remoteVersion?[remoteVersion]:[]),...items.filter(item=>item.id!==id)]);
          persist(copy.id,pending.current.get(copy.id));
          persist(id,undefined,latest);
          continue;
        }
        signal?.throwIfAborted();
        saved.current.set(id,entry.item);
        const latest=pending.current.get(id);
        if(latest===entry){pending.current.delete(id);persist(id,undefined,entry);}
        else if(latest){
          const rebased={...latest,previous:JSON.stringify(entry.item)};
          pending.current.set(id,rebased);persist(id,rebased,latest);
        }
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar os dados da conta.');
    } finally {
      writing.current = false;
      setSyncing(false);
    }
  }

  function save(item: T) {
    const update = (items: T[]) => [item, ...items.filter(previous => previous.id !== item.id)];
    if (localEdition) return setLocal(update);
    setRemote(update);
    const queued=pending.current.get(item.id);
    const previous=saved.current.get(item.id);
    pending.current.set(item.id,{item,previous:queued?queued.previous:previous?JSON.stringify(previous):null});
    const durable=persist(item.id,pending.current.get(item.id));
    void flush();
    if(!durable)setError('O navegador está sem espaço para a cópia local. Aguarde a sincronização antes de sair.');
  }

  return { items:localEdition ? local : remote, ready, syncing, error, save, retry:() => {
    if (ready) void flush();
    else reload(count=>count+1);
  } };
}
