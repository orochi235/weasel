import { describe, it, expect, vi } from 'vitest';
import { PathBuilder, boundsOfPath, pathFromD, rectPath } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { markerHeads, markerPlacementMap, markerPlacements, markerPolylines, markerShape, paintedMarkerParts } from './markerHeads';
import { markerReach } from './markerReach';
import { registerMarker, type MarkerEntry } from './strokeMarkers';
import { alignedRibbonStroke } from './alignedRibbonStroke';

const INK = { kind: 'solid', color: '#000' } as const;
/** A symmetric chevron: its one interior vertex is also its arc-length midpoint. */
const CHEVRON = pathFromD('M0 22 L75 0 L150 22');

const midHead = (stroke: Stroke) => {
  const heads = markerHeads(CHEVRON, stroke, stroke.width as number, undefined);
  expect(heads).toHaveLength(1);
  return heads[0];
};

describe('markerHeads at an interior vertex', () => {
  it('puts a terminator head\'s leading edge on the vertex, trailing back along the bisector', () => {
    const b = boundsOfPath(midHead({ paint: INK, width: 3, markerMid: 'diamond' }).path);
    expect(b.x + b.width).toBeCloseTo(75, 4);
    expect(b.x).toBeCloseTo(75 - 4 * 3, 4);
    expect(b.y + b.height / 2).toBeCloseTo(0, 4);
  });

  it('centers the dot on the vertex', () => {
    const b = boundsOfPath(midHead({ paint: INK, width: 3, markerMid: 'dot' }).path);
    expect(b.x + b.width / 2).toBeCloseTo(75, 4);
    expect(b.y + b.height / 2).toBeCloseTo(0, 4);
  });
});

describe('markerPlacements', () => {
  // A renderer draws the unplaced shape under this map rather than building the placed head.
  it('maps each head\'s shape onto the points markerHeads places', () => {
    const path = pathFromD('M 3 4 C 40 -20 90 60 140 10 L 160 40');
    const stroke: Stroke = { paint: INK, width: 3, markerStart: 'dot', markerMid: 'diamond', markerEnd: 'arrow', trim: { start: 0.2, end: 0.7 } };
    const space = { metric: { p: 1.25, q: 0.3, r: (1 + 0.09) / 1.25 }, pxPerUnit: 2 };
    for (const spaces of [{}, { end: space, mid: space }]) {
      const heads = markerHeads(path, stroke, 3, undefined, spaces);
      const placements = markerPlacements(path, stroke, 3, undefined, spaces);
      expect(placements).toHaveLength(heads.length);
      placements.forEach((at, i) => {
        const [a, b, c, d, tx, ty] = markerPlacementMap(at);
        const shape = markerShape(at.entry, at.size, stroke).coords;
        const want = heads[i].path.coords;
        for (let k = 0; k < shape.length; k += 2) {
          expect(a * shape[k] + c * shape[k + 1] + tx).toBeCloseTo(want[k], 3);
          expect(b * shape[k] + d * shape[k + 1] + ty).toBeCloseTo(want[k + 1], 3);
        }
      });
    }
  });
});

describe('markerPlacements with an unknown key', () => {
  it('places no head and warns once per key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stroke: Stroke = { paint: INK, width: 3, markerStart: 'arow', markerEnd: 'arow' };
    expect(markerPlacements(CHEVRON, stroke, 3, undefined)).toEqual([]);
    expect(markerPlacements(CHEVRON, stroke, 3, undefined)).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('"arow"');
    warn.mockRestore();
  });

  it('flattens an aligned stroke\'s heads along the doubled ribbon it is cut from', () => {
    const curve = pathFromD('M0 0 C 4 -8 12 -8 16 0');
    const stroke: Stroke = { paint: INK, width: 48, align: 'outer', markerEnd: 'arrow' };
    const ribbon = alignedRibbonStroke(stroke);
    expect(markerPolylines(curve, stroke, 48, undefined)).toEqual(markerPolylines(curve, ribbon, 96, undefined));
  });
});

describe('markerShape with any Path the entry returns', () => {
  const LINE = pathFromD('M0 0 L100 0');
  const headOn = (entry: MarkerEntry) => {
    const dispose = registerMarker(entry);
    try {
      const stroke: Stroke = { paint: INK, width: 2, markerEnd: entry.id };
      const [head] = markerHeads(LINE, stroke, 2, undefined);
      return { box: boundsOfPath(head.path), reach: markerReach(stroke).world, shape: markerShape(entry, 2, stroke) };
    } finally {
      dispose();
    }
  };
  const triangle = (b: PathBuilder) => b.moveTo(0, 0).lineTo(-8, 2).lineTo(-8, -2).close().build();

  it('converts a rectangle into its outline', () => {
    const got = headOn({ id: 'app-rect-head', path: ({ size }) => rectPath(-4 * size, -size, 4 * size, 2 * size) });
    expect(got.shape.kind).toBe('polygon');
    expect(got.shape.commands.length).toBeGreaterThan(0);
    expect(got.box).toMatchObject({ x: 92, y: -2, width: 8, height: 4 });
    expect(got.reach).toBeCloseTo(Math.hypot(8, 2), 5);
  });

  it('adds a polygon\'s origin into its points, so the head is where the origin-free one is', () => {
    const plain = headOn({ id: 'app-tri-plain', path: () => triangle(new PathBuilder()) });
    const based = headOn({ id: 'app-tri-based', path: () => triangle(new PathBuilder().setOrigin(-8, 0)) });
    expect(based.shape.origin).toBeUndefined();
    expect(based.box).toEqual(plain.box);
    // The tip sits on the line's end, and the reach covers the head.
    expect(based.box.x + based.box.width).toBeCloseTo(100, 5);
    expect(based.reach).toBeCloseTo(plain.reach, 5);
    expect(based.reach).toBeGreaterThanOrEqual(Math.hypot(8, 2) - 1e-6);
  });
});

