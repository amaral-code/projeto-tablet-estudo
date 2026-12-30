import { PAGE_IDS, PAGES, pals, STICKERS, type PalId } from '../config/album';
import { LEVELS, type Difficulty } from '../config/bots';
import { REGIONS, type RegionId } from '../config/net';
import { NICKS } from '../config/nicks';
import { cleanName } from '../config/names';
import { QUALITY_IDS, type QualityId } from '../config/quality';
import { SPANS, type Span } from '../config/pass';
import { PLAIN, WEAR, type Slot, type Worn } from '../config/wear';
import { cleanItems, MAX_COUNT, MAX_PIECES, PIECE } from './progress';

/** Salvamento no aparelho. Se o navegador bloquear, o jogo segue sem lembrar. */
export interface SaveData {
  /** Versão do formato. A 2 não tinha som, vibração nem ferramenta automática. */
  v: 3;
  matches: number;
  wins: number;
  best: number;
  lang: 'pt' | 'en' | 'es' | null;
  /** Tremor da tela. Nasce desligado; o salvamento antigo, que vinha ligado, é ignorado. */
  shake: boolean;
  /** Balanço da construção que apanha. */
  jolt: boolean;
  /** Cena desenhada entre o botão de jogar e a partida. */
  trip: boolean;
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
  /** No computador: anda com o teclado ou atrás do mouse. Nulo até a pessoa escolher. */
  steer: 'keys' | 'mouse' | null;
  /** Explicações curtas que já apareceram: cada uma só uma vez na vida. */
  seen: string[];
  /** Missões abertas e qual é a próxima da fila. Ficam no aparelho; o ouro que elas pagam entra no progresso. */
  missions: { next: number; open: MissionState[] };
  /** Nível dos rivais escolhido nas opções. No automático vale `form`: o nível de agora e a sequência, positiva de vitórias e negativa de derrotas. */
  rivals: Difficulty | 'auto';
  form: { at: Difficulty; run: number };
  /** Partida entre pessoas: a fila escolhida (nula: a mais rápida) e o número do apelido (-1: ainda não sorteado). */
  region: RegionId | null;
  nick: number;
  /** O nome que a pessoa escolheu. Vazio até ela escolher. Fica no aparelho e só sai na partida entre pessoas. */
  name: string;
  /** Já usou a única troca de nick. */
  renamed: boolean;
  /** Liga da ranqueada: pontos, o desconto da partida aberta e quantas já jogou. */
  rank: { points: number; owed: number; played: number };
  /** Álbum: as figuras coladas. Fica no aparelho, como as missões; o ouro que ele paga entra no progresso. */
  album: string[];
  /** Filhote que acompanha o herói, só para quem o vê. */
  pal: PalId | null;
  /** Mapa do Dia: qual foi o último, a melhor porcentagem nele e quantas vezes foi jogado. */
  day: { n: number; best: number; plays: number };
  /** Peças que a pessoa está usando por cima de qualquer personagem. */
  worn: Worn;
  /** Passe de Estilo: estrelas somadas na vida e as missões abertas do dia, da semana e do mês. Fica no aparelho; as peças entram em `owned`. */
  pass: { stars: number; opened: number; seed: number; open: Partial<Record<Span, SpanState>> };
}

/** As missões de um dia, uma semana ou um mês (`n`, contado desde 1970). */
export interface SpanState {
  n: number;
  list: { id: string; n: number }[];
}

export interface MissionState {
  id: string;
  /** Quanto já fez. */
  n: number;
  /** Em que volta da lista ela abriu: diz o número que ela pede. Sem isto é a primeira. */
  turn?: number;
}

export interface Storage {
  load(): SaveData;
  /** O registro não abriu: `copia` quando voltou a cópia da última vez, `nada` quando não havia cópia. */
  lost?(): 'copia' | 'nada' | null;
  /** Avisa quando outra aba deste navegador grava o progresso. */
  watch?(changed: (data: SaveData) => void): void;
  save(data: SaveData): void;
  /** Partida guardada no meio, em texto. */
  loadMatch(): string | null;
  /** `false` quando não coube ou o navegador não deixa guardar. */
  saveMatch(text: string | null): boolean;
}

const KEY = 'domina70';
const MATCH = 'domina70-partida';
/** O progresso como estava na última vez que o jogo abriu. Só serve se o principal estragar. */
const COPY = 'domina70-copia';
/** Registro que não abriu, guardado do jeito que estava. */
const BAD = 'domina70-ruim';
const EMPTY: SaveData = {
  v: 3, matches: 0, wins: 0, best: 0, lang: null, shake: false, jolt: true, trip: true, quality: 'auto', gold: 0, owned: ['novato-0'], hero: 'novato', outfit: 0, ads: 0, items: {},
  music: true, sound: true, vibrate: true, auto: true, steer: null, seen: [], missions: { next: 0, open: [] },
  rivals: 'auto', form: { at: 'normal', run: 0 },
  region: null, nick: -1, name: '', renamed: false, rank: { points: 0, owed: 0, played: 0 }, album: [], pal: null, day: { n: 0, best: 0, plays: 0 },
  worn: PLAIN, pass: { stars: 0, opened: 0, seed: 0, open: {} },
};
const PALS = PAGE_IDS.map((p) => PAGES[p].pal);

