import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HERO_IDS, HEROES, isSecret, OUTFITS } from '../../src/config/heroes';
import { MODES } from '../../src/config/modes';
import { SHOP } from '../../src/config/shop';
import { howFell } from '../../src/game/fall';
import { nearest, nextPrize } from '../../src/game/goals';
import { Wardrobe } from '../../src/game/wardrobe';
import { setLang } from '../../src/i18n';
import { prizeText } from '../../src/i18n/goals';
import { shareImage, shareWay } from '../../src/services/share';
import { migrate, type SaveData } from '../../src/services/storage';
import { damageSite } from '../../src/sim/combat';
import { heroOf } from '../../src/sim/units';
import { nearText } from '../../src/ui/goals';
import { newMatch } from './helpers';

vi.stubGlobal('document', { documentElement: {} });
type Raw = Parameters<typeof migrate>[0];
/** Missões que não estão perto de nada, para o teste ser só do ouro. */
const FAR_ROWS = { next: 40, open: [{ id: 'poder', n: 0 }, { id: 'bando', n: 0 }, { id: 'jangada', n: 0 }] };
const of = (raw: Raw): [SaveData, Wardrobe] => {
  const save = migrate({ matches: 4, missions: FAR_ROWS, ...raw });
  return [save, new Wardrobe(save)];
};
const say = (raw: Raw) => {
  const near = nearest(...of(raw));
  return near && nearText(near, 'missão');
};

describe('próximo personagem e coleção', () => {
  it('conta os personagens, com os secretos, sem contar roupa', () => {
    const [, w] = of({ owned: ['novato-0', 'novato-1', 'maga-0', 'robo-0', 'passe-0'] });
    expect(w.heroes).toBe(3);
  });
  it('é o mais barato que falta; com ouro sobrando, o mais caro que já dá', () => {
    expect(nextPrize(of({ gold: 10 })[1])).toEqual({ hero: 'padeiro', outfit: 0, price: 40, left: 30 });
    expect(nextPrize(of({ gold: 260 })[1])).toMatchObject({ hero: 'gladiador', left: 0 });
  });
  it('com todos os personagens vem a roupa, e com tudo não vem nada', () => {
    const all = HERO_IDS.filter((id) => !isSecret(id)).map((id) => `${id}-0`);
    expect(nextPrize(of({ owned: all, hero: 'maga', gold: 20 })[1])).toEqual({ hero: 'maga', outfit: 1, price: SHOP.outfitPrice[1], left: SHOP.outfitPrice[1] - 20 });
    const each = HERO_IDS.flatMap((id) => Array.from({ length: OUTFITS }, (_, i) => `${id}-${i}`));
    expect(nextPrize(of({ owned: each })[1])).toBeNull();
  });
});

describe('o que está mais perto de ganhar', () => {
  it('não diz nada antes da primeira partida nem quando nada está perto', () => {
    expect(say({ matches: 0, gold: 39 })).toBeNull();
    expect(say({ gold: 5 })).toBeNull();
  });
  it('"falta 1 partida" só quando qualquer partida terminada já paga', () => {
    const sure = Math.floor(SHOP.goldBase * Math.min(...Object.values(MODES).map((k) => k.cfg.match.pay)));
    const owned = ['novato-0', 'padeiro-0'];
    const price = HEROES.pescadora.price;
    expect(say({ owned, gold: price - sure })).toBe('Falta 1 partida para a Pescadora');
    expect(say({ owned, gold: price - sure - 1 })).toBe(`Faltam ${sure + 1} de ouro para a Pescadora`);
    // A missão de terminar partidas, a uma de fechar, entra na conta.
    expect(say({ owned, gold: price - sure - 30, missions: { next: 3, open: [{ id: 'joga', n: 0 }, ...FAR_ROWS.open.slice(0, 2)] } })).toBe('Falta 1 partida para a Pescadora');
    expect(say({ owned, gold: price })).toBe('Já dá para levar a Pescadora!');
  });
  it('fica com o que estiver mais adiantado: missão, ouro ou o secreto das vitórias', () => {
    const missions = { next: 40, open: [{ id: 'postos', n: 57 }, { id: 'poder', n: 3 }, { id: 'bando', n: 0 }] };
    expect(say({ gold: 20, missions })).toBe('missão: 57 de 60');
    expect(say({ gold: 0, wins: 2 })).toBe('Falta 1 vitória para um personagem secreto');
    expect(say({ gold: 0, wins: 3 })).toBeNull();
  });
  it('escreve certo nas duas línguas', () => {
    const line = (hero: 'carteiro' | 'ventania', outfit: number, left: number) => prizeText({ hero, outfit, left });
    expect(line('carteiro', 0, 1)).toBe('Falta 1 de ouro para o Carteiro');
    expect(line('ventania', 0, 0)).toBe('Já dá para levar a Ventania!');
    expect(line('carteiro', 2, 12)).toBe('Faltam 12 de ouro para a roupa Pôr do sol');
    setLang('en');
    expect(line('carteiro', 0, 1)).toBe('1 gold to go for the Mail Carrier');
    expect(line('ventania', 0, 9)).toBe('9 gold to go for Gale');
    setLang('pt');
  });
});

