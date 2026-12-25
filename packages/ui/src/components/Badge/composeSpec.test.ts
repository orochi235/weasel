import { describe, expect, it } from 'vitest';
import { resolveCompose } from './composeSpec';
import { effectParams } from './effects';
import { SHAPES } from './shapes';
import { BASES } from './bases';

describe('composed params', () => {
  it('keeps a base default where baseParams sets a key to undefined', () => {
    const spec = resolveCompose(SHAPES.pill, {}, { base: 'rounded-rect', baseParams: { erosion: undefined } });
    expect(spec.baseParams).toMatchObject({ erosion: BASES['rounded-rect'].defaults!.erosion });
  });

  it('keeps an effect default where its params set a key to undefined', () => {
    expect(effectParams({ type: 'spikes', params: { count: undefined } })).toMatchObject({ count: 44 });
  });

});

describe('resolveCompose', () => {
  it('keeps a base default for a param given as undefined', () => {
    const spec = resolveCompose(SHAPES.pill, {}, { base: 'chamfered-rect', baseParams: { chamfer: undefined } });
    expect(spec.baseParams).toEqual(BASES['chamfered-rect'].defaults);
  });

  it("draws the shape's own composition when the base prop names no registered base", () => {
    const spec = resolveCompose(SHAPES.square, {}, { base: 'bogus' as never, effects: [{ type: 'shadow' }] });
    const own = resolveCompose(SHAPES.square, {}, {});
    expect(spec.base).toBe(own.base);
    expect(spec.base).not.toBeNull();
    expect(spec.fromProp).toBe(false);
  });

  it("layers the effects prop over a composed shape's own effects", () => {
    const own = resolveCompose(SHAPES.plaque, SHAPES.plaque.defaults, {});
    const spec = resolveCompose(SHAPES.plaque, SHAPES.plaque.defaults, { effects: [{ type: 'shadow' }] });
    expect(spec.effects!.map((e) => e.type)).toEqual([...own.effects!.map((e) => e.type), 'shadow']);
  });

  it("keeps the effects prop on a composed shape that names no effects of its own", () => {
    const spec = resolveCompose(SHAPES.square, SHAPES.square.defaults, { effects: [{ type: 'outline' }] });
    expect(spec.effects!.map((e) => e.type)).toEqual(['outline']);
  });

  it("lays baseParams over a composed shape's own base params", () => {
    const own = resolveCompose(SHAPES.cloud, SHAPES.cloud.defaults, {});
    const spec = resolveCompose(SHAPES.cloud, SHAPES.cloud.defaults, { baseParams: { erosion: 0.8 } as never });
    expect(spec.base).toBe(own.base);
    expect(spec.baseParams).toEqual({ ...(own.baseParams as object), erosion: 0.8 });
    const kept = resolveCompose(SHAPES.cloud, SHAPES.cloud.defaults, { baseParams: { erosion: undefined } as never });
    expect(kept.baseParams).toEqual(own.baseParams);
  });

  it('draws an explicit base with the effects prop alone', () => {
    const spec = resolveCompose(SHAPES.plaque, SHAPES.plaque.defaults, { base: 'rounded-rect', effects: [{ type: 'shadow' }] });
    expect(spec.effects!.map((e) => e.type)).toEqual(['shadow']);
  });
});
