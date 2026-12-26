import type { HeroId } from './heroes';

/**
 * Os poderes: cinco por herói lendário, quatro por épico e três pelos outros. O primeiro da lista é o de nascença; os outros estão em cristais espalhados
 * pelo mapa. Tudo aqui é dado; quem faz acontecer é `sim/powers.ts`, pelo tipo.
 */
export type PowerKind =
  /** Cura quem é do bando em volta. */
  | 'heal'
  /** Golpeia árvores, pedras e moitas em volta. */
  | 'chop'
  /** Acerta todo inimigo em volta; pode congelar, empurrar, puxar e quebrar construção. */
  | 'blow'
  /** Acerta os inimigos mais próximos, um por um, de longe. */
  | 'rain'
  /** O animal mais próximo se acalma. */
  | 'befriend'
  /** Herói e bando correm mais. */
  | 'haste'
  /** Herói e bando em volta levam menos dano. */
  | 'shield'
  /** Chegam soldados novos, até o limite, e o bando recupera um pouco. */
  | 'call'
  /** O bando bate mais forte por um tempo. */
  | 'rally'
  /** Fogo no chão. */
  | 'fire'
  /** Conserta posto, torre, casa e muralha em volta e cura o bando. */
  | 'mend';

export interface PowerSpec {
  hero: HeroId;
  kind: PowerKind;
  icon: PowerIcon;
  cooldownSec: number;
  /** Alcance, em células. */
  radius: number;
  /** Dano, cura, golpes, soldados ou fração, conforme o tipo. */
  amount: number;
  durationSec: number;
  /** Perigoso para os outros: marca a área no chão meio segundo antes de valer. */
  warns: boolean;
  /** Empurrão em células; negativo puxa. Até 2: mais que isso atravessaria uma muralha num passo só. */
  push?: number;
  /** Dano em construção. */
  wreck?: number;
  /** Quantos alvos marca, e o tamanho de cada marca. */
  marks?: number;
  spot?: number;
}

/** Desenho do botão. Dois poderes com o mesmo efeito, em heróis diferentes, podem dividir um desenho. */
export type PowerIcon =
  | 'lanche' | 'machado' | 'giro' | 'flechas' | 'neve' | 'amizade' | 'bomba' | 'vento'
  | 'panela' | 'banquete' | 'turma' | 'escudo' | 'tora' | 'conserto' | 'corneta' | 'terremoto' | 'flechona' | 'fogo'
  | 'armadilha' | 'cometa' | 'aurora' | 'mel' | 'manada' | 'foguete' | 'empurrao' | 'redemoinho' | 'rajada' | 'folhas' | 'brisa';

const calm = { warns: false } as const;
const danger = { warns: true } as const;

