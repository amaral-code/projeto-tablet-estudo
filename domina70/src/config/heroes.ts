/** Os heróis da loja. Cada um tem um poder próprio; o resto (vida, velocidade, dano) é igual para todos. */
export type HeroId = 'novato' | 'lenhadora' | 'gladiador' | 'arqueira' | 'maga' | 'domador' | 'demolidor' | 'ventania';
export const HERO_IDS: readonly HeroId[] = ['novato', 'lenhadora', 'gladiador', 'arqueira', 'maga', 'domador', 'demolidor', 'ventania'];
export const OUTFITS = 3;

export interface HeroSpec {
  /** Preço na loja, em ouro ganho jogando. Zero é de graça. */
  price: number;
  cooldownSec: number;
  /** Alcance do poder, em células. */
  radius: number;
  /** Dano, cura ou quantidade, conforme o poder. */
  amount: number;
  durationSec: number;
  /** Perigoso para os outros: marca a área no chão meio segundo antes de valer. */
  warns: boolean;
}

export const HEROES: Record<HeroId, HeroSpec> = {
  /** Lanche: recupera vida e a do bando. */
  novato: { price: 0, cooldownSec: 24, radius: 4, amount: 55, durationSec: 0, warns: false },
  /** Machadada: golpeia de uma vez todas as árvores, pedras e moitas em volta. */
  lenhadora: { price: 150, cooldownSec: 24, radius: 3.8, amount: 3, durationSec: 0, warns: false },
  /** Giro da espada: acerta todo inimigo em volta. */
  gladiador: { price: 250, cooldownSec: 15, radius: 3.1, amount: 36, durationSec: 0, warns: true },
  /** Chuva de flechas: acerta os oito inimigos mais próximos, de longe. */
  arqueira: { price: 300, cooldownSec: 20, radius: 6.6, amount: 21, durationSec: 0, warns: true },
  /** Nevasca: congela os inimigos em volta. */
  maga: { price: 400, cooldownSec: 21, radius: 4.6, amount: 14, durationSec: 3, warns: true },
  /** Amizade: o animal mais próximo se acalma e aceita ser domado. Gigante só perde parte da vida. */
  domador: { price: 400, cooldownSec: 27, radius: 6, amount: 0.35, durationSec: 0, warns: false },
  /** Bomba: arrebenta muralha, torre e casa em volta. */
  demolidor: { price: 500, cooldownSec: 24, radius: 3.4, amount: 170, durationSec: 0, warns: true },
  /** Vento a favor: herói e bando correm mais. */
  ventania: { price: 350, cooldownSec: 20, radius: 0, amount: 1.5, durationSec: 6, warns: false },
};

/** Bônus de velocidade ganho na loja. Só vale contra bots: nunca decide partida entre pessoas. */
export const SPEED_PERK = 1.08;
