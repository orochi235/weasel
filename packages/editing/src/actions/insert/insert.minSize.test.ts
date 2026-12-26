import { describe, it, expect } from 'vitest';
import { insertPreviewExtent } from '@weasel-js/core/engine';
import { insertShape } from './shape';

const MIN = { width: 48, height: 48 };

function shape(
  params: Record<string, unknown>,
  start: { x: number; y: number },
  current: { x: number; y: number },
  altHeld = false,
) {
  return insertShape(params, { shaped: { start, current }, altHeld }, null, 0);
}

describe('insertShape — a minimum size', () => {
  it('grows a short drag to the minimum, away from where it started', () => {
    expect(shape({ kind: 'sticky', minSize: MIN }, { x: 100, y: 100 }, { x: 110, y: 105 }).bounds)
      .toEqual({ x: 100, y: 100, width: 48, height: 48 });
  });

  it('grows it the way the drag went', () => {
    expect(shape({ kind: 'sticky', minSize: MIN }, { x: 100, y: 100 }, { x: 90, y: 95 }).bounds)
      .toEqual({ x: 52, y: 52, width: 48, height: 48 });
  });

  it('grows only the axis that is short', () => {
    expect(shape({ kind: 'sticky', minSize: MIN }, { x: 100, y: 100 }, { x: 200, y: 110 }).bounds)
      .toEqual({ x: 100, y: 100, width: 100, height: 48 });
  });

  it('grows a drag from the center about its start', () => {
    expect(shape({ kind: 'sticky', minSize: MIN, originMode: 'center' }, { x: 100, y: 100 }, { x: 110, y: 105 }).bounds)
      .toEqual({ x: 76, y: 76, width: 48, height: 48 });
  });

  it('holds for any box kind, and hands the minimum on to the node', () => {
    const { bounds, extras } = shape({ kind: 'rect', minSize: MIN }, { x: 0, y: 0 }, { x: 4, y: 4 });
    expect(bounds).toEqual({ x: 0, y: 0, width: 48, height: 48 });
    expect((extras as { minSize?: unknown }).minSize).toEqual(MIN);
  });

  it('turns a polygon the way the pointer went, not the way the minimum grew the box', () => {
    const corner = shape({ kind: 'polygon', minSize: { width: 20, height: 20 } }, { x: 0, y: 0 }, { x: 100, y: 0 });
    // A flat-sided hexagon is √3 radii tall, so one 20 tall needs a box 40/√3 on its short side.
    expect(corner.bounds).toEqual({ x: 0, y: 0, width: 100, height: expect.closeTo(40 / Math.sqrt(3), 4) });
    expect((corner.extras as { rotation: number }).rotation).toBe(0);
    const center = shape({ kind: 'star', minSize: { width: 20, height: 20 }, originMode: 'center' }, { x: 0, y: 0 }, { x: 100, y: 0 });
    expect(center.extras).toMatchObject({ rotation: 0, outerRadius: 100 });
  });

  it('grows a short from-center polygon until its own extent is the minimum', () => {
    const { extras } = shape({ kind: 'polygon', minSize: MIN, originMode: 'center' }, { x: 0, y: 0 }, { x: 2, y: 0 });
    expect(extras).toMatchObject({ rotation: 0, radius: expect.closeTo(48 / Math.sqrt(3), 4) });
  });

  it('keeps the exact end, and its landing, on axes that already meet the minimum', () => {
    const landings = { start: 'a', end: 'b' };
    const got = insertShape({ kind: 'rect', minSize: { width: 20, height: 20 } },
      { shaped: { start: { x: 100.1, y: 0 }, current: { x: 0.1, y: 50 } }, altHeld: false, landings }, null, 0);
    expect(got.ends.end).toEqual({ x: 0.1, y: 50 });
    expect(got.ends.landings).toEqual(landings);
  });

  it('leaves the box of a radial shape whose radius already meets the minimum as the drag drew it', () => {
    const min = { width: 20, height: 20 };
    for (const [params, start, current] of [
      // A long centered hexagon: its radius is the drag's length.
      [{ kind: 'polygon', originMode: 'center' }, { x: 0, y: 0 }, { x: 100, y: 0 }],
      // A corner triangle with its own radius, centered in the drag box.
      [{ kind: 'polygon', sides: 3, radius: 30, rotation: 0 }, { x: 0, y: 0 }, { x: 40, y: 10 }],
    ] as const) {
      const plain = shape(params, start, current);
      const held = shape({ ...params, minSize: min }, start, current);
      expect(held.bounds).toEqual(plain.bounds);
      expect(held.ends.end).toEqual(plain.ends.end);
      expect({ ...held.extras, minSize: undefined }).toEqual({ ...plain.extras, minSize: undefined });
    }
  });

  it('leaves a line alone, which has no area to hold', () => {
    expect(shape({ kind: 'line', minSize: MIN }, { x: 0, y: 0 }, { x: 4, y: 0 }).bounds)
      .toEqual({ x: 0, y: 0, width: 4, height: 0 });
  });

  it('leaves a drag with no minimum as drawn', () => {
    expect(shape({ kind: 'sticky' }, { x: 100, y: 100 }, { x: 110, y: 105 }).bounds)
      .toEqual({ x: 100, y: 100, width: 10, height: 5 });
  });
});

describe('insertShape — the minimum on a radial shape, measured on the shape itself', () => {
  const kinds: Record<string, unknown>[] = [{ kind: 'polygon', sides: 3 }, { kind: 'polygon', sides: 6 }, { kind: 'star', points: 5 }];
  const mins = [{ width: 48, height: 48 }, { width: 80, height: 20 }, { width: 20, height: 80 }];
  const drags = [{ x: 6, y: 4 }, { x: -6, y: 4 }, { x: 20, y: -2 }, { x: 0, y: -7 }, { x: 0, y: 0 }];

  it.each(['corner', 'center'])('is reached exactly, in a box that holds the shape, from the %s', (originMode) => {
    for (const kind of kinds) for (const minSize of mins) for (const to of drags) for (const turn of [0, 0.4, 2]) {
      const { bounds, extras, ends } = insertShape(
        { ...kind, minSize, originMode }, { shaped: { start: { x: 0, y: 0 }, current: to }, altHeld: false }, null, turn,
      );
      const made = insertPreviewExtent({ shape: extras.kind, bounds, extras }).bounds;
      expect(Math.min(made.width / minSize.width, made.height / minSize.height)).toBeCloseTo(1, 5);
      expect(made.x).toBeGreaterThanOrEqual(bounds.x - 1e-4);
      expect(made.y).toBeGreaterThanOrEqual(bounds.y - 1e-4);
      expect(made.x + made.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1e-4);
      expect(made.y + made.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1e-4);
      // The box grows away from the start, the way the drag went.
      expect([ends.end.x < 0, ends.end.y < 0]).toEqual([to.x < 0, to.y < 0]);
    }
  });

  it('leaves a shape already past it as drawn', () => {
    const { bounds } = shape({ kind: 'polygon', minSize: { width: 80, height: 20 } }, { x: 0, y: 0 }, { x: 200, y: 200 });
    expect(bounds).toEqual({ x: 0, y: 0, width: 200, height: 200 });
  });
});
