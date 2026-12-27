import { afterEach, describe, expect, it, vi } from 'vitest';
import { giveUp, newId, roundBox } from '../../src/services/compat';

afterEach(() => vi.unstubAllGlobals());

describe('aparelho antigo', () => {
  it('sem randomUUID o número continua único e no mesmo formato', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const list = Array.from({ length: 200 }, newId);
    expect(new Set(list).size).toBe(200);
    for (const id of list) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('sem AbortSignal.timeout o pedido também desiste', async () => {
    vi.stubGlobal('AbortSignal', {});
    const s = giveUp(5);
    expect(s.aborted).toBe(false);
    await new Promise((ok) => setTimeout(ok, 30));
    expect(s.aborted).toBe(true);
  });

  it('canto redondo nunca passa da metade da caixa', () => {
    const radii: number[] = [];
    const path = { moveTo: vi.fn(), closePath: vi.fn(), arcTo: (_a: number, _b: number, _c: number, _d: number, r: number) => radii.push(r) };
    roundBox.call(path, 0, 0, 10, 6, 40);
    expect(radii).toEqual([3, 3, 3, 3]);
    expect(path.closePath).toHaveBeenCalledOnce();
  });
});
