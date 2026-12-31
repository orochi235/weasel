import { describe, expect, it } from 'vitest';
import type { DrawCommand, GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { IMPERIAL_INCHES } from '@weasel-js/quantity';
import { createGridLayer } from './layer';

/** A path's coordinates in world units: `coords` measured from its `origin`. */
const worldCoords = (path: unknown): number[] => {
  const { coords, origin } = path as { coords: ArrayLike<number>; origin?: { x: number; y: number } };
  return Array.from(coords, (v, i) => v + (i % 2 ? origin?.y ?? 0 : origin?.x ?? 0));
};

/** Every path in `tree`, through the groups that clip it. */
const pathsIn = (tree: readonly DrawCommand[]): PathDrawCommand[] =>
  tree.flatMap((c) => (c.kind === 'group' ? pathsIn(c.children) : c.kind === 'path' ? [c] : []));

describe('createGridLayer', () => {
  it('exposes id "grid" and label "Grid"', () => {
    const layer = createGridLayer({
      spacing: 10,
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    expect(layer.id).toBe('grid');
    expect(layer.label).toBe('Grid');
  });

  it('draws its default lines in a color that shows on a white canvas and a black one', () => {
    const layer = createGridLayer({ spacing: 10, bounds: () => ({ x: 0, y: 0, width: 10, height: 10 }) });
    const line = pathsIn(layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 }))[0]!;
    const [r, , , a] = (line.stroke!.paint as { color: string }).color.match(/[\d.]+/g)!.map(Number);
    // The channel the line leaves over each background, which has to move by a visible step.
    expect(Math.abs(r! * a! + 255 * (1 - a!) - 255)).toBeGreaterThan(20);
    expect(Math.abs(r! * a!)).toBeGreaterThan(20);
  });

  it('draw emits one path per cell line', () => {
    const layer = createGridLayer({
      spacing: 10,
      bounds: () => ({ x: 0, y: 0, width: 30, height: 30 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    // 30/10 → 4 vertical lines + 4 horizontal lines = 8 paths. drawLayers
    // wraps these in a viewToMat3 group at the orchestration layer.
    expect(pathsIn(tree)).toHaveLength(8);
  });

  it('draws only the part of its bounds the canvas shows, its lines still from the bounds\' corner', () => {
    const layer = createGridLayer({ spacing: 10, bounds: () => ({ x: 3, y: 3, width: 1e6, height: 1e6 }) });
    const paths = pathsIn(layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 }));
    const xs = paths.map((p) => worldCoords(p.path)).filter((c) => c[0] === c[2]).map((c) => c[0]);
    expect(xs).toEqual([3, 13, 23, 33, 43, 53, 63, 73, 83, 93]);
    expect(paths).toHaveLength(20);
  });

  it('clips everything it draws to its bounds, with regions or without', () => {
    const region = { outline: [{ x: 5, y: 5 }, { x: 15, y: 5 }, { x: 15, y: 15 }], spacing: 5 };
    for (const regions of [[], [region]]) {
      const layer = createGridLayer({ spacing: 10, regions: () => regions, bounds: () => ({ x: 10, y: 20, width: 40, height: 30 }) });
      const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
      expect(tree).toHaveLength(1);
      expect(worldCoords((tree[0] as GroupDrawCommand).clip)).toEqual([10, 20, 50, 20, 50, 50, 10, 50]);
    }
  });

  it('keeps each line on its own position far from world zero, where float32 steps are coarser than the pitch', () => {
    const layer = createGridLayer({ spacing: 0.01 });
    const tree = layer.draw(undefined, { x: 1e6, y: 0, scale: { x: 1000, y: 1000 } }, { width: 100, height: 10, dpr: 1 });
    const xs = (tree as PathDrawCommand[]).map((p) => worldCoords(p.path)).filter((c) => c[0] === c[2]).map((c) => c[0]!);
    expect(xs).toHaveLength(11);
    xs.forEach((x, k) => expect(Math.abs(x - (1e6 + k * 0.01))).toBeLessThan(1e-6));
  });

  it('keeps a region\'s clip on its outline far from world zero', () => {
    const at = 1e6 + 0.01;
    const outline = [{ x: at, y: at }, { x: at + 0.05, y: at }, { x: at + 0.05, y: at + 0.05 }, { x: at, y: at + 0.05 }];
    const layer = createGridLayer({ spacing: 0.01, regions: () => [{ outline, spacing: null }] });
    const [root] = layer.draw(undefined, { x: 1e6, y: 1e6, scale: { x: 1000, y: 1000 } }, { width: 100, height: 100, dpr: 1 });
    const clip = worldCoords((root as { clip: unknown }).clip);
    const hole = clip.slice(8);
    outline.forEach((p, i) => {
      expect(Math.abs(hole[2 * i]! - p.x)).toBeLessThan(1e-6);
      expect(Math.abs(hole[2 * i + 1]! - p.y)).toBeLessThan(1e-6);
    });
  });

  it('draws the visible grid for a y-up view', () => {
    const layer = createGridLayer({ spacing: 10 });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: -1 } }, { width: 100, height: 100, dpr: 1 });
    expect(pathsIn(tree).length).toBeGreaterThan(0);
  });

  it('draw returns [] for zero-sized bounds', () => {
    const layer = createGridLayer({
      spacing: 10,
      bounds: () => ({ x: 0, y: 0, width: 0, height: 0 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    expect(tree).toEqual([]);
  });

  it('keeps every line 1px on screen under non-uniform zoom', () => {
    // A vertical line's width runs along x and a horizontal one's along y, so
    // each divides by its own axis's scale.
    const layer = createGridLayer({
      spacing: 10,
      bounds: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 4, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    const paths = pathsIn(tree);
    for (const p of paths) {
      const c = worldCoords(p.path);
      const vertical = c[0] === c[2];
      expect(p.stroke?.width).toBeCloseTo(vertical ? 1 / 4 : 1, 6);
    }
    expect(paths.length).toBe(4);
  });

  it('draw divides stroke width by view.scale so hairlines stay 1px on screen', () => {
    const layer = createGridLayer({
      spacing: 10,
      bounds: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 2, y: 2 } }, { width: 100, height: 100, dpr: 1 });
    const first = pathsIn(tree)[0];
    expect(first.stroke?.width).toBe(0.5);
  });

  it('draw with accentEvery emits accent + line bands (sub omitted)', () => {
    const layer = createGridLayer({
      spacing: 10,
      accentEvery: 5,
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    // Total cell+accent lines: 11 vlines (0..100 step 10 inclusive) + 11 hlines = 22
    expect(pathsIn(tree)).toHaveLength(22);
  });

  it('rounds a fractional accent or subdivision count down, so its lines land on the lattice', () => {
    const draw = (accentEvery: number, subdivisions: number) => createGridLayer({ spacing: 20, accentEvery, subdivisions })
      .draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    expect(draw(2.5, 2.5)).toEqual(draw(2, 2));
    expect(draw(0.5, 1.5)).toEqual(draw(0, 0));
  });

  it('resolves a tagged cell value via the unit system (1ft -> 12in spacing)', () => {
    const layer = createGridLayer({
      spacing: { value: 1, unit: 'ft' },
      unitSystem: IMPERIAL_INCHES,
      bounds: () => ({ x: 0, y: 0, width: 24, height: 12 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    // 24in wide x 12in tall, cell = 12in → 3 vertical lines (x=0,12,24) + 2 horizontal lines (y=0,12) = 5 paths.
    expect(pathsIn(tree)).toHaveLength(5);
  });

  it('throws at draw time when a tagged cell is given without a unit system', () => {
    const layer = createGridLayer({
      spacing: { value: 1, unit: 'ft' },
      bounds: () => ({ x: 0, y: 0, width: 24, height: 12 }),
    });
    expect(() => layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 })).toThrow(/UnitSystem/);
  });

  it('spaces each axis by its own pitch', () => {
    const layer = createGridLayer({
      spacing: { x: 10, y: 15 },
      bounds: () => ({ x: 0, y: 0, width: 30, height: 30 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    // 4 vertical lines at x = 0, 10, 20, 30 and 3 horizontal at y = 0, 15, 30.
    expect(pathsIn(tree)).toHaveLength(7);
  });

  it('hands the paint-time view and dims to bounds', () => {
    const seen: unknown[] = [];
    const layer = createGridLayer({
      spacing: 10,
      bounds: (view, dims) => { seen.push(view, dims); return { x: 0, y: 0, width: 10, height: 10 }; },
    });
    const view = { x: 5, y: 7, scale: { x: 2, y: 2 } };
    layer.draw(undefined, view, { width: 300, height: 200, dpr: 1 });
    expect(seen).toEqual([view, { width: 300, height: 200, dpr: 1 }]);
  });

  describe('with bounds omitted', () => {
    const coords = (tree: unknown[]) => (tree as PathDrawCommand[])
      .map((p) => worldCoords(p.path));
    const verticalXs = (tree: unknown[]) => [...new Set(coords(tree).filter((c) => c[0] === c[2]).map((c) => c[0]))].sort((a, b) => a - b);

    it('covers the visible world rect, which follows the canvas size', () => {
      const layer = createGridLayer({ spacing: 10 });
      const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
      expect(verticalXs(layer.draw(undefined, view, { width: 30, height: 30, dpr: 1 }))).toEqual([0, 10, 20, 30]);
      expect(verticalXs(layer.draw(undefined, view, { width: 50, height: 30, dpr: 1 }))).toEqual([0, 10, 20, 30, 40, 50]);
    });

    it('divides the canvas size by the zoom', () => {
      const layer = createGridLayer({ spacing: 10 });
      const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 2, y: 2 } }, { width: 60, height: 20, dpr: 1 });
      expect(verticalXs(tree)).toEqual([0, 10, 20, 30]);
    });

    it('keeps lines on the world lattice when the view is panned off it', () => {
      const layer = createGridLayer({ spacing: 10 });
      const tree = layer.draw(undefined, { x: 3, y: -4, scale: { x: 1, y: 1 } }, { width: 20, height: 20, dpr: 1 });
      expect(verticalXs(tree)).toEqual([10, 20]);
      for (const c of coords(tree)) {
        if (c[0] === c[2]) expect([c[1], c[3]]).toEqual([-5, 17]);
      }
    });

    it('keeps accent lines on world multiples of the accent pitch while panning', () => {
      const layer = createGridLayer({
        spacing: 10,
        accentEvery: 5,
        style: { accent: { paint: { kind: 'solid', color: 'red' }, width: 1 } },
      });
      const tree = layer.draw(undefined, { x: 23, y: 0, scale: { x: 1, y: 1 } }, { width: 40, height: 10, dpr: 1 }) as PathDrawCommand[];
      const accentXs = tree
        .filter((p) => (p.stroke?.paint as { color?: string }).color === 'red')
        .map((p) => worldCoords(p.path))
        .filter((c) => c[0] === c[2])
        .map((c) => c[0]);
      expect(accentXs.every((x) => x % 50 === 0)).toBe(true);
      expect(accentXs).toContain(50);
    });

    it('draws nothing at a zero zoom rather than looping without end', () => {
      const layer = createGridLayer({ spacing: 10 });
      expect(layer.draw(undefined, { x: 0, y: 0, scale: { x: 0, y: 1 } }, { width: 100, height: 100, dpr: 1 })).toEqual([]);
    });
  });

  describe('zoomed out', () => {
    const RED = { paint: { kind: 'solid', color: 'red' }, width: 1 } as const;
    const colorOf = (c: unknown) => ((c as PathDrawCommand).stroke?.paint as { color?: string }).color;

    it('leaves out cell lines closer than a few pixels and lets accents carry on alone', () => {
      const layer = createGridLayer({ spacing: 10, accentEvery: 5, style: { accent: RED } });
      // Cells 1px apart on screen, accents 5px apart.
      const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 0.1, y: 0.1 } }, { width: 800, height: 600, dpr: 1 });
      expect(tree.length).toBeGreaterThan(0);
      expect(tree.every((c) => colorOf(c) === 'red')).toBe(true);
      expect(tree.length).toBeLessThanOrEqual(800 / 5 + 3 + 600 / 5 + 3);
    });

    it('draws nothing once accents are that close too', () => {
      const layer = createGridLayer({ spacing: 10, accentEvery: 5 });
      const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 0.001, y: 0.001 } }, { width: 800, height: 600, dpr: 1 });
      expect(tree).toEqual([]);
    });

    it('drops subdivisions before cell lines', () => {
      const layer = createGridLayer({
        spacing: 10,
        subdivisions: 4,
        bounds: () => ({ x: 0, y: 0, width: 30, height: 30 }),
      });
      // Sub-lines 2.5px apart, cells 10px.
      const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
      expect(pathsIn(tree)).toHaveLength(8);
    });

    it('decides each axis by its own zoom', () => {
      const layer = createGridLayer({ spacing: 10, bounds: () => ({ x: 0, y: 0, width: 30, height: 30 }) });
      const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 0.1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
      // Vertical lines would be 1px apart; the 4 horizontal ones stay.
      const coords = pathsIn(tree).map((p) => worldCoords(p.path));
      expect(coords.every((c) => c[1] === c[3])).toBe(true);
      expect(coords).toHaveLength(4);
    });
  });
});
