/**
 * Contrato do anúncio premiado. A partida e a loja só conhecem isto: a troca da demonstração
 * por AdMob, no aplicativo, não mexe em mais nada. Resolve `true` só se a pessoa viu até o fim.
 */
export interface RewardedAds {
  /** Demonstração não rende dinheiro e aparece com esse nome para quem joga. */
  readonly demo: boolean;
  /** Esta versão não tem anúncio: o que ele daria na partida vem de graça, e a loja não oferece nenhum. */
  readonly none: boolean;
  show(): Promise<boolean>;
}

/** Versão da loja de aplicativos enquanto não houver anúncio de verdade: nada aparece e nada se espera. */
export class NoAds implements RewardedAds {
  readonly demo = false;
  readonly none = true;
  show(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
