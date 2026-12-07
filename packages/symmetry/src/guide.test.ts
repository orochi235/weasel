import { describe, expect, it } from 'vitest';
import type { View } from '@weasel-js/core';
import { boundsOfPath } from '@weasel-js/geom';
import { guideHandles, createSymmetryGuideLayer, type SymmetryHandlePress } from './guide';
import { symmetryHandleChange } from './handleDrag';
import { DEFAULT_SYMMETRY, HORIZONTAL_AXIS, type SymmetrySpec } from './kinds';

const VIEW: View = { x: 0, y: 0, scale: { x: 2, y: 2 } };
const C = { x: 50, y: 50 };
const DIMS = { width: 400, height: 400, dpr: 1 };
const spec = (over: Partial<SymmetrySpec>): SymmetrySpec => ({ ...DEFAULT_SYMMETRY, ...over });
const source = (s: SymmetrySpec) => ({ current: () => ({ group: 'g', spec: s, center: C }), subscribe: () => () => {} });

describe('guideHandles', () => {
  it('puts the knob along the axis, the set distance out on screen', () => {
    const [center, knob] = guideHandles(spec({ kind: 'mirror', angle: HORIZONTAL_AXIS }), C, VIEW, 64);
    expect(center).toEqual({ handle: 'center', at: { x: 100, y: 100 } });
    expect(knob).toEqual({ handle: 'angle', at: { x: 164, y: 100 } });
  });

  it('moves the knob out past the contents\' reach, measured on screen, with room for its hit circle', () => {
    const [, knob] = guideHandles(spec({ kind: 'mirror', angle: HORIZONTAL_AXIS }), C, VIEW, 64, 40, 9);
    expect(knob).toEqual({ handle: 'angle', at: { x: 100 + 80 + 18, y: 100 } });
  });

  it('gives a radial kind only its center, since turning it changes nothing', () => {
    expect(guideHandles(spec({ kind: 'radial' }), C, VIEW, 64).map((h) => h.handle)).toEqual(['center']);
  });

  it('puts a repeat\'s step handle at the first repeat', () => {
    const [, step] = guideHandles(spec({ kind: 'repeat', angle: 0, spacing: 30 }), C, VIEW, 64);
    expect(step).toEqual({ handle: 'step', at: { x: 160, y: 100 } });
  });

  it('gives a wallpaper a handle at its first step and its first row', () => {
    const wall = spec({ kind: 'wallpaper', angle: 0, spacing: 30, rowAngle: Math.PI / 2, rowSpacing: 20 });
    expect(guideHandles(wall, C, VIEW, 64)).toEqual([
      { handle: 'center', at: { x: 100, y: 100 } },
      { handle: 'row', at: { x: 100, y: 140 } },
      { handle: 'step', at: { x: 160, y: 100 } },
    ]);
  });

  it('gives a press on a row handle sitting on the step handle to the row, which a drag can pull off it', () => {
    const wall = spec({ kind: 'wallpaper', angle: 0, spacing: 30, rowAngle: 0, rowSpacing: 30 });
    const layer = createSymmetryGuideLayer(source(wall));
    for (const dx of [0, 2]) {
      expect((layer.hitTest!(C.x + 30 + dx, C.y, undefined, VIEW, DIMS)?.initialScratch as SymmetryHandlePress).handle).toBe('row');
    }
  });
});

describe('guideHandles, under a zoom that differs by axis', () => {
  it('keeps the knob\'s hit circle clear of the contents\' reach as drawn', () => {
    const view: View = { x: 0, y: 0, scale: { x: 1, y: 0.01 } };
    const angle = Math.acos(0.1);
    const reach = 1000;
    const knob = guideHandles(spec({ kind: 'mirror', angle }), { x: 0, y: 0 }, view, 64, reach, 9).find((h) => h.handle === 'angle')!;
    let nearest = Infinity;
    for (let k = 0; k < 3600; k++) {
      const t = (2 * Math.PI * k) / 3600;
      nearest = Math.min(nearest, Math.hypot(knob.at.x - reach * Math.cos(t), knob.at.y - reach * 0.01 * Math.sin(t)));
    }
    expect(nearest).toBeGreaterThanOrEqual(18 - 1e-6);
    expect(nearest).toBeLessThan(19);
  });
});

