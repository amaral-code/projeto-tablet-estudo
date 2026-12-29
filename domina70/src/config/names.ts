/** Tamanho do nome no jogo. */
export const NAME = { min: 2, max: 12 } as const;

/** Barrada em qualquer lugar do nome, mesmo grudada em outra. Sem acento, sem letra repetida e com número lido como letra. */
const ANYWHERE = [
  'caralh', 'porra', 'buceta', 'boceta', 'xoxota', 'xereca', 'punhet', 'viad', 'arombad', 'cacete', 'fodase', 'foder', 'fodid', 'piroca', 'putaria', 'putinh', 'filhodaputa', 'siririca', 'boquete', 'estupr', 'pedofil', 'macaquit', 'nazis', 'hitler', 'traveco', 'sapatao',
  'fuck', 'fuk', 'shit', 'bitch', 'niga', 'niger', 'fagot', 'cunt', 'pusy', 'dildo', 'porn', 'whore', 'blowjob', 'handjob', 'rapist', 'pedoph',
  'mierda', 'pendej', 'maricon', 'cabron', 'gilipol', 'chinga', 'follar', 'violador', 'hijodeputa', 'terorist',
];
/** Barrada só como palavra inteira: dentro de outras ela é inocente, como em Cuscuz ou Deputado. */
const WHOLE = ['cu', 'cuzao', 'puta', 'puto', 'pau', 'pinto', 'rola', 'merda', 'bosta', 'pqp', 'vsf', 'fdp', 'tnc', 'krl', 'foda', 'corno', 'gozo', 'gozar', 'tesao', 'xota', 'pica', 'ku', 'ass', 'dick', 'cock', 'cum', 'sex', 'sexo', 'sexy', 'rape', 'slut', 'fag', 'tit', 'tits', 'nazi', 'culo', 'verga', 'polla', 'pola', 'cono', 'pija', 'isis', 'cp'];
/** Quem não é da equipe não se apresenta como ela. */
const TEAM = ['admin', 'moderador', 'moderator', 'oficial', 'oficial', 'suporte', 'suport', 'soporte', 'terabom', 'google', 'sistema'];

const LOOKS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[0-9]/g, (d) => LOOKS[d] ?? d);
const once = (s: string) => s.replace(/(.)\1+/g, '$1');

/**
 * O nome que a pessoa escreveu, arrumado, ou nulo quando não serve. Vale igual no aparelho, no servidor e em quem recebe: um
 * aparelho mexido não faz os outros lerem o que não passaria aqui. Só letra latina, número, espaço, ponto, traço e sublinhado.
 */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 60) return null;
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  const long = [...name].length;
  if (long < NAME.min || long > NAME.max) return null;
  if (!/^[\p{Script=Latin}\d _.-]+$/u.test(name) || !/\p{L}/u.test(name)) return null;
  // Muitos números juntos parecem telefone.
  if (/\d{5}/.test(name.replace(/[^\p{L}\d]/gu, ''))) return null;
  const soft = plain(name);
  const glued = once(soft.replace(/[^a-z]/g, ''));
  if ([...ANYWHERE, ...TEAM].some((w) => glued.includes(once(w)))) return null;
  // Número no fim é enfeite: "puta22" ainda é a palavra.
  const bare = plain(name.replace(/\d+(?=$|[ _.-])/g, ''));
  const words = [...soft.split(/[^a-z]+/), ...bare.split(/[^a-z]+/), soft.replace(/[^a-z]/g, ''), bare.replace(/[^a-z]/g, '')];
  return words.some((w) => w && (WHOLE.includes(w) || WHOLE.includes(once(w)))) ? null : name;
}

/** Dois apelidos são o mesmo quando só mudam acento, maiúscula, espaço, pontuação ou número no lugar de letra: "Bia" e "b.í4" não convivem. */
export const nameKey = (name: string): string => plain(name).replace(/[^\p{L}\d]/gu, '');

/** Dois com o mesmo nome na mesa: quem chegou depois ganha um número. */
export function apart(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map(plain));
  let out = name;
  for (let n = 2; used.has(plain(out)); n++) out = `${[...name].slice(0, NAME.max - String(n).length).join('').trimEnd()}${n}`;
  return out;
}
