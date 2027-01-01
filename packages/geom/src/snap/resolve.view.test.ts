/** `resolveSnap` where a view does not draw every direction alike, and on bounded faces in 3D: what
 *  `docs/snapping.md` means by reach on screen. */
import { describe, expect, it } from 'vitest';
import { resolveSnap, type Flat, type SnapCandidate, type SnapProblem, type Vec } from '../nd';

let nextOrder = 0;
function cand(locus: Flat, extra: Partial<SnapCandidate<string>> = {}): SnapCandidate<string> {
  return { probe: 'o', locus, source: 'test', order: nextOrder++, tier: 'target', reachPx: 12, ...extra };
}
const ground: Flat = { at: [0, 0, 0], dirs: [[1, 0, 0], [0, 1, 0]] };
const problem3 = (candidates: SnapCandidate<string>[], p: Partial<SnapProblem<string>> = {}): SnapProblem<string> => ({
  probes: [{ id: 'o', at: [0, 0, 0], role: 'origin' }], input: ground, delta0: [0, 0, 0], candidates, toScreen: (w) => w, ...p,
});
function expectVecClose(a: Vec, b: Vec, digits = 9) {
  expect(a.length).toBe(b.length);
  for (let i = 0; i < a.length; i++) expect(a[i]).toBeCloseTo(b[i]!, digits);
}

/** A camera at `eye` looking along +y and down by `pitch`, `focal` px to the unit at depth 1. */
const camera = (eye: Vec, pitch: number, focal: number) => (w: Vec): Vec => {
  const [x, y, z] = w.map((v, i) => v - eye[i]!) as [number, number, number];
  const depth = y * Math.cos(pitch) - z * Math.sin(pitch);
  const up = y * Math.sin(pitch) + z * Math.cos(pitch);
  return depth > 0 ? [(focal * x) / depth, (-focal * up) / depth] : [NaN, NaN];
};

describe('the input held to a view that scales its axes far apart', () => {
  it('keeps a direction the view draws nearly along another', () => {
    const r = resolveSnap({
      probes: [{ id: 'o', at: [0, 0], role: 'origin' }], input: { at: [0, 0], dirs: [[1, 0], [1, 0.001]] },
      delta0: [0, 10], candidates: [], toScreen: ([x, y]) => [2000 * x!, y!],
    } as SnapProblem<string>);
    expectVecClose(r.delta, [0, 10]);
  });
});

describe('a guide in the ground plane of a 3D view', () => {
  const diagonal: Flat = { at: [10, 0, 0], dirs: [[-1, 1, 0]] };

  it('is met at its nearest point on screen under a parallel projection', () => {
    const guide = cand(diagonal);
    const r = resolveSnap(problem3([guide], { toScreen: ([x, y]) => [4 * x!, y!] }));
    expectVecClose(r.delta, [10 / 17, 160 / 17, 0]);
    expect(r.members).toEqual([guide]);
  });

  it('is met at its nearest point on screen under a perspective camera, for whichever probe it is offered', () => {
    const toScreen = camera([0, -10, 2], 0.15, 500);
    const away = (from: Vec, delta: Vec): number => {
      const a = toScreen(from), b = toScreen(from.map((v, i) => v + delta[i]!));
      return Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
    };
    // The first probe is much nearer the camera, so its linear part is not the second's.
    const probes = [{ id: 'near', at: [0, -5, 0], role: 'origin' as const }, { id: 'o', at: [3, 20, 0], role: 'box' as const }];
    const line: Flat = { at: [3, 28, 0], dirs: [[-1, 4, 0]] };
    const on = (t: number): Vec => [-t, 8 + 4 * t, 0];
    let least = Infinity;
    for (let t = -6; t < 2; t += 1e-4) least = Math.min(least, away([3, 20, 0], on(t)));
    const inWorld = on(-32 / 17);
    expect(away([3, 20, 0], inWorld)).toBeGreaterThan(least * 1.05);

    const guide = cand(line, { reachPx: least * 1.01 });
    const r = resolveSnap(problem3([guide], { probes, toScreen }));
    expect(r.members).toEqual([guide]);
    expect(away([3, 20, 0], r.delta)).toBeCloseTo(least, 5);
  });

  it('measures the constrained input at its anchor regardless of probe order', () => {
    const probes = [{ id: 'corner', at: [-1, 1, 0], role: 'box' as const }, { id: 'o', at: [0, 0, 0], role: 'origin' as const }];
    for (const order of [probes, [...probes].reverse()]) {
      const result = resolveSnap(problem3([], {
        probes: order, inputAt: [0, 0, 0], input: { at: [0, 0, 0], dirs: [[1, 0, 0]] }, delta0: [2, 3, 0],
        toScreen: ([x, y]) => [x! / (10 + y!), y! / (10 + y!)],
      }));
      expectVecClose(result.delta, [20 / 13, 0, 0], 6);
    }
  });

  it('takes the point nearest in the world among those a plane seen edge on draws as one', () => {
    const guide = cand({ at: [3, 0, 0], dirs: [[0, 1, 0]] });
    const r = resolveSnap(problem3([guide], { delta0: [1, 7, 0], toScreen: ([x, , z]) => [x!, z!] }));
    expectVecClose(r.delta, [3, 7, 0]);
  });
});

