import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { countPathAnchors } from './anchors';
import { PathBuilder } from './builder';
import { type AnchorSet, deleteAnchorsAt, insertAnchorOnSegment, moveHandleTo, openSubpathAt, translateAnchorBy } from './anchorEdits';
import { anchorPointIndices, editAnchorSetTracked, remapPointValues } from './anchorOrigins';
import { anchorEntriesOf, anchorOriginsOf, remapAnchorValues } from './anchorValues';
import { pathFromD } from './pathFromD';
import { reverseAnchors } from './nearestAnchor';
import { reverseSubpaths, setSubpathStart } from './pathStructure';

/** Closed square, points 0..3 at its corners. */
function square(): PolygonPath {
  return new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close().build();
}

/** Open curve, then a line: points are anchor, out handle, in handle, anchor, anchor. */
function curveThenLine(): PolygonPath {
  return new PathBuilder().moveTo(0, 0).curveTo(0, 10, 10, 10, 10, 0).lineTo(20, 0).build();
}

/** What each point of the edited path reads from a per-point array holding its own index. */
function carried(path: PolygonPath, edit: Parameters<typeof editAnchorSetTracked>[1]): number[] {
  const tracked = editAnchorSetTracked(path, edit)!;
  expect(tracked.origins).toHaveLength(tracked.path.coords.length / 2);
  return remapPointValues(Array.from({ length: path.coords.length / 2 }, (_, i) => i), tracked.origins);
}

