import { describe, expect, it } from 'vitest';
import { createSimulation } from './createSimulation';
import { DEFAULT_ALPHA_MIN, type SimulationForce, type SimulationNode } from './types';

interface TestNode extends SimulationNode {
  id: string;
}

const node = (id: string, x = 0, y = 0): TestNode => ({ id, x, y });

/** A force that does nothing, for the cases that only watch alpha. */
const inert: SimulationForce<TestNode> = () => {};

describe('createSimulation', () => {
  it('moves nothing until ticked', () => {
    const a = node('a');
    const sim = createSimulation<TestNode>({
      nodes: [a],
      forces: [(alpha) => { a.vx! += alpha; }],
    });
    expect(a.x).toBe(0);
    sim.tick();
    expect(a.x).toBeGreaterThan(0);
  });

  it('primes index and velocity before the first force runs', () => {
    let seen: (number | undefined)[] = [];
    const force: SimulationForce<TestNode> = (alpha) => {
      seen = sim.nodes.map((n) => n.index);
      for (const n of sim.nodes) n.vy! += alpha;
    };
    const sim = createSimulation<TestNode>({ nodes: [node('a'), node('b')], forces: [force] });
    sim.tick();
    expect(seen).toEqual([0, 1]);
    expect(sim.nodes.every((n) => Number.isFinite(n.y))).toBe(true);
  });

  it('primes a NaN position or velocity the way it primes a missing one', () => {
    let seen: number[] = [];
    const a: TestNode = { id: 'a', x: NaN, y: 5, vx: 0, vy: NaN };
    const sim = createSimulation<TestNode>({
      nodes: [a],
      forces: [() => { seen = [a.x, a.y, a.vx!, a.vy!]; }],
    });
    sim.tick();
    expect(seen).toEqual([10 * Math.sqrt(0.5), 5, 0, 0]);
  });

  it('places nodes given no position on d3-force\'s spiral, apart from each other', () => {
    const nodes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as TestNode[];
    createSimulation<TestNode>({ nodes });
    const expected = [[7.0710678118654755, 0], [-9.03088751750192, 8.273032735715967], [1.3823220809823638, -15.750847141167634]];
    nodes.forEach((n, i) => {
      expect(n.x).toBeCloseTo(expected[i]![0]!, 12);
      expect(n.y).toBeCloseTo(expected[i]![1]!, 12);
    });
  });

  it('stands a pinned node at its pin before the first force reads it', () => {
    const a: TestNode = { id: 'a', x: 0, y: 0, fx: 200, fy: 100 };
    let seen: number[] = [];
    createSimulation<TestNode>({ nodes: [a], forces: [() => { seen = [a.x, a.y]; }] }).tick();
    expect(seen).toEqual([200, 100]);
  });

  it('initializes a force pushed into the array it was created with, when that array is handed back', () => {
    const forces: SimulationForce<TestNode>[] = [inert];
    const sim = createSimulation<TestNode>({ nodes: [node('a')], forces });
    let initialized = 0;
    const added: SimulationForce<TestNode> = Object.assign(() => {}, { initialize: () => { initialized++; } });
    forces.push(added);
    sim.setForces(forces);
    expect(initialized).toBe(1);
  });

  it('keeps the previous forces when a replacement fails to initialize, and initializes it on a retry', () => {
    let oldRan = 0;
    let newRan = 0;
    let fail = true;
    const old: SimulationForce<TestNode> = () => { oldRan++; };
    const ok: SimulationForce<TestNode> = Object.assign(() => { newRan++; }, { initialize: () => {} });
    let initialized = 0;
    const bad: SimulationForce<TestNode> = Object.assign(() => {}, {
      initialize: () => {
        if (fail) throw new Error('no');
        initialized++;
      },
    });
    const sim = createSimulation<TestNode>({ nodes: [node('a')], forces: [old] });
    expect(() => sim.setForces([ok, bad])).toThrow('no');
    sim.tick();
    expect([oldRan, newRan]).toEqual([1, 0]);
    fail = false;
    sim.setForces([ok, bad]);
    expect(initialized).toBe(1);
  });

  it('settles under an alphaTarget below alphaMin, where alpha can never climb back over it', () => {
    const sim = createSimulation<TestNode>({ nodes: [node('a')], forces: [inert], alphaTarget: DEFAULT_ALPHA_MIN / 2 });
    sim.tick(1000);
    expect(sim.alpha()).toBeLessThan(DEFAULT_ALPHA_MIN);
    expect(sim.isSettled()).toBe(true);
    sim.alphaTarget(0.3);
    expect(sim.isSettled()).toBe(false);
  });

  it('runs a whole relaxation synchronously and settles', () => {
    const sim = createSimulation<TestNode>({ nodes: [node('a')], forces: [inert] });
    expect(sim.isSettled()).toBe(false);
    sim.tick(400);
    expect(sim.alpha()).toBeLessThan(DEFAULT_ALPHA_MIN);
    expect(sim.isSettled()).toBe(true);
  });

  it('hands each force the injected random source', () => {
    const sources: (() => number)[] = [];
    const force: SimulationForce<TestNode> = () => {};
    force.initialize = (_nodes, random) => { sources.push(random!); };
    const random = (): number => 0.5;
    createSimulation<TestNode>({ nodes: [node('a')], forces: [force], random });
    expect(sources).toEqual([random]);
  });

  it('holds a pinned node still while its neighbors move', () => {
    const a = node('a');
    const b = node('b');
    a.fx = 10;
    a.fy = 20;
    const push: SimulationForce<TestNode> = (alpha) => {
      for (const n of [a, b]) { n.vx! += alpha; n.vy! += alpha; }
    };
    const sim = createSimulation<TestNode>({ nodes: [a, b], forces: [push] });
    sim.tick(10);
    expect(a.x).toBe(10);
    expect(a.y).toBe(20);
    expect(b.x).toBeGreaterThan(0);
  });

  it('refuses a rate, threshold or tick count that is not a finite number', () => {
    expect(() => createSimulation<TestNode>({ nodes: [], alphaDecay: Number.NaN })).toThrow(RangeError);
    const sim = createSimulation<TestNode>({ nodes: [node('a')], forces: [inert] });
    expect(() => sim.alpha(Number.NaN)).toThrow(/alpha is a finite number, not NaN/);
    expect(() => sim.velocityDecay(Infinity)).toThrow(RangeError);
    expect(() => sim.tick(Infinity)).toThrow(RangeError);
    expect(sim.alpha()).toBe(1);
  });

  it('holds a node pinned to a non-finite fx or fy where it stands', () => {
    const a: TestNode = { id: 'a', x: 3, y: 4, vx: 1, vy: 1, fx: Number.NaN, fy: Infinity };
    const sim = createSimulation({ nodes: [a] });
    sim.tick();
    expect(a).toMatchObject({ x: 3, y: 4, vx: 0, vy: 0 });
  });
});

