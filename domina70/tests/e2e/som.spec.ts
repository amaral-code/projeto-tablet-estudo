import { expect, test } from '@playwright/test';
import { AUDIO } from '../../src/config/audio';

/** Mede o som sem alto-falante: cada um precisa existir, não estourar e acabar. Se é bonito, só ouvindo. */
test('todo som toca, não estoura e termina', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForFunction(() => (window as any).domina);
  const out = await page.evaluate(async () => {
    const { synth, music } = (window as any).domina;
    const RATE = 22050;
    const LONG = ['win', 'lose', 'wave'];
    const measure = async (sec: number, make: (ctx: OfflineAudioContext, to: AudioNode) => void) => {
      const ctx = new OfflineAudioContext(1, RATE * sec, RATE);
      make(ctx, ctx.destination);
      const d = (await ctx.startRendering()).getChannelData(0);
      let peak = 0;
      let last = 0;
      let sum = 0;
      for (let i = 0; i < d.length; i++) {
        const v = Math.abs(d[i]);
        if (!(v <= 99)) return { peak: NaN, end: 0, rms: 0 };
        peak = Math.max(peak, v);
        sum += v * v;
        if (v > 0.002) last = i;
      }
      return { peak, end: last / RATE, rms: Math.sqrt(sum / d.length) };
    };
    const res: Record<string, { peak: number; end: number; rms: number }> = {};
    const at = (ctx: BaseAudioContext, to: AudioNode) => ({ ctx, to, at: 0.01, pitch: 1 });
    for (const [id, play] of Object.entries(synth.SOUNDS) as [string, (o: unknown) => void][]) res[id] = await measure(LONG.includes(id) ? 7 : 4, (c, to) => play(at(c, to)));
    for (const id of ['lobo', 'escorpiao', 'urso', 'aranha', 'dragao', 'mamute', 'gorila', 'naja', 'colosso', 'geleira', 'brasa', 'kraken', 'verme']) for (const big of [false, true]) res[`${id}${big ? '-gigante' : ''}`] = await measure(4, (c, to) => synth.beastVoice(at(c, to), id, big));
    for (const id of ['novato', 'lenhadora', 'gladiador', 'arqueira', 'maga', 'domador', 'demolidor', 'ventania']) res[id] = await measure(3, (c, to) => synth.heroVoice(at(c, to), id));
    // Uma volta inteira da música, uma camada por vez, com tudo o que ela pode ter ligado.
    for (const layer of [...(music.LAYERS as string[]), 'inicio']) {
      res[`musica-${layer}`] = await measure(26, (c, to) => {
        const mute = c.createGain();
        const outs = Object.fromEntries((music.LAYERS as string[]).map((l) => [l, l === layer || layer === 'inicio' ? to : mute]));
        const on = Object.fromEntries((music.LAYERS as string[]).map((l) => [l, l === layer]));
        const score = new music.Score(c, outs, 7, layer === 'inicio');
        const moment = { ...music.quiet(), grow: 3, storm: 'tsunami', boss: layer === 'boss', fury: true, final: layer === 'tension', on };
        for (let t = 0.02; t < 20; ) t += score.step(t, moment);
      });
    }
    return res;
  });
  test.info().annotations.push({ type: 'medidas', description: JSON.stringify(out) });
  if (process.env.SOM) console.log(Object.entries(out).map(([k, v]) => `${k.padEnd(18)} pico ${v.peak.toFixed(2)}  média ${v.rms.toFixed(3)}  acaba ${v.end.toFixed(2)}s`).join('\n'));
  for (const [id, v] of Object.entries(out)) {
    expect(v.peak, id).toBeGreaterThan(0.02);
    expect(v.peak, id).toBeLessThan(1.6);
    // A onda final sobe junto com a cor, que leva 4 segundos; vitória e derrota são frases inteiras.
    if (!id.startsWith('musica')) expect(v.end, id).toBeLessThan(id === 'win' || id === 'lose' ? 5.3 : id === 'wave' ? 4.8 : 2.6);
  }
});

