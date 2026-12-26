import type { HeroId } from './heroes';

/** Loja fora da partida. Tudo se compra com ouro ganho jogando; anúncio é sempre escolha da pessoa. */
export const SHOP = {
  /** Preço das roupas de um personagem que a pessoa já tem, da comum à lendária. */
  outfitPrice: [0, 90, 140, 220, 380],
  /** Pacote com todos os heróis: parte do preço dos que ainda faltam. Quem já tem alguns paga menos. */
  packPart: 0.7,
  /** Passe da Tempestade: um desastre por partida para jogar onde quiser. Compra-se uma vez. */
  passPrice: 900,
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
