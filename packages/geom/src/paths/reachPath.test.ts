import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { PATH_C, PATH_L, PATH_M } from '../commands';
import { pathFromD } from './pathFromD';
import { reachToMeet, tugOpenEnd, openEndRay, openPathEnds } from './reachPath';
import { pathToAnchors } from './anchors';
import { pathEndFrame } from './tugPathEnd';
import { easeLength, extensionPieces } from './pathEndExtension';

const coords = (p: PolygonPath) => Array.from(p.coords);
const cmds = (p: PolygonPath) => Array.from(p.commands);
const walls = [pathFromD('M10 -10 V10'), pathFromD('M20 -10 V10')];

describe('reachToMeet', () => {
  it('meets nothing more from an end its last extension left on a stroke, a float32 rounding off it', () => {
    // Shrunk by path-tools' scene-command property: the end carried on to meet the path's own curve.
    const p = { kind: 'polygon', commands: Uint8Array.from([PATH_M, PATH_C, PATH_L]), coords: Float32Array.from([-44, -28, -49.5, -20, 0, 95, 0, 95, -73, -123]), fillRule: 'nonzero' } as PolygonPath;
    const once = reachToMeet(p, [], { sub: 0, end: 'first' })!;
    expect(once.distance).toBeGreaterThan(1);
    expect(reachToMeet(once.path, [], { sub: 0, end: 'first' })).toBeNull();
  });

  it('takes an infinite maxDistance as no limit', () => {
    for (const mode of ['tangent', 'eased', 'curvature'] as const) {
      const r = reachToMeet(pathFromD('M0 -5 C0 0 2 0 5 0'), walls, { sub: 0, end: 'last' }, { mode, maxDistance: Infinity });
      expect(r?.distance).toEqual(reachToMeet(pathFromD('M0 -5 C0 0 2 0 5 0'), walls, { sub: 0, end: 'last' }, { mode })?.distance);
      expect(r).not.toBeNull();
    }
  });

  it('lengthens a straight end to the stroke it points at', () => {
    const r = reachToMeet(pathFromD('M0 0 H5'), walls, { sub: 0, end: 'last' })!;
    expect(r.distance).toBeCloseTo(5, 9);
    expect(coords(r.path)).toEqual([0, 0, 10, 0]);
  });

  it('extends the first end backward', () => {
    const r = reachToMeet(pathFromD('M14 0 H16'), walls, { sub: 0, end: 'first' })!;
    expect(coords(r.path)).toEqual([10, 0, 16, 0]);
  });

  it('carries a curved end on along its tangent with a new straight segment', () => {
    const r = reachToMeet(pathFromD('M0 -5 C0 0 2 0 5 0'), walls, { sub: 0, end: 'last' })!;
    expect(cmds(r.path)).toEqual([PATH_M, PATH_C, PATH_L]);
    expect(coords(r.path).slice(-2)).toEqual([10, 0]);
  });

  it('lengthens a straight end to the stroke ahead in curvature mode too', () => {
    const r = reachToMeet(pathFromD('M0 0 H5'), walls, { sub: 0, end: 'last' }, { mode: 'curvature' })!;
    expect(r.distance).toBeCloseTo(5, 9);
    expect(coords(r.path)).toEqual([0, 0, 10, 0]);
  });

  it('declines when the tangent meets nothing', () => {
    expect(reachToMeet(pathFromD('M0 0 H5'), [pathFromD('M0 10 H30')], { sub: 0, end: 'last' })).toBeNull();
  });
});

describe('reachToMeet against its own end segment and far from zero', () => {
  const end = { sub: 0, end: 'last' } as const;

  it('meets the end\'s own segment where its circle of curvature curls back across it', () => {
    const p = pathFromD('M0 0 C100 0 100 100 50 100');
    const r = reachToMeet(p, [], end, { mode: 'curvature' })!;
    expect(r).not.toBeNull();
    expect(r.at.x).toBeCloseTo(74.6014, 3);
    expect(r.at.y).toBeCloseTo(34.1969, 3);
  });

  it('takes a stroke half a unit ahead of an end a million units out, measured from the path\'s origin', () => {
    const far = pathFromD('M999990 0 H1000000');
    expect(far.origin).toBeDefined();
    const r = reachToMeet(far, [pathFromD('M1000000.5 -10 V10'), pathFromD('M1000002 -10 V10')], end)!;
    expect(r.distance).toBeCloseTo(0.5, 6);
  });
});

