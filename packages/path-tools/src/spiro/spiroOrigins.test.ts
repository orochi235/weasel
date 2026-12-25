import { describe, expect, it } from 'vitest';
import {
  editAnchorSetTracked, reverseSubpaths, setSubpathStart, spiroControlPath, type AnchorSet, type PointOrigin,
  type PolygonPath, type SpiroContour, type SpiroKind,
} from '@weasel-js/geom';
import { createEditAnchorsDepForTests as makeEditAnchorsDep } from '@weasel-js/core/test-seams';
import { spiroContours, spiroNodeData, type SpiroShape } from './spiroShape';
import { spiroRepresentation } from './spiroRepresentation';
import { anchorJoinFrame } from '../pathEdit/anchorJoin';

const at = (x: number, y: number, kind: SpiroKind) => ({ x, y, kind });

/** The kind each point of `contours` stores, keyed by where it sits. */
const kindsByPlace = (contours: readonly SpiroContour[]) =>
  new Map(contours.flatMap((c) => c.points.map((p) => [`${p.x},${p.y}`, p.kind] as const)));

/** `contours` stored through the spiro representation after `edit` of their control path, with its tracked origins. */
function stored(
  contours: SpiroContour[],
  frame: (control: PolygonPath) => { path: PolygonPath; origins: readonly (PointOrigin | null)[] } | null,
): SpiroContour[] {
  const { path, representation } = spiroNodeData(contours);
  const next = frame(spiroControlPath(contours));
  expect(next).not.toBeNull();
  const done = spiroRepresentation.store(path, representation, next!.path, next!.origins);
  expect(done).not.toBeNull();
  return spiroContours(done!.path, done!.form as SpiroShape)!;
}

const placesOf = (contours: readonly SpiroContour[]) => contours.flatMap((c) => c.points.map((p) => `${p.x},${p.y}`));

describe('a spiro edit that reorders its points keeps each point its own kind', () => {
  const p: SpiroContour = { closed: false, points: [at(0, 0, 'corner'), at(50, 40, 'g4'), at(100, 0, 'smooth')] };
  const q: SpiroContour = { closed: false, points: [at(200, 0, 'smooth'), at(250, 40, 'corner'), at(300, 0, 'g4')] };

  for (const [a, b] of [[0, 3], [0, 5], [2, 3], [2, 5]] as const) {
    it(`across a gap join of anchors ${a} and ${b}`, () => {
      const before = [p, q];
      const after = stored(before, (control) => {
        const dep = makeEditAnchorsDep({ editingId: 'n', getEditablePath: () => control });
        return anchorJoinFrame(dep, [a, b], {});
      });
      expect(after).toHaveLength(1);
      const kinds = kindsByPlace(before);
      for (const pt of after[0]!.points) expect([pt.x, pt.y, pt.kind]).toEqual([pt.x, pt.y, kinds.get(`${pt.x},${pt.y}`)]);
    });
  }

  it('through a reversal, a one-sided kind trading sides', () => {
    const line: SpiroContour = {
      closed: false,
      points: [at(0, 0, 'corner'), at(50, 40, 'right'), at(100, 0, 'smooth'), at(150, 40, 'left'), at(200, 0, 'g4')],
    };
    const after = stored([line], (control) => editAnchorSetTracked(control, (set: AnchorSet) => reverseSubpaths(set)));
    expect(placesOf(after)).toEqual(['200,0', '150,40', '100,0', '50,40', '0,0']);
    expect(after[0]!.points.map((pt) => pt.kind)).toEqual(['g4', 'right', 'smooth', 'left', 'corner']);
  });

  it('through a new start on a closed contour', () => {
    const loop: SpiroContour = {
      closed: true,
      points: [at(0, 0, 'corner'), at(100, 0, 'smooth'), at(100, 100, 'g4'), at(0, 100, 'smooth')],
    };
    const after = stored([loop], (control) => editAnchorSetTracked(control, (set: AnchorSet) => setSubpathStart(set, 2)));
    expect(placesOf(after)[0]).toBe('100,100');
    const kinds = kindsByPlace([loop]);
    for (const pt of after[0]!.points) expect(pt.kind).toBe(kinds.get(`${pt.x},${pt.y}`));
  });
});
