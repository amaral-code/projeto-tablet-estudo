/**
 * Contrato do anúncio premiado. A partida e a loja só conhecem isto: a troca da demonstração
 * por AdMob, no aplicativo, não mexe em mais nada.
 */

/** `seen`: a pessoa viu até o fim. `closed`: fechou antes. `none`: não havia anúncio, ou ele não abriu; não é culpa dela. */
export type AdEnd = 'seen' | 'closed' | 'none';

export interface RewardedAds {
  /** Demonstração não rende dinheiro e aparece com esse nome para quem joga. */
  readonly demo: boolean;
  show(): Promise<AdEnd>;
}
