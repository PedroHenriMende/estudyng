import { useEffect, useRef, useState } from 'react';
import { api, localEdition, useStored } from './state';

type Item = { id: string };
type Kind = 'sessions' | 'projects' | 'materials' | 'games';

export function useStudyWorkspace<T extends Item>(kind: Kind, storageKey: string) {
  const [local, setLocal] = useStored<T[]>(storageKey, []);
  const legacy = useRef(local);
  const [remote, setRemote] = useState<T[]>([]);
  const saved = useRef(new Map<string,T>());
  const pending = useRef(new Map<string,T>());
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
        setRemote([...itemsById.values()]);
        setReady(true);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os dados da conta.');
      }
    }
    void load();
    return () => controller.abort();
  }, [path, reloading]);

  async function flush() {
    if (writing.current) return;
    writing.current = true;
    setSyncing(true);
    setError('');
    try {
      while (pending.current.size) {
        const [id, item] = pending.current.entries().next().value!;
        const signal = lifetime.current?.signal;
        signal?.throwIfAborted();
        const previous = saved.current.get(id);
        await api(path, {item, previous:previous ? JSON.stringify(previous) : null}, signal);
        saved.current.set(id,item);
        if (pending.current.get(id) === item) pending.current.delete(id);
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
    pending.current.set(item.id,item);
    void flush();
  }

  return { items:localEdition ? local : remote, ready, syncing, error, save, retry:() => {
    if (ready) void flush();
    else reload(count=>count+1);
  } };
}
