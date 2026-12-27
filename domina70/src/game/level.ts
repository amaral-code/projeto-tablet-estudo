import { EASY_MATCHES, LADDER, type Difficulty } from '../config/bots';
import type { SaveData } from '../services/storage';

/**
 * Em que nível os rivais jogam. A pessoa escolhe nas opções; no automático, as três primeiras partidas são fáceis e depois
 * o nível sobe com vitórias seguidas e desce com derrotas seguidas. O nível de agora está sempre escrito na tela de início
 * e na apresentação dos rivais.
 */
export function levelOf(save: Pick<SaveData, 'matches' | 'rivals' | 'form'>): Difficulty {
  if (save.rivals !== 'auto') return save.rivals;
  return save.matches < EASY_MATCHES ? 'facil' : save.form.at;
}

/** Conta o resultado de uma partida terminada, já somada em `matches`. Devolve se o automático subiu ou desceu por causa dela. */
export function settleLevel(save: Pick<SaveData, 'matches' | 'rivals' | 'form'>, won: boolean): 'up' | 'down' | null {
  // Com nível escolhido à mão, ou ainda nas primeiras partidas, o automático não aprende nada.
  if (save.rivals !== 'auto' || save.matches <= EASY_MATCHES) return null;
  const f = save.form;
  f.run = won ? Math.max(0, f.run) + 1 : Math.min(0, f.run) - 1;
  const go = (at: Difficulty): void => {
    f.at = at;
    f.run = 0;
  };
  if (f.run >= LADDER.up && f.at !== 'dificil') {
    go(f.at === 'facil' ? 'normal' : 'dificil');
    return 'up';
  }
  if (f.at !== 'facil' && -f.run >= LADDER.down[f.at]) {
    go(f.at === 'dificil' ? 'normal' : 'facil');
    return 'down';
  }
  return null;
}