describe('a bounded face across the plane a 3D gesture moves in', () => {
  // The face x = 0 runs from y = 5 to 10 and z = 0 to 10; the gesture stays in z = y.
  const slant: Flat = { at: [0, 0, 0], dirs: [[1, 0, 0], [0, 1, 1]] };
  const face = (extra = {}) => cand({ at: [0, 0, 0], dirs: [[0, 1, 0], [0, 0, 1]] }, { span: [[5, 10], [0, 10]], reachPx: 10, ...extra });

  it('is met with a guide that crosses it, though not alone while the move would leave its bounds', () => {
    const alone = face();
    const r = resolveSnap(problem3([alone], { input: slant, delta0: [1, 0, 0] }));
    expectVecClose(r.delta, [1, 0, 0]);
    expect(r.members).toEqual([]);

    const both = [face(), cand({ at: [0, 5, 0], dirs: [[1, 0, 0], [0, 0, 1]] }, { reachPx: 10 })];
    for (const candidates of [both, [...both].reverse()]) {
      const met = resolveSnap(problem3(candidates, { input: slant }));
      expectVecClose(met.delta, [0, 5, 5]);
      expect(new Set(met.members)).toEqual(new Set(both));
    }
  });

  it('is out when its bounded part misses the plane', () => {
    const short = face({ span: [[5, 10], [0, 4]], reachPx: Infinity });
    expect(resolveSnap(problem3([short], { input: slant })).members).toEqual([]);
  });
});

describe('a fallback that would carry a target\'s probe behind the camera', () => {
  it('is left out, and the target met alone', () => {
    const toScreen = ([x, y, z]: Vec): Vec => (z! > 0 ? [(100 * x!) / z!, (100 * y!) / z!] : [NaN, NaN]);
    const probes = [{ id: 'a', at: [2, 0, 2], role: 'origin' as const }, { id: 'b', at: [0, 0, 10], role: 'box' as const }];
    const target = cand({ at: [3, 0, 0], dirs: [[0, 1, 0], [0, 0, 1]] }, { probe: 'a' });
    const grid = cand({ at: [0, 0, 7], dirs: [[1, 0, 0], [0, 1, 0]] }, { probe: 'b', tier: 'fallback', reachPx: Infinity });
    const input: Flat = { at: [0, 0, 0], dirs: [[1, 0, 0], [0, 0, 1]] };
    const r = resolveSnap(problem3([target, grid], { probes, input, toScreen }));
    expect(r.members).toEqual([target]);
    expect(r.satisfied).toEqual([target]);
    expectVecClose(r.delta, [1, 0, 1], 5);
  });
});

describe('a guide that runs behind the camera', () => {
  it('is met at the point of its visible part nearest on screen', () => {
    // Looking along +y, with nothing drawn nearer than 0.1.
    const toScreen = ([x, y, z]: Vec): Vec => (y! >= 0.1 ? [(100 * x!) / y!, (100 * z!) / y!] : [NaN, NaN]);
    const line = cand({ at: [1, -3, -1], dirs: [[-0.5, 1, 0]] }, { reachPx: 179 });
    const r = resolveSnap(problem3([line], { probes: [{ id: 'o', at: [1, 1, -1], role: 'origin' }], toScreen }));
    expect(r.members).toEqual([line]);
    expectVecClose(r.delta, [-4, 4, 0], 4);
  });
});

