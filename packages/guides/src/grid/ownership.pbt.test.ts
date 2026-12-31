/**
 * One region owns each point (`regionAt`), and the drawn lattices and the highlighted cell have to agree with it over
 * overlapping, nested, overhanging, and concave regions.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { DrawCommand } from '@weasel-js/renderer';
import { invert, PATH_Z, polygonContainsPoint, rotateAboutPoint, transformPoint, type Affine, type Point } from '@weasel-js/geom';
import { runs, tally, timeoutFor } from '../pbt.fixture';
import { createCellHighlightLayer } from './cellHighlight';
import { createGridLayer } from './layer';
import { outlineBox } from './lattice';
import { pointToGridCell } from './pointToGridCell';
import { regionAt, type GridRegion } from './regions';

const RUNS = runs(300);
const TIMEOUT = timeoutFor(300, 10);
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 100, height: 100, dpr: 1 };

const whole = (min: number, max: number) => fc.integer({ min, max });
const at = (points: readonly (readonly [number, number])[]): Point[] => points.map(([x, y]) => ({ x, y }));

/** A rectangle, a U open at the top, or any polygon at all, within `±20` of the canvas. */
const outline: fc.Arbitrary<Point[]> = fc.oneof(
  fc.tuple(whole(-20, 90), whole(-20, 90), whole(4, 80), whole(4, 80)).map(([x, y, w, h]) => at([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])),
  fc.tuple(whole(-20, 60), whole(-20, 60), whole(4, 20), whole(2, 30), whole(10, 40)).map(([x, y, arm, gap, h]) =>
    at([[x, y], [x + arm, y], [x + arm, y + h], [x + arm + gap, y + h], [x + arm + gap, y], [x + 2 * arm + gap, y], [x + 2 * arm + gap, y + 2 * h], [x, y + 2 * h]])),
  fc.array(fc.tuple(whole(-20, 120), whole(-20, 120)), { minLength: 3, maxLength: 6 }).map(at),
);

const regionTree = (depth: number): fc.Arbitrary<GridRegion> => fc.record({
  outline,
  blank: fc.boolean(),
  turn: fc.option(fc.double({ min: 0.1, max: 3, noNaN: true })),
  regions: depth > 0 ? fc.array(regionTree(depth - 1), { maxLength: 2 }) : fc.constant([]),
}).map(({ outline: o, blank, turn, regions }): GridRegion => ({
  outline: o, regions, ...(blank ? { spacing: null } : {}), ...(turn === null ? {} : { frame: rotateAboutPoint(50, 50, turn) }),
}));
const regionLists = fc.array(regionTree(2), { minLength: 1, maxLength: 3 });

/** Off every integer edge. */
const point = fc.tuple(whole(0, 99), whole(0, 99)).map(([x, y]) => ({ x: x + 0.3711234, y: y + 0.4159871 }));

/** Whether an even-odd clip shows `p`: `p` is in an odd number of its contours. */
function clipShows(clip: { commands: Uint8Array; coords: Float32Array; origin: Point }, p: Point): boolean {
  let shown = false;
  let start = 0;
  let n = 0;
  for (const c of clip.commands) {
    if (c !== PATH_Z) { n++; continue; }
    if (polygonContainsPoint(clip.coords, p.x - clip.origin.x, p.y - clip.origin.y, start, n)) shown = !shown;
    start = n;
  }
  return shown;
}

/** The paths of `tree` no clip hides at `p`. */
function shownAt(tree: readonly DrawCommand[], p: Point): DrawCommand[] {
  return tree.flatMap((c) => {
    if (c.kind !== 'group') return [c];
    return c.clip && !clipShows(c.clip as never, p) ? [] : shownAt(c.children, p);
  });
}

const through = (m: Affine | null | undefined, p: Point): Point => {
  if (!m) return p;
  const [x, y] = transformPoint(m, p.x, p.y);
  return { x, y };
};

describe('which lattice owns a point, property', () => {
  it('shows only the lattice of `regionAt` at any point', async () => {
    const seen = tally();
    await fc.assert(fc.property(regionLists, fc.array(point, { minLength: 10, maxLength: 20 }), (regions, points) => {
      // Each lattice is one vertical line, at a place telling it from every other.
      const lineOf = new Map<number, GridRegion | null>([[50, null]]);
      const marked = (rs: readonly GridRegion[]): GridRegion[] => rs.map((r) => {
        const back = r.frame && invert(r.frame);
        const box = outlineBox(r.outline.map((p) => through(back, p)));
        const x = box.x + box.width / 2 + lineOf.size * 1e-6;
        const out: GridRegion = { ...r, ...(r.spacing === null ? {} : { spacing: { x: { at: [x] } } }), regions: marked(r.regions ?? []) };
        lineOf.set(x, out);
        return out;
      });
      const own = marked(regions);
      const tree = createGridLayer({ spacing: { x: { at: [50] } }, regions: () => own }).draw(undefined, VIEW, DIMS);
      for (const p of points) {
        const owner = regionAt(own, p);
        const shown = shownAt(tree, p).map((c) => lineOf.get((c as unknown as { path: { origin: Point } }).path.origin.x));
        // A line outside the view, in a turned region, is not drawn at all.
        for (const r of shown) expect(r).toBe(owner);
        expect(shown.length).toBeLessThanOrEqual(1);
        if (owner === null) expect(shown).toEqual([null]);
        if (owner && !owner.frame && owner.spacing !== null) {
          const { x, width } = outlineBox(owner.outline);
          if (x + width / 2 > 0 && x + width / 2 < 100) expect(shown).toEqual([owner]);
        }
        seen.count(owner === null ? 'root' : owner.spacing === null ? 'blank' : 'region');
      }
    }), RUNS);
    for (const what of ['root', 'blank', 'region']) seen.atLeast(what, 100);
  }, TIMEOUT);

  it('highlights a cell exactly where its lattice shows', async () => {
    const seen = tally();
    await fc.assert(fc.property(regionLists, point, fc.array(point, { minLength: 20, maxLength: 40 }), (regions, hovered, points) => {
      const cell = pointToGridCell(hovered, 40, undefined, undefined, { regions });
      const owner = regionAt(regions, hovered);
      if (!cell) {
        expect(owner?.spacing).toBeNull();
        return;
      }
      const tree = createCellHighlightLayer({ getCell: () => cell }).draw(undefined, VIEW, DIMS);
      const back = cell.frame && invert(cell.frame);
      for (const p of [hovered, ...points]) {
        const q = through(back, p);
        const inBox = q.x > cell.box.x && q.x < cell.box.x + cell.box.width && q.y > cell.box.y && q.y < cell.box.y + cell.box.height;
        if (!inBox) continue;
        const own = regionAt(regions, p) === owner;
        expect(shownAt(tree, p)).toHaveLength(own ? 1 : 0);
        seen.count(own ? 'lit' : 'cut');
      }
    }), RUNS);
    seen.atLeast('lit', 100);
    seen.atLeast('cut', 100);
  }, TIMEOUT);
});
