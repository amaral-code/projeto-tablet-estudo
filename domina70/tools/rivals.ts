/** Os rivais de uma partida medida: o jeito de cada um sai de um sorteio que não anda junto com mapa nem personagem. */
import { BOT_PROFILES, STYLE_IDS, type Difficulty, type StyleId } from '../src/config/bots';
import { Bot } from '../src/ai/bot';
import { Rng } from '../src/sim/rng';

/** `only`: todos iguais, para medir um jeito sozinho; `equilibrado` é o piloto sem jeito nenhum. */
export function stylesOf(seed: number, empires: number, only = ''): (StyleId | 'equilibrado')[] {
  if (only) return Array.from({ length: empires }, () => only as StyleId);
  const deck = new Rng(seed * 101 + 13).shuffle([...STYLE_IDS]);
  return Array.from({ length: empires }, (_, i) => deck[i % deck.length]);
}

export function rivalsOf(seed: number, empires: number, level: Difficulty, only = ''): { bots: Bot[]; styles: string[] } {
  const styles = stylesOf(seed, empires, only);
  return { styles, bots: styles.map((id, i) => new Bot(i, BOT_PROFILES[id], level, seed)) };
}
