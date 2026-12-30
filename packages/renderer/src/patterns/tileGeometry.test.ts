import { describe, expect, it } from 'vitest';
import type { TilePatternSpec } from '@weasel-js/paint';
import { MAX_TILE_SIZE } from './rasterizeTile';
import { MAX_CHUNKS, tileGeometry, tileSize, type TileShape } from './tileGeometry';

/** Whether `shape`, drawn as `drawTileShapes` draws it (a line butt-capped), covers `(x, y)`. */
function covers(shape: TileShape, x: number, y: number): boolean {
  switch (shape.kind) {
    case 'line': {
      const dx = shape.x2 - shape.x1, dy = shape.y2 - shape.y1;
      const len = Math.hypot(dx, dy);
      const along = ((x - shape.x1) * dx + (y - shape.y1) * dy) / len;
      const across = Math.abs((x - shape.x1) * dy - (y - shape.y1) * dx) / len;
      return along >= 0 && along <= len && across <= shape.width / 2;
    }
    case 'circle':
      return Math.hypot(x - shape.cx, y - shape.cy) <= shape.r;
    case 'rect':
      return x >= shape.x && x <= shape.x + shape.width && y >= shape.y && y <= shape.y + shape.height;
    case 'ellipse': {
      const dx = x - shape.cx, dy = y - shape.cy;
      const cos = Math.cos(shape.rotation), sin = Math.sin(shape.rotation);
      return Math.hypot((dx * cos + dy * sin) / shape.rx, (dy * cos - dx * sin) / shape.ry) <= 1;
    }
  }
}

/** Points inside the tile, inset from its edges, the tile's shapes cover differently from `plane`, the pattern
 *  the tile repeats into. */
function seams(spec: TilePatternSpec, plane: (x: number, y: number) => boolean): string[] {
  const { size, shapes } = tileGeometry(spec);
  const out: string[] = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const x = 0.01 + ((size - 0.02) * i) / n, y = 0.01 + ((size - 0.02) * j) / n;
      const drawn = shapes.some((s) => covers(s, x, y));
      if (drawn !== plane(x, y)) out.push(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
  }
  return out;
}

/** How far `v`, a coordinate across the diagonals, sits from the nearest one, which run every `size`. */
const across = (v: number, size: number) => (v - Math.round(v / size) * size) / Math.SQRT2;
const near = (d: number, width: number) => Math.abs(d) <= width / 2;
const onEdge = (d: number, width: number) => Math.abs(Math.abs(d) - width / 2) < 1e-6;

describe('tileGeometry', () => {
  it('repeats a hatch thicker than its corner stubs reach without notches at the corners', () => {
    const size = 10, width = 4;
    const plane = (x: number, y: number) => near(across(x + y, size), width);
    const edge = (x: number, y: number) => onEdge(across(x + y, size), width);
    const missed = seams({ kind: 'hatch', color: 'red', size, lineWidth: width }, plane)
      .filter((p) => !edge(...(p.split(',').map(Number) as [number, number])));
    expect(missed).toEqual([]);
  });

  it('repeats a crosshatch thicker than its corner stubs reach without notches at the corners', () => {
    const size = 12, width = 5;
    const plane = (x: number, y: number) => near(across(x + y, size), width) || near(across(x - y, size), width);
    const edge = (x: number, y: number) => onEdge(across(x + y, size), width) || onEdge(across(x - y, size), width);
    const missed = seams({ kind: 'crosshatch', color: 'red', size, lineWidth: width }, plane)
      .filter((p) => !edge(...(p.split(',').map(Number) as [number, number])));
    expect(missed).toEqual([]);
  });
});

/** At sample points off every edge, how many of the tile's shapes stack there, beside how many `plane` says the
 *  repeated pattern stacks: the counts a translucent color's alpha compounds over. */
function stacks(spec: TilePatternSpec, plane: (x: number, y: number) => number): { drawn: number; want: number }[] {
  const { size, shapes } = tileGeometry(spec);
  const out: { drawn: number; want: number }[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const x = 0.0137 + ((size - 0.03) * i) / n, y = 0.0291 + ((size - 0.06) * j) / n;
      out.push({ drawn: shapes.filter((s) => covers(s, x, y)).length, want: plane(x, y) });
    }
  }
  return out;
}

/** How many diagonals `v` (an `x + y` or `x - y`), repeating every `size`, lie within half of `width`. */
function diagonalsAt(v: number, size: number, width: number): number {
  let n = 0;
  for (let k = Math.floor((v - width) / size); k * size <= v + width; k++) {
    if (near((v - k * size) / Math.SQRT2, width)) n++;
  }
  return n;
}

