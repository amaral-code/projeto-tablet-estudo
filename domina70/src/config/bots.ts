/**
 * Pesos de decisão dos bots. A dificuldade muda a velocidade de decisão e a coragem contra a pessoa, nunca recurso ou força.
 * A fase 1 usa um único perfil; as quatro personalidades entram na fase 2 como novos perfis.
 */
export interface BotProfile {
  id: string;
  expand: number;
  gather: number;
  recruit: number;
  tame: number;
  upgrade: number;
  attack: number;
  defend: number;
  /** Quanto precisa ser mais forte que o alvo para atacar. */
  courage: number;
  /** Até quando joga com cautela, em segundos. */
  patienceSec: number;
  /** Chance de domar em vez de caçar quando tem comida para as duas coisas. */
  tameChance: number;
}

export const BOT_PROFILES = {
  equilibrado: {
    id: 'equilibrado',
    expand: 1,
    gather: 1,
    recruit: 1,
    tame: 1,
    upgrade: 1,
    attack: 1,
    defend: 1,
    courage: 1.15,
    patienceSec: 480,
    tameChance: 0.7,
  },
} satisfies Record<string, BotProfile>;

export type Difficulty = 'facil' | 'normal';

/** `mercy`: quantas vezes mais forte o bot quer estar para atacar uma pessoa. Só as primeiras partidas têm. */
export const DIFFICULTY: Record<Difficulty, { decideSec: number; jitterSec: number; mercy: number }> = {
  facil: { decideSec: 2.6, jitterSec: 1.2, mercy: 2.4 },
  normal: { decideSec: 0.9, jitterSec: 0.4, mercy: 1 },
};

/** As três primeiras partidas da pessoa são fáceis. */
export const EASY_MATCHES = 3;
