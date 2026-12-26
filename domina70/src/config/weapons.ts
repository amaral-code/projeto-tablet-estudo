import type { HeroId } from './heroes';
import type { Mod } from './mods';

/**
 * A arma de cada herói. Só a pessoa pega, só contra o computador e só até o fim da partida: para no ponto, vê um
 * anúncio com o jogo parado e volta. Os bônus entram pela mesma conta das relíquias, com os mesmos tetos.
 */
export interface WeaponSpec {
  /** Cor do brilho e da carta. */
  color: string;
  mods: Mod[];
  /** Um recurso a mais a cada tantos golpes de coleta. */
  gatherEvery?: number;
}

/** Com a arma na mão, o golpe do herói pega também quem está em volta do alvo. Vale para as oito. */
export const SWEEP = { foes: 5, part: 0.65, radius: 1.8 };

export const WEAPONS: Record<HeroId, WeaponSpec> = {
  /** Frigideira gigante: bate e dá coragem à turma. */
  novato: { color: '#7C86A3', mods: [{ stat: 'damage', who: 'hero', add: 0.4 }, { stat: 'damage', who: 'band', add: 0.2 }] },
  /** Machado de duas luas: derruba construção e rende mais. */
  lenhadora: { color: '#6FDB95', mods: [{ stat: 'damage', who: 'hero', add: 0.35 }, { stat: 'damage', who: 'all', add: 0.2, site: true }], gatherEvery: 2 },
  /** Espadão do trovão. */
  gladiador: { color: '#FFC21A', mods: [{ stat: 'damage', who: 'hero', add: 0.6 }, { stat: 'damage', who: 'band', add: 0.15 }] },
  /** Arco de cristal: o poder volta antes. */
  arqueira: { color: '#8FE3FF', mods: [{ stat: 'damage', who: 'hero', add: 0.5 }, { stat: 'cooldown', who: 'hero', add: -0.2 }] },
  /** Cajado da aurora. */
  maga: { color: '#B78BFF', mods: [{ stat: 'damage', who: 'hero', add: 0.35 }, { stat: 'cooldown', who: 'hero', add: -0.3 }] },
  /** Clava de osso: os bichos obedecem. */
  domador: { color: '#FF9BBB', mods: [{ stat: 'damage', who: 'hero', add: 0.35 }, { stat: 'damage', who: 'beast', add: 0.45 }] },
  /** Marreta meteoro: nenhuma parede aguenta. */
  demolidor: { color: '#FF7A2B', mods: [{ stat: 'damage', who: 'hero', add: 0.3 }, { stat: 'damage', who: 'all', add: 0.4, site: true }] },
  /** Lança-pipa: leve como o vento. */
  ventania: { color: '#9FE4FF', mods: [{ stat: 'damage', who: 'hero', add: 0.45 }, { stat: 'speed', who: 'hero', add: 0.12 }] },
};