describe('two guides whose nearest shared move takes one probe out of reach', () => {
  it('are met together where another shared move keeps both in', () => {
    const toScreen = ([x, y, z]: Vec): Vec => (z! > 0 ? [(100 * x!) / z!, (100 * y!) / z!] : [NaN, NaN]);
    const probes = [{ id: 'a', at: [0, 0, 1], role: 'box' as const }, { id: 'b', at: [6, 0, 2], role: 'box' as const }];
    const deep = cand({ at: [0, 0, 2], dirs: [[1, 0, 0], [0, 1, 0]] }, { probe: 'a', reachPx: 65 });
    const level = cand({ at: [0, 0, 0], dirs: [[1, 0, 0], [0, 0, 1]] }, { probe: 'b', reachPx: 65 });
    const input: Flat = { at: [0, 0, 0], dirs: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] };
    const r = resolveSnap(problem3([deep, level], { probes, input, toScreen }));
    expect(new Set(r.members)).toEqual(new Set([deep, level]));
    expect(new Set(r.satisfied)).toEqual(new Set([deep, level]));
    expectVecClose(r.delta, [1.2, 0, 1], 2);
  });
});

const full3 = { at: [0, 0, 0], dirs: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] };
const perspective = (focal: number) => ([x, y, z]: Vec): Vec =>
  z >= 0.1 ? [focal * x / z, focal * y / z] : [NaN, NaN];

it('finds the part of a perspective guide that comes into reach toward the horizon', () => {
  for (const depth of [1e3, 1e5, 1e7, 1e9]) {
    const guide = cand({ at: [8 * depth / 500, 0, 1], dirs: [[0, 0, 1]] }, { reachPx: 8 });
    const result = resolveSnap(problem3([guide], {
      input: full3, probes: [{ id: 'o', at: [0, 0, 1], role: 'origin' }], toScreen: perspective(500),
    }));
    expect(result.members).toEqual(depth < 1e8 ? [guide] : []);
  }
});

it('finds a visible part of a guide when both initial solves are clipped', () => {
  const guide = cand({ at: [1, 0, 0], dirs: [[1, 0, 1]] }, { reachPx: 8 });
  const result = resolveSnap(problem3([guide], {
    input: full3, probes: [{ id: 'o', at: [0, 0, 1], role: 'origin' }], toScreen: perspective(5),
  }));
  expect(result.members).toEqual([guide]);
});

it('combines a visible target with an invisible required probe', () => {
  const required = cand({ at: [0, -2, 0], dirs: [[1, 0, 0], [0, 0, 1]] }, { required: true });
  const target = cand({ at: [20, 0, 0], dirs: [[1, 0, 0], [0, 1, 0]] }, { probe: 'p', reachPx: 8 });
  for (const candidates of [[required, target], [target, required]]) {
    const result = resolveSnap(problem3(candidates, {
      input: full3, probes: [{ id: 'o', at: [0, -3, 0], role: 'origin' }, { id: 'p', at: [20, 0, 0], role: 'origin' }],
      toScreen: ([x, y, z]) => y > -1 ? [x / (1 + y), z / (1 + y)] : [NaN, NaN],
    }));
    expectVecClose(result.delta, [20, 1, 0], 5);
    expect(result.members).toHaveLength(2);
    expect(result.satisfied).toEqual(candidates);
  }
});

it.each([{ y: 0, a: 0, b: 101 }, { y: 1, a: 50, b: 100 }, { y: 1, a: 0, b: 100 }])(
  'respects perspective reach limits including zero ($a px, y = $y)', ({ y, a, b }) => {
    const depth = cand({ at: [0, 0, 2], dirs: [[1, 0, 0], [0, 1, 0]] }, { reachPx: a });
    const level = cand({ at: [6, 2 * y + y, 2], dirs: [[1, 0, 0], [0, 0, 1]] }, { probe: 'p', reachPx: b });
    const result = resolveSnap(problem3([depth, level], {
      input: full3, probes: [{ id: 'o', at: [0, 0, 1], role: 'origin' }, { id: 'p', at: [6, 2 * y, 2], role: 'origin' }], toScreen: perspective(100),
    }));
    expect(result.members).toHaveLength(y === 1 && a === 0 ? 1 : 2);
  },
);