export const POWERS = {
  // Novato: acampamento e amigos.
  lanche: { hero: 'novato', kind: 'heal', icon: 'lanche', cooldownSec: 24, radius: 4, amount: 55, durationSec: 0, ...calm },
  panelaco: { hero: 'novato', kind: 'blow', icon: 'panela', cooldownSec: 17, radius: 3, amount: 22, durationSec: 0, push: 2, ...danger },
  piquenique: { hero: 'novato', kind: 'rally', icon: 'banquete', cooldownSec: 24, radius: 0, amount: 0, durationSec: 9, ...calm },
  turma: { hero: 'novato', kind: 'call', icon: 'turma', cooldownSec: 28, radius: 5, amount: 2, durationSec: 0, ...calm },
  cascadura: { hero: 'novato', kind: 'shield', icon: 'escudo', cooldownSec: 23, radius: 4.5, amount: 0.55, durationSec: 5, ...calm },

  // Padeiro: a turma luta de barriga cheia.
  fornada: { hero: 'padeiro', kind: 'rally', icon: 'banquete', cooldownSec: 23, radius: 0, amount: 0, durationSec: 10, ...calm },
  farinha: { hero: 'padeiro', kind: 'blow', icon: 'redemoinho', cooldownSec: 20, radius: 4, amount: 8, durationSec: 1.8, ...danger },
  bolo: { hero: 'padeiro', kind: 'heal', icon: 'lanche', cooldownSec: 23, radius: 4.5, amount: 50, durationSec: 0, ...calm },

  // Pescadora: a rede prende, a maré empurra.
  rede: { hero: 'pescadora', kind: 'blow', icon: 'armadilha', cooldownSec: 21, radius: 3.8, amount: 10, durationSec: 2.6, ...danger },
  mare: { hero: 'pescadora', kind: 'blow', icon: 'empurrao', cooldownSec: 17, radius: 3.6, amount: 20, durationSec: 0, push: 2, ...danger },
  peixada: { hero: 'pescadora', kind: 'heal', icon: 'panela', cooldownSec: 23, radius: 5, amount: 45, durationSec: 0, ...calm },

  // Carteiro: chega antes e nunca chega sozinho.
  entrega: { hero: 'carteiro', kind: 'haste', icon: 'vento', cooldownSec: 19, radius: 0, amount: 1.55, durationSec: 5, ...calm },
  cartas: { hero: 'carteiro', kind: 'rain', icon: 'flechas', cooldownSec: 19, radius: 6.4, amount: 22, durationSec: 0, marks: 5, ...danger },
  encomenda: { hero: 'carteiro', kind: 'call', icon: 'turma', cooldownSec: 27, radius: 5, amount: 2, durationSec: 0, ...calm },

  // Ferreira: faz, conserta e desfaz.
  bigorna: { hero: 'ferreira', kind: 'blow', icon: 'terremoto', cooldownSec: 21, radius: 3.3, amount: 24, durationSec: 0, wreck: 75, ...danger },
  brasas: { hero: 'ferreira', kind: 'fire', icon: 'fogo', cooldownSec: 20, radius: 2.4, amount: 8, durationSec: 0, ...danger },
  remendo: { hero: 'ferreira', kind: 'mend', icon: 'conserto', cooldownSec: 22, radius: 6.5, amount: 0.5, durationSec: 0, ...calm },

  // Pirata: canhão, gancho e tripulação.
  canhao: { hero: 'pirata', kind: 'rain', icon: 'bomba', cooldownSec: 19, radius: 7.5, amount: 44, durationSec: 0, marks: 2, spot: 1.4, ...danger },
  gancho: { hero: 'pirata', kind: 'blow', icon: 'redemoinho', cooldownSec: 18, radius: 4.6, amount: 20, durationSec: 0, push: -2, ...danger },
  tripulacao: { hero: 'pirata', kind: 'call', icon: 'turma', cooldownSec: 28, radius: 5, amount: 3, durationSec: 0, ...calm },

  // Alquimista: um frasco para cada aperto.
  frasco: { hero: 'alquimista', kind: 'fire', icon: 'fogo', cooldownSec: 19, radius: 2.8, amount: 8, durationSec: 0, ...danger },
  gelatina: { hero: 'alquimista', kind: 'blow', icon: 'armadilha', cooldownSec: 21, radius: 4.3, amount: 13, durationSec: 2.5, ...danger },
  elixir: { hero: 'alquimista', kind: 'heal', icon: 'mel', cooldownSec: 22, radius: 5, amount: 55, durationSec: 0, ...calm },
  fumaca: { hero: 'alquimista', kind: 'shield', icon: 'escudo', cooldownSec: 22, radius: 4.8, amount: 0.58, durationSec: 5, ...calm },

  // Cavaleira: ataca na frente e segura a linha.
  carga: { hero: 'cavaleira', kind: 'haste', icon: 'vento', cooldownSec: 18, radius: 0, amount: 1.6, durationSec: 4.5, ...calm },
  escudao: { hero: 'cavaleira', kind: 'shield', icon: 'escudo', cooldownSec: 22, radius: 5, amount: 0.6, durationSec: 5, ...calm },
  lanca: { hero: 'cavaleira', kind: 'blow', icon: 'rajada', cooldownSec: 17, radius: 3.3, amount: 33, durationSec: 0, push: 2, ...danger },
  estandarte: { hero: 'cavaleira', kind: 'rally', icon: 'corneta', cooldownSec: 22, radius: 0, amount: 0, durationSec: 10, ...calm },

  // Lenhadora: a floresta trabalha para ela.
  machadada: { hero: 'lenhadora', kind: 'chop', icon: 'machado', cooldownSec: 24, radius: 3.8, amount: 3, durationSec: 0, ...calm },
  tora: { hero: 'lenhadora', kind: 'blow', icon: 'tora', cooldownSec: 18, radius: 3.1, amount: 28, durationSec: 0, push: 1.8, ...danger },
  casca: { hero: 'lenhadora', kind: 'shield', icon: 'escudo', cooldownSec: 23, radius: 4.5, amount: 0.55, durationSec: 5, ...calm },
  mutirao: { hero: 'lenhadora', kind: 'mend', icon: 'conserto', cooldownSec: 24, radius: 6.5, amount: 0.45, durationSec: 0, ...calm },
  trilha: { hero: 'lenhadora', kind: 'haste', icon: 'vento', cooldownSec: 20, radius: 0, amount: 1.45, durationSec: 5.5, ...calm },

  // Gladiador: linha de frente.
  giro: { hero: 'gladiador', kind: 'blow', icon: 'giro', cooldownSec: 15, radius: 3.1, amount: 36, durationSec: 0, ...danger },
  grito: { hero: 'gladiador', kind: 'rally', icon: 'corneta', cooldownSec: 22, radius: 0, amount: 0, durationSec: 9, ...calm },
  muralha: { hero: 'gladiador', kind: 'shield', icon: 'escudo', cooldownSec: 22, radius: 5, amount: 0.6, durationSec: 5, ...calm },
  terremoto: { hero: 'gladiador', kind: 'blow', icon: 'terremoto', cooldownSec: 21, radius: 4, amount: 18, durationSec: 1.6, wreck: 45, ...danger },
  investida: { hero: 'gladiador', kind: 'haste', icon: 'vento', cooldownSec: 18, radius: 0, amount: 1.6, durationSec: 4, ...calm },

  // Arqueira: tudo de longe.
  flechas: { hero: 'arqueira', kind: 'rain', icon: 'flechas', cooldownSec: 20, radius: 6.6, amount: 21, durationSec: 0, marks: 8, ...danger },
  flechona: { hero: 'arqueira', kind: 'rain', icon: 'flechona', cooldownSec: 18, radius: 8, amount: 60, durationSec: 0, marks: 1, spot: 1.4, ...danger },
  flechafogo: { hero: 'arqueira', kind: 'fire', icon: 'fogo', cooldownSec: 20, radius: 6.6, amount: 2, durationSec: 0, marks: 4, spot: 0.9, ...danger },
  armadilha: { hero: 'arqueira', kind: 'blow', icon: 'armadilha', cooldownSec: 21, radius: 4.4, amount: 9, durationSec: 2.8, ...danger },
  passoleve: { hero: 'arqueira', kind: 'haste', icon: 'vento', cooldownSec: 19, radius: 0, amount: 1.5, durationSec: 5, ...calm },

  // Maga do Gelo: gelo, luz e um cometa.
  nevasca: { hero: 'maga', kind: 'blow', icon: 'neve', cooldownSec: 21, radius: 4.6, amount: 14, durationSec: 3, ...danger },
  cometa: { hero: 'maga', kind: 'rain', icon: 'cometa', cooldownSec: 20, radius: 6.5, amount: 40, durationSec: 0, marks: 3, spot: 1.3, ...danger },
  bolha: { hero: 'maga', kind: 'shield', icon: 'escudo', cooldownSec: 23, radius: 4.5, amount: 0.55, durationSec: 5, ...calm },
  fogofrio: { hero: 'maga', kind: 'fire', icon: 'fogo', cooldownSec: 20, radius: 2.4, amount: 8, durationSec: 0, ...danger },
  aurora: { hero: 'maga', kind: 'heal', icon: 'aurora', cooldownSec: 24, radius: 5, amount: 45, durationSec: 0, ...calm },

  // Domador: os bichos ajudam.
  amizade: { hero: 'domador', kind: 'befriend', icon: 'amizade', cooldownSec: 27, radius: 6, amount: 0.35, durationSec: 0, ...calm },
  uivo: { hero: 'domador', kind: 'rally', icon: 'corneta', cooldownSec: 21, radius: 0, amount: 0, durationSec: 10, ...calm },
  mel: { hero: 'domador', kind: 'heal', icon: 'mel', cooldownSec: 22, radius: 5.5, amount: 50, durationSec: 0, ...calm },
  manada: { hero: 'domador', kind: 'blow', icon: 'manada', cooldownSec: 17, radius: 3.4, amount: 32, durationSec: 0, push: 2, ...danger },
  faro: { hero: 'domador', kind: 'haste', icon: 'vento', cooldownSec: 19, radius: 0, amount: 1.5, durationSec: 5.5, ...calm },

  // Demolidor: pólvora e obra.
  bomba: { hero: 'demolidor', kind: 'blow', icon: 'bomba', cooldownSec: 24, radius: 3.4, amount: 15, durationSec: 0, wreck: 170, ...danger },
  rojao: { hero: 'demolidor', kind: 'rain', icon: 'foguete', cooldownSec: 20, radius: 6.5, amount: 34, durationSec: 0, marks: 3, spot: 1.3, ...danger },
  polvora: { hero: 'demolidor', kind: 'fire', icon: 'fogo', cooldownSec: 20, radius: 2.4, amount: 8, durationSec: 0, ...danger },
  reforma: { hero: 'demolidor', kind: 'mend', icon: 'conserto', cooldownSec: 22, radius: 6.5, amount: 0.5, durationSec: 0, ...calm },
  estouro: { hero: 'demolidor', kind: 'blow', icon: 'empurrao', cooldownSec: 19, radius: 3.2, amount: 20, durationSec: 0, push: 2, wreck: 70, ...danger },

  // Ventania: ninguém fica parado.
  vento: { hero: 'ventania', kind: 'haste', icon: 'vento', cooldownSec: 20, radius: 0, amount: 1.5, durationSec: 6, ...calm },
  redemoinho: { hero: 'ventania', kind: 'blow', icon: 'redemoinho', cooldownSec: 18, radius: 4.4, amount: 24, durationSec: 0, push: -2, ...danger },
  rajada: { hero: 'ventania', kind: 'blow', icon: 'rajada', cooldownSec: 17, radius: 3.4, amount: 20, durationSec: 0, push: 2, ...danger },
  folhas: { hero: 'ventania', kind: 'chop', icon: 'folhas', cooldownSec: 23, radius: 4.2, amount: 2, durationSec: 0, ...calm },
  brisa: { hero: 'ventania', kind: 'heal', icon: 'brisa', cooldownSec: 23, radius: 5, amount: 40, durationSec: 0, ...calm },

  // Rei Cogumelo, secreto: esporos, raízes e uma corte que brota do chão.
  esporos: { hero: 'cogumelo', kind: 'blow', icon: 'neve', cooldownSec: 20, radius: 4.8, amount: 17, durationSec: 2.8, ...danger },
  brotos: { hero: 'cogumelo', kind: 'call', icon: 'turma', cooldownSec: 27, radius: 5, amount: 3, durationSec: 0, ...calm },
  jardim: { hero: 'cogumelo', kind: 'heal', icon: 'folhas', cooldownSec: 22, radius: 5.5, amount: 58, durationSec: 0, ...calm },
  raiz: { hero: 'cogumelo', kind: 'chop', icon: 'tora', cooldownSec: 22, radius: 4.4, amount: 3, durationSec: 0, ...calm },
  pulo: { hero: 'cogumelo', kind: 'blow', icon: 'empurrao', cooldownSec: 17, radius: 3.6, amount: 32, durationSec: 0, push: 2, ...danger },

  // Robô Antigo, secreto: ninguém lembra quem o construiu.
  laser: { hero: 'robo', kind: 'rain', icon: 'cometa', cooldownSec: 19, radius: 7.5, amount: 34, durationSec: 0, marks: 4, spot: 1.1, ...danger },
  ima: { hero: 'robo', kind: 'blow', icon: 'redemoinho', cooldownSec: 18, radius: 5, amount: 22, durationSec: 0, push: -2, ...danger },
  blindagem: { hero: 'robo', kind: 'shield', icon: 'escudo', cooldownSec: 22, radius: 4.8, amount: 0.62, durationSec: 5, ...calm },
  oficina: { hero: 'robo', kind: 'mend', icon: 'conserto', cooldownSec: 22, radius: 6.5, amount: 0.55, durationSec: 0, ...calm },
  turbo: { hero: 'robo', kind: 'haste', icon: 'foguete', cooldownSec: 18, radius: 0, amount: 1.6, durationSec: 5, ...calm },
} satisfies Record<string, PowerSpec>;

export type PowerId = keyof typeof POWERS;
export const POWER_IDS = Object.keys(POWERS) as PowerId[];
export const powerOf = (id: PowerId): PowerSpec => POWERS[id];

const byHero = new Map<HeroId, PowerId[]>();
for (const id of POWER_IDS) byHero.set(POWERS[id].hero, [...(byHero.get(POWERS[id].hero) ?? []), id]);
/** Os poderes de um personagem, o de nascença primeiro. */
export const powersOf = (hero: HeroId): readonly PowerId[] => byHero.get(hero)!;
