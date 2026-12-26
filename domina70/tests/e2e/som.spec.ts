import { expect, test } from '@playwright/test';

/** Mede o som sem alto-falante: cada um precisa existir, não estourar e acabar. Se é bonito, só ouvindo. */
test('todo som toca, não estoura e termina', async ({ page }) => {
  await page.goto('/?teste');
  await page.waitForFunction(() => (window as any).domina);
  const out = await page.evaluate(async () => {
    const { synth, music } = (window as any).domina;
    const RATE = 22050;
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
    for (const [id, play] of Object.entries(synth.SOUNDS) as [string, (o: unknown) => void][]) res[id] = await measure(4, (c, to) => play(at(c, to)));
    for (const id of ['lobo', 'escorpiao', 'urso', 'aranha', 'dragao']) for (const big of [false, true]) res[`${id}${big ? '-gigante' : ''}`] = await measure(4, (c, to) => synth.beastVoice(at(c, to), id, big));
    for (const id of ['novato', 'lenhadora', 'gladiador', 'arqueira', 'maga', 'domador', 'demolidor', 'ventania']) res[id] = await measure(3, (c, to) => synth.heroVoice(at(c, to), id));
    for (const layer of music.LAYERS as string[]) {
      res[`musica-${layer}`] = await measure(Math.ceil(music.BEAT * music.STEPS) + 1, (c, to) => {
        const mute = c.createGain();
        const outs = Object.fromEntries((music.LAYERS as string[]).map((l) => [l, l === layer ? to : mute]));
        for (let k = 0; k < music.STEPS; k++) music.playStep(c, outs, k, 0.02 + k * music.BEAT);
      });
    }
    return res;
  });
  test.info().annotations.push({ type: 'medidas', description: JSON.stringify(out) });
  if (process.env.SOM) console.log(Object.entries(out).map(([k, v]) => `${k.padEnd(18)} pico ${v.peak.toFixed(2)}  média ${v.rms.toFixed(3)}  acaba ${v.end.toFixed(2)}s`).join('\n'));
  for (const [id, v] of Object.entries(out)) {
    expect(v.peak, id).toBeGreaterThan(0.02);
    expect(v.peak, id).toBeLessThan(1.6);
    // A onda final sobe junto com a cor, que leva 4 segundos.
    if (!id.startsWith('musica')) expect(v.end, id).toBeLessThan(id === 'wave' ? 4.8 : 2.6);
  }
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
  await expect.poll(() => page.evaluate(() => { const s = (window as any).domina.app.sound; return Math.max(s.musicBus.gain.value, s.effects.gain.value); })).toBeLessThan(0.02);
  await expect(page.locator('.switch.music')).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('domina70')!))).toMatchObject({ music: false, sound: false, vibrate: true });
});
