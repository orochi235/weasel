import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import { createTarget } from '../target';
import { sampleTrack } from '../timeline/sampleTrack';
import { skeletonAxes } from './skeletonAxes';
import { resolveSkeleton } from './resolveSkeleton';
import { solveIk, type SolveIkOptions } from './solveIk';
import { IDENTITY_JOINT, type SkeletonPose, type Skeleton } from './types';

const j = (name: string, parent: string | null, x = 0, y = 0, rotation = 0) => ({
  name, parent, bind: { ...IDENTITY_JOINT, x, y, rotation },
});

/** shoulder at the origin, a 10-unit upper arm and a 10-unit forearm, straight along +x. */
const ARM: Skeleton = {
  joints: [j('shoulder', null), j('elbow', 'shoulder', 10, 0), j('wrist', 'elbow', 10, 0)],
};
const TIP = { x: 10, y: 0 };

/** Where the tip of `last` lands under `pose`. */
function tipOf(skel: Skeleton, pose: SkeletonPose, last: string, tip = TIP): [number, number] {
  return mat3.transformPoint(resolveSkeleton(skel, pose).get(last)!, tip.x, tip.y);
}
const dist = (a: readonly [number, number], b: { x: number; y: number }) =>
  Math.hypot(a[0] - b.x, a[1] - b.y);

const LONG: Skeleton = {
  joints: [
    j('a', null), j('b', 'a', 10, 0), j('c', 'b', 10, 0), j('d', 'c', 10, 0),
  ],
};
const LONG_CHAIN: Pick<SolveIkOptions, 'joints' | 'tip'> = { joints: ['a', 'b', 'c', 'd'], tip: TIP };

