/** Desastres naturais. Os números ficam em `balance.ts`; aqui, a lista e a cor de cada aviso. */
export type DisasterId = 'tsunami' | 'meteoros' | 'tornado' | 'nevasca' | 'manada';
export const DISASTER_IDS: readonly DisasterId[] = ['tsunami', 'meteoros', 'tornado', 'nevasca', 'manada'];

export const DISASTER_COLOR: Record<DisasterId, string> = {
  tsunami: '#2FB6E8',
  meteoros: '#FF7A2B',
  tornado: '#9A86C9',
  nevasca: '#BFE6FF',
  manada: '#D98F52',
};

/** Prêmios da roda da sorte. Toda volta ganha um. A chance de cada um fica em `balance.ts` e aparece na tela antes do giro. */
export type PrizeId = 'tropa' | 'carga' | 'moedas' | 'cura' | 'escudo' | 'poder' | 'postos' | 'gigante';
export const PRIZE_IDS: readonly PrizeId[] = ['tropa', 'moedas', 'escudo', 'carga', 'gigante', 'cura', 'poder', 'postos'];