describe('editAnchorSetTracked', () => {
  it('answers null when the edit changes nothing', () => {
    expect(editAnchorSetTracked(square(), () => false)).toBeNull();
  });

  it('carries every point when a closed subpath\'s last anchor is dragged onto its first', () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(0, 10, 10, 10, 10, 0).close().build();
    // Anchor, out handle, in handle, anchor; the straight closing edge, written out as a curve, reads both anchors.
    expect(carried(loop, (set) => { translateAnchorBy(set, 1, -10, 0); })).toEqual([0, 1, 2, 3, 3, 0, 0]);
  });

  it('keeps every point its own through a move', () => {
    expect(carried(square(), (set) => translateAnchorBy(set, 2, 5, 5))).toEqual([0, 1, 2, 3]);
  });

  it('blends an inserted point from the anchors either side, by where it lands', () => {
    expect(carried(square(), (set) => insertAnchorOnSegment(set, { sub: 0, segIdx: 1, t: 0.25 }) !== -1))
      .toEqual([0, 1, 1.25, 2, 3]);
  });

  it('blends a point inserted on a closing segment from the last anchor and the first', () => {
    expect(carried(square(), (set) => insertAnchorOnSegment(set, { sub: 0, segIdx: 3, t: 0.5 }) !== -1))
      .toEqual([0, 1, 2, 3, 1.5]);
  });

  it('closes the gap a deleted point leaves', () => {
    // Deleting corner 1 joins 0 → 2 with a line, since both sides of it were lines.
    expect(carried(square(), (set) => deleteAnchorsAt(set, [1]))).toEqual([0, 2, 3]);
  });

  it('gives a refitted handle its anchor', () => {
    // Deleting the anchor at (10, 0) refits 0 → (20, 0): anchor 0, its out handle (moved,
    // still point 1), the far anchor's new in handle, then that anchor.
    expect(carried(curveThenLine(), (set) => deleteAnchorsAt(set, [1]))).toEqual([0, 1, 4, 4]);
  });

  it('keeps a handle that survives a split, and gives a new anchor\'s handles its blend', () => {
    const out = carried(curveThenLine(), (set) => insertAnchorOnSegment(set, { sub: 0, segIdx: 0, t: 0.5 }) !== -1);
    // anchor 0, its out handle (1), new in, new anchor, new out, 3's in handle (2), 3, 4.
    expect(out[0]).toBe(0);
    expect(out[1]).toBe(1);
    expect(out[2]).toBe(out[3]);
    expect(out[4]).toBe(out[3]);
    expect(out[3]).toBeCloseTo(1.5);
    expect(out.slice(5)).toEqual([2, 3, 4]);
  });

  it('follows the points of a cut subpath around to their new places', () => {
    // Cut at corner 2: it starts the subpath, and a second anchor on it ends it.
    expect(carried(square(), (set) => openSubpathAt(set, 2))).toEqual([2, 3, 0, 1, 2]);
  });

  it('resolves the ends of a cut at a point two subpaths share to the subpath that was cut', () => {
    const touching = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).close()
      .moveTo(0, 0).lineTo(-10, 0).lineTo(-10, -10).close().build();
    expect(carried(touching, (set) => openSubpathAt(set, 3))).toEqual([0, 1, 2, 3, 4, 5, 3]);
  });

  it('follows a point whose quadratic segment an edit re-encodes as a cubic', () => {
    const quad = new PathBuilder().moveTo(0, 0).quadTo(5, 10, 10, 0).build();
    expect(carried(quad, (set) => translateAnchorBy(set, 0, 1, 1))).toEqual([0, 1, 1, 2]);
  });

  it('gives an anchor the edit drew past an end the end\'s points', () => {
    const line = new PathBuilder().moveTo(0, 0).lineTo(10, 0).build();
    expect(carried(line, (set) => { set.anchors[0].push({ x: 20, y: 0 }, { x: 30, y: 0 }); })).toEqual([0, 1, 1, 1]);
  });

  it('follows each handle of a subpath an edit turns around and puts back as copies', () => {
    expect(carried(curveThenLine(), (set) => { set.anchors[0] = reverseAnchors(set.anchors[0]); }))
      .toEqual([4, 3, 2, 1, 0]);
  });

  it('follows each handle of a subpath an edit turns around keeping its anchor objects', () => {
    expect(carried(curveThenLine(), (set) => {
      const sub = set.anchors[0].reverse();
      for (const a of sub) [a.inHandle, a.outHandle] = [a.outHandle, a.inHandle];
      for (const a of sub) for (const k of ['inHandle', 'outHandle'] as const) if (!a[k]) delete a[k];
    })).toEqual([4, 3, 2, 1, 0]);
  });

  it('follows a closed curve whose last segment ends on its first point', () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(10, 0, 10, 10, 0, 10).curveTo(-5, 10, -5, 0, 0, 0).close().build();
    // Points: anchor 0, out 1, in 2, anchor 3, out 4, in 5, the first point again 6, which keeps its own.
    expect(carried(loop, (set) => translateAnchorBy(set, 1, 1, 0))).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('editAnchorSetTracked on a path with no leading M', () => {
  it('treats the start a leading drawing command implies as made, not as the point it draws to', () => {
    const p: PolygonPath = { kind: 'polygon', commands: new Uint8Array([PATH_L, PATH_L]), coords: new Float32Array([10, 0, 10, 10]), fillRule: 'nonzero' };
    expect(anchorPointIndices(p)).toEqual([-1, 0, 1]);
    const tracked = editAnchorSetTracked(p, (set) => translateAnchorBy(set, 2, 1, 1))!;
    expect(tracked.origins[0]).toMatchObject({ made: true });
    expect(tracked.origins.slice(1)).toEqual([{ a: 0, b: 0, t: 0 }, { a: 1, b: 1, t: 0 }]);
  });
});

describe('remapPointValues', () => {
  it('reads a point with no origin, or one past the array\'s end, as 0', () => {
    expect(remapPointValues([4], [null, { a: 0, b: 0, t: 0 }, { a: 0, b: 3, t: 0.5 }])).toEqual([0, 4, 2]);
  });
});

describe('anchorEntriesOf', () => {
  it('gives an anchor a closing curve ends on that end\'s entry too, and counts it before a later subpath', () => {
    const leaf = new PathBuilder().moveTo(0, 0).curveTo(5, -5, 10, -5, 15, 0).curveTo(10, 5, 5, 5, 0, 0).close()
      .moveTo(20, 0).lineTo(30, 0).build();
    expect(anchorEntriesOf(leaf)).toEqual([[0, 2], [1], [3], [4]]);
  });

  it('reads an anchor no command stores from the one the pen sat on', () => {
    const path: PolygonPath = {
      kind: 'polygon', fillRule: 'nonzero', commands: Uint8Array.from([PATH_L, PATH_M, PATH_L, PATH_L, PATH_Z, PATH_L]),
      coords: Float32Array.from([5, 0, 10, 0, 20, 0, 20, 10, 0, 10]),
    };
    expect(anchorEntriesOf(path)).toEqual([[0], [0], [1], [2], [3], [1], [4]]);
  });
});

describe('anchorOriginsOf', () => {
  const origins = (path: PolygonPath, edit: Parameters<typeof editAnchorSetTracked>[1]) => {
    const tracked = editAnchorSetTracked(path, edit)!;
    return anchorOriginsOf(path, tracked.path, tracked.origins);
  };

  it('names the anchor each anchor came from, and the two an inserted one sits between, marked made', () => {
    expect(origins(square(), (set) => translateAnchorBy(set, 2, 5, 5)))
      .toEqual([{ a: 0, b: 0, t: 0 }, { a: 1, b: 1, t: 0 }, { a: 2, b: 2, t: 0 }, { a: 3, b: 3, t: 0 }]);
    const [, made] = origins(square(), (set) => { insertAnchorOnSegment(set, { sub: 0, segIdx: 0, t: 0.25 }); });
    expect(made).toEqual({ a: 0, b: 1, t: 0.25, made: true });
  });

  it('marks the anchors of a subpath that now runs the other way, and not those of one turned to start elsewhere', () => {
    expect(origins(square(), (set) => { set.anchors[0] = [set.anchors[0][0], ...reverseAnchors(set.anchors[0].slice(1))]; }))
      .toEqual([0, 3, 2, 1].map((a) => ({ a, b: a, t: 0, reversed: true })));
    expect(origins(square(), (set) => { set.anchors[0] = [...set.anchors[0].slice(2), ...set.anchors[0].slice(0, 2)]; }))
      .toEqual([2, 3, 0, 1].map((a) => ({ a, b: a, t: 0 })));
    expect(origins(curveThenLine(), (set) => { set.anchors[0] = reverseAnchors(set.anchors[0]); }))
      .toEqual([2, 1, 0].map((a) => ({ a, b: a, t: 0, reversed: true })));
  });

  it("keeps a closing curve's endpoint its own anchor, apart from the first point it lands on", () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(10, 0, 10, 10, 0, 10).curveTo(-5, 10, -5, 0, 0, 0).close().build();
    expect(origins(loop, (set) => translateAnchorBy(set, 1, 1, 0)))
      .toEqual([0, 1, 2].map((a) => ({ a, b: a, t: 0 })));
  });
});

