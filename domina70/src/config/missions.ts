/** De onde sai a contagem: um número da partida, partida terminada, vitória ou a maior fatia do mapa numa partida só. */
export type MissionCount =
  | 'postsBuilt' | 'tamed' | 'powers' | 'thronesTaken' | 'rafts' | 'towersTaken' | 'rares' | 'rides' | 'gifts' | 'recruited' | 'hunted' | 'evolved' | 'bosses'
  | 'matches' | 'wins' | 'share';

export type MissionId =
  | 'joga' | 'postos' | 'doma' | 'poder' | 'casa' | 'mapa20' | 'jangada' | 'torre' | 'raro' | 'monta'
  | 'vence' | 'presente' | 'bando' | 'mapa40' | 'cacada' | 'chefe' | 'casas3' | 'evolui';

/**
 * Missões: três abertas por vez, na ordem da lista. Terminou uma, entra a próxima, e depois da última a lista recomeça.
 * A contagem soma partida após partida e não tem prazo: faltar um dia não custa nada.
 */
export const MISSIONS: Record<MissionId, { count: MissionCount; goal: number; gold: number }> = {
  joga: { count: 'matches', goal: 1, gold: 30 },
  postos: { count: 'postsBuilt', goal: 60, gold: 40 },
  doma: { count: 'tamed', goal: 8, gold: 45 },
  poder: { count: 'powers', goal: 25, gold: 40 },
  casa: { count: 'thronesTaken', goal: 1, gold: 50 },
  mapa20: { count: 'share', goal: 20, gold: 45 },
  jangada: { count: 'rafts', goal: 6, gold: 40 },
  torre: { count: 'towersTaken', goal: 3, gold: 45 },
  raro: { count: 'rares', goal: 1, gold: 50 },
  monta: { count: 'rides', goal: 3, gold: 40 },
  vence: { count: 'wins', goal: 1, gold: 80 },
  presente: { count: 'gifts', goal: 1, gold: 45 },
  bando: { count: 'recruited', goal: 120, gold: 45 },
  mapa40: { count: 'share', goal: 40, gold: 70 },
  cacada: { count: 'hunted', goal: 25, gold: 45 },
  evolui: { count: 'evolved', goal: 2, gold: 50 },
  casas3: { count: 'thronesTaken', goal: 3, gold: 100 },
  chefe: { count: 'bosses', goal: 1, gold: 100 },
};
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];
export const MISSION_SLOTS = 3;