describe('createSimulation in three dimensions', () => {
  it('moves z only when asked for three dimensions, placing an unset z where d3-force-3d does', () => {
    const flat: TestNode = { id: 'a', x: 0, y: 0, vz: 5 };
    createSimulation<TestNode>({ nodes: [flat] }).tick();
    expect(flat.z).toBeUndefined();

    const solid: TestNode = { id: 'b', x: 0, y: 0 };
    const sim = createSimulation<TestNode>({ nodes: [solid], dimensions: 3, forces: [(alpha) => { solid.vz! += alpha; }] });
    expect(sim.dimensions).toBe(3);
    expect(solid.z).toBe(0);
    sim.tick();
    expect(solid.z).toBeGreaterThan(0);
    expect(solid.x).toBe(0);
  });

  it('holds a node pinned on z there', () => {
    const a: TestNode = { id: 'a', x: 0, y: 0, z: 3, fz: 7 };
    createSimulation<TestNode>({ nodes: [a], dimensions: 3, forces: [() => { a.vz! += 1; a.vx! += 1; }] }).tick();
    expect(a.z).toBe(7);
    expect(a.vz).toBe(0);
    expect(a.x).toBeGreaterThan(0);
  });

  it('hands its dimensions to each force, as d3-force-3d does', () => {
    let seen: number | undefined;
    const force: SimulationForce<TestNode> = Object.assign(() => {}, {
      initialize: (_nodes: TestNode[], _random?: () => number, dimensions?: number) => { seen = dimensions; },
    });
    createSimulation<TestNode>({ nodes: [node('a')], forces: [force], dimensions: 3 });
    expect(seen).toBe(3);
  });

  it('refuses dimensions other than 1, 2 or 3', () => {
    expect(() => createSimulation<TestNode>({ nodes: [], dimensions: 4 as never })).toThrow(RangeError);
  });
});