/** What each anchor of the edited path reads from a per-anchor array holding its own index. */
function anchorsCarried(path: PolygonPath, edit: Parameters<typeof editAnchorSetTracked>[1]): number[] {
  const tracked = editAnchorSetTracked(path, edit)!;
  return remapAnchorValues(Array.from({ length: countPathAnchors(path) }, (_, i) => i), 1, path, tracked.path, tracked.origins);
}

describe('a closing curve drawn straight', () => {
  it('keeps its endpoint and its value through an edit elsewhere', () => {
    const drawn = pathFromD('M0 0 L20 0 L20 20 C20 20 0 0 0 0 Z');
    const moved = editAnchorSetTracked(drawn, (set) => translateAnchorBy(set, 1, 5, 0))!.path;
    expect([...moved.commands]).toEqual([...drawn.commands]);
    expect(anchorsCarried(drawn, (set) => translateAnchorBy(set, 1, 5, 0))).toEqual([0, 1, 2, 3]);
  });
});

describe('a closing edge written out as a curve', () => {
  it("gives a handle newly pulled out beside it its anchor's value, not that of the control the edge was written with", () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(0, 10, 10, 10, 10, 0).close().build();
    // Anchor, out handle, in handle, anchor, then the closing edge: its two controls and the first anchor again.
    const seamed = editAnchorSetTracked(loop, (set) => translateAnchorBy(set, 1, -10, 0))!.path;
    expect(seamed.coords).toHaveLength(14);
    expect(carried(seamed, (set) => moveHandleTo(set, 0, 'in', -5, -5, false))).toEqual([0, 1, 2, 3, 3, 6, 6]);
    expect(carried(seamed, (set) => moveHandleTo(set, 1, 'out', 5, -5, false))).toEqual([0, 1, 2, 3, 3, 6, 6]);
  });
});

describe("a closing curve's endpoint, stored apart from the first point it lands on", () => {
  /** Two curves: anchor 0, anchor 1, and anchor 2 back on anchor 0. */
  const loop = () => pathFromD('M0 0 C10 0 10 10 0 10 C-5 10 -5 0 0 0 Z');

  it('ends the subpath cut open at its first anchor', () => {
    expect(anchorsCarried(loop(), (set) => openSubpathAt(set, 0))).toEqual([0, 1, 2]);
    expect(anchorsCarried(loop(), (set) => openSubpathAt(set, 1))).toEqual([1, 0, 1]);
  });

  it('starts the subpath when it is turned around, the first point ending it', () => {
    expect(anchorsCarried(loop(), (set) => reverseSubpaths(set))).toEqual([2, 1, 0]);
    expect(anchorsCarried(loop(), (set) => { openSubpathAt(set, 0); reverseSubpaths(set); })).toEqual([2, 1, 0]);
  });

  it('is what an anchor put on the closing curve blends toward', () => {
    expect(anchorsCarried(loop(), (set) => { insertAnchorOnSegment(set, { sub: 0, segIdx: 1, t: 0.5 }); })).toEqual([0, 1, 1.5, 2]);
    expect(anchorsCarried(loop(), (set) => { insertAnchorOnSegment(set, { sub: 0, segIdx: 0, t: 0.5 }); })).toEqual([0, 0.5, 1, 2]);
  });
});