describe('solveIk', () => {
  it('reaches a target a two-joint chain can reach', () => {
    const target = { x: 12, y: 8 };
    const out = solveIk(ARM, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target });
    expect(out.reached).toBe(true);
    expect(dist(tipOf(ARM, out.pose, 'elbow'), target)).toBeLessThan(0.01);
  });

  it('reaches a target through the skeleton\'s frame, mirrored or skewed', () => {
    for (const frame of [[-1, 0, 0, 1, 50, 20], [2, 0.3, 0.4, 1, 50, 20]] as const) {
      const framed: Skeleton = { ...ARM, frame: mat3.fromAffine([...frame]) };
      const [x, y] = tipOf(framed, { shoulder: { rotation: 0.4 }, elbow: { rotation: 0.9 } }, 'elbow');
      const { pose, reached } = solveIk(framed, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target: { x, y }, iterations: 100 });
      expect(reached).toBe(true);
      expect(dist(tipOf(framed, pose, 'elbow'), { x, y })).toBeLessThan(0.02);
    }
  });

  it('converges a longer chain within the iteration cap', () => {
    const target = { x: 5, y: 25 };
    const out = solveIk(LONG, {}, { ...LONG_CHAIN, target });
    expect(out.reached).toBe(true);
    expect(out.iterations).toBeGreaterThan(0);
    expect(dist(tipOf(LONG, out.pose, 'd'), target)).toBeLessThan(0.01);
  });

  it('reports the distance it stopped at when the iteration cap runs out first', () => {
    const target = { x: 5, y: 25 };
    const out = solveIk(LONG, {}, { ...LONG_CHAIN, target, iterations: 1, tolerance: 1e-9 });
    expect(out.iterations).toBe(1);
    expect(out.reached).toBe(false);
    expect(out.distance).toBeCloseTo(dist(tipOf(LONG, out.pose, 'd'), target), 3);
  });

  it('points the chain straight at a target out of reach', () => {
    const target = { x: 0, y: 100 };
    for (const joints of [['shoulder', 'elbow'], ['a', 'b', 'c', 'd']]) {
      const skel = joints.length === 2 ? ARM : LONG;
      const out = solveIk(skel, {}, { joints, tip: TIP, target });
      expect(out.reached).toBe(false);
      const worlds = resolveSkeleton(skel, out.pose);
      for (const name of joints) {
        const [x, y] = mat3.transformPoint(worlds.get(name)!, 0, 0);
        expect(x).toBeCloseTo(0, 3);
        expect(y).toBeGreaterThanOrEqual(-1e-3);
      }
      const [tx, ty] = tipOf(skel, out.pose, joints[joints.length - 1]);
      expect(tx).toBeCloseTo(0, 3);
      expect(ty).toBeCloseTo(joints.length * 10, 3);
      expect(out.distance).toBeCloseTo(100 - joints.length * 10, 3);
    }
  });

  it('bends a two-joint chain toward the pole', () => {
    const target = { x: 14, y: 0 };
    const up = solveIk(ARM, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target, pole: { x: 7, y: 10 } });
    const down = solveIk(ARM, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target, pole: { x: 7, y: -10 } });
    const elbowY = (p: SkeletonPose) => mat3.transformPoint(resolveSkeleton(ARM, p).get('elbow')!, 0, 0)[1];
    expect(elbowY(up.pose)).toBeGreaterThan(1);
    expect(elbowY(down.pose)).toBeLessThan(-1);
    expect(dist(tipOf(ARM, up.pose, 'elbow'), target)).toBeLessThan(0.01);
    expect(dist(tipOf(ARM, down.pose, 'elbow'), target)).toBeLessThan(0.01);
  });

  it('keeps the bend the input pose already has when no pole is given', () => {
    const target = { x: 14, y: 0 };
    const bentDown: SkeletonPose = { shoulder: { rotation: -0.3 }, elbow: { rotation: 0.6 } };
    const out = solveIk(ARM, bentDown, { joints: ['shoulder', 'elbow'], tip: TIP, target });
    expect(mat3.transformPoint(resolveSkeleton(ARM, out.pose).get('elbow')!, 0, 0)[1]).toBeLessThan(-1);
  });

  it('keeps the input bend when the target jumps to the far side of the elbow', () => {
    const target = { x: 0, y: -12 };
    const bentLeft: SkeletonPose = { elbow: { rotation: Math.PI / 2 } };
    const out = solveIk(ARM, bentLeft, { joints: ['shoulder', 'elbow'], tip: TIP, target });
    expect(out.reached).toBe(true);
    expect(out.pose.elbow.rotation!).toBeGreaterThan(0);
  });

  it('holds every joint inside its limits', () => {
    const limits = { shoulder: { min: -0.2, max: 0.2 }, elbow: { min: 0, max: 0.5 } };
    const out = solveIk(ARM, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target: { x: 0, y: 15 }, limits });
    expect(out.reached).toBe(false);
    expect(out.pose.shoulder.rotation!).toBeGreaterThanOrEqual(-0.2 - 1e-9);
    expect(out.pose.shoulder.rotation!).toBeLessThanOrEqual(0.2 + 1e-9);
    expect(out.pose.elbow.rotation!).toBeGreaterThanOrEqual(-1e-9);
    expect(out.pose.elbow.rotation!).toBeLessThanOrEqual(0.5 + 1e-9);
  });

  it('takes the other bend when the pole side breaks a limit', () => {
    const target = { x: 14, y: 0 };
    // The elbow may only bend clockwise (+), which puts it below the line.
    const out = solveIk(ARM, {}, {
      joints: ['shoulder', 'elbow'], tip: TIP, target,
      pole: { x: 7, y: -10 }, limits: { elbow: { min: -Math.PI, max: 0 } },
    });
    expect(out.reached).toBe(true);
    expect(out.pose.elbow.rotation!).toBeLessThanOrEqual(1e-9);
    expect(dist(tipOf(ARM, out.pose, 'elbow'), target)).toBeLessThan(0.01);
  });

  it('holds limits on a longer chain', () => {
    const limits = { a: { min: 0, max: 0.3 }, b: { min: 0, max: 0.3 }, c: { min: 0, max: 0.3 }, d: { min: 0, max: 0.3 } };
    const out = solveIk(LONG, {}, { ...LONG_CHAIN, target: { x: -20, y: 5 }, limits });
    for (const name of ['a', 'b', 'c', 'd']) {
      expect(out.pose[name].rotation!).toBeGreaterThanOrEqual(-1e-9);
      expect(out.pose[name].rotation!).toBeLessThanOrEqual(0.3 + 1e-9);
    }
  });

  it('solves against a rotated bind, a translated pose and a mirrored parent', () => {
    const skel: Skeleton = {
      joints: [
        { name: 'root', parent: null, bind: { ...IDENTITY_JOINT, x: 50, y: 20, scaleX: -1 } },
        j('shoulder', 'root', 3, 4, 0.7),
        j('elbow', 'shoulder', 10, 0, -0.4),
      ],
    };
    const pose: SkeletonPose = { root: { x: 5 }, shoulder: { rotation: 0.2 } };
    const target = { x: 40, y: 32 };
    const out = solveIk(skel, pose, { joints: ['shoulder', 'elbow'], tip: TIP, target });
    expect(out.reached).toBe(true);
    expect(dist(tipOf(skel, out.pose, 'elbow'), target)).toBeLessThan(0.01);
  });

  it('leaves joints outside the chain, and non-rotation fields, as the input had them', () => {
    const skel: Skeleton = { joints: [...ARM.joints, j('hand', 'wrist', 3, 0)] };
    const pose: SkeletonPose = { hand: { rotation: 0.4 }, elbow: { x: 1, rotation: 0.1 } };
    const out = solveIk(skel, pose, { joints: ['shoulder', 'elbow'], tip: TIP, target: { x: 5, y: 12 } });
    expect(out.pose.hand).toEqual({ rotation: 0.4 });
    expect(out.pose.elbow.x).toBe(1);
    expect(pose.elbow).toEqual({ x: 1, rotation: 0.1 });
  });

  it('returns a pose that blends with the one it started from', () => {
    const start: SkeletonPose = { shoulder: { rotation: 0.3 }, elbow: { rotation: 0.2 } };
    const target = { x: 4, y: 15 };
    const solved = solveIk(ARM, start, { joints: ['shoulder', 'elbow'], tip: TIP, target }).pose;

    const on = createTarget<SkeletonPose>({ get: () => start, set: () => {}, axes: skeletonAxes(ARM) });
    const blend = (u: number): SkeletonPose =>
      sampleTrack({ kind: 'sampled', keys: [{ t: 0, value: start }, { t: 1, value: solved }], target: on }, u)!;

    expect(dist(tipOf(ARM, blend(1), 'elbow'), target)).toBeLessThan(0.01);
    const startTip = tipOf(ARM, start, 'elbow');
    const half = tipOf(ARM, blend(0.5), 'elbow');
    expect(dist(half, target)).toBeLessThan(dist(startTip, target));
    expect(blend(0.5).elbow.rotation).toBeCloseTo(
      (start.elbow.rotation! + solved.elbow.rotation!) / 2, 9,
    );
  });

  it('turns a chain a limit bent toward a target out of reach, past pointing it straight', () => {
    const limits = { elbow: { min: Math.PI / 2, max: Math.PI / 2 } };
    const target = { x: 25, y: 0 };
    const out = solveIk(ARM, { elbow: { rotation: Math.PI / 2 } }, { joints: ['shoulder', 'elbow'], tip: TIP, target, limits });
    expect(out.reached).toBe(false);
    expect(out.distance).toBeCloseTo(25 - 10 * Math.SQRT2, 3);
    expect(dist(tipOf(ARM, out.pose, 'elbow'), target)).toBeCloseTo(out.distance, 6);
  });

  it('folds a straight chain to reach a target on its own line', () => {
    const chain = { joints: ['a', 'b', 'c'], tip: TIP };
    for (const target of [{ x: 20, y: 0 }, { x: 25, y: 0 }, { x: 5, y: 0 }]) {
      const out = solveIk(LONG, {}, { ...chain, target });
      expect(out.reached).toBe(true);
      expect(dist(tipOf(LONG, out.pose, 'c'), target)).toBeLessThan(0.01);
    }
  });

  it('reaches a target under a parent scaled unevenly, whose links are longer one way than the other', () => {
    const skel: Skeleton = {
      joints: [
        { name: 'p', parent: null, bind: { ...IDENTITY_JOINT, scaleX: 2 } },
        j('a', 'p', 0, 0, Math.PI / 2),
        j('b', 'a', 1, 0),
      ],
    };
    const tip = { x: 1, y: 0 };
    const target = { x: 3, y: 0 };
    const out = solveIk(skel, {}, { joints: ['a', 'b'], tip, target });
    expect(out.reached).toBe(true);
    expect(dist(tipOf(skel, out.pose, 'b', tip), target)).toBeLessThan(0.01);
  });

  it('throws on a tolerance or iteration count that is NaN or negative', () => {
    const base = { joints: ['shoulder', 'elbow'], tip: TIP, target: { x: 12, y: 8 } };
    expect(() => solveIk(ARM, {}, { ...base, tolerance: NaN })).toThrow(RangeError);
    expect(() => solveIk(ARM, {}, { ...base, tolerance: -1 })).toThrow(RangeError);
    expect(() => solveIk(ARM, {}, { ...base, iterations: NaN })).toThrow(RangeError);
    expect(() => solveIk(ARM, {}, { ...base, iterations: Infinity })).toThrow(RangeError);
    expect(() => solveIk(LONG, {}, { ...LONG_CHAIN, target: { x: 5, y: 25 }, iterations: 0.5 })).toThrow(/whole/);
  });

  it('throws when a chain joint is not the parent of the next', () => {
    expect(() => solveIk(ARM, {}, { joints: ['shoulder', 'wrist'], tip: TIP, target: { x: 0, y: 0 } }))
      .toThrow(/parent/);
    expect(() => solveIk(ARM, {}, { joints: ['shoulder', 'nope'], tip: TIP, target: { x: 0, y: 0 } }))
      .toThrow(/nope/);
  });
});