function cleanMissions(raw: unknown, count: (v: unknown) => number): SaveData['missions'] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { next?: unknown; open?: unknown };
  const open = Array.isArray(r.open) ? r.open.slice(0, 6) : [];
  const ids = new Set<string>();
  return {
    next: count(r.next),
    open: open.flatMap((o: { id?: unknown; n?: unknown; turn?: unknown } | null) =>
      o && typeof o.id === 'string' && o.id.length <= 24 && !ids.has(o.id) && ids.add(o.id) ? [{ id: o.id, n: count(o.n), ...(count(o.turn) ? { turn: count(o.turn) } : {}) }] : [],
    ),
  };
}

function cleanPass(raw: unknown, count: (v: unknown) => number): SaveData['pass'] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { stars?: unknown; opened?: unknown; seed?: unknown; open?: Record<string, { n?: unknown; list?: unknown } | undefined> };
  const open: SaveData['pass']['open'] = {};
  for (const span of SPANS) {
    const was = r.open && typeof r.open === 'object' ? r.open[span] : undefined;
    if (!was || !Array.isArray(was.list)) continue;
    const list = was.list.slice(0, 6).flatMap((o: { id?: unknown; n?: unknown } | null) => (o && typeof o.id === 'string' && o.id.length <= 24 ? [{ id: o.id, n: count(o.n) }] : []));
    if (list.length) open[span] = { n: count(was.n), list };
  }
  return { stars: count(r.stars), opened: count(r.opened), seed: Math.max(0, Math.floor(Number(r.seed)) || 0), open };
}
function cleanWorn(raw: unknown): Worn {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const one = <S extends Slot>(slot: S) => (WEAR[slot] as unknown as readonly Worn[S][]).find((id) => id === r[slot]) ?? null;
  return { hat: one('hat'), pants: one('pants'), shoes: one('shoes') };
}

/** Aceita qualquer versão antiga: o que falta nasce com o valor de fábrica e nada do que a pessoa ganhou se perde. */
export function migrate(raw: Partial<Omit<SaveData, 'v'>> & { v?: number }): SaveData {
  // Dentro do que a conta aceita: um número absurdo guardado aqui faria a conta recusar todo envio dali em diante.
  const count = (v: unknown) => Math.min(MAX_COUNT, Math.max(0, Math.floor(Number(v) || 0)));
  const words = (v: unknown, none: string[]) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [...none]);
  const album = [...new Set(words(raw.album, []))].filter((a) => STICKERS.some((s) => s === a));
  return {
    v: 3,
    matches: count(raw.matches),
    wins: count(raw.wins),
    best: Math.min(1, Math.max(0, Number(raw.best) || 0)),
    lang: raw.lang === 'pt' || raw.lang === 'en' || raw.lang === 'es' ? raw.lang : null,
    shake: raw.shake === true && Number(raw.v) >= 2,
    jolt: raw.jolt !== false,
    trip: raw.trip !== false,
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
    steer: raw.steer === 'keys' || raw.steer === 'mouse' ? raw.steer : null,
    seen: words(raw.seen, []),
    missions: cleanMissions(raw.missions, count),
    rivals: LEVELS.find((l) => l === raw.rivals) ?? 'auto',
    form: { at: LEVELS.find((l) => l === raw.form?.at) ?? 'normal', run: Math.max(-9, Math.min(9, Math.trunc(Number(raw.form?.run)) || 0)) },
    region: REGIONS.find((r) => r === raw.region) ?? null,
    nick: Number.isInteger(raw.nick) && raw.nick! >= 0 && raw.nick! < NICKS.length ? raw.nick! : -1,
    name: cleanName(raw.name) ?? '',
    renamed: raw.renamed === true,
    // Desconto em aberto é de partida que não chegou ao fim: ele fica.
    rank: { points: count(raw.rank?.points), owed: 0, played: count(raw.rank?.played) },
    album,
    pal: PALS.find((p) => p === raw.pal && pals({ album }).includes(p)) ?? null,
    day: { n: count(raw.day?.n), best: Math.min(100, count(raw.day?.best)), plays: count(raw.day?.plays) },
    worn: cleanWorn(raw.worn),
    pass: cleanPass(raw.pass, count),
  };
}

/** Progresso escrito em texto, ou nada quando o texto está cortado ou não é um registro. */
function read(text: string | null): SaveData | null {
  if (!text) return null;
  try {
    const raw: unknown = JSON.parse(text);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? migrate(raw) : null;
  } catch {
    return null;
  }
}

let lost: 'copia' | 'nada' | null = null;

export const localSave: Storage = {
  lost: () => lost,
  load() {
    lost = null;
    try {
      const text = localStorage.getItem(KEY);
      const now = read(text);
      if (now) {
        // Abriu bem: vira a cópia de segurança.
        if (now.matches > 0 || now.gold > 0) localStorage.setItem(COPY, text!);
        return now;
      }
      if (text === null) return migrate({});
      // Estragado: nunca se grava por cima. Fica guardado à parte e volta a última cópia boa.
      localStorage.setItem(BAD, text);
      const old = read(localStorage.getItem(COPY));
      lost = old ? 'copia' : 'nada';
      return old ?? migrate({});
    } catch {
      return migrate({});
    }
  },
  watch(changed) {
    addEventListener('storage', (e) => {
      const data = e.key === KEY ? read(e.newValue) : null;
      if (data) changed(data);
    });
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
      return true;
    } catch {
      // Faltou espaço: melhor sem partida guardada do que com uma antiga.
      try {
        localStorage.removeItem(MATCH);
      } catch {
        // Navegador sem armazenamento.
      }
      return false;
    }
  },
};