describe('translucent tiles stack as the plane does', () => {
  it('stacks every hatch line that reaches a point, however wide', () => {
    const size = 5, width = 10;
    const counts = stacks({ kind: 'hatch', color: 'rgba(0,0,0,0.5)', size, lineWidth: width },
      (x, y) => diagonalsAt(x + y, size, width));
    expect(counts.filter((c) => c.drawn !== c.want)).toEqual([]);
  });

  it('stacks both crosshatch families, however wide', () => {
    const size = 6, width = 13;
    const counts = stacks({ kind: 'crosshatch', color: 'rgba(0,0,0,0.5)', size, lineWidth: width },
      (x, y) => diagonalsAt(x + y, size, width) + diagonalsAt(x - y, size, width));
    expect(counts.filter((c) => c.drawn !== c.want)).toEqual([]);
  });

  it('stacks every translucent dot that reaches a point, and raising the radius never lightens one', () => {
    const size = 6;
    const dotsAt = (r: number) => (x: number, y: number) => {
      let n = 0;
      for (let i = -4; i <= 4; i++) {
        for (let j = -4; j <= 4; j++) if (Math.hypot(x - size / 2 - i * size, y - size / 2 - j * size) <= r) n++;
      }
      return n;
    };
    const spec = (radius: number) => ({ kind: 'dots', color: 'rgba(0,0,0,0.5)', size, radius }) as const;
    for (const r of [4, 4.3, 7, 13]) {
      expect(stacks(spec(r), dotsAt(r)).filter((c) => c.drawn !== c.want)).toEqual([]);
    }
    const before = stacks(spec(4), dotsAt(4)), after = stacks(spec(4.3), dotsAt(4.3));
    expect(before.filter((c, i) => after[i]!.drawn < c.drawn)).toEqual([]);
  });

  it('stacks no more than MAX_CHUNKS translucent dots', () => {
    const { shapes } = tileGeometry({ kind: 'dots', color: 'rgba(0,0,0,0.5)', size: 1, radius: 1e300 });
    expect(shapes.length).toBe(MAX_CHUNKS);
  });

  it.each(['hatch', 'crosshatch', 'dots'] as const)('uses opacity independently of color space for %s', (kind) => {
    const tile = { kind, size: 8, lineWidth: 8 * Math.SQRT1_2, radius: 8 };
    const shapes = (color: string) => tileGeometry({ ...tile, color }).shapes.map((shape) => shape.kind);
    expect(shapes('color(display-p3 1 0 0)')).toEqual(shapes('#f00'));
    expect(shapes('color(display-p3 1 0 0 / 0.5)')).toEqual(shapes('rgba(255,0,0,0.5)'));
  });

  it('fills an opaque hatch wider than the tile with one rect', () => {
    expect(tileGeometry({ kind: 'crosshatch', color: '#000', size: 4, lineWidth: 1e9 }).shapes)
      .toEqual(Array.from({ length: 2 }, () => ({ kind: 'rect', x: 0, y: 0, width: 4, height: 4, color: '#000' })));
  });

  it('fills an opaque hatch whose lines meet with one rect, and leaves the lines of one with gaps', () => {
    const kinds = (lineWidth: number) => tileGeometry({ kind: 'hatch', color: 'red', size: 5, lineWidth }).shapes.map((s) => s.kind);
    expect(kinds(3.6)).toEqual(['rect']);
    expect(new Set(kinds(3.5))).toEqual(new Set(['line']));
  });

  it('stacks no more than MAX_CHUNKS translucent hatch lines', () => {
    const { shapes } = tileGeometry({ kind: 'hatch', color: 'rgba(0,0,0,0.5)', size: 1, lineWidth: 1e300 });
    expect(shapes.length).toBe(MAX_CHUNKS);
  });
});

