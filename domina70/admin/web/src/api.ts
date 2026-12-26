import { useCallback, useEffect, useRef, useState } from 'react';

export class Expired extends Error {}

export async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  // Quando a entrada vence, o Access responde com um desvio para a tela de login.
  const r = await fetch(path, { method, redirect: 'manual', cache: 'no-store', ...(method === 'GET' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) }) });
  if (r.type === 'opaqueredirect' || r.status === 401 || (r.status === 403 && method === 'GET')) throw new Expired('Sua entrada venceu.');
  const data = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!r.ok || data === null) throw new Error(data?.error ?? 'O servidor não respondeu.');
  return data;
}

export type Trouble = 'expired' | 'offline' | null;

/** Busca agora, repete a cada `every` ms com a tela visível e guarda o último valor bom se a conexão cair. */
export function useLive<T>(path: string, every: number, sample: T | null): { data: T | null; trouble: Trouble; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [trouble, setTrouble] = useState<Trouble>(null);
  const [turn, setTurn] = useState(0);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  const busy = useRef(false);
  const example = sample !== null;
  useEffect(() => {
    if (example) return;
    let alive = true;
    const go = async () => {
      if (busy.current || document.hidden) return;
      busy.current = true;
      try {
        const d = await call<T>(path);
        if (alive) {
          setData(d);
          setTrouble(null);
        }
      } catch (e) {
        if (alive) setTrouble(e instanceof Expired ? 'expired' : 'offline');
      } finally {
        busy.current = false;
      }
    };
    void go();
    const timer = every ? setInterval(() => void go(), every) : 0;
    const seen = () => void go();
    document.addEventListener('visibilitychange', seen);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [path, every, example, turn]);
  return { data: sample ?? data, trouble: example ? null : trouble, reload };
}