it.each([
  { scaleX: 2, scaleY: 1, target: { x: 1.5, y: 0.5 }, distance: 0.145 },
  { scaleX: 1, scaleY: 0, target: { x: 0.5, y: 0 }, distance: 0.001 },
])('minimizes tip distance under scale ($scaleX, $scaleY)', ({ scaleX, scaleY, target, distance }) => {
  const skeleton = { joints: [j('parent', null), j('child', 'parent')] };
  const result = solveIk(skeleton, { parent: { scaleX, scaleY } }, {
    joints: ['child'], tip: { x: 1, y: 0 }, target,
  });
  expect(result.distance).toBeLessThan(distance);
});

it('straightens through coincident pivots without CCD sweeps', () => {
  const skeleton = { joints: [j('root', null), j('child', 'root')] };
  const result = solveIk(skeleton, {}, {
    joints: ['root', 'child'], tip: TIP, target: { x: 0, y: 20 },
    limits: { child: { min: 0, max: 0 } }, iterations: 0,
  });
  expect(result.distance).toBeCloseTo(10);
});

describe('the two-joint solution in the frame the chain hangs from', () => {
  const elbowAt = (skel: Skeleton, pose: SkeletonPose) => mat3.transformPoint(resolveSkeleton(skel, pose).get('elbow')!, 0, 0);
  /** Which side of the root-to-target line `p` is on, in skeleton space. */
  const sideOf = (skel: Skeleton, pose: SkeletonPose, target: { x: number; y: number }, p: readonly number[]) => {
    const [rx, ry] = mat3.transformPoint(resolveSkeleton(skel, pose).get('shoulder')!, 0, 0);
    return Math.sign((target.x - rx) * (p[1]! - ry) - (target.y - ry) * (p[0]! - rx));
  };
  const setups: [string, Skeleton][] = [
    ['a last joint scaled unevenly', { joints: [j('shoulder', null), { ...j('elbow', 'shoulder', 10, 0), bind: { ...IDENTITY_JOINT, x: 10, scaleX: 1.2 } }] }],
    ['an uneven frame', { joints: ARM.joints.slice(0, 2), frame: mat3.fromAffine([2, 0, 0, 1, 5, 3]) }],
    ['a sheared, mirrored frame', { joints: ARM.joints.slice(0, 2), frame: mat3.fromAffine([-1.5, 0.2, 0.6, 1, -4, 7]) }],
    ['an uneven first joint', { joints: [{ ...j('shoulder', null), bind: { ...IDENTITY_JOINT, scaleX: 1.5, scaleY: 0.8 } }, j('elbow', 'shoulder', 10, 0)] }],
  ];

  describe.each(setups)('under %s', (_name, skel) => {
    const chain = { joints: ['shoulder', 'elbow'], tip: TIP };
    const target = (() => {
      const [x, y] = tipOf(skel, { shoulder: { rotation: 0.4 }, elbow: { rotation: 0.9 } }, 'elbow');
      return { x, y };
    })();
    /** A point well off the root-to-target line, on side `s`. */
    const poleOn = (s: 1 | -1) => {
      const [rx, ry] = mat3.transformPoint(resolveSkeleton(skel, {}).get('shoulder')!, 0, 0);
      const dx = target.x - rx, dy = target.y - ry;
      return { x: rx + dx / 2 - s * dy, y: ry + dy / 2 + s * dx };
    };

    it.each([1, -1] as const)('bends toward a pole on side %i, by the triangle, with no CCD', (s) => {
      const out = solveIk(skel, {}, { ...chain, target, pole: poleOn(s) });
      expect(out.reached).toBe(true);
      expect(out.iterations).toBe(0);
      expect(out.distance).toBeLessThan(1e-6);
      expect(sideOf(skel, out.pose, target, elbowAt(skel, out.pose))).toBe(s);
    });

    it.each([1, -1] as const)('takes the other bend where the limit refuses the pole\'s, pole on side %i', (s) => {
      const free = solveIk(skel, {}, { ...chain, target, pole: poleOn(s) }).pose.elbow!.rotation!;
      // A limit holding the elbow to the other sign of turn.
      const limits = { elbow: free > 0 ? { min: -Math.PI, max: 0 } : { min: 0, max: Math.PI } };
      const out = solveIk(skel, {}, { ...chain, target, pole: poleOn(s), limits });
      expect(out.reached).toBe(true);
      expect(out.iterations).toBe(0);
      expect(sideOf(skel, out.pose, target, elbowAt(skel, out.pose))).toBe(-s);
    });

    it.each([0.6, -0.6])('keeps the input bend with no pole, the elbow turned %d', (bend) => {
      const out = solveIk(skel, { elbow: { rotation: bend } }, { ...chain, target });
      expect(out.reached).toBe(true);
      expect(out.iterations).toBe(0);
      expect(Math.sign(out.pose.elbow!.rotation!)).toBe(Math.sign(bend));
    });
  });

  it('straightens a chain whose last joint alone scales unevenly toward a target out of reach', () => {
    const skel = setups[0]![1];
    const out = solveIk(skel, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target: { x: 0, y: 100 } });
    expect(out.iterations).toBe(0);
    expect(out.reached).toBe(false);
    expect(out.distance).toBeCloseTo(100 - 22, 6);
  });

  it('leaves a chain under a singular parent to CCD', () => {
    const skel: Skeleton = { joints: ARM.joints.slice(0, 2), frame: mat3.fromAffine([1, 0, 0, 0, 0, 0]) };
    const out = solveIk(skel, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target: { x: 15, y: 0 } });
    expect(out.reached).toBe(true);
    expect(out.iterations).toBeGreaterThan(0);
  });
});

