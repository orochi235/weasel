import { describe, expect, it } from 'vitest';
import {
  BADGE_BASES, BADGE_EFFECTS, BADGE_SHAPES, badgeBaseDefaults, badgeEffectDefaults, badgeEffectZone,
  badgeShapeComposition, badgeShapeDefaults, badgeShapeRendering,
} from '@weasel-js/ui/components/Badge';

describe('the badge catalog', () => {
  it('names each shape, base, and effect once', () => {
    for (const list of [BADGE_SHAPES, BADGE_BASES, BADGE_EFFECTS]) expect(new Set(list).size).toBe(list.length);
    expect(BADGE_SHAPES).toContain('pill');
    expect(BADGE_BASES).toContain('octant-bspline');
    expect(BADGE_EFFECTS).toContain('metal');
  });

  it('gives what a composed shape is drawn from, at its defaults or the params given, and nothing for another shape', () => {
    expect(badgeShapeComposition('postage')).toEqual({
      base: 'rounded-rect',
      baseParams: { erosion: 0 },
      effects: [{ type: 'bites', params: { biteRadius: 3, biteSpacing: 8, irregularity: 0 } }],
      insets: { top: 4, right: 6, bottom: 4, left: 6 },
    });
    expect(badgeShapeComposition('plaque', { sheenIntensity: 0.5 })!.effects.map((e) => e.type)).toEqual(['bevel', 'sheen', 'rivets']);
    expect(badgeShapeComposition('plaque', { sheenIntensity: 0.5 })!.effects[1]!.params).toMatchObject({ intensity: 0.5 });
    for (const shape of BADGE_SHAPES) {
      expect(badgeShapeComposition(shape) !== undefined, shape).toBe(badgeShapeRendering(shape) === 'composed');
    }
  });

  it('says how each shape is drawn', () => {
    expect(badgeShapeRendering('pill')).toBe('css');
    expect(badgeShapeRendering('plain')).toBe('css');
    expect(badgeShapeRendering('quatrefoil')).toBe('composed');
    expect(badgeShapeRendering('urn')).toBe('svg');
  });

  it('puts an effect that moves the outline in the offset zone, and the rest where they paint', () => {
    expect(badgeEffectZone('spikes')).toBe('offset');
    expect(badgeEffectZone('shadow')).toBe('background');
    expect(badgeEffectZone('perforations')).toBe('mask');
    expect(badgeEffectZone('sheen')).toBe('foreground');
  });

  it('gives the params each shape, base, and effect draws with when none are set, as a copy', () => {
    expect(badgeShapeDefaults('ribbon')).toEqual({ left: 'inward', right: 'outward', taperWidth: 8 });
    expect(badgeShapeDefaults('pill')).toEqual({});
    expect(badgeBaseDefaults('chamfered-rect')).toHaveProperty('chamfer');
    expect(badgeEffectDefaults('shadow')).toEqual({ dx: 1, dy: 2, opacity: 0.28 });
    (badgeEffectDefaults('shadow') as Record<string, unknown>).dx = 9;
    expect(badgeEffectDefaults('shadow')).toHaveProperty('dx', 1);
  });

  it('copies nested defaults, so moving a returned vertex leaves the registry as it was', () => {
    const verts = badgeBaseDefaults('polygon').vertices as [number, number][];
    const was = [...verts[0]!];
    verts[0]![0] = 999;
    verts.push([1, 1]);
    const again = badgeBaseDefaults('polygon').vertices as [number, number][];
    expect(again[0]).toEqual(was);
    expect(again).toHaveLength(verts.length - 1);
  });

  it("copies a composition's nested params, so editing one leaves the shape's recipe as it was", () => {
    for (const shape of BADGE_SHAPES) {
      const first = badgeShapeComposition(shape);
      if (!first) continue;
      const before = JSON.stringify(badgeShapeComposition(shape));
      const scribble = (value: unknown): void => {
        if (Array.isArray(value)) { value.forEach(scribble); value.push('x'); }
        else if (value && typeof value === 'object') for (const key of Object.keys(value)) {
          const item = (value as Record<string, unknown>)[key];
          if (item && typeof item === 'object') scribble(item); else (value as Record<string, unknown>)[key] = 'x';
        }
      };
      scribble(first.baseParams);
      for (const effect of first.effects) scribble(effect.params);
      expect(JSON.stringify(badgeShapeComposition(shape)), shape).toBe(before);
    }
  });

  it('throws a RangeError naming a shape, base, or effect it does not hold', () => {
    const bogus = 'toString' as never;
    for (const lookup of [badgeShapeDefaults, badgeBaseDefaults, badgeEffectDefaults, badgeShapeRendering, badgeEffectZone]) {
      expect(() => lookup(bogus)).toThrow(RangeError);
    }
    expect(() => badgeEffectZone('nope' as never)).toThrow('No badge effect is named "nope"');
  });
});
