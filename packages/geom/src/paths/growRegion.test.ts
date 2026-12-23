import { describe, it, expect } from 'vitest';
import { PATH_C, PATH_CMD_LENGTHS, PATH_L } from '../commands';
import { cubicEvalAt } from '../curve';
import type { Path } from '../path';
import { pathContainsPoint } from '../pathHitTest';
import { boundsOfPath } from './bounds';
import { growRegion } from './growRegion';
import { pathDistanceToPoint } from './pathDistance';
import { pathFromD } from './pathFromD';

/** Hit-tests against the curves themselves, not the default half-unit flattening. */
const inPath = (p: Path, x: number, y: number) => pathContainsPoint(p, x, y, { flattenTolerance: 1e-4 });

/** Every grid point whose distance from the region's edge is clear of `d` by
 *  `slack` lands where the true offset puts it: inside the region or within
 *  `d` of it is filled, anything else is not. */
function expectGrownByDistance(d: string, dist: number, slack: number, step: number): void {
  const src = pathFromD(d);
  const grown = growRegion(src, dist, { join: 'round', tolerance: slack / 4 });
  const b = boundsOfPath(src);
  let checked = 0;
  for (let y = b.y - dist * 2; y <= b.y + b.height + dist * 2; y += step) {
    for (let x = b.x - dist * 2; x <= b.x + b.width + dist * 2; x += step) {
      const inside = inPath(src, x, y);
      const edge = pathDistanceToPoint(src, x, y);
      if (!inside && Math.abs(edge - dist) < slack) continue;
      checked++;
      const want = inside || edge <= dist;
      if (inPath(grown, x, y) !== want) {
        throw new Error(`(${x}, ${y}) filled=${!want}, distance ${edge}, inside ${inside}`);
      }
    }
  }
  expect(checked).toBeGreaterThan(100);
}

