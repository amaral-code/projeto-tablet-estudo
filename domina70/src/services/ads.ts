/**
 * Contrato do anúncio premiado. A partida e a loja só conhecem isto: a troca da demonstração
 * por AdMob, no aplicativo, não mexe em mais nada. Resolve `true` só se a pessoa viu até o fim.
 */
export interface RewardedAds {
  /** Demonstração não rende dinheiro e aparece com esse nome para quem joga. */
  readonly demo: boolean;
  show(): Promise<boolean>;
}