describe('restarting CCD from a stalled pose', () => {
  it('reaches a target on the root pivot of a straight chain whose links close a triangle', () => {
    const skel: Skeleton = { joints: [j('a', null), j('b', 'a', 2, 0), j('c', 'b', 1.5, 0)] };
    const out = solveIk(skel, {}, { joints: ['a', 'b', 'c'], tip: { x: 1, y: 0 }, target: { x: 0, y: 0 } });
    expect(out.reached).toBe(true);
  });

  it.each([
    ['one way', { min: 0, max: 1 }],
    ['the other way', { min: -1, max: 0 }],
  ])('folds a straight chain whose joints bend only %s to a target on its line', (_way, limit) => {
    const skel: Skeleton = { joints: [j('a', null), j('b', 'a', 1, 0), j('c', 'b', 1, 0)] };
    const out = solveIk(skel, {}, {
      joints: ['a', 'b', 'c'], tip: { x: 1, y: 0 }, target: { x: 2.5, y: 0 }, limits: { b: limit, c: limit },
    });
    expect(out.reached).toBe(true);
    for (const name of ['b', 'c']) {
      expect(out.pose[name]!.rotation!).toBeGreaterThanOrEqual(limit.min - 1e-9);
      expect(out.pose[name]!.rotation!).toBeLessThanOrEqual(limit.max + 1e-9);
    }
  });

  it('starts from the limit bounds to leave a pose no single turn improves', () => {
    const limits = { shoulder: { min: -1, max: 1 }, elbow: { min: 0, max: 0.5 } };
    const out = solveIk(ARM, {}, { joints: ['shoulder', 'elbow'], tip: TIP, target: { x: -100, y: 0 }, limits });
    expect(out.reached).toBe(false);
    expect(out.distance).toBeCloseTo(107.6921, 3);
  });

  it('keeps the first converged pose over one nearer only by rounding', () => {
    const target = { x: 12, y: 9 };
    const exact = solveIk(LONG, {}, { joints: ['a', 'b', 'c'], tip: TIP, target, tolerance: 0, iterations: 400 });
    const loose = solveIk(LONG, {}, { joints: ['a', 'b', 'c'], tip: TIP, target, tolerance: 1e-7, iterations: 400 });
    for (const name of ['a', 'b', 'c']) expect(exact.pose[name]!.rotation!).toBeCloseTo(loose.pose[name]!.rotation!, 5);
    expect(exact.distance).toBeLessThan(1e-7);
  });

  it('leaves a one-joint chain whose target is on its own pivot as it was posed', () => {
    const skeleton: Skeleton = { joints: [j('arm', null, 3, 4)] };
    for (const rotation of [-0.9, -0.31, 0, 0.42, 0.77]) {
      const out = solveIk(skeleton, { arm: { rotation } }, {
        joints: ['arm'], tip: { x: 5, y: 0 }, target: { x: 3, y: 4 }, limits: { arm: { min: -1, max: 1 } },
      });
      expect(out.pose.arm!.rotation).toBe(rotation);
    }
  });

  // The restarts come from the first stall only, so a basin two restarts away is missed: in this sample, trial 1,
  // whose two limited joints must both reach their lower bounds. The sample pins how often that happens.
  it('comes as near as a brute-force grid of angles on all but one of 60 random limited chains', () => {
    const missed: number[] = [];
    let seed = 1821;
    const random = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let trial = 0; trial < 60; trial++) {
      const n = trial % 2 === 0 ? 2 : 3;
      const links = Array.from({ length: n }, () => 0.5 + random() * 1.5);
      const names = ['a', 'b', 'c'].slice(0, n);
      const skel: Skeleton = {
        joints: names.map((name, i) => j(name, i === 0 ? null : names[i - 1]!, i === 0 ? 0 : links[i - 1]!, 0)),
      };
      const limits: Record<string, { min: number; max: number }> = {};
      for (const name of names) {
        if (random() < 0.25) continue;
        const min = -Math.PI + random() * Math.PI;
        limits[name] = { min, max: min + random() * (Math.PI - min) };
      }
      const reach = links.reduce((s, l) => s + l, 0);
      const angle = random() * 2 * Math.PI, radius = random() * 1.3 * reach;
      const target = { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
      const out = solveIk(skel, {}, { joints: names, tip: { x: links[n - 1]!, y: 0 }, target, limits, tolerance: 1e-9, iterations: 3000 });

      const steps = n === 2 ? 240 : 48;
      const range = names.map((name) => limits[name] ?? { min: -Math.PI, max: Math.PI });
      let best = Infinity;
      const walk = (i: number, sum: number, x: number, y: number) => {
        if (i === n) {
          best = Math.min(best, Math.hypot(x - target.x, y - target.y));
          return;
        }
        for (let k = 0; k <= steps; k++) {
          const turn = sum + range[i]!.min + ((range[i]!.max - range[i]!.min) * k) / steps;
          walk(i + 1, turn, x + links[i]! * Math.cos(turn), y + links[i]! * Math.sin(turn));
        }
      };
      walk(0, 0, 0, 0);
      if (out.distance > best + 1e-6) missed.push(trial);
    }
    expect(missed).toEqual([1]);
  });
});