describe('reachToMeet in curvature mode', () => {
  const end = { sub: 0, end: 'last' } as const;

  it('puts the end on the stroke where the search crossed it, on a wide arc', () => {
    const arc = pathFromD('M0 0 A1000 1000 0 0 1 500 133.97459621556135');
    const f = pathEndFrame(pathToAnchors(arc), end)!;
    const r0 = 1 / f.curvature;
    const c = { x: f.point.x - f.tangent.y * r0, y: f.point.y + f.tangent.x * r0 };
    // A short wall across the circle 1.3 radians on, between two quarter-turn joins.
    const th = Math.atan2(f.point.y - c.y, f.point.x - c.x) + 1.3;
    const dir = { x: Math.cos(th), y: Math.sin(th) };
    const hit = { x: c.x + r0 * dir.x, y: c.y + r0 * dir.y };
    const wall = pathFromD(`M${hit.x - dir.x * 20} ${hit.y - dir.y * 20} L${hit.x + dir.x * 20} ${hit.y + dir.y * 20}`);
    const r = reachToMeet(arc, [wall], end, { mode: 'curvature' })!;
    expect(Math.abs((r.at.x - hit.x) * dir.y - (r.at.y - hit.y) * dir.x)).toBeLessThan(1e-3);
    expect(reachToMeet(r.path, [wall], end, { mode: 'curvature' })!.distance).toBeGreaterThan(1);
  });

  it('grows an end straight up to float noise as a straight line, as a finite maxDistance does', () => {
    const p = pathFromD('M0 0 C1 0.00000001 2 0 3 0');
    expect(pathEndFrame(pathToAnchors(p), end)!.curvature).not.toBe(0);
    const r = reachToMeet(p, [pathFromD('M100 -10 V10')], end, { mode: 'curvature' })!;
    expect(r.distance).toBeCloseTo(97, 9);
    expect(r.at).toEqual({ x: 100, y: 0 });
  });
});

describe('reachToMeet along the eased curve', () => {
  // An arc of radius 50 ending 30° in, heading (cos 30°, sin 30°) and still turning.
  const arc = pathFromD('M0 0 A50 50 0 0 1 25 6.69872981');
  const end = { sub: 0, end: 'last' } as const;
  const frame = pathEndFrame(pathToAnchors(arc), end)!;
  const ease = easeLength(frame);
  /** A short wall across `dir` through `at`. */
  const wallAcross = (at: { x: number; y: number }, dir: { x: number; y: number }) =>
    pathFromD(`M${at.x - dir.y * 4} ${at.y + dir.x * 4} L${at.x + dir.y * 4} ${at.y - dir.x * 4}`);

  it('reaches a stroke the eased curve runs into and the straight tangent passes by', () => {
    const pieces = extensionPieces(frame, ease + 40, 'eased');
    const [from, to] = pieces[pieces.length - 1].pts;
    const dir = { x: (to.x - from.x) / 40, y: (to.y - from.y) / 40 };
    const wall = wallAcross(to, dir);
    expect(reachToMeet(arc, [wall], end, { mode: 'tangent' })).toBeNull();
    const r = reachToMeet(arc, [wall], end)!;
    expect(r.distance).toBeCloseTo(ease + 40, 3);
    expect(Math.hypot(r.at.x - to.x, r.at.y - to.y)).toBeLessThan(1e-3);
    expect(cmds(r.path).slice(-1)).toEqual([PATH_L]);
  });

  it('passes by a stroke the straight tangent would hit', () => {
    const at = { x: frame.point.x + frame.tangent.x * 60, y: frame.point.y + frame.tangent.y * 60 };
    const wall = wallAcross(at, frame.tangent);
    expect(reachToMeet(arc, [wall], end, { mode: 'tangent' })!.distance).toBeCloseTo(60, 4);
    expect(reachToMeet(arc, [wall], end)).toBeNull();
  });

  it('stops partway along the ease for a stroke nearer than its length', () => {
    const pieces = extensionPieces(frame, ease / 3, 'eased');
    const tip = pieces[pieces.length - 1].pts[3];
    const wall = wallAcross(tip, { x: Math.cos(Math.PI / 4), y: Math.sin(Math.PI / 4) });
    const r = reachToMeet(arc, [wall], end)!;
    expect(r.distance).toBeCloseTo(ease / 3, 2);
    expect(Math.hypot(r.at.x - tip.x, r.at.y - tip.y)).toBeLessThan(1e-2);
    expect(cmds(r.path).slice(1).every((c) => c === PATH_C)).toBe(true);
  });

  it('turns by the ease cap it is given', () => {
    const wall = pathFromD('M-200 120 H400');
    const r = reachToMeet(arc, [wall], end, { easeTurn: Math.PI / 12 })!;
    const tip = pathEndFrame(pathToAnchors(r.path), end)!;
    expect(Math.atan2(tip.tangent.y, tip.tangent.x)).toBeCloseTo(Math.PI / 6 + Math.PI / 12, 6);
  });
});

describe('tugOpenEnd and openPathEnds', () => {
  it('lists both ends of each open subpath, none of a closed one', () => {
    expect(openPathEnds(pathFromD('M0 0 H5 M0 10 H5 V20 Z'))).toEqual([
      { sub: 0, end: 'first' }, { sub: 0, end: 'last' },
    ]);
  });

  it('grows an end by a distance', () => {
    expect(coords(tugOpenEnd(pathFromD('M0 0 V5'), { sub: 0, end: 'last' }, 3)!)).toEqual([0, 0, 0, 8]);
    expect(tugOpenEnd(pathFromD('M0 0 V5'), { sub: 0, end: 'last' }, 0)).toBeNull();
  });
});