describe('growRegion', () => {
  it('moves each edge of a square out by the distance and miters its corners', () => {
    const g = growRegion(pathFromD('M0 0 L10 0 L10 10 L0 10 Z'), 1);
    expect(boundsOfPath(g)).toMatchObject({
      x: -1,
      y: -1,
      width: 12,
      height: 12,
    });
    expect(inPath(g, -0.95, -0.95)).toBe(true);
  });

  it('miters a square grown by less than the tolerance, its sides kept straight', () => {
    const g = growRegion(pathFromD('M0 0 L10 0 L10 10 L0 10 Z'), 0.05);
    const xy = Array.from(g.coords);
    const pts = new Set<string>();
    for (let i = 0; i < xy.length; i += 2) pts.add(`${xy[i]!.toFixed(6)},${xy[i + 1]!.toFixed(6)}`);
    expect([...pts].sort()).toEqual(['-0.050000,-0.050000', '-0.050000,10.050000', '10.050000,-0.050000', '10.050000,10.050000']);
  });

  it('rounds the corners under a round join', () => {
    const g = growRegion(pathFromD('M0 0 L10 0 L10 10 L0 10 Z'), 1, {
      join: 'round',
    });
    expect(boundsOfPath(g).width).toBeCloseTo(12, 5);
    expect(inPath(g, -0.9, -0.9)).toBe(false);
    expect(inPath(g, -0.6, -0.6)).toBe(true);
  });

  it('keeps a round corner within the tolerance of its circle, however large', () => {
    const g = growRegion(pathFromD('M0 0 L100 0 L100 100 L0 100 Z'), 100, { join: 'round', tolerance: 0.001 });
    let x = 0, y = 0, i = 0, worst = 0;
    g.commands.forEach((cmd) => {
      const c = Array.from(g.coords.subarray(i, i + PATH_CMD_LENGTHS[cmd]!));
      i += c.length;
      if (cmd === PATH_C) {
        const corner = [c[4]! < 50 ? 0 : 100, c[5]! < 50 ? 0 : 100];
        for (let t = 0.05; t < 1; t += 0.05) {
          const [px, py] = cubicEvalAt(x, y, c[0]!, c[1]!, c[2]!, c[3]!, c[4]!, c[5]!, t);
          worst = Math.max(worst, Math.abs(Math.hypot(px - corner[0]!, py - corner[1]!) - 100));
        }
      }
      if (c.length) [x, y] = c.slice(-2) as [number, number];
    });
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(0.001);
  });

  it('caps both ends of a zero-area line outward under a round join', () => {
    const g = growRegion(pathFromD('M0 0 L10 0'), 1, { join: 'round' });
    expect(boundsOfPath(g).x).toBeCloseTo(-1, 5);
    expect(boundsOfPath(g).width).toBeCloseTo(12, 5);
    expect(inPath(g, -0.5, 0.2)).toBe(true);
    expect(inPath(g, 10.5, 0.2)).toBe(true);
  });

  it('caps a curve that turns back on itself where it turns, as at a corner', () => {
    const g = growRegion(pathFromD('M0 0 C100 0 100 0 0 0 Z'), 1, { join: 'round' });
    expect(boundsOfPath(g).x + boundsOfPath(g).width).toBeCloseTo(76, 3);
    expect(inPath(g, 75.5, 0)).toBe(true);
  });

  it('grows the same either way a region is wound', () => {
    const cw = growRegion(pathFromD('M0 0 L0 10 L10 10 L10 0 Z'), 1);
    expect(boundsOfPath(cw)).toMatchObject({
      x: -1,
      y: -1,
      width: 12,
      height: 12,
    });
  });

  it('grows each separate shape outward, whichever way each is wound', () => {
    // A runs one way, B the other; both fill under 'nonzero'.
    const g = growRegion(pathFromD('M0 0 L100 0 L100 100 L0 100 Z M200 0 L200 10 L210 10 L210 0 Z'), 2);
    expect(inPath(g, 199, 5)).toBe(true);
    expect(inPath(g, 205, 5)).toBe(true);
    expect(inPath(g, 211, 5)).toBe(true);
    expect(inPath(g, -1, 50)).toBe(true);
  });

  it('grows each lobe of a self-crossing contour away from its own fill', () => {
    const g = growRegion(pathFromD('M0 0 L10 10 L0 10 L10 0 Z'), 1);
    expect(inPath(g, 5, 0.25)).toBe(true);
    expect(inPath(g, 5, 9.75)).toBe(true);
    expect(inPath(g, 5, -0.75)).toBe(true);
    expect(inPath(g, 5, 10.75)).toBe(true);
  });

  it('fills where two oppositely wound shapes grow into each other', () => {
    const g = growRegion(pathFromD('M0 0 H10 V10 H0 Z M12 0 V10 H22 V0 Z'), 2);
    expect(inPath(g, 11, 5)).toBe(true);
    expect(inPath(g, 11, 11.5)).toBe(true);
  });

  it('shrinks a hole, and fills one grown shut', () => {
    const ring = 'M0 0 L10 0 L10 10 L0 10 Z M3 3 L3 7 L7 7 L7 3 Z';
    expect(inPath(growRegion(pathFromD(ring), 1), 5, 5)).toBe(false);
    expect(inPath(growRegion(pathFromD(ring), 1), 3.5, 5)).toBe(true);
    expect(inPath(growRegion(pathFromD(ring), 2.5), 5, 5)).toBe(true);
  });

  it('fills a curved hole once growth passes its center', () => {
    const k = 0.5522847498 * 5;
    // The square runs clockwise on screen, the circle the other way.
    const hole = `M5 0 C5 ${-k} ${k} -5 0 -5 C${-k} -5 -5 ${-k} -5 0 C-5 ${k} ${-k} 5 0 5 C${k} 5 5 ${k} 5 0 Z`;
    const g = growRegion(pathFromD(`M-20 -20 L20 -20 L20 20 L-20 20 Z ${hole}`), 10);
    for (const [x, y] of [[0, 0], [3, 0], [0, -4.5], [-2, 2]] as const) expect(inPath(g, x, y)).toBe(true);
    expect(inPath(growRegion(pathFromD(`M-20 -20 L20 -20 L20 20 L-20 20 Z ${hole}`), 2), 0, 0)).toBe(false);
  });

  it('grows the outline alone, whatever contours the region is drawn with', () => {
    const tip = growRegion(pathFromD('M0 0 H100 V100 H0 Z M50 1 L60 18.32 L40 18.32 Z'), 10);
    expect(boundsOfPath(tip).y).toBeCloseTo(-10, 5);
    // Two triangles sharing one whole edge.
    const halves = growRegion(pathFromD('M0 0 L0 20 L-20 20 Z M0 0 L20 20 L0 20 Z'), 1);
    expect(boundsOfPath(halves).y).toBeCloseTo(-Math.SQRT2, 5);
    const twice = 'M0 0 C10 -10 20 -10 30 0 L15 20 Z';
    expect(Array.from(growRegion(pathFromD(`${twice} ${twice}`), 1).commands))
      .toEqual(Array.from(growRegion(pathFromD(twice), 1).commands));
    const nested = growRegion(pathFromD('M0 0 H100 V100 H0 Z M120 0 V40 H160 V0 Z M130 10 V30 H150 V10 Z'), 2);
    expect(inPath(nested, 140, 20)).toBe(true);
  });

  it('grows a line of no area beside a filled shape, merged or not, and none inside it', () => {
    for (const shape of ['M0 0 H10 V10 H0 Z', 'M0 0 H10 V10 H0 Z M5 5 H15 V8 H5 Z']) {
      for (const line of ['M50 0 L60 0', 'M50 0 L55 1.7 L60 3.4 Z']) {
        const g = growRegion(pathFromD(`${shape} ${line}`), 1);
        expect(inPath(g, 53, 0.5)).toBe(true);
        expect(boundsOfPath(g).x + boundsOfPath(g).width).toBeGreaterThan(59.9);
      }
    }
    expect(boundsOfPath(growRegion(pathFromD('M0 0 H10 V10 H0 Z M5 0.1 L5 9.9'), 1, { join: 'round' })).height).toBeCloseTo(12, 5);
  });

  it('fills a hole smaller than the tolerance, however far it is grown past', () => {
    const r = 0.02, k = 0.5522847498 * r;
    const hole = `M${r} 0 C${r} ${-k} ${k} ${-r} 0 ${-r} C${-k} ${-r} ${-r} ${-k} ${-r} 0 C${-r} ${k} ${-k} ${r} 0 ${r} C${k} ${r} ${r} ${k} ${r} 0 Z`;
    const grown = (d: number) => growRegion(pathFromD(`M-20 -20 L20 -20 L20 20 L-20 20 Z ${hole}`), d);
    expect(inPath(grown(0.08), 0, 0)).toBe(true);
    expect(inPath(grown(10), 0, 0)).toBe(true);
    expect(inPath(grown(0.005), 0, 0)).toBe(false);
  });

  it('trims two straight edges meeting at an inside corner to where they cross', () => {
    const g = growRegion(pathFromD('M0 0 L10 0 L10 4 L4 4 L4 10 L0 10 Z'), 1);
    // Six edges and nothing else: mitered outside corners and the trimmed inside one add no anchor.
    expect(Array.from(g.commands).filter((c) => c === PATH_L).length).toBe(6);
    expect(inPath(g, 4.5, 4.5)).toBe(true);
    expect(inPath(g, 5.5, 5.5)).toBe(false);
  });

  it('trims a curve and a line meeting at an inside corner rather than looping through it', () => {
    const d = 'M0 0 L10 0 L10 4 C8 4 6 3.5 4 4 L4 10 L0 10 Z';
    const g = growRegion(pathFromD(d), 1);
    const xs = Array.from(g.coords);
    for (let i = 0; i < xs.length; i += 2) expect(Math.hypot(xs[i]! - 4, xs[i + 1]! - 4)).toBeGreaterThan(0.5);
    expectGrownByDistance(d, 1, 0.1, 0.23);
  });

  it('keeps a circle a curve, within the tolerance', () => {
    const k = 0.5522847498 * 10;
    const circle = `M10 0 C10 ${k} ${k} 10 0 10 C${-k} 10 -10 ${k} -10 0 C-10 ${-k} ${-k} -10 0 -10 C${k} -10 10 ${-k} 10 0 Z`;
    const g = growRegion(pathFromD(circle), 2, { tolerance: 0.01 });
    // No lines at all, and at most one split per quarter.
    expect(Array.from(g.commands).filter((c) => c === PATH_L)).toHaveLength(0);
    expect(Array.from(g.commands).filter((c) => c === PATH_C).length).toBeLessThanOrEqual(8);
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      expect(inPath(g, Math.cos(a) * 11.95, Math.sin(a) * 11.95)).toBe(true);
      expect(inPath(g, Math.cos(a) * 12.05, Math.sin(a) * 12.05)).toBe(false);
    }
  });

  it('fills exactly the points within the distance of a region with curves, holes, and inside corners', () => {
    expectGrownByDistance('M0 0 L20 0 L20 6 Q12 6 12 14 L12 20 L0 20 Z M4 4 L4 9 L9 9 L9 4 Z', 1.5, 0.1, 0.37);
    expectGrownByDistance('M0 0 C8 -6 16 6 24 0 L24 3 C16 9 8 -3 0 3 Z', 0.8, 0.08, 0.21);
  });

  it('answers an empty path for no growth', () => {
    expect(growRegion(pathFromD('M0 0 L1 0 L1 1 Z'), 0).commands.length).toBe(0);
  });
});

describe('growRegion on open subpaths a fill does not close', () => {
  it('grows them outward as it does when a fill closes them, since it closes every subpath', () => {
    const open = pathFromD('M0 0 L0 10 L10 10 L10 0');
    if (open.kind !== 'polygon') throw new Error('expected a polygon');
    const closes = growRegion({ ...open, openFill: 'close' }, 1);
    expect(Array.from(growRegion({ ...open, openFill: 'none' }, 1).coords)).toEqual(Array.from(closes.coords));
  });
});
