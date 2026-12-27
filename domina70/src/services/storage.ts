import { LEVELS, type Difficulty } from '../config/bots';
import { QUALITY_IDS, type QualityId } from '../config/quality';
import { cleanItems, MAX_COUNT, MAX_PIECES, PIECE } from './progress';

/** Salvamento no aparelho. Se o navegador bloquear, o jogo segue sem lembrar. */
export interface SaveData {
  /** Versão do formato. A 2 não tinha som, vibração nem ferramenta automática. */
  v: 3;
  matches: number;
  wins: number;
  best: number;
  lang: 'pt' | 'en' | null;
  /** Tremor da tela. Nasce desligado; o salvamento antigo, que vinha ligado, é ignorado. */
  shake: boolean;
  /** Balanço da construção que apanha. */
  jolt: boolean;
  /** Qualidade do desenho. No automático o jogo mede e ajusta. */
  quality: QualityId | 'auto';
  gold: number;
  /** Heróis e roupas que a pessoa tem, no formato `heroi-roupa`. */
  owned: string[];
  hero: string;
  outfit: number;
  /** Anúncios vistos até o fim. */
  ads: number;
  /** Inventário de consumíveis: quantos de cada. Salvamento sem isto começa vazio. */
  items: Record<string, number>;
  music: boolean;
  sound: boolean;
  vibrate: boolean;
  /** Ferramenta automática. Desligada, voltam os três botões. */
  auto: boolean;
  /** Explicações curtas que já apareceram: cada uma só uma vez na vida. */
  seen: string[];
  /** Missões abertas e qual é a próxima da fila. Ficam no aparelho; o ouro que elas pagam entra no progresso. */
  missions: { next: number; open: MissionState[] };
  /** Nível dos rivais escolhido nas opções. No automático vale `form`: o nível de agora e a sequência, positiva de vitórias e negativa de derrotas. */
  rivals: Difficulty | 'auto';
  form: { at: Difficulty; run: number };
}

export interface MissionState {
  id: string;
  /** Quanto já fez. */
  n: number;
}

export interface Storage {
  load(): SaveData;
  save(data: SaveData): void;
  /** Partida guardada no meio, em texto. */
  loadMatch(): string | null;
  saveMatch(text: string | null): void;
}

const KEY = 'domina70';
const MATCH = 'domina70-partida';
const EMPTY: SaveData = {
  v: 3, matches: 0, wins: 0, best: 0, lang: null, shake: false, jolt: true, quality: 'auto', gold: 0, owned: ['novato-0'], hero: 'novato', outfit: 0, ads: 0, items: {},
  music: true, sound: true, vibrate: true, auto: true, seen: [], missions: { next: 0, open: [] },
  rivals: 'auto', form: { at: 'normal', run: 0 },
};

function cleanMissions(raw: unknown, count: (v: unknown) => number): SaveData['missions'] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { next?: unknown; open?: unknown };
  const open = Array.isArray(r.open) ? r.open.slice(0, 6) : [];
  const ids = new Set<string>();
  return {
    next: count(r.next),
    open: open.flatMap((o: { id?: unknown; n?: unknown } | null) => (o && typeof o.id === 'string' && o.id.length <= 24 && !ids.has(o.id) && ids.add(o.id) ? [{ id: o.id, n: count(o.n) }] : [])),
  };
}

/** Aceita qualquer versão antiga: o que falta nasce com o valor de fábrica e nada do que a pessoa ganhou se perde. */
export function migrate(raw: Partial<Omit<SaveData, 'v'>> & { v?: number }): SaveData {
  // Dentro do que a conta aceita: um número absurdo guardado aqui faria a conta recusar todo envio dali em diante.
  const count = (v: unknown) => Math.min(MAX_COUNT, Math.max(0, Math.floor(Number(v) || 0)));
  const words = (v: unknown, none: string[]) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [...none]);
  return {
    v: 3,
    matches: count(raw.matches),
    wins: count(raw.wins),
    best: Math.min(1, Math.max(0, Number(raw.best) || 0)),
    lang: raw.lang === 'pt' || raw.lang === 'en' ? raw.lang : null,
    shake: raw.shake === true && Number(raw.v) >= 2,
    jolt: raw.jolt !== false,
    quality: QUALITY_IDS.find((q) => q === raw.quality) ?? 'auto',
    gold: count(raw.gold),
    owned: [...new Set(words(raw.owned, EMPTY.owned).filter((o) => PIECE.test(o)))].slice(0, MAX_PIECES),
    hero: typeof raw.hero === 'string' ? raw.hero : EMPTY.hero,
    outfit: count(raw.outfit),
    ads: count(raw.ads),
    items: cleanItems(raw.items),
    music: raw.music !== false,
    sound: raw.sound !== false,
    vibrate: raw.vibrate !== false,
    auto: raw.auto !== false,
    seen: words(raw.seen, []),
    missions: cleanMissions(raw.missions, count),
    rivals: LEVELS.find((l) => l === raw.rivals) ?? 'auto',
    form: { at: LEVELS.find((l) => l === raw.form?.at) ?? 'normal', run: Math.max(-9, Math.min(9, Math.trunc(Number(raw.form?.run)) || 0)) },
  };
}

export const localSave: Storage = {
  load() {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      return migrate(raw && typeof raw === 'object' ? raw : {});
    } catch {
      return migrate({});
    }
  },
  save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // Sem espaço ou sem permissão: a partida não depende disso.
    }
  },
  loadMatch() {
    try {
      return localStorage.getItem(MATCH);
    } catch {
      return null;
    }
  },
  saveMatch(text) {
    try {
      if (text === null) localStorage.removeItem(MATCH);
      else localStorage.setItem(MATCH, text);
    } catch {
      // Faltou espaço: melhor sem partida guardada do que com uma antiga.
      try {
        localStorage.removeItem(MATCH);
      } catch {
        // Navegador sem armazenamento.
      }
    }
  },
};
