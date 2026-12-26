/** O que uma conta guarda: só o que a pessoa ganhou. Opções do aparelho (som, idioma, qualidade) ficam nele. */
export interface Progress {
  gold: number;
  /** Heróis e roupas, no formato `heroi-roupa`. */
  owned: string[];
  hero: string;
  outfit: number;
  matches: number;
  wins: number;
  best: number;
  ads: number;
  /** Consumíveis no inventário: quantos de cada. */
  items: Record<string, number>;
}

export const START: Readonly<Progress> = { gold: 0, owned: ['novato-0'], hero: 'novato', outfit: 0, matches: 0, wins: 0, best: 0, ads: 0, items: {} };
export const PIECE = /^[a-z]{2,24}-\d{1,2}$/;
export const ITEM = /^[a-z]{2,24}$/;
export const MAX_ITEMS = 40;
export const MAX_PIECES = 400;
export const MAX_COUNT = 1e9;

export function progressOf(p: Progress): Progress {
  return { gold: p.gold, owned: [...p.owned], hero: p.hero, outfit: p.outfit, matches: p.matches, wins: p.wins, best: p.best, ads: p.ads, items: { ...p.items } };
}

/** Só nome curto com número inteiro maior que zero. O que não couber nisto fica de fora. */
export function cleanItems(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, n] of Object.entries(raw).slice(0, MAX_ITEMS)) if (ITEM.test(id) && Number.isInteger(n) && (n as number) > 0 && (n as number) <= MAX_COUNT) out[id] = n as number;
  return out;
}

/** O servidor não confia no que chega: fora do formato, recusa. */
export function cleanProgress(raw: unknown): Progress | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const counts = [r.gold, r.matches, r.wins, r.ads, r.outfit];
  if (!counts.every((n) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= MAX_COUNT)) return null;
  if (typeof r.best !== 'number' || !(r.best >= 0 && r.best <= 1)) return null;
  if (typeof r.hero !== 'string' || !PIECE.test(`${r.hero}-0`)) return null;
  if (!Array.isArray(r.owned) || r.owned.length > MAX_PIECES || !r.owned.every((o) => typeof o === 'string' && PIECE.test(o))) return null;
  // Conta de antes dos consumíveis vem sem a lista: começa vazia.
  return progressOf({ ...(r as unknown as Progress), owned: [...new Set(r.owned as string[])], items: cleanItems(r.items) });
}

export function sameProgress(a: Progress, b: Progress): boolean {
  return (
    a.gold === b.gold && a.matches === b.matches && a.wins === b.wins && a.best === b.best && a.ads === b.ads && a.hero === b.hero && a.outfit === b.outfit &&
    a.owned.length === b.owned.length && a.owned.every((o) => b.owned.includes(o)) &&
    [...new Set([...Object.keys(a.items), ...Object.keys(b.items)])].every((id) => (a.items[id] ?? 0) === (b.items[id] ?? 0))
  );
}

/**
 * Junta o que mudou aqui com o que mudou em outro aparelho. `base` é o último ponto em que os dois eram iguais:
 * soma-se só a diferença desde ali, para ouro nenhum sumir nem contar duas vezes.
 */
export function mergeProgress(base: Progress, mine: Progress, theirs: Progress): Progress {
  const sum = (k: 'gold' | 'matches' | 'wins' | 'ads') => Math.min(MAX_COUNT, Math.max(0, theirs[k] + mine[k] - base[k]));
  const items: Record<string, number> = {};
  for (const id of new Set([...Object.keys(theirs.items), ...Object.keys(mine.items)])) {
    const n = (theirs.items[id] ?? 0) + (mine.items[id] ?? 0) - (base.items[id] ?? 0);
    if (n > 0) items[id] = Math.min(MAX_COUNT, n);
  }
  return {
    gold: sum('gold'),
    owned: [...new Set([...theirs.owned, ...mine.owned])],
    hero: mine.hero,
    outfit: mine.outfit,
    matches: sum('matches'),
    wins: sum('wins'),
    best: Math.max(mine.best, theirs.best),
    ads: sum('ads'),
    items,
  };
}