describe('guideHandles, with a step that is not finite', () => {
  it('leaves out a step or row handle its spacing puts nowhere, and draws no path through one', () => {
    for (const s of [
      spec({ kind: 'repeat', angle: 0, spacing: Infinity }),
      spec({ kind: 'wallpaper', angle: 0, spacing: Infinity, rowSpacing: Number.NaN }),
    ]) {
      expect(guideHandles(s, C, VIEW, 64).map((h) => h.handle)).toEqual(['center']);
      const draws = createSymmetryGuideLayer(source(s)).draw(undefined, VIEW, DIMS);
      for (const d of draws) {
        if (d.kind !== 'path') continue;
        const b = boundsOfPath(d.path);
        expect([b.x, b.y, b.width, b.height].every(Number.isFinite)).toBe(true);
      }
    }
  });
});

describe('createSymmetryGuideLayer', () => {
  it('claims a press on a handle, saying which, and nothing elsewhere on the line', () => {
    const layer = createSymmetryGuideLayer(source(spec({ kind: 'mirror', angle: HORIZONTAL_AXIS })));
    const hit = layer.hitTest!(50, 50, undefined, VIEW, DIMS);
    expect(hit?.strength).toBe('exclusive');
    expect(hit?.initialScratch).toEqual({ handle: 'center', group: 'g' });
    expect(layer.hitTest!(82, 50, undefined, VIEW, DIMS)?.initialScratch).toEqual({ handle: 'angle', group: 'g' });
    expect(layer.hitTest!(120, 50, undefined, VIEW, DIMS)).toBeNull();
  });

  it('gives a press on a step and row handle sitting on the center to the center', () => {
    for (const s of [spec({ kind: 'repeat', spacing: 0 }), spec({ kind: 'wallpaper', spacing: 0, rowSpacing: 0 })]) {
      const layer = createSymmetryGuideLayer(source(s));
      for (const dx of [0, 3]) {
        expect((layer.hitTest!(C.x + dx, C.y, undefined, VIEW, DIMS)?.initialScratch as SymmetryHandlePress).handle).toBe('center');
      }
    }
  });

  it('gives a press the nearest handle in reach, so a short step leaves the center grabbable', () => {
    // A step shorter than the hit radius puts the step handle 2 px from the center.
    const s = spec({ kind: 'repeat', angle: 0, spacing: 1 });
    const layer = createSymmetryGuideLayer(source(s));
    expect((layer.hitTest!(C.x, C.y, undefined, VIEW, DIMS)?.initialScratch as SymmetryHandlePress).handle).toBe('center');
    expect((layer.hitTest!(C.x + 1, C.y, undefined, VIEW, DIMS)?.initialScratch as SymmetryHandlePress).handle).toBe('step');
    expect((layer.hitTest!(C.x + 0.5, C.y, undefined, VIEW, DIMS)?.initialScratch as SymmetryHandlePress).handle).toBe('center');
  });

  it('draws the center on top of the step, as a press on a point between them takes it', () => {
    const s = spec({ kind: 'repeat', angle: 0, spacing: 1 });
    const layer = createSymmetryGuideLayer(source(s));
    const dots = layer.draw(undefined, VIEW, DIMS).filter((c) => c.kind === 'path' && 'fill' in c && c.fill && c.stroke);
    const top = dots.at(-1)!;
    const b = boundsOfPath((top as { path: Parameters<typeof boundsOfPath>[0] }).path);
    expect(b.x + b.width / 2).toBeCloseTo(100);
  });

  it('outlines a wallpaper\'s extent', () => {
    const wall = spec({ kind: 'wallpaper', extent: { x: -10, y: -20, width: 30, height: 40 } });
    const draws = createSymmetryGuideLayer(source(wall)).draw(undefined, VIEW, DIMS);
    const outline = draws.find((d) => d.kind === 'path' && d.stroke?.dash);
    expect(outline?.kind === 'path' && boundsOfPath(outline.path)).toMatchObject({ x: 80, y: 60, width: 60, height: 80 });
  });

  it('draws nothing without an active group', () => {
    const layer = createSymmetryGuideLayer({ current: () => null, subscribe: () => () => {} });
    expect(layer.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 })).toEqual([]);
  });
});