describe('markerHeads hands a head its resolved width', () => {
  it('passes the resolved number for a { px } stroke width', () => {
    const seen: unknown[] = [];
    const dispose = registerMarker({
      id: 'app-width-reader',
      path: ({ size, stroke }) => {
        seen.push(stroke.width);
        const len = typeof stroke.width === 'number' ? 4 * size : size;
        return rectPath(-len, -size / 2, len, size);
      },
    });
    try {
      const stroke: Stroke = { paint: INK, width: { px: 4 }, markerEnd: 'app-width-reader' };
      const [head] = markerHeads(pathFromD('M0 0 L100 0'), stroke, 2, undefined);
      expect(seen).toEqual([2]);
      expect(boundsOfPath(head.path).width).toBeCloseTo(8, 5);
    } finally {
      dispose();
    }
  });
});

describe('markerPlacements paint order', () => {
  it('is start, mids, end whether or not the heads share a space', () => {
    const path = pathFromD('M0 0 L10 4 L20 0');
    const stroke: Stroke = { paint: INK, width: 2, markerStart: 'dot', markerMid: { key: 'dot', size: { px: 3 } }, markerEnd: 'dot' };
    const stretch = { metric: { p: 2, q: 0, r: 0.5 }, pxPerUnit: 1 };
    const roles = (spaces: object) => markerPlacements(path, stroke, 2, undefined, spaces).map((at) => at.role);
    expect(roles({})).toEqual(['start', 'mid', 'end']);
    expect(roles({ mid: stretch })).toEqual(['start', 'mid', 'end']);
  });
});

describe('a fixed-angle head the line stops short of', () => {
  // Its tip on the anchor, its back one size unit behind, and the line stopping one unit short.
  const entry: MarkerEntry = {
    id: 'app-fixed-inset', inset: 1, orient: 0,
    path: ({ size }) => pathFromD(`M0 0L${-size} ${-size / 2}L${-size} ${size / 2}Z`),
  };

  it.each([['end', 'markerEnd', -99], ['start', 'markerStart', -1]] as const)(
    'keeps its back on the shaft\'s cut at the %s, turned about it', (_role, field, cutY) => {
      const { orient: _fixed, ...auto } = entry;
      const disposers = [registerMarker(entry), registerMarker({ ...auto, id: 'app-auto-inset' })];
      try {
        // An upward line: the shaft stops a unit short of each head, along y.
        const stroke: Stroke = { paint: INK, width: 1, [field]: entry.id };
        const [head] = markerHeads(pathFromD('M0 0L0 -100'), stroke, 1, undefined);
        const b = boundsOfPath(head!.path);
        // Its back is the segment x = 0 across the cut; its tip is a unit along the fixed angle, +x.
        expect(b.x).toBeCloseTo(0, 6);
        expect(b.x + b.width).toBeCloseTo(1, 6);
        expect(b.y + b.height / 2).toBeCloseTo(cutY, 6);
        const [at] = markerPlacements(pathFromD('M0 0L0 -100'), stroke, 1, undefined);
        expect(at).toMatchObject({ angle: 0 });
        expect(at!.x).toBeCloseTo(1, 6);
        expect(at!.y).toBeCloseTo(cutY, 6);
        // Its reach from the cut is that of the head on the line's own axis.
        expect(markerReach(stroke).world).toBeCloseTo(markerReach({ ...stroke, [field]: 'app-auto-inset' }).world, 6);
      } finally {
        for (const dispose of disposers) dispose();
      }
    },
  );
});

describe('paintedMarkerParts', () => {
  const head = (outline: MarkerEntry['outline']): MarkerEntry => ({
    id: 'app:ring', fill: 'none', outline, path: () => pathFromD('M0 0L-2 1L-2 -1Z'),
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('says an outline %s wide puts no ink down', (width) => {
    for (const paint of ['line', INK] as const) {
      expect(paintedMarkerParts(head({ width, paint }), { paint: INK, width: 2 })).toEqual({ fill: false, outline: false });
    }
  });

  it('says an outline with a width that paints puts ink down', () => {
    expect(paintedMarkerParts(head({ width: 1, paint: INK }), { width: 2 }).outline).toBe(true);
  });
});