describe('an empty subpath (a bare M)', () => {
  // The anchor set counts the bare M as subpath 0, so the first line is subpath 1.
  const path = pathFromD('M50 50 M0 0 H5 M0 10 H5');

  it('numbers ends as the anchor set does', () => {
    expect(openPathEnds(path)).toEqual([
      { sub: 1, end: 'first' }, { sub: 1, end: 'last' },
      { sub: 2, end: 'first' }, { sub: 2, end: 'last' },
    ]);
  });

  it('extends the end it was handed', () => {
    const r = reachToMeet(path, walls, { sub: 2, end: 'last' })!;
    expect(r.at).toEqual({ x: 10, y: 10 });
    expect(coords(r.path)).toEqual([50, 50, 0, 0, 5, 0, 0, 10, 10, 10]);
  });

  it('reads the ray of the end it was handed', () => {
    expect(openEndRay(path, { sub: 1, end: 'first' })).toEqual({ at: { x: 0, y: 0 }, dir: { x: -1, y: 0 } });
  });
});

it.each([
  ['last', 'M-30 50 C-20 1.5 -10 0 0 0 C0 0 0 0 0 0'],
  ['first', 'M0 0 C0 0 0 0 0 0 C-10 0 -20 1.5 -30 50'],
] as const)('ignores a full turn back to its own %s end beyond a zero-extent cubic', (end, d) => {
  expect(reachToMeet(pathFromD(d), [], { sub: 0, end }, { mode: 'curvature' })).toBeNull();
});

it('measures and caps the drawn length of a quarter turn', () => {
  const source = pathFromD('M-30 1.5 C-20 1.5 -10 0 0 0');
  const wall = pathFromD('M90 100 H110');
  const end = { sub: 0, end: 'last' } as const;
  expect(reachToMeet(source, [wall], end, { mode: 'curvature' })?.distance).toBeCloseTo(157.102, 2);
  expect(reachToMeet(source, [wall], end, { mode: 'curvature', maxDistance: 157.09 })).toBeNull();
});

it('meets a distinct stroke just ahead of a wide path', () => {
  const path: PolygonPath = { kind: 'polygon', commands: Uint8Array.of(PATH_M, PATH_L),
    coords: Float32Array.of(0, 0, 100000, 0), fillRule: 'nonzero' };
  const hit = reachToMeet(path, [pathFromD('M100000.05 -10 V10')], { sub: 0, end: 'last' });
  expect(hit?.distance).toBeCloseTo(0.05, 2);
});

it('meets a stroke of its own path just ahead of the end, in the frame the path is measured from', () => {
  for (const x of [10_000, 1_000_000]) {
    const path: PolygonPath = { kind: 'polygon', commands: Uint8Array.of(PATH_M, PATH_L, PATH_M, PATH_L),
      coords: Float32Array.of(-10, 0, 0, 0, 0.00025, -5, 0.00025, 5), fillRule: 'nonzero', origin: { x, y: 0 } };
    const hit = reachToMeet(path, [], { sub: 0, end: 'last' }, { mode: 'tangent' });
    expect(hit?.distance).toBeCloseTo(0.00025, 6);
  }
});

it('meets its own curve where it crosses just ahead of the end, away from the end\'s own parameter', () => {
  const hit = reachToMeet(pathFromD('M-1000 3 C334.35 -1 -1 0 0 0'), [], { sub: 0, end: 'last' }, { mode: 'tangent' });
  expect(hit?.distance).toBeCloseTo(0.00625, 4);
});

describe('reachToMeet from an end lying along a stroke', () => {
  const end = { sub: 0, end: 'last' } as const;
  const reach = (boundaries: PolygonPath[], maxDistance?: number) =>
    reachToMeet(pathFromD('M-10 0 L0 0'), boundaries, end, { mode: 'tangent', maxDistance });

  it('meets nothing along a stroke it already touches, up to its far edge or the search\'s', () => {
    expect(reach([pathFromD('M0 0 L20 0')])).toBeNull();
    expect(reach([pathFromD('M0 0 L20 0')], 10)).toBeNull();
    expect(reach([pathFromD('M-20 0 L20 0')])).toBeNull();
    expect(reach([pathFromD('M-20 0 L5 0 L20 0')])).toBeNull();
  });

  it('meets the next stroke beyond the one it runs along', () => {
    const wall = pathFromD('M30 -5 V5');
    expect(reach([pathFromD('M-20 0 L20 0'), wall])?.distance).toBeCloseTo(30, 9);
    expect(reach([pathFromD('M-20 0 L5 0 L20 0'), wall])?.distance).toBeCloseTo(30, 9);
  });

  it('stops at the near edge of a stroke that starts ahead of the end', () => {
    expect(reach([pathFromD('M5 0 L20 0')])?.distance).toBeCloseTo(5, 9);
  });
});
