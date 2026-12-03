import { describe, it, expect } from 'vitest';
import { BUILTIN_MARKERS } from './strokeMarkerShapes';
import { PATH_M, type PolygonPath } from '@weasel-js/geom';

const byId = (id: string) => {
  const e = BUILTIN_MARKERS.find((m) => m.id === id);
  if (!e) throw new Error(`no built-in marker ${id}`);
  return e;
};
const ctx = { size: 1, stroke: { paint: { kind: 'solid', color: '#000' } } } as const;

describe('built-in marker geometry', () => {
  it('ships the whole documented vocabulary', () => {
    expect(BUILTIN_MARKERS.map((m) => m.id)).toEqual([
      'arrow', 'arrow-open', 'arrow-concave', 'triangle-hollow',
      'diamond', 'diamond-hollow', 'circle', 'square', 'bar', 'dot',
      'crow-one', 'crow-many', 'crow-zero-one', 'crow-one-many', 'crow-zero-many',
    ]);
  });

  it('puts every terminator\'s leading edge of ink exactly on the anchor', () => {
    for (const entry of BUILTIN_MARKERS.filter((m) => m.id !== 'dot')) {
      const path = entry.path(ctx) as PolygonPath;
      let maxX = -Infinity;
      for (let i = 0; i < path.coords.length; i += 2) maxX = Math.max(maxX, path.coords[i]);
      // An outline's round caps and joins reach half its width past every vertex.
      const reach = maxX + (entry.outline ? entry.outline.width / 2 : 0);
      expect(reach, `${entry.id} leading edge is not on the anchor`).toBeCloseTo(0, 6);
    }
  });

  it('flattens a circle finely enough for its size and the tolerance', () => {
    // The farthest a chord strays from the circle: its midpoint's distance in from the radius.
    const sagitta = (id: string, cx: number, r: number, size: number, tolerance?: number) => {
      const path = byId(id).path({ ...ctx, size, ...(tolerance === undefined ? {} : { tolerance }) }) as PolygonPath;
      const c = path.coords;
      let worst = 0;
      for (let i = 0; i + 3 < c.length; i += 2) {
        const mx = (c[i] + c[i + 2]) / 2 - cx * size, my = (c[i + 1] + c[i + 3]) / 2;
        worst = Math.max(worst, r * size - Math.hypot(mx, my));
      }
      return worst;
    };
    expect(sagitta('dot', 0, 1.2, 100)).toBeLessThanOrEqual(0.5);
    expect(sagitta('dot', 0, 1.2, 100, 0.05)).toBeLessThanOrEqual(0.05);
    expect(sagitta('circle', -1, 1, 1000, 0.25)).toBeLessThanOrEqual(0.25);
  });

  it('puts the line\'s end inside a filled head, so no gap shows where they meet', () => {
    // The ribbon ends square, half a unit either side of the axis: both corners
    // must lie inside the head, or a notch of background shows beside them.
    const inside = (path: PolygonPath, x: number, y: number) => {
      let wind = false;
      const c = path.coords, n = c.length / 2;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, yi, xj, yj] = [c[2 * i], c[2 * i + 1], c[2 * j], c[2 * j + 1]];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) wind = !wind;
      }
      return wind;
    };
    for (const id of ['arrow', 'arrow-concave', 'diamond', 'circle', 'square']) {
      const entry = byId(id);
      const path = entry.path(ctx) as PolygonPath;
      // Nudged forward, so a corner on the head's own edge counts.
      const x = -(entry.inset ?? 0) + 1e-3;
      expect(inside(path, x, 0.499) && inside(path, x, -0.499), `${id} leaves a gap at the line's end`).toBe(true);
    }
  });

  it('centers the dot on its anchor and runs the line to it', () => {
    const xs = [...(byId('dot').path(ctx) as PolygonPath).coords].filter((_, i) => i % 2 === 0);
    expect(Math.max(...xs) + Math.min(...xs)).toBeCloseTo(0, 6);
    expect(byId('dot').inset ?? 0).toBe(0);
  });

  it('stops the line at a hollow head\'s back edge, so it does not show through', () => {
    for (const id of ['triangle-hollow', 'diamond-hollow']) {
      const xs = [...(byId(id).path(ctx) as PolygonPath).coords].filter((_, i) => i % 2 === 0);
      expect(byId(id).inset, id).toBeCloseTo(-Math.min(...xs), 6);
    }
  });

  it('runs the line to an open head\'s vertex', () => {
    // arrow-open's apex sits back by half its outline; the bar takes no inset at all.
    expect(byId('arrow-open').inset).toBe(0.5);
    expect(byId('bar').inset ?? 0).toBe(0);
  });

  it('outlines the open and hollow heads, fills the rest', () => {
    expect(byId('arrow-open').fill).toBe('none');
    expect(byId('arrow-open').outline).toMatchObject({ width: 1 });
    expect(byId('bar').fill).toBe('none');
    expect(byId('diamond-hollow').fill).toBe('none');
    expect(byId('diamond-hollow').outline).toMatchObject({ width: 0.5 });
    expect(byId('triangle-hollow').fill).toBe('none');
    expect(byId('triangle-hollow').outline).toMatchObject({ width: 0.5 });
    expect(byId('arrow').fill ?? 'line').toBe('line');
  });

  it('leaves an open head actually open', () => {
    // Each arm is `outline.width` thick, so a V whose back opening is no wider
    // than both arms together closes up and paints as a solid triangle — at
    // every stroke width, since marker units scale with the line. Invisible to
    // every other assertion here: the shape stays anchored, insets correctly
    // and reports the right paints while rendering as the wrong marker.
    const entry = byId('arrow-open');
    const path = entry.path(ctx) as PolygonPath;
    const n = path.coords.length;
    const opening = Math.hypot(
      path.coords[0] - path.coords[n - 2],
      path.coords[1] - path.coords[n - 1],
    );
    const armWidth = (entry.outline as { width: number }).width;
    expect(opening).toBeGreaterThan(armWidth * 2 + 0.5);
  });

  it('scales geometry with ctx.size', () => {
    const small = byId('arrow').path({ ...ctx, size: 1 }) as PolygonPath;
    const large = byId('arrow').path({ ...ctx, size: 4 }) as PolygonPath;
    for (let i = 0; i < small.coords.length; i++) {
      expect(large.coords[i]).toBeCloseTo(small.coords[i] * 4, 5);
    }
  });

  describe('crow\'s feet', () => {
    const CROWS = ['crow-one', 'crow-many', 'crow-zero-one', 'crow-one-many', 'crow-zero-many'];
    const subpathsOf = (path: PolygonPath) => [...path.commands].filter((c) => c === PATH_M).length;
    const xs = (path: PolygonPath) => [...path.coords].filter((_, i) => i % 2 === 0);

    it('draws open strokes as thick as the line, filling nothing', () => {
      for (const id of CROWS) {
        expect(byId(id).fill, id).toBe('none');
        expect(byId(id).outline, id).toMatchObject({ width: 1 });
      }
    });

    it('builds each from its parts', () => {
      // Bars and prongs are one subpath each; a zero adds its circle and the run to the anchor.
      expect(subpathsOf(byId('crow-one').path(ctx) as PolygonPath)).toBe(3);
      expect(subpathsOf(byId('crow-many').path(ctx) as PolygonPath)).toBe(2);
      expect(subpathsOf(byId('crow-zero-one').path(ctx) as PolygonPath)).toBe(3);
      expect(subpathsOf(byId('crow-one-many').path(ctx) as PolygonPath)).toBe(3);
      expect(subpathsOf(byId('crow-zero-many').path(ctx) as PolygonPath)).toBe(4);
    });

    it('stops the line at a zero\'s back, so the circle stays hollow', () => {
      for (const id of ['crow-zero-one', 'crow-zero-many']) {
        const back = Math.min(...xs(byId(id).path(ctx) as PolygonPath));
        expect(byId(id).inset, id).toBeCloseTo(-back, 3);
      }
    });

    it('leaves the line running through the heads with no zero', () => {
      for (const id of ['crow-one', 'crow-many', 'crow-one-many']) expect(byId(id).inset ?? 0, id).toBe(0);
    });

    it('opens the foot wider at the anchor than both prongs are thick', () => {
      const path = byId('crow-many').path(ctx) as PolygonPath;
      const ys = [...path.coords].filter((_, i) => i % 2 === 1);
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(2 + 0.5);
    });
  });
});
