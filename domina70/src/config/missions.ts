/** De onde sai a contagem: um número da partida, o que a pessoa tinha no fim dela ou como ela acabou. */
export type MissionCount =
  | 'postsBuilt' | 'tamed' | 'powers' | 'thronesTaken' | 'rafts' | 'towersTaken' | 'rares' | 'rides' | 'gifts' | 'recruited' | 'hunted' | 'evolved' | 'bosses'
  | 'postsTaken' | 'towersBuilt' | 'looted' | 'feasts' | 'drills' | 'dashes'
  | 'flights' | 'ships' | 'portals' | 'tatus'
  | 'house' | 'relics' | 'known'
  | 'matches' | 'wins' | 'podium' | 'standing' | 'share';

export type MissionId =
  | 'joga' | 'postos' | 'doma' | 'poder' | 'casa' | 'mapa20' | 'jangada' | 'torre' | 'raro' | 'monta'
  | 'vence' | 'presente' | 'bando' | 'mapa40' | 'cacada' | 'chefe' | 'casas3' | 'evolui'
  | 'rival' | 'corre' | 'matilha' | 'cartas' | 'ergue' | 'podio' | 'saque' | 'exercito' | 'cristais' | 'elite' | 'castelo' | 'obra' | 'banquete' | 'firme'
  // Só nas do dia, da semana e do mês (`config/pass.ts`).
  | 'voa' | 'navio' | 'portal' | 'tatu';

export interface Mission {
  count: MissionCount;
  /** Quanto fazer e quanto paga. A cada volta vale o par seguinte: o mesmo tema nunca volta com o mesmo número. */
  steps: readonly (readonly [goal: number, gold: number])[];
  /** Vale a melhor partida, sem somar uma com a outra. */
  best?: true;
  /** Pede a partida completa: na rápida não existe ou quase nunca acontece. Quem só joga a rápida recebe outra no lugar. */
  full?: true;
  /** Pode demorar muito para quem está começando: das abertas, só uma é assim. */
  hard?: true;
}

/**
 * Missões: três abertas por vez. A contagem soma partida após partida e não tem prazo: faltar um dia não custa nada.
 * Os tamanhos saíram do que um rival faz numa partida (3 completas e 6 rápidas): cada missão pede de uma a três.
 */
export const MISSIONS: Record<MissionId, Mission> = {
  joga: { count: 'matches', steps: [[1, 30], [3, 60], [2, 45], [4, 75]] },
  postos: { count: 'postsBuilt', steps: [[60, 40], [90, 55], [40, 30], [120, 70]] },
  doma: { count: 'tamed', steps: [[8, 45], [12, 60], [6, 35], [16, 80]] },
  poder: { count: 'powers', steps: [[25, 40], [40, 60], [20, 35], [60, 80]] },
  casa: { count: 'thronesTaken', steps: [[1, 50], [2, 75], [3, 100]], hard: true },
  mapa20: { count: 'share', steps: [[20, 45], [30, 60], [25, 50], [35, 70]], best: true },
  jangada: { count: 'rafts', steps: [[6, 40], [10, 50], [8, 45], [15, 65]] },
  torre: { count: 'towersTaken', steps: [[3, 45], [4, 60], [2, 35]], full: true },
  raro: { count: 'rares', steps: [[1, 50], [2, 70], [3, 100]] },
  monta: { count: 'rides', steps: [[3, 40], [5, 55], [4, 45], [8, 75]] },
  vence: { count: 'wins', steps: [[1, 80], [2, 90], [3, 100]], hard: true },
  presente: { count: 'gifts', steps: [[1, 45], [2, 65], [3, 90]] },
  bando: { count: 'recruited', steps: [[120, 45], [80, 35], [160, 60], [100, 40]] },
  mapa40: { count: 'share', steps: [[40, 70]], best: true, hard: true },
  cacada: { count: 'hunted', steps: [[25, 45], [15, 35], [30, 55], [20, 40]] },
  evolui: { count: 'evolved', steps: [[2, 50], [3, 70], [1, 35]] },
  casas3: { count: 'thronesTaken', steps: [[3, 100]], hard: true },
  chefe: { count: 'bosses', steps: [[1, 100]], full: true, hard: true },
  rival: { count: 'postsTaken', steps: [[30, 45], [50, 65], [20, 35], [70, 80]] },
  corre: { count: 'dashes', steps: [[100, 40], [150, 55], [80, 35]] },
  matilha: { count: 'tamed', steps: [[5, 45], [4, 40], [7, 65]], best: true },
  cartas: { count: 'relics', steps: [[4, 45], [5, 60], [3, 35]], best: true },
  ergue: { count: 'towersBuilt', steps: [[8, 50], [5, 35], [12, 70]] },
  podio: { count: 'podium', steps: [[1, 35], [2, 60], [3, 85]] },
  saque: { count: 'looted', steps: [[300, 50], [500, 70], [200, 40]] },
  exercito: { count: 'recruited', steps: [[40, 45], [30, 35], [50, 60]], best: true },
  cristais: { count: 'known', steps: [[4, 50], [3, 35], [5, 70]], best: true },
  elite: { count: 'drills', steps: [[3, 50], [2, 40], [5, 75]] },
  castelo: { count: 'house', steps: [[3, 45], [4, 70], [2, 30]], best: true },
  obra: { count: 'postsBuilt', steps: [[30, 45], [25, 40], [40, 60]], best: true },
  banquete: { count: 'feasts', steps: [[2, 50], [1, 35], [3, 65]], full: true },
  firme: { count: 'standing', steps: [[1, 40], [3, 85], [2, 60]], hard: true },
  voa: { count: 'flights', steps: [[3, 45]] },
  navio: { count: 'ships', steps: [[1, 60]] },
  portal: { count: 'portals', steps: [[2, 40]] },
  tatu: { count: 'tatus', steps: [[1, 60]] },
};
export const MISSION_SLOTS = 3;

/** A primeira volta, sempre nesta ordem: é por ela que se aprende o jogo. */
export const FIRST_ROUND: readonly MissionId[] = [
  'joga', 'postos', 'doma', 'poder', 'casa', 'mapa20', 'jangada', 'torre', 'raro', 'monta', 'vence', 'presente', 'bando', 'mapa40', 'cacada', 'evolui', 'casas3', 'chefe',
];
/**
 * Da segunda volta em diante, sem fim: a ordem é sorteada de novo em cada uma, primeiro a metade de cima e depois a de
 * baixo. Assim um tema só volta depois de pelo menos quinze outros, e quem acaba a primeira volta vê primeiro os novos.
 */
export const ROUND: readonly [readonly MissionId[], readonly MissionId[]] = [
  ['rival', 'corre', 'matilha', 'cartas', 'ergue', 'podio', 'saque', 'exercito', 'cristais', 'elite', 'castelo', 'obra', 'banquete', 'firme', 'monta'],
  ['joga', 'postos', 'doma', 'poder', 'casa', 'mapa20', 'jangada', 'torre', 'raro', 'vence', 'presente', 'bando', 'cacada', 'evolui', 'chefe'],
];
