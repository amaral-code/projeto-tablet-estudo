import { describe, expect, it } from 'vitest';
import { quiet, Score, type Layer, type Moment } from '../../src/audio/music';
import { SONGS, STEPS } from '../../src/audio/songs';

/** Um motor de som de mentira: anota cada nota, em que camada ela saiu e se tem hora para acabar. */
function studio() {
  const notes: { at: number; f: number; layer: Layer }[] = [];
  let open = 0;
  const param = () => ({ value: 0, setValueAtTime(v: number) { this.value ||= v; }, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
  let layer: Layer = 'calm';
  const node = () => ({ gain: param(), frequency: param(), Q: param(), connect: (to: { layer?: Layer }) => ((layer = to?.layer ?? layer), to) });
  const source = () => {
    const n = { ...node(), start: (at: number) => (open++, notes.push({ at, f: n.frequency.value, layer })), stop: () => open-- };
    return n;
  };
  const ctx = { sampleRate: 100, createGain: node, createBiquadFilter: node, createOscillator: source, createBufferSource: source, createBuffer: () => ({ getChannelData: () => new Float32Array(200) }) };
  const outs = Object.fromEntries((['calm', 'drums', 'tension', 'boss', 'storm'] as Layer[]).map((id) => [id, { layer: id }]));
  return { ctx: ctx as unknown as BaseAudioContext, outs: outs as unknown as Record<Layer, AudioNode>, notes, left: () => open };
}
/** Rege `sec` segundos e devolve as partes, na ordem, com o instante em que cada uma começou. */
function conduct(seed: number, sec: number, moment: (t: number) => Partial<Moment> = () => ({})) {
  const s = studio();
  const score = new Score(s.ctx, s.outs, seed);
  const parts: { at: number; name: string }[] = [];
  for (let t = 0, was = ''; t < sec; ) {
    const dt = score.step(t, { ...quiet(), grow: 2, ...moment(t) });
    if (score.place !== was) parts.push({ at: t, name: (was = score.place) });
    t += dt;
  }
  return { ...s, parts };
}

describe('música da partida', () => {
  it('toda melodia fecha o compasso', () => {
    for (const s of [...SONGS.home, ...SONGS.verses, SONGS.chorus, ...SONGS.bridges, SONGS.boss]) {
      expect(s.chords).toHaveLength(16);
      expect(s.chords.every((c) => c?.length === 3)).toBe(true);
      const end = s.tune.reduce((a, n, i) => (n > -99 ? i + s.long[i] : a), 0);
      expect(end).toBeLessThanOrEqual(STEPS);
    }
  });

  it('a mesma semente toca a mesma música, e outra semente toca outra', () => {
    const a = conduct(42, 180);
    expect(conduct(42, 180).notes).toEqual(a.notes);
    expect(conduct(43, 180).parts.map((p) => p.name)).not.toEqual(a.parts.map((p) => p.name));
  });

  it('em 16 minutos nenhuma parte volta logo em seguida, e nenhuma volta igual à última vez', () => {
    for (const seed of [1, 2, 3, 99, 7952]) {
      const { parts } = conduct(seed, 960);
      const names = parts.map((p) => p.name.split('/')[0]);
      expect(new Set(names).size).toBe(7);
      const seen = new Map<string, { at: number; way: string }>();
      for (const { at, name } of parts) {
        const [part, way] = name.split('/');
        const old = seen.get(part);
        if (old) {
          expect(at - old.at, `${part} na semente ${seed}`).toBeGreaterThan(55);
          expect(way).not.toBe(old.way);
        }
        seen.set(part, { at, way });
      }
    }
  });

  it('o chefe e o último minuto entram na hora, e a música volta depois', () => {
    const { parts } = conduct(5, 200, (t) => ({ boss: t > 31 && t < 70, final: t > 140, fast: t > 140 }));
    const boss = parts.find((p) => p.name.startsWith('chefe'))!;
    expect(boss.at).toBeGreaterThan(31);
    expect(boss.at).toBeLessThan(31 + 0.8);
    expect(parts.find((p) => p.at > 70)!.name).not.toContain('chefe');
    const late = parts.filter((p) => p.at > 143);
    expect(late.length).toBeGreaterThan(1);
    expect(late.every((p) => p.name.startsWith('refrão'))).toBe(true);
  });

  it('toda nota tem hora para acabar, e camada que ninguém ouve não nasce', () => {
    const all = { calm: true, drums: true, tension: true, boss: true, storm: true };
    for (const storm of ['tsunami', 'meteoros', 'tornado', 'nevasca'] as const) {
      expect(conduct(3, 60, () => ({ storm, on: all, fury: true, final: true })).left()).toBe(0);
    }
    const { notes } = conduct(3, 60);
    expect(new Set(notes.map((n) => n.layer))).toEqual(new Set(['calm']));
  });

  it('quem cresce ouve a banda crescer', () => {
    const count = (grow: number) => conduct(8, 160, () => ({ grow })).notes.length;
    expect(count(1)).toBeGreaterThan(count(0) * 1.3);
    expect(count(3)).toBeGreaterThan(count(1));
  });
});
