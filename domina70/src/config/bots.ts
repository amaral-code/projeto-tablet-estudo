/**
 * O jeito de cada rival e os níveis. Jeito e nível só mudam a decisão: nunca dão recurso, força, visão ou velocidade.
 * Rival vê o que a pessoa vê e anda com o mesmo comando dela.
 */
export type StyleId = 'terras' | 'fortaleza' | 'bichos' | 'ataque' | 'emboscada' | 'vinganca' | 'ilhas';

export interface BotProfile {
  /** `equilibrado` não joga contra ninguém: é o piloto dos testes e das medidas. */
  id: StyleId | 'equilibrado';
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

const EVEN: BotProfile = {
  id: 'equilibrado', expand: 1, gather: 1, recruit: 1, tame: 1, upgrade: 1, attack: 1, defend: 1, courage: 1.15, patienceSec: 480, tameChance: 0.7,
};

/** Pesos de cada jeito. O que cada um faz de só seu está em `HABITS` e em `src/ai/habits.ts`. */
export const BOT_PROFILES: Record<StyleId | 'equilibrado', BotProfile> = {
  equilibrado: EVEN,
  /** Não para de erguer posto. */
  terras: { ...EVEN, id: 'terras', expand: 1.08, gather: 1.05, recruit: 1.12, upgrade: 1.1 },
  /** Muralha, torre na fronteira e casa bem guardada. */
  fortaleza: { ...EVEN, id: 'fortaleza', upgrade: 0.86, expand: 0.82, recruit: 0.9, tame: 0.85, defend: 1.1, attack: 0.8, courage: 1.4, patienceSec: 540 },
  /** Vive atrás de bicho para domar. */
  bichos: { ...EVEN, id: 'bichos', tame: 1.25, recruit: 0.65, expand: 0.9, tameChance: 1 },
  /** Vai cedo em cima do vizinho mais fraco. */
  ataque: { ...EVEN, id: 'ataque', attack: 1.06, recruit: 1.1, upgrade: 1.05, courage: 1.08, patienceSec: 330 },
  /** Espera o outro se distrair. */
  emboscada: { ...EVEN, id: 'emboscada', upgrade: 1.12 },
  /** Não esquece quem bateu nele. */
  vinganca: { ...EVEN, id: 'vinganca', recruit: 1.1, upgrade: 1.08, defend: 1.15 },
  /** Toma as ilhas primeiro. */
  ilhas: { ...EVEN, id: 'ilhas', upgrade: 1.04 },
};
export const STYLE_IDS = (Object.keys(BOT_PROFILES) as (StyleId | 'equilibrado')[]).filter((id): id is StyleId => id !== 'equilibrado');

/** O comportamento que só aquele jeito tem. Distâncias em células, tempos em segundos. */
export const HABITS = {
  /** Junta madeira para tantos postos antes de sair, e prefere o terreno com mais chão livre em volta. */
  terras: { posts: 1.5, open: 0.25, around: 11 },
  /** Torre primeiro no posto mais perto de um rival, e posto só até onde dá para voltar e defender. */
  fortaleza: { border: 0.6, leash: 21, away: 4.5 },
  /** Vai atrás de bicho mais longe, sem achar caro andar; encara gigante com menos bando e guarda comida para domar. */
  bichos: { reach: 26, step: 0.18, giantBand: 6, larder: 1.3 },
  /** Escolhe uma presa e insiste nela: nota a mais para ela, a menos para os outros. */
  ataque: { prey: 1.2, other: 2.2 },
  /** Quem está longe de casa, caído ou apanhando está distraído. Contra ele tem mais coragem; contra atento, menos e pouca vontade. */
  emboscada: { away: 24, bold: 0.82, shy: 1.12, prize: 1, calm: 1.4 },
  /** Mágoa por construção atacada, quanto ela some por minuto e a partir de quanto ele larga o resto para dar o troco. */
  vinganca: { hit: 1, top: 6, fade: 2, from: 3, prize: 1.6, bold: 0.8, other: 0.8 },
  /** O mar não assusta: custo de atravessar, quanto vale uma ilha e quanto quer ficar nela até tomar tudo. */
  ilhas: { sail: 1, worth: 2.6, stay: 1.6 },
} as const;

/** O que todo rival faz, seja qual for o jeito. */
export const REACT = {
  /** Líder: tem esta fatia e tantas vezes a do segundo. Vira alvo de todos, seja pessoa ou rival. */
  leader: { share: 0.36, over: 1.3, prize: 2.2, other: 1.4, bold: 0.85 },
  /** Casa que já apanhou vale mais para quem está por perto. */
  weakHouse: 3,
  /** Perdendo a briga por esta conta, volta para casa e larga aquele alvo por um tempo. */
  retreat: { value: 9.5, restSec: 22 },
  /** Sem chegar mais perto nem fazer nada por tanto tempo, desiste do ponto e passa outro tanto sem tentar de novo. */
  bored: { sec: 6, restSec: 25 },
  /** Quanto espera o bando juntar antes de encostar no muro. */
  gatherBandSec: 3.5,
} as const;

export type Difficulty = 'facil' | 'normal' | 'dificil';
export const LEVELS: readonly Difficulty[] = ['facil', 'normal', 'dificil'];

export interface Level {
  /** De quanto em quanto tempo decide, e quanto isso varia. */
  decideSec: number;
  jitterSec: number;
  /** Quantas vezes mais forte quer estar para atacar uma pessoa. Só o fácil tem. */
  mercy: number;
  /** Até quando não procura briga com a pessoa. Depois disto, também não procura se ela estiver sem bando. Zero: não se aplica. */
  truceSec: number;
  /** Erro de avaliação: cada opção é vista com até tanto a mais ou a menos. */
  blur: number;
  /** Quantas vezes mais forte o outro precisa estar para o rival recuar: menor é perceber mais cedo. */
  retreat: number;
  /** Sai de cima da marca no chão antes de o golpe cair. */
  sidestep: boolean;
}

/** Os níveis. O difícil decide mais depressa, erra menos a conta, recua na hora certa e sai da marca no chão. Só isso. */
export const DIFFICULTY: Record<Difficulty, Level> = {
  facil: { decideSec: 2.6, jitterSec: 1.2, mercy: 2.4, truceSec: 150, blur: 0.1, retreat: 2.2, sidestep: false },
  normal: { decideSec: 0.9, jitterSec: 0.4, mercy: 1, truceSec: 0, blur: 0.1, retreat: 1.7, sidestep: false },
  dificil: { decideSec: 0.4, jitterSec: 0.15, mercy: 1, truceSec: 0, blur: 0.02, retreat: 1.35, sidestep: true },
};

/** As três primeiras partidas da pessoa são fáceis. */
export const EASY_MATCHES = 3;
/** No automático: sobe com tantas vitórias seguidas; perder uma no difícil já volta ao normal, e duas no normal voltam ao fácil. */
export const LADDER = { up: 2, down: { dificil: 1, normal: 2 } } as const;