describe('symmetryHandleChange', () => {
  const id = { point: (p: { x: number; y: number }) => p, angle: (theta: number) => theta };
  const press = (handle: SymmetryHandlePress['handle']): SymmetryHandlePress => ({ handle, group: 'g' });

  it('moves the center by the drag, through the snap', () => {
    const snap = { ...id, point: (p: { x: number; y: number }) => ({ x: Math.round(p.x / 10) * 10, y: p.y }) };
    expect(symmetryHandleChange(press('center'), { center: C, spec: DEFAULT_SYMMETRY }, { x: 0, y: 0 }, { x: 14, y: 3 }, snap))
      .toEqual({ center: { x: 60, y: 53 } });
  });

  it('turns the axis to point at the pointer, through the snap', () => {
    const step = { ...id, angle: (theta: number) => Math.round(theta / (Math.PI / 12)) * (Math.PI / 12) };
    expect(symmetryHandleChange(press('angle'), { center: C, spec: DEFAULT_SYMMETRY }, C, { x: 60, y: 51 }, id).spec!.angle).toBeCloseTo(Math.atan2(1, 10));
    expect(symmetryHandleChange(press('angle'), { center: C, spec: DEFAULT_SYMMETRY }, C, { x: 60, y: 51 }, step).spec!.angle).toBeCloseTo(0);
  });

  it('sets a repeat\'s direction and spacing from its step handle', () => {
    const out = symmetryHandleChange(press('step'), { center: C, spec: DEFAULT_SYMMETRY }, C, { x: 50, y: 90 }, id);
    expect(out.spec!.angle).toBeCloseTo(Math.PI / 2);
    expect(out.spec!.spacing).toBeCloseTo(40);
  });

  it('sets a wallpaper\'s row angle, from its step direction, and row spacing from its row handle', () => {
    const origin = { center: C, spec: spec({ kind: 'wallpaper', angle: 0.25 }) };
    const out = symmetryHandleChange(press('row'), origin, C, { x: 50, y: 90 }, id);
    expect(out.spec!.rowAngle).toBeCloseTo(Math.PI / 2 - 0.25);
    expect(out.spec!.rowSpacing).toBeCloseTo(40);
    expect(out.spec!.angle).toBeUndefined();
  });
});

describe('the wallpaper guide', () => {
  it('dots only the lattice points a capped cell draws at', () => {
    const s = spec({
      kind: 'wallpaper', cell: 'kaleidoscope', count: 6, angle: 0, spacing: 4, rowAngle: Math.PI / 3, rowSpacing: 4,
      extent: { x: -400, y: -400, width: 800, height: 800 },
    });
    const draw = createSymmetryGuideLayer(source(s)).draw!(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const dots = draw.filter((c) => c.kind === 'path' && 'fill' in c && c.fill && !('stroke' in c && c.stroke));
    expect(dots).toHaveLength(Math.floor(4097 / 12));
  });
});

describe('the guide\'s lines', () => {
  it('cross the canvas from a center far off it', () => {
    // Zoomed 10×, the center 4000 px left of a 400 px canvas, the mirror axis horizontal through it.
    const s = spec({ kind: 'mirror', angle: HORIZONTAL_AXIS });
    const far = { current: () => ({ group: 'g', spec: s, center: { x: -400, y: 20 } }), subscribe: () => () => {} };
    const cmds = createSymmetryGuideLayer(far).draw!(undefined, { x: 0, y: 0, scale: { x: 10, y: 10 } }, DIMS);
    const onCanvas = cmds.filter((c) => {
      if (c.kind !== 'path' || !('stroke' in c) || 'fill' in c) return false;
      const b = boundsOfPath(c.path);
      return b.x <= 0 && b.x + b.width >= 400 && b.y === 200;
    });
    expect(onCanvas).toHaveLength(1);
  });
});

describe('createSymmetryGuideLayer, repeat line', () => {
  it('draws a repeat\'s half-line toward its copies when its spacing is negative', () => {
    const draws = createSymmetryGuideLayer(source(spec({ kind: 'repeat', angle: 0, spacing: -30, count: 3 }))).draw(undefined, VIEW, DIMS);
    const lines = draws.filter((d) => d.kind === 'path' && !('fill' in d && d.fill) && !d.stroke?.dash);
    const half = lines.map((d) => boundsOfPath((d as { path: Parameters<typeof boundsOfPath>[0] }).path)).find((b) => b.height === 0 && b.width > 60)!;
    expect(half.x).toBeCloseTo(0);
    expect(half.x + half.width).toBeCloseTo(100);
  });
});