describe('como a casa caiu', () => {
  it('conta o bando de quem derrubou e diz onde estava o herói', () => {
    const m = newMatch(3);
    const house = m.sites[m.empires[0].throneSite];
    const h = heroOf(m, 0);
    const band = m.units.filter((u) => u.kind !== 'hero').slice(0, 4);
    band.forEach((u, i) => Object.assign(u, { owner: 2, alive: true, x: house.x + (i < 3 ? 1 : 30), y: house.y }));
    h.x = house.x + 20;
    h.y = house.y;
    m.events.length = 0;
    house.hp = 1;
    damageSite(m, house, 2, 1e9);
    expect(m.events.some((e) => e.type === 'eliminated' && e.empire === 0 && e.by === 2)).toBe(true);
    expect(howFell(m, 0, 2, m.events)).toEqual({ band: 3, storm: null, boss: null, down: false, away: 20 });
  });
  it('sabe quando o herói já estava caído', () => {
    const m = newMatch(3);
    heroOf(m, 0).alive = false;
    m.events.length = 0;
    m.sites[m.empires[0].throneSite].hp = 1;
    damageSite(m, m.sites[m.empires[0].throneSite], 2, 1e9);
    expect(howFell(m, 0, 2, m.events).down).toBe(true);
  });
});

describe('compartilhar', () => {
  afterEach(() => {
    vi.stubGlobal('navigator', { userAgent: '' });
    delete (globalThis as { Capacitor?: unknown }).Capacitor;
  });
  const CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

  it('usa o sistema quando ele aceita arquivo; senão baixa; senão não há botão', () => {
    vi.stubGlobal('navigator', { userAgent: CHROME, canShare: () => true });
    expect(shareWay()).toBe('sistema');
    vi.stubGlobal('navigator', { userAgent: CHROME, canShare: () => false });
    expect(shareWay()).toBe('baixar');
    vi.stubGlobal('navigator', { userAgent: CHROME });
    expect(shareWay()).toBe('baixar');
    // Aplicativo do jogo: quem abre é a parte de Android. Navegador de dentro de outro aplicativo: o link de baixar não faria nada.
    (globalThis as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
    expect(shareWay()).toBeNull();
    (globalThis as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true, nativePromise: async () => {} };
    expect(shareWay()).toBe('sistema');
    delete (globalThis as { Capacitor?: unknown }).Capacitor;
    vi.stubGlobal('navigator', { userAgent: CHROME.replace('Pixel 8)', 'Pixel 8; wv)') });
    expect(shareWay()).toBeNull();
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_40' });
    expect(shareWay()).toBeNull();
  });

  it('entrega um PNG com o texto; desistir não é erro e recusa é', async () => {
    const canvas = { toDataURL: () => `data:image/png;base64,${btoa('desenho')}` } as unknown as HTMLCanvasElement;
    const share = vi.fn(async (_: ShareData) => {});
    vi.stubGlobal('navigator', { userAgent: CHROME, share });
    expect(await shareImage('sistema', canvas, 'jogo.png', 'oi')).toBe(true);
    const sent = share.mock.calls[0][0];
    expect(sent.text).toBe('oi');
    expect([sent.files![0].name, sent.files![0].type, await sent.files![0].text()]).toEqual(['jogo.png', 'image/png', 'desenho']);
    share.mockRejectedValueOnce(Object.assign(new Error(), { name: 'AbortError' }));
    expect(await shareImage('sistema', canvas, 'jogo.png', 'oi')).toBe(true);
    share.mockRejectedValueOnce(Object.assign(new Error(), { name: 'NotAllowedError' }));
    expect(await shareImage('sistema', canvas, 'jogo.png', 'oi')).toBe(false);
  });

  it('no aplicativo a imagem vai para a parte de Android, com o nome que ela espera', async () => {
    const canvas = { toDataURL: () => `data:image/png;base64,${btoa('desenho')}` } as unknown as HTMLCanvasElement;
    const nativePromise = vi.fn(async (_plugin: string, _method: string, _data: object) => {});
    (globalThis as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true, nativePromise };
    expect(await shareImage('sistema', canvas, 'jogo.png', 'oi')).toBe(true);
    const [plugin, method, data] = nativePromise.mock.calls[0];
    expect(data).toEqual({ png: btoa('desenho'), texto: 'oi' });
    const java = readFileSync('android/app/src/main/java/app/jogo/EnviarPlugin.java', 'utf8');
    expect(java).toContain(`name = "${plugin}"`);
    expect(java).toContain(`public void ${method}(PluginCall`);
    for (const key of Object.keys(data)) expect(java).toContain(`getString("${key}"`);
    // Só a pasta da imagem sai, e só para quem a pessoa escolheu.
    const shell = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
    expect(shell).toMatch(/FileProvider"[^>]*exported="false"/s);
    nativePromise.mockRejectedValueOnce(new Error());
    expect(await shareImage('sistema', canvas, 'jogo.png', 'oi')).toBe(false);
  });
});