/** Sons que a pessoa precisa ouvir para saber o que aconteceu. */
const IMPORTANT = [
  'chop', 'pick', 'swing', 'hitWood', 'hitStone', 'hitTower', 'hitWall', 'crack1', 'crack2', 'crack3', 'crash', 'houseDown', 'cheer', 'thud', 'hurt', 'heroDown',
  'alarm', 'warn', 'built', 'evolve', 'claim', 'recruit', 'coin', 'denied', 'bow', 'zap', 'relic', 'offer', 'dash', 'mount', 'win', 'lose', 'lost', 'tap',
  'tsunamiWarn', 'meteorosWarn', 'tornadoWarn', 'nevascaWarn', 'manadaWarn', 'stampede', 'bossWarn', 'bossRise', 'bossFall', 'friend', 'house', 'wallUp', 'buy', 'reveal', 'mission', 'treasure', 'brand', 'surge', 'gale', 'impact', 'lift', 'tick', 'prize',
];
test('no alto-falante do celular, que quase não toca abaixo de 400 Hz, todo som importante aparece', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForFunction(() => (window as any).domina);
  const out = await page.evaluate(async (ids) => {
    const { synth } = (window as any).domina;
    const RATE = 22050;
    const res: Record<string, number> = {};
    for (const id of ids) {
      const peaks: number[] = [];
      // Há sorteio nos sons: vale o do meio de cinco.
      for (let k = 0; k < 5; k++) {
        const ctx = new OfflineAudioContext(1, RATE * 1.8, RATE);
        const mix = ctx.createGain();
        let to: AudioNode = mix;
        for (let i = 0; i < 2; i++) {
          const f = ctx.createBiquadFilter();
          f.type = 'highpass';
          f.frequency.value = 400;
          to.connect(f);
          to = f;
        }
        to.connect(ctx.destination);
        synth.SOUNDS[id]({ ctx, to: mix, at: 0.01, pitch: 1 });
        const d = (await ctx.startRendering()).getChannelData(0);
        peaks.push(d.reduce((a, v) => Math.max(a, Math.abs(v)), 0));
      }
      res[id] = peaks.sort((a, b) => a - b)[2];
    }
    return res;
  }, IMPORTANT);
  if (process.env.SOM) console.log(Object.entries(out).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' | '));
  for (const id of ['hitWood', 'hitStone', 'hitTower', 'hitWall']) expect(out[id], `${id} contra o corte de madeira`).toBeGreaterThanOrEqual(out.chop);
  // Cada rachadura mais forte que a de antes.
  expect(out.crack2).toBeGreaterThan(out.crack1);
  expect(out.crack3).toBeGreaterThan(out.crack2);
  for (const id of IMPORTANT) expect(out[id], id).toBeGreaterThan(0.2);
});

test('bater na base: o golpe da pessoa sempre soa com a ferramenta, e o da tropa sai espaçado', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
  // Um toque solta o som.
  await page.locator('.title').click({ position: { x: 5, y: 5 } });
  await page.evaluate(() => (window as any).domina.app.start(5));
  await page.waitForFunction(() => (window as any).domina.app.state === 'playing');
  const out = await page.evaluate(async () => {
    const { app, stage } = (window as any).domina;
    stage.running = false;
    const sound = app.sound;
    const m = app.current.match;
    const foe = m.sites[m.empires[1].throneSite];
    const me = m.byId.get(m.empires[0].heroId);
    me.x = foe.x;
    me.y = foe.y + 1.5;
    const heard: { id: string; vol: number; pitch: number }[] = [];
    const play = sound.play.bind(sound);
    sound.play = (id: string, o: any = {}) => {
      heard.push({ id, vol: o.vol ?? 1, pitch: o.pitch ?? 1 });
      play(id, o);
    };
    const hit = (hero: boolean) => sound.hear([{ type: 'hitSite', site: foe.id, by: 0, damage: 1, hero }], m, 0);
    const from = performance.now();
    for (let k = 0; k < 40; k++) {
      hit(false);
      await new Promise((ok) => setTimeout(ok, 25));
    }
    const sec = (performance.now() - from) / 1000;
    const band = heard.splice(0).filter((h) => h.id.startsWith('hit'));
    hit(true);
    const own = heard.splice(0);
    foe.hp = foe.maxHp * 0.7;
    hit(false);
    foe.hp = foe.maxHp * 0.2;
    hit(false);
    return { band, sec, own, cracks: heard.map((h) => h.id).filter((id) => id.startsWith('crack')) };
  });
  expect(out.own.map((h) => h.id)).toEqual(['swing', 'hitWood']);
  expect(out.band.length).toBeGreaterThan(3);
  // Pelo tempo que passou de verdade: numa máquina ocupada os 40 golpes levam mais de um segundo.
  expect(out.band.length).toBeLessThanOrEqual(Math.ceil(out.sec / AUDIO.strikes.bandEverySec) + 1);
  expect(new Set(out.band.map((h) => h.pitch)).size).toBeGreaterThan(2);
  expect(Math.max(...out.band.map((h) => h.vol))).toBeLessThan(0.5);
  expect(out.cracks).toEqual(['crack1', 'crack3']);
});