describe('which way a subpath runs after an edit that also deletes', () => {
  const ngon = (n: number) => pathFromD(`M0 0 ${Array.from({ length: n - 1 }, (_, i) => `L${(i + 1) * 10} ${(i % 3) * 7 + 1}`).join(' ')} Z`);
  const flags = (path: PolygonPath, edit: Parameters<typeof editAnchorSetTracked>[1]) => {
    const tracked = editAnchorSetTracked(path, edit)!;
    return anchorOriginsOf(path, tracked.path, tracked.origins).map((o) => [o!.a, o!.reversed === true]);
  };

  it('is backward for a reversal that keeps no two neighbors together', () => {
    const line = pathFromD('M0 0 L10 5 L20 0 L30 5 L40 0');
    expect(flags(line, (set) => { reverseSubpaths(set); deleteAnchorsAt(set, [1, 3]); })).toEqual([[4, true], [2, true], [0, true]]);
    expect(flags(ngon(6), (set) => { reverseSubpaths(set); deleteAnchorsAt(set, [1, 3, 5]); })).toEqual([[0, true], [4, true], [2, true]]);
  });

  it('is forward for a deletion alone, wherever the subpath starts', () => {
    expect(flags(ngon(6), (set) => deleteAnchorsAt(set, [1, 3, 5]))).toEqual([[0, false], [2, false], [4, false]]);
    expect(flags(ngon(6), (set) => deleteAnchorsAt(set, [0, 1]))).toEqual([[2, false], [3, false], [4, false], [5, false]]);
    expect(flags(ngon(6), (set) => { setSubpathStart(set, 3); deleteAnchorsAt(set, [1, 3]); })).toEqual([[3, false], [5, false], [1, false], [2, false]]);
  });
});

describe('anchors an edit replaces with copies', () => {
  const fresh = (set: AnchorSet, s: number) => { set.anchors[s] = structuredClone(set.anchors[s]); };

  it('reverses each of several subpaths that share a place, or are the same, with its own values', () => {
    const touching = pathFromD('M0 0 L10 0 L10 10 M0 0 L-10 0 L-10 -10');
    expect(carried(touching, (set) => reverseSubpaths(set))).toEqual([2, 1, 0, 5, 4, 3]);
    const twins = pathFromD('M0 0 L10 0 L10 10 M0 0 L10 0 L10 10');
    expect(carried(twins, (set) => reverseSubpaths(set))).toEqual([2, 1, 0, 5, 4, 3]);
  });

  it("trades an anchor's two handles that sit at one place", () => {
    // Closed, two anchors: the second's handles are both at (20, 10).
    const cusp = pathFromD('M0 0 C0 5 20 10 10 0 C20 10 0 -5 0 0 Z');
    expect(carried(cusp, (set) => reverseSubpaths(set))).toEqual([6, 5, 4, 3, 2, 1, 0]);
  });

  it('keeps the values of an anchor cut where another of its subpath sits', () => {
    // Anchors 0 and 3 share (0, 0).
    const eight = pathFromD('M0 0 L10 0 L10 10 L0 0 L-10 0 L-10 -10 Z');
    expect(carried(eight, (set) => openSubpathAt(set, 3))).toEqual([3, 4, 5, 0, 1, 2, 3]);
  });

  it('finds copies an edit makes itself in the subpath holding the most of their places, or else at their index', () => {
    const touching = pathFromD('M0 0 L10 0 L10 10 M0 0 L-10 0 L-10 -10');
    expect(carried(touching, (set) => fresh(set, 1))).toEqual([0, 1, 2, 3, 4, 5]);
    const twins = pathFromD('M0 0 L10 0 L10 10 M0 0 L10 0 L10 10');
    expect(carried(twins, (set) => { fresh(set, 0); fresh(set, 1); })).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('trades coincident handles of copies an edit makes itself when it turns them around', () => {
    const cusp = pathFromD('M0 0 C0 5 20 10 10 0 C20 10 0 -5 0 0 Z');
    expect(carried(cusp, (set) => { reverseSubpaths(set); fresh(set, 0); })).toEqual([6, 5, 4, 3, 2, 1, 0]);
  });
});

describe('a subpath restarted after a Z with no moveto', () => {
  it('gives its moved start the point of the moveto the pen sat on', () => {
    // M0 0 L0 10 Z L100 0: points 0, 1, and 2, the line starting back at point 0.
    const source: PolygonPath = {
      ...square(), commands: Uint8Array.of(PATH_M, PATH_L, PATH_Z, PATH_L), coords: Float32Array.of(0, 0, 0, 10, 100, 0),
    };
    expect(carried(source, (set) => translateAnchorBy(set, 2, 1, 0))).toEqual([0, 1, 0, 2]);
  });
});
