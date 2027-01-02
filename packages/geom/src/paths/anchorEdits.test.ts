import { describe, expect, it } from 'vitest';
import { PathBuilder } from './builder';
import { anchorAt, deleteAnchorsAt, editAnchorSet, flatAnchorIndex, insertAnchorOnSegment, segmentAt } from './anchorEdits';
import { pathToAnchors } from './anchors';

/** An open three-anchor line, then a lone point. */
const lineAndPoint = (n = 3) => {
  const b = new PathBuilder().moveTo(0, 0);
  for (let i = 1; i < n; i++) b.lineTo(10 * i, 0);
  return b.moveTo(50, 50).build();
};

describe('deleteAnchorsAt', () => {
  it('keeps a lone point the deletion did not touch', () => {
    const out = editAnchorSet(lineAndPoint(), (set) => deleteAnchorsAt(set, [1]))!;
    expect(pathToAnchors(out).anchors.map((sub) => sub.map((a) => a.x))).toEqual([[0, 20], [50]]);
  });

  it('deletes down to a lone point that survives it', () => {
    const out = editAnchorSet(lineAndPoint(2), (set) => deleteAnchorsAt(set, [1]))!;
    expect(pathToAnchors(out).anchors.map((sub) => sub.map((a) => a.x))).toEqual([[50]]);
  });

  it("drops the removed segment's controls from an open path's new ends", () => {
    const curves = () => pathToAnchors(new PathBuilder().moveTo(0, 0).curveTo(5, 5, 10, 5, 15, 0).curveTo(20, -5, 25, -5, 30, 0).build());
    const head = curves();
    deleteAnchorsAt(head, [0]);
    expect(head.anchors[0][0].inHandle).toBeUndefined();
    const tail = curves();
    deleteAnchorsAt(tail, [2]);
    expect(tail.anchors[0][1].outHandle).toBeUndefined();
  });

  it('refuses a deletion that leaves nothing', () => {
    const set = pathToAnchors(new PathBuilder().moveTo(0, 0).lineTo(10, 0).build());
    expect(deleteAnchorsAt(set, [1])).toBe(false);
  });

  it('ignores an index that is not a whole number', () => {
    const set = pathToAnchors(lineAndPoint());
    expect(deleteAnchorsAt(set, [1.5])).toBe(false);
    expect(set.anchors.map((sub) => sub.length)).toEqual([3, 1]);
    expect(anchorAt(set, 0.5)).toBeNull();
    expect(flatAnchorIndex(set, 0, 0.5)).toBe(-1);
  });
});

describe('insertAnchorOnSegment', () => {
  it('refuses a segment index that is not a whole number', () => {
    const set = pathToAnchors(lineAndPoint());
    expect(insertAnchorOnSegment(set, { sub: 0, segIdx: 0.5, t: 0.5 })).toBe(-1);
    expect(set.anchors[0]).toHaveLength(3);
  });
});

describe('segmentAt', () => {
  it('hits a segment beside its end when the press is clear of the anchor, though the point under it is not', () => {
    const set = pathToAnchors(new PathBuilder().moveTo(0, 0).lineTo(30, 0).build());
    expect(segmentAt(set, 4, 4, { tolerancePx: 5 })).toMatchObject({ sub: 0, segIdx: 0, x: 4, y: 0 });
    expect(segmentAt(set, 3, 3, { tolerancePx: 5 })).toBeNull();
  });
});

it('preserves a cubic beside a deleted point segment', () => {
  const path = new PathBuilder().moveTo(0, 0).curveTo(0, 0, 0, 0, 0, 0).curveTo(0, 100, 100, 100, 100, 0).build();
  const out = editAnchorSet(path, (set) => deleteAnchorsAt(set, [1]))!;
  expect(Array.from(out.coords)).toEqual([0, 0, 0, 100, 100, 100, 100, 0]);
});