test('o som só começa depois do toque, e cada chave cala a sua parte', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
  const state = () => page.evaluate(() => (window as any).domina.app.sound.ctx?.state ?? 'nenhum');
  expect(await state()).toBe('nenhum');
  await page.locator('.options').click();
  await expect.poll(state).toBe('running');
  await page.locator('.switch.music').click();
  await page.locator('.switch.sound').click();
  await expect.poll(() => page.evaluate(() => { const s = (window as any).domina.app.sound; return Math.max(s.mix.musicBus.gain.value, s.mix.effects.gain.value); })).toBeLessThan(0.02);
  await expect(page.locator('.switch.music')).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('domina70')!))).toMatchObject({ music: false, sound: false, vibrate: true });
  // As duas desligadas: o motor de som para de vez, e volta com uma delas.
  await expect.poll(state).toBe('suspended');
  await page.locator('.switch.music').click();
  await expect.poll(state).toBe('running');
  // Tela de início esquecida: o motor também para, e acorda com o toque.
  const doze = (on: boolean) => page.evaluate((v) => (window as any).domina.app.sound.doze(v), on);
  await doze(true);
  await expect.poll(state).toBe('suspended');
  await doze(false);
  await expect.poll(state).toBe('running');
});

test('vitória e derrota são frases de 3 a 5 segundos, diferentes, e tocam com qualquer uma das duas chaves', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForFunction(() => (window as any).domina);
  const out = await page.evaluate(async () => {
    const { app } = (window as any).domina;
    const Sound = app.sound.constructor;
    const RATE = 22050;
    const res: Record<string, { from: number; end: number; peak: number }> = {};
    for (const won of [true, false]) for (const [sound, music] of [[true, true], [true, false], [false, true]]) {
      const ctx = new OfflineAudioContext(1, RATE * 6, RATE);
      const s = new Sound();
      Object.assign(s, { sound, music });
      s.build(ctx);
      Object.defineProperty(ctx, 'state', { value: 'running' });
      s.finish(won);
      const d = (await ctx.startRendering()).getChannelData(0);
      const peak = d.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
      // Conta como frase o que passa de um vigésimo do pico: o resto é a cauda da sala.
      const heard = Array.from(d.keys()).filter((i) => Math.abs(d[i]) > peak / 20);
      res[`${won ? 'vitória' : 'derrota'} som=${sound} música=${music}`] = { from: heard[0] / RATE, end: heard.at(-1)! / RATE, peak };
    }
    return res;
  });
  if (process.env.SOM) console.log(out);
  for (const [id, v] of Object.entries(out)) {
    expect(v.peak, id).toBeGreaterThan(0.1);
    expect(v.peak, id).toBeLessThanOrEqual(AUDIO.roof + 0.01);
    expect(v.end - v.from, id).toBeGreaterThan(3);
    expect(v.end - v.from, id).toBeLessThan(5);
  }
});

test('a marca toca uma vez só, no primeiro toque da tela de início', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForSelector('.title.on');
  await page.evaluate(() => {
    const { synth } = (window as any).domina;
    (window as any).marcas = 0;
    const brand = synth.SOUNDS.brand;
    synth.SOUNDS.brand = (o: unknown) => ((window as any).marcas++, brand(o));
  });
  const count = () => page.evaluate(() => (window as any).marcas);
  expect(await count()).toBe(0);
  await page.locator('.title').click({ position: { x: 5, y: 5 } });
  await expect.poll(count).toBe(1);
  await page.locator('.title').click({ position: { x: 5, y: 5 } });
  await page.waitForTimeout(400);
  expect(await count()).toBe(1);
});

test('na loja, personagem novo toca conforme a raridade e consumível cai no balcão', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForSelector('.vista.done');
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.gold = 1000;
    app.writeTitle();
    const heard: string[] = ((window as any).ouvido = []);
    const play = app.sound.play.bind(app.sound);
    app.sound.play = (id: string, o: any = {}) => (heard.push(id + (o.k ?? '')), play(id, o));
  });
  const heard = () => page.evaluate(() => (window as any).ouvido.splice(0));
  await page.locator('.to-heroes').click();
  await page.locator('.shop [data-hero=padeiro]').click();
  await heard();
  await page.locator('.shop-act .cta').click();
  expect(await heard()).toEqual(['reveal0']);
  await page.locator('.shop [data-hero=lenhadora]').click();
  await heard();
  await page.locator('.shop-act .cta').click();
  expect(await heard()).toEqual(['reveal4']);
  await page.locator('.shop .back').click();
  await page.locator('.dock [data-tab=items]').click();
  await heard();
  await page.locator('.shop [data-item=pocao]').click();
  expect(await heard()).toEqual(['buy']);
});
