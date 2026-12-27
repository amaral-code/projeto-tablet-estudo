import type { Empire, Match } from './types';

/**
 * Conta embaralhada do passo e do sorteio da partida, para decidir vez sem favorecer assento nem combinar com ritmo fixo
 * ("de 8 em 8 passos", par ou ímpar). Repete igual em qualquer aparelho e não gasta sorteio.
 */
function mix(m: Match, salt: number): number {
  let h = Math.imul(m.tick * 16 + salt, 0x9e3779b1) ^ m.rng.state;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Chegou a vez deste império de fazer algo que se olha uma vez a cada `every` passos? */
export function beat(m: Match, empire: number, every: number): boolean {
  return mix(m, empire + 1) % every === 0;
}

/** O império da vez `k` neste passo: a fila começa em qualquer assento e anda para qualquer lado. */
export function inTurn(m: Match, k: number): Empire {
  const n = m.empires.length;
  const h = mix(m, 0);
  const from = (h >>> 1) % n;
  return m.empires[(h & 1 ? from + k : from - k + n) % n];
}
