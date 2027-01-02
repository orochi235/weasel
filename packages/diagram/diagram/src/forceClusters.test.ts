import { describe, it, expect } from 'vitest';
import { insetOf } from './cluster';
import type { ForceBody } from './force';
import { separateClusters } from './forceClusters';
import type { GraphCluster } from './graph';

const body = (id: string, x: number, y = 0): ForceBody => ({ id, x, y, hw: 10, hh: 10, hd: 0, vx: 0, vy: 0 });

/** `p` in P, P and `s` in System, and an outsider `o`. Insets are 12, so P's
 *  box reaches 22 from `p` and System's a further 12 beyond that. */
function run(at: { p: number; s: number; o: number }) {
  const bodies = [body('p', at.p), body('s', at.s), body('o', at.o)];
  const clusters: GraphCluster[] = [
    { id: 'System', members: ['p', 's'], inset: insetOf(12) },
    { id: 'P', members: ['p'], inset: insetOf(12), parent: 'System' },
  ];
  separateClusters(clusters, bodies, new Map(bodies.map((b) => [b.id, b])), 0)(1);
  expect(bodies.map((b) => b.vy)).toEqual([0, 0, 0]);
  return Object.fromEntries(bodies.map((b) => [b.id, b.vx]));
}

describe('separateClusters with a cluster inside a cluster', () => {
  it('does not push a cluster away from the cluster that holds it', () => {
    expect(run({ p: 0, s: 100, o: 1000 })).toEqual({ p: 0, s: 0, o: 0 });
  });

  it('pushes the outer cluster\'s own node out of the inner box', () => {
    const v = run({ p: 0, s: 25, o: 1000 });
    expect(v.s).toBeGreaterThan(0);
    expect(v.p).toBeLessThan(0);
  });

  it('measures the outer box around the inner box, not around its nodes', () => {
    // `o` is 40 left of `p`: clear of p's box grown by one inset (reach 22,
    // o's edge at 30), inside it grown by both (reach 34).
    const v = run({ p: 0, s: 100, o: -40 });
    expect(v.o).toBeLessThan(0);
  });
});

describe('separateClusters with a minimum width', () => {
  const push = (at: number, clusters: GraphCluster[]) => {
    const bodies = [body('m', 0), body('o', at)];
    separateClusters(clusters, bodies, new Map(bodies.map((b) => [b.id, b])), 0)(1);
    return Math.hypot(bodies[1]!.vx!, bodies[1]!.vy!);
  };

  it('pushes an outsider out of the width a cluster is drawn at', () => {
    const g: GraphCluster = { id: 'G', members: ['m'], inset: insetOf(0) };
    expect(push(150, [g])).toBe(0);
    expect(push(150, [{ ...g, minWidth: 400 }])).toBeGreaterThan(0);
  });

  it("takes a nested cluster's drawn width into its parent's box", () => {
    // Outside G, whose box reaches 200, and inside P, which reaches 50 past it.
    const nest = (minWidth?: number): GraphCluster[] => [
      { id: 'P', members: ['m'], inset: insetOf(50) }, { id: 'G', members: ['m'], inset: insetOf(0), parent: 'P', ...(minWidth ? { minWidth } : {}) },
    ];
    expect(push(230, nest())).toBe(0);
    expect(push(230, nest(400))).toBeGreaterThan(0);
  });
});

describe('separateClusters on two sibling clusters', () => {
  it('gives each the pair push alone, not one per member as well', () => {
    const bodies = [body('a', 0), body('b', 15)];
    const clusters: GraphCluster[] = [{ id: 'A', members: ['a'], inset: insetOf(0) }, { id: 'B', members: ['b'], inset: insetOf(0) }];
    separateClusters(clusters, bodies, new Map(bodies.map((x) => [x.id, x])), 0)(1);
    expect(bodies.map((x) => [x.vx, x.vy])).toEqual([[-2.5, 0], [2.5, 0]]);
  });
});

describe('separateClusters in depth', () => {
  const deep = (id: string, z: number, hd: number): ForceBody => ({ ...body(id, 0), z, hd, vz: 0 });

  it("measures a cluster's depth overlap from its box, not its members' centers", () => {
    // A's box spans z -100..100, its centers only 0..50; b's box, 140..160, clears it by 40.
    const bodies = [deep('a1', 0, 100), deep('a2', 50, 0), deep('b', 150, 10)];
    const clusters: GraphCluster[] = [{ id: 'A', members: ['a1', 'a2'], inset: insetOf(0) }];
    separateClusters(clusters, bodies, new Map(bodies.map((x) => [x.id, x])), 24, true)(1);
    expect(bodies.map((x) => [x.vx, x.vy, x.vz])).toEqual([[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  });
});
