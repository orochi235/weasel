import { describe, expect, it } from 'vitest';
import { PathBuilder } from './builder';
import { pathToAnchors, type PenAnchor } from './anchors';
import { pathFromD } from './pathFromD';
import { editAnchorSetTracked } from './anchorOrigins';
import { remapAnchorValues } from './anchorValues';
import type { AnchorSet } from './anchorEdits';
import {
  directionMarks, flatIndexesAfterReverse, reverseSubpaths, setSubpathStart, subpathsOfAnchors,
} from './pathStructure';

const square = () => new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close().build();
const open = () => new PathBuilder().moveTo(0, 0).lineTo(10, 0).curveTo(15, 0, 20, 5, 20, 10).build();
const pts = (set: AnchorSet, s = 0) => set.anchors[s].map((a) => [a.x, a.y]);

describe('setSubpathStart', () => {
  it('turns a closed subpath to start at the anchor, keeping its direction', () => {
    const set = pathToAnchors(square());
    expect(setSubpathStart(set, 2)).toBe(true);
    expect(pts(set)).toEqual([[10, 10], [0, 10], [0, 0], [10, 0]]);
    expect(set.closed).toEqual([true]);
  });

  it('reverses an open subpath to start at its last anchor, and refuses an interior one', () => {
    const set = pathToAnchors(open());
    expect(setSubpathStart(set, 1)).toBe(false);
    expect(setSubpathStart(set, 0)).toBe(false);
    expect(setSubpathStart(set, 2)).toBe(true);
    expect(pts(set)).toEqual([[20, 10], [10, 0], [0, 0]]);
    expect(set.anchors[0][0].outHandle).toEqual({ x: 20, y: 5 });
  });

  it('carries whatever else an anchor holds', () => {
    const set = pathToAnchors(square());
    (set.anchors[0][3] as PenAnchor & { tag?: string }).tag = 'corner';
    setSubpathStart(set, 3);
    expect((set.anchors[0][0] as PenAnchor & { tag?: string }).tag).toBe('corner');
  });
});

describe('reverseSubpaths', () => {
  it('runs a closed subpath backward from the same start, and an open one from its end', () => {
    const b = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close();
    const set = pathToAnchors(b.moveTo(50, 0).lineTo(60, 0).lineTo(70, 5).build());
    expect(reverseSubpaths(set)).toBe(true);
    expect(pts(set, 0)).toEqual([[0, 0], [0, 10], [10, 10], [10, 0]]);
    expect(pts(set, 1)).toEqual([[70, 5], [60, 0], [50, 0]]);
  });

  it('turns only the subpaths named, swapping handles so the curve keeps its shape', () => {
    const b = new PathBuilder().moveTo(0, 0).lineTo(10, 0).close().moveTo(0, 0).lineTo(10, 0).curveTo(15, 0, 20, 5, 20, 10);
    const set = pathToAnchors(b.build());
    reverseSubpaths(set, [1]);
    expect(pts(set, 0)).toEqual([[0, 0], [10, 0]]);
    expect(set.anchors[1][0]).toEqual({ x: 20, y: 10, outHandle: { x: 20, y: 5 } });
    expect(set.anchors[1][1]).toEqual({ x: 10, y: 0, inHandle: { x: 15, y: 0 } });
  });

  it('follows the selection to where its anchors moved', () => {
    const b = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close();
    const set = pathToAnchors(b.moveTo(50, 0).lineTo(60, 0).lineTo(70, 5).build());
    expect(flatIndexesAfterReverse(set, [0, 1, 4, 5])).toEqual([0, 3, 6, 5]);
    expect(flatIndexesAfterReverse(set, [1, 4], [1])).toEqual([1, 6]);
    expect(subpathsOfAnchors(set, [5, 1, 2])).toEqual([0, 1]);
  });

  it('keeps per-anchor colors on the anchors they belong to', () => {
    const path = open();
    const colors = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1];
    const next = editAnchorSetTracked(path, (set) => reverseSubpaths(set))!;
    expect(remapAnchorValues(colors, 4, path, next.path, next.origins)).toEqual([0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1]);
  });
});

describe('directionMarks', () => {
  it('heads along each segment from its middle, the closing one included', () => {
    const marks = directionMarks(pathToAnchors(square()));
    expect(marks.map((m) => [m.x, m.y, m.dx, m.dy])).toEqual([
      [5, 0, 1, 0], [10, 5, 0, 1], [5, 10, -1, 0], [0, 5, 0, -1],
    ]);
  });

  it('takes a curve’s heading at its middle', () => {
    const [, mark] = directionMarks(pathToAnchors(open()));
    expect(mark.x).toBeCloseTo(16.875);
    expect(mark.y).toBeCloseTo(3.125);
    expect(mark.dx).toBeCloseTo(Math.SQRT1_2);
    expect(mark.dy).toBeCloseTo(Math.SQRT1_2);
  });
});

describe('reverseSubpaths on a one-anchor loop', () => {
  it("turns a closed loop of one anchor by trading its handles", () => {
    const set = { anchors: [[{ x: 0, y: 0, outHandle: { x: 20, y: 0 }, inHandle: { x: 0, y: 20 } }] as PenAnchor[]], closed: [true] };
    expect(reverseSubpaths(set)).toBe(true);
    expect(set.anchors[0]).toEqual([{ x: 0, y: 0, inHandle: { x: 20, y: 0 }, outHandle: { x: 0, y: 20 } }]);
  });

  it('leaves a lone anchor with no handle alone', () => {
    expect(reverseSubpaths({ anchors: [[{ x: 0, y: 0 }]], closed: [true] })).toBe(false);
  });
});

describe('directionMarks on a cubic standing still at its middle', () => {
  it('marks a cubic that runs out and back onto its start, heading the way it comes back', () => {
    const set: AnchorSet = {
      anchors: [[{ x: 0, y: 0, outHandle: { x: 10, y: 0 } }, { x: 0, y: 0, inHandle: { x: 10, y: 0 } }]],
      closed: [false],
    };
    expect(directionMarks(set)).toEqual([{ x: 7.5, y: 0, dx: -1, dy: 0, sub: 0 }]);
  });

  it('marks a cubic moving slowly through its middle by the way it moves, not the way it turns', () => {
    const [mark] = directionMarks({
      anchors: [[{ x: 0, y: 0, outHandle: { x: 0, y: 100 } }, { x: 10, y: 0, inHandle: { x: -9.99999998, y: 100 } }]],
      closed: [false],
    });
    expect(mark!.dx).toBeCloseTo(1, 9);
  });
});

describe('directionMarks on a one-anchor loop', () => {
  it('marks the cubic that loops back to the anchor', () => {
    const [mark] = directionMarks(pathToAnchors(pathFromD('M0 0 C0 30 30 30 0 0 Z')));
    expect(mark).toMatchObject({ y: 22.5, dx: 1, sub: 0 });
    expect(mark!.x).toBeCloseTo(11.25);
    expect(mark!.dy).toBeCloseTo(0);
  });
});

describe('directionMarks at small scales', () => {
  it('marks a line far shorter than a unit', () => {
    const set: AnchorSet = { anchors: [[{ x: 0, y: 0 }, { x: 1e-10, y: 0 }]], closed: [false] };
    expect(directionMarks(set)).toEqual([{ x: 5e-11, y: 0, dx: 1, dy: 0, sub: 0 }]);
  });

  it('still gives none to a segment of no length', () => {
    expect(directionMarks({ anchors: [[{ x: 3, y: 3 }, { x: 3, y: 3 }]], closed: [false] })).toEqual([]);
  });
});