describe('tileGeometry on sizes that draw nothing', () => {
  it('scatters no chunks of zero, negative or NaN size, or at an infinite density', () => {
    for (const [chunkSize, density] of [[0, 0.35], [0, 0], [-2, 0.35], [NaN, 0.35], [3, Infinity]]) {
      const shapes = tileGeometry({ kind: 'chunks', color: 'red', bg: 'blue', chunkSize, density }).shapes;
      expect(shapes.map((s) => s.kind)).toEqual(['rect']);
    }
  });

  it('draws no dot of a negative or NaN radius, which a canvas arc throws on', () => {
    for (const radius of [-1, NaN]) {
      expect(tileGeometry({ kind: 'dots', color: 'red', radius }).shapes).toEqual([]);
    }
  });

  it('draws no hatch line of a width that is not positive or finite, which neither a canvas nor an SVG can draw', () => {
    for (const kind of ['hatch', 'crosshatch'] as const) {
      for (const lineWidth of [0, -1, NaN, Infinity]) {
        expect(tileGeometry({ kind, color: 'red', lineWidth }).shapes).toEqual([]);
      }
    }
  });

  it('has no shapes for a size holding no whole pixel, or an infinite one, as a custom tile draws none', () => {
    for (const kind of ['hatch', 'crosshatch', 'dots', 'chunks'] as const) {
      for (const size of [-4096, 0, 0.4, NaN, Infinity, -Infinity]) {
        expect(tileGeometry({ kind, color: 'red', bg: 'blue', size }).shapes).toEqual([]);
      }
    }
    expect(tileSize({ kind: 'hatch', color: 'red', size: Infinity })).toBe(Infinity);
  });

  it('rounds a fractional size to the whole pixels a raster tile holds', () => {
    const geometry = tileGeometry({ kind: 'hatch', color: 'red', size: 5.5 });
    expect(geometry.size).toBe(6);
    expect(geometry).toEqual(tileGeometry({ kind: 'hatch', color: 'red', size: 6 }));
  });

  it('scatters no more than MAX_CHUNKS chunks on a large tile', () => {
    const { shapes } = tileGeometry({ kind: 'chunks', color: '#000', size: 2048, chunkSize: 0.01 });
    expect(shapes.length).toBeLessThanOrEqual(MAX_CHUNKS * 4);
  });

  it('holds a tile to the largest the raster tile draws', () => {
    expect(tileSize({ kind: 'chunks', color: '#000', size: 100000 })).toBe(MAX_TILE_SIZE);
    expect(tileGeometry({ kind: 'hatch', color: '#000', size: 100000 }).size).toBe(MAX_TILE_SIZE);
  });

  it('scatters no more chunks than the tile has pixels, however small or dense they are asked to be', () => {
    for (const spec of [{ chunkSize: 0.01 }, { density: 1e6 }]) {
      const { shapes } = tileGeometry({ kind: 'chunks', color: 'red', size: 16, ...spec });
      expect(shapes.length).toBeLessThanOrEqual(16 * 16 * 4);
    }
  });
});

describe('dots wider than half the tile', () => {
  it('draws a dot again past each edge it crosses', () => {
    const { shapes } = tileGeometry({ kind: 'dots', color: 'red', size: 6, radius: 4 });
    const centers = shapes.map((s) => (s.kind === 'circle' ? `${s.cx},${s.cy}` : s.kind)).sort();
    expect(centers).toEqual(['-3,-3', '-3,3', '-3,9', '3,-3', '3,3', '3,9', '9,-3', '9,3', '9,9']);
  });

  it('fills the tile once one dot covers it', () => {
    const { shapes } = tileGeometry({ kind: 'dots', color: 'red', size: 6, radius: 1000 });
    expect(shapes).toEqual([{ kind: 'rect', x: 0, y: 0, width: 6, height: 6, color: 'red' }]);
  });

  it('draws a chunk wider than the tile again at every period it reaches', () => {
    const s = 10;
    // Translucent, since an opaque chunk covering the tile would be the only shape.
    const all = tileGeometry({ kind: 'chunks', color: 'rgba(255,0,0,0.5)', size: s, chunkSize: 20, density: 50 }).shapes;
    const shapes = all.filter((e) => e.kind === 'ellipse');
    const at = new Set(shapes.map((e) => `${e.cx},${e.cy}`));
    const covering = new Set<string>();
    let farthest = 0;
    for (const e of shapes) {
      const reach = Math.max(e.rx, e.ry);
      for (const o of [-2 * s, -s, s, 2 * s]) {
        const x = e.cx + o;
        if (!(x - reach < s && x + reach > 0) || at.has(`${x},${e.cy}`)) continue;
        // The only copy not drawn as an ellipse is one covering the tile, drawn as its rect.
        for (const [px, py] of [[0, 0], [s, 0], [0, s], [s, s]]) expect(covers({ ...e, cx: x }, px, py)).toBe(true);
        covering.add(`${x},${e.cy}`);
      }
      farthest = Math.max(farthest, Math.abs(e.cx - s / 2));
    }
    expect(all.filter((e) => e.kind === 'rect')).toHaveLength(covering.size);
    // Past one and a half tiles from the middle is a copy two periods out.
    expect(farthest).toBeGreaterThan(1.5 * s);
  });

  it('stacks covering copies of a translucent chunk and collapses opaque coverage', () => {
    const spec = { kind: 'chunks' as const, size: 4, chunkSize: 24, density: 36 };
    const { shapes } = tileGeometry({ ...spec, color: 'rgba(0,0,0,0.5)' });
    const coversCenter = shapes.filter((shape) => covers(shape, 2, 2)).length;
    expect(1 - 0.5 ** coversCenter).toBeGreaterThanOrEqual(0.875);
    expect(tileGeometry({ ...spec, color: '#000' }).shapes).toEqual([
      { kind: 'rect', x: 0, y: 0, width: 4, height: 4, color: '#000' },
    ]);
  });

  it('keeps the background under the chunks that cover the tile', () => {
    const { shapes } = tileGeometry({
      kind: 'chunks', color: 'rgba(0,0,0,0.5)', bg: '#f00', size: 8, chunkSize: 1e6, density: 1e12,
    });
    expect(shapes[0]).toEqual({ kind: 'rect', x: 0, y: 0, width: 8, height: 8, color: '#f00' });
    expect(shapes).toHaveLength(MAX_CHUNKS);
  });
});
