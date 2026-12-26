/** Salvamento no aparelho. Se o navegador bloquear, o jogo segue sem lembrar. */
export interface SaveData {
  /** Versão do formato. */
  v: 2;
  matches: number;
  wins: number;
  best: number;
  lang: 'pt' | 'en' | null;
  /** Tremor da tela. Nasce desligado; o salvamento antigo, que vinha ligado, é ignorado. */
  shake: boolean;
  gold: number;
  /** Heróis e roupas que a pessoa tem, no formato `heroi-roupa`. */
  owned: string[];
  hero: string;
  outfit: number;
  /** Anúncios vistos até o fim. */
  ads: number;
}

export interface Storage {
  load(): SaveData;
  save(data: SaveData): void;
}

const KEY = 'domina70';
const EMPTY: SaveData = { v: 2, matches: 0, wins: 0, best: 0, lang: null, shake: false, gold: 0, owned: ['novato-0'], hero: 'novato', outfit: 0, ads: 0 };

export const localSave: Storage = {
  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
      const count = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
      return {
        v: 2,
        matches: count(raw.matches),
        wins: count(raw.wins),
        best: Number(raw.best) || 0,
        lang: raw.lang === 'pt' || raw.lang === 'en' ? raw.lang : null,
        shake: raw.shake === true && raw.v === 2,
        gold: count(raw.gold),
        owned: Array.isArray(raw.owned) ? raw.owned.filter((v) => typeof v === 'string') : [...EMPTY.owned],
        hero: typeof raw.hero === 'string' ? raw.hero : EMPTY.hero,
        outfit: count(raw.outfit),
        ads: count(raw.ads),
      };
    } catch {
      return { ...EMPTY, owned: [...EMPTY.owned] };
    }
  },
  save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // Sem espaço ou sem permissão: a partida não depende disso.
    }
  },
};
