/**
 * Os personagens. Os lendários são os heróis; os outros são gente comum com um jeito próprio de lutar; e os secretos não
 * estão à venda: ganha quem faz a façanha. Os poderes de cada um estão em `powers.ts` e a arma em `weapons.ts`.
 */
export type HeroId =
  | 'novato' | 'padeiro' | 'pescadora' | 'carteiro' | 'ferreira' | 'pirata' | 'alquimista' | 'cavaleira'
  | 'lenhadora' | 'gladiador' | 'arqueira' | 'maga' | 'domador' | 'demolidor' | 'ventania'
  | 'cogumelo' | 'robo';

export type Rarity = 'comum' | 'incomum' | 'raro' | 'epico' | 'lendario';
export const RARITIES: readonly Rarity[] = ['comum', 'incomum', 'raro', 'epico', 'lendario'];
/**
 * O que a raridade dá ao personagem, à vista na loja: mais dano dele e do bando, menos dano nele e poder que volta mais cedo. Vale igual para
 * pessoa e rival. Partida entre pessoas desliga (`MatchSetup.ranks`): lá o que se compra não decide nada.
 */
export const RARITY: Record<Rarity, { bonus: number; color: string }> = {
  comum: { bonus: 0, color: '#9FB0C0' },
  incomum: { bonus: 0.05, color: '#4CC36A' },
  raro: { bonus: 0.1, color: '#3FA0F2' },
  epico: { bonus: 0.15, color: '#A45CF0' },
  lendario: { bonus: 0.2, color: '#FFB21A' },
};

/** Façanha que libera um secreto: a primeira vale numa partida, a segunda na vida inteira. */
export type Feat = 'chefe' | 'vitorias';
export const FEAT_WINS = 3;

export interface HeroSpec {
  /** Preço na loja, em ouro ganho jogando. Zero é de graça. */
  price: number;
  rarity: Rarity;
  /** Secreto: não se compra. */
  feat?: Feat;
}

export const HEROES: Record<HeroId, HeroSpec> = {
  novato: { price: 0, rarity: 'comum' },
  padeiro: { price: 40, rarity: 'comum' },
  pescadora: { price: 70, rarity: 'incomum' },
  carteiro: { price: 80, rarity: 'incomum' },
  ferreira: { price: 100, rarity: 'raro' },
  pirata: { price: 110, rarity: 'raro' },
  alquimista: { price: 130, rarity: 'epico' },
  cavaleira: { price: 140, rarity: 'epico' },
  lenhadora: { price: 150, rarity: 'lendario' },
  gladiador: { price: 250, rarity: 'lendario' },
  arqueira: { price: 300, rarity: 'lendario' },
  maga: { price: 400, rarity: 'lendario' },
  domador: { price: 400, rarity: 'lendario' },
  demolidor: { price: 500, rarity: 'lendario' },
  ventania: { price: 350, rarity: 'lendario' },
  cogumelo: { price: 0, rarity: 'lendario', feat: 'chefe' },
  robo: { price: 0, rarity: 'lendario', feat: 'vitorias' },
};
export const HERO_IDS = Object.keys(HEROES) as readonly HeroId[];
export const isSecret = (id: HeroId): boolean => HEROES[id].feat !== undefined;
/** Os heróis do pacote: todos os lendários à venda. */
export const PACK: readonly HeroId[] = HERO_IDS.filter((id) => HEROES[id].rarity === 'lendario' && !isSecret(id));

/** Cinco roupas por personagem, uma de cada raridade. Só aparência. */
export const OUTFITS = 5;

/** Bônus de velocidade ganho na loja. Só vale contra bots: nunca decide partida entre pessoas. */
export const SPEED_PERK = 1.08;
