import type { HeroId } from './heroes';
import type { Mod } from './mods';

/** Relíquias: 1 de 3 por vez, valem só na partida. Tudo aqui é dado; quem faz acontecer é `sim/relics.ts`. */
export type RelicId =
  | 'corrente' | 'rastro' | 'estouro' | 'espinhos' | 'chance' | 'vampiro' | 'furia'
  | 'pressa' | 'alcateia' | 'enxame' | 'torre' | 'marreta' | 'colheita' | 'terra';
export type ComboId = 'fogos' | 'cometa' | 'tempestade' | 'fortaleza' | 'matilha';

/** A forma da moldura diz a família, para a escolha não depender só da cor. */
export type Family = 'luta' | 'defesa' | 'bando' | 'riqueza';

export const RELIC_RULES = {
  /** Primeira relíquia de todo mundo, em segundos. */
  firstSec: 60,
  cards: 3,
  /** Teto por partida, contando a do mercador. */
  max: 5,
  /** Trocar as três cartas, uma vez por partida. */
  swapCoin: 60,
  /** Escolha sem pausa: tempo até a primeira carta ser escolhida sozinha. */
  hurrySec: 8,
  /** A carta que fecha uma combinação aparece com esta força a mais no sorteio. */
  pairWeight: 2,
  firesMax: 40,
};

interface Spec {
  family: Family;
  color: string;
  mods?: Mod[];
}

export const RELICS = {
  /** A cada tantos golpes do herói, um raio salta em inimigos perto do alvo. */
  corrente: { family: 'luta', color: '#4FB6F2', every: 4, jumps: 2, damage: 10, reach: 3.6 },
  /** A arrancada deixa fogo no chão. */
  rastro: { family: 'luta', color: '#FF7A2B', sec: 3, perSec: 24, radius: 0.72 },
  /** Soldado que cai explode. */
  estouro: { family: 'bando', color: '#F2545B', damage: 9, radius: 1.5 },
  /** Quem bate de perto recebe parte de volta. */
  espinhos: { family: 'defesa', color: '#6FB53C', back: 0.22 },
  /** Em vez de cair, o herói levanta. */
  chance: { family: 'defesa', color: '#FFC21A', hp: 0.4, everySec: 60, safeSec: 1 },
  /** O herói recupera parte do dano que causa. */
  vampiro: { family: 'luta', color: '#C2185B', part: 0.1 },
  /** Ferido, bate mais forte. */
  furia: { family: 'luta', color: '#E23D4B', below: 0.45, mods: [{ stat: 'damage', who: 'hero', add: 0.55, when: 'wounded' }] },
  pressa: { family: 'luta', color: '#8A46D8', mods: [{ stat: 'cooldown', who: 'hero', add: -0.22 }] },
  alcateia: { family: 'bando', color: '#B8713C', mods: [{ stat: 'damage', who: 'beast', add: 0.25 }] },
  enxame: { family: 'bando', color: '#3D6BF0', mods: [{ stat: 'cost', who: 'soldier', add: -0.4 }] },
  torre: { family: 'defesa', color: '#7C86A3', mods: [{ stat: 'damage', who: 'tower', add: 0.6 }] },
  marreta: { family: 'luta', color: '#A35F30', mods: [{ stat: 'damage', who: 'all', add: 0.18, site: true }] },
  /** Um recurso extra a cada tantos golpes de coleta. */
  colheita: { family: 'riqueza', color: '#E8A21A', every: 2, extra: 1 },
  terra: {
    family: 'defesa',
    color: '#1FA35B',
    mods: [
      { stat: 'heal', who: 'all', add: 1.2, when: 'home' },
      { stat: 'speed', who: 'all', add: 0.12, when: 'home' },
    ],
  },
} satisfies Record<RelicId, Spec & Record<string, unknown>>;

export const RELIC_IDS = Object.keys(RELICS) as RelicId[];
export const relicMods = (id: RelicId): readonly Mod[] => (RELICS[id] as Spec).mods ?? [];

/** Duas relíquias que, juntas, ganham nome, efeito e um bônus pequeno. */
export const COMBOS = {
  /** A explosão que derruba alguém causa outra, uma vez. */
  fogos: { of: ['enxame', 'estouro'] },
  /** Acertar com o fogo adianta a arrancada. */
  cometa: { of: ['rastro', 'pressa'], dashSec: 0.5 },
  /** O raio salta em mais um. */
  tempestade: { of: ['corrente', 'furia'], jumps: 3 },
  /** Torres também devolvem dano. */
  fortaleza: { of: ['torre', 'espinhos'] },
  /** Animais também se curam com o dano que causam. */
  matilha: { of: ['alcateia', 'vampiro'] },
} satisfies Record<ComboId, { of: [RelicId, RelicId] } & Record<string, unknown>>;
export const COMBO_IDS = Object.keys(COMBOS) as ComboId[];

/** O que cada herói aproveita melhor. Só orienta a escolha dos bots. */
export const LIKES: Record<HeroId, readonly RelicId[]> = {
  novato: ['pressa', 'enxame'],
  padeiro: ['enxame', 'colheita'],
  pescadora: ['pressa', 'espinhos'],
  carteiro: ['rastro', 'enxame'],
  ferreira: ['marreta', 'torre'],
  pirata: ['estouro', 'corrente'],
  alquimista: ['pressa', 'vampiro'],
  cavaleira: ['furia', 'rastro'],
  cogumelo: ['enxame', 'espinhos'],
  robo: ['corrente', 'torre'],
  lenhadora: ['colheita', 'torre'],
  gladiador: ['corrente', 'vampiro'],
  arqueira: ['pressa', 'corrente'],
  maga: ['pressa', 'espinhos'],
  domador: ['alcateia', 'colheita'],
  demolidor: ['marreta', 'pressa'],
  ventania: ['rastro', 'terra'],
};
