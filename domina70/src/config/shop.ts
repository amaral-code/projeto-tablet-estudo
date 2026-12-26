import type { HeroId } from './heroes';

/** Loja fora da partida. Tudo se compra com ouro ganho jogando; anúncio é sempre escolha da pessoa. */
export const SHOP = {
  /** Preço das roupas 2 e 3 de um herói que a pessoa já tem. */
  outfitPrice: [0, 90, 140],
  /** Ouro no fim da partida: uma base, um tanto por ponto do mapa, por casa quebrada e pela vitória. */
  goldBase: 15,
  goldPerPercent: 1,
  goldPerHouse: 25,
  goldWin: 60,
  /** Quem sai no meio leva a parte do tempo jogado. A partir destes segundos leva inteiro, menos o da vitória. */
  goldFullSec: 600,
  /** Anúncios: o primeiro dá a roupa melhor do novato, os próximos cinco dão a velocidade. Depois rendem ouro. */
  adsForSkin: 1,
  adsForSpeed: 5,
  adGold: 40,
  /** O que o primeiro anúncio libera. */
  adSkin: { hero: 'novato' as HeroId, outfit: 1 },
  demoAdSec: 5,
};
