import type { Match } from './types';

/**
 * Duplas. Cada império joga por um time; sem duplas, cada um é o seu. Aliado não apanha, a terra dos dois soma e a vitória é dos
 * dois. As cores parceiras são as que mais se parecem: azul e roxo, vermelho e rosa, verde e laranja.
 */
export const DUOS = [0, 1, 2, 0, 2, 1] as const;

/** O mesmo dono, ou parceiro dele. Animal solto só é aliado de animal solto. */
export function allied(m: Match, a: number, b: number): boolean {
  return a === b || (a >= 0 && b >= 0 && m.empires[a].team === m.empires[b].team);
}

/** O parceiro, ou -1 para quem joga sozinho. */
export function mateOf(m: Match, id: number): number {
  for (const e of m.empires) if (e.id !== id && e.team === m.empires[id].team) return e.id;
  return -1;
}

/** Células do time inteiro. */
export function teamCells(m: Match, id: number): number {
  let cells = 0;
  for (const e of m.empires) if (e.team === m.empires[id].team) cells += e.cells;
  return cells;
}

/** Parte do mapa que é do time: é ela que vence a partida. */
export function teamShare(m: Match, id: number): number {
  return teamCells(m, id) / m.map.conquerable;
}

/** Quantos times ainda têm casa de pé. */
export function teamsAlive(m: Match): number {
  let n = 0;
  m.empires.forEach((e, i) => {
    if (e.alive && !m.empires.some((o, k) => k < i && o.alive && o.team === e.team)) n++;
  });
  return n;
}

/** Uma casa para cada um, com os parceiros vizinhos: entre todos os jeitos de juntar, o que soma menos distância. */
export function pairSeats(teams: readonly number[], seats: readonly number[], far: (a: number, b: number) => number): number[] {
  let best = seats.slice();
  let bestD = Infinity;
  const pairs: number[][] = [];
  const walk = (left: number[], sum: number) => {
    if (sum >= bestD) return;
    if (left.length === 0) {
      bestD = sum;
      best = teams.map((t, i) => pairs[t][teams.indexOf(t) === i ? 0 : 1]);
      return;
    }
    const [a, ...rest] = left;
    for (const b of rest) {
      pairs.push([a, b]);
      walk(rest.filter((k) => k !== b), sum + far(a, b));
      pairs.pop();
    }
  };
  walk(seats.slice(), 0);
  return best;
}
