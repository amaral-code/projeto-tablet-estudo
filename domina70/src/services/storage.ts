/** Salvamento no aparelho. Se o navegador bloquear, o jogo segue sem lembrar. */
export interface SaveData {
  matches: number;
  wins: number;
  best: number;
  lang: 'pt' | 'en' | null;
  shake: boolean;
}

export interface Storage {
  load(): SaveData;
  save(data: SaveData): void;
}

const KEY = 'domina70';
const EMPTY: SaveData = { matches: 0, wins: 0, best: 0, lang: null, shake: true };

export const localSave: Storage = {
  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
      return {
        matches: Number(raw.matches) || 0,
        wins: Number(raw.wins) || 0,
        best: Number(raw.best) || 0,
        lang: raw.lang === 'pt' || raw.lang === 'en' ? raw.lang : null,
        shake: raw.shake !== false,
      };
    } catch {
      return { ...EMPTY };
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
