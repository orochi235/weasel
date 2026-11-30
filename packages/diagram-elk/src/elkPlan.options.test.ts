import { describe, expect, it } from 'vitest';
import { elkPlan, elkPlanner, elkRootOptions } from './elkPlan';
import { graphOf, INSET, node } from './elkGraph.fixture';

/** a feeding b, which sits inside cluster G. */
const clustered = () =>
  graphOf([node('a'), node('b', { cluster: 'G' })], [{ id: 'ab', from: 'a', to: 'b' }], [{ id: 'G', members: ['b'], inset: INSET }]);

describe('elkPlan options', () => {
  it('places nested nodes in world coordinates whatever elkOptions says of ELK coordinates', async () => {
    const plain = await elkPlan(clustered());
    const parent = await elkPlan(clustered(), { elkOptions: { 'elk.json.shapeCoords': 'PARENT', 'elk.json.edgeCoords': 'PARENT' } });
    expect(parent.moves.get('b')).toEqual(plain.moves.get('b'));
    expect(parent.routes.get('ab')).toEqual(plain.routes.get('ab'));
  });
});

describe('elkPlan forced options', () => {
  it('keeps ELK coordinates in the root frame under every id given for them', () => {
    const options = elkRootOptions({ elkOptions: { 'json.edgeCoords': 'PARENT', shapeCoords: 'PARENT', 'org.eclipse.elk.json.edgeCoords': 'PARENT' } });
    expect(Object.fromEntries(Object.entries(options).filter(([k]) => /Coords$/.test(k)))).toEqual({
      'elk.json.shapeCoords': 'ROOT',
      'elk.json.edgeCoords': 'ROOT',
    });
  });

  for (const key of ['edgeRouting', 'elk.edgeRouting']) {
    it(`rejects spline routing under ${key}, whose bend points are off the curve`, async () => {
      await expect(elkPlan(clustered(), { elkOptions: { [key]: 'splines' } })).rejects.toThrow(/SPLINES/);
    });
  }
});

describe('elkPlan option ids', () => {
  for (const key of ['direction', 'elk.direction', 'org.eclipse.elk.direction']) {
    it(`lays ranks out the way elkOptions' ${key} says`, async () => {
      const plan = await elkPlan(graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b' }]), { elkOptions: { [key]: 'RIGHT' } });
      const [a, b] = [plan.moves.get('a') ?? { x: 0, y: 0 }, plan.moves.get('b') ?? { x: 0, y: 0 }];
      expect(a.y).toBe(b.y);
      expect(b.x).toBeGreaterThan(a.x);
    });
  }
});

describe('elkPlanner', () => {
  it('keeps the run\'s option where its own is undefined', async () => {
    const graph = graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b' }]);
    const plan = await elkPlanner({ direction: undefined }).plan(graph, { direction: 'right' });
    const [a, b] = [plan.moves.get('a') ?? { x: 0, y: 0 }, plan.moves.get('b') ?? { x: 0, y: 0 }];
    expect(a.y).toBe(b.y);
    expect(b.x).toBeGreaterThan(a.x);
  });
});

describe('elkPlan margins', () => {
  const margin = { top: 20, right: 20, bottom: 20, left: 20 };
  const fanned = () =>
    graphOf([node('a'), node('b', { margin }), node('c', { margin })], [
      { id: 'ab', from: 'a', to: 'b' },
      { id: 'ac', from: 'a', to: 'c' },
    ]);

  it('keeps neighbors the node gap clear of each other\'s margins', async () => {
    const graph = fanned();
    const plan = await elkPlan(graph, { nodeGap: 10 });
    const [b, c] = [plan.moves.get('b')!, plan.moves.get('c')!];
    expect(b.y).toBe(c.y);
    const [left, right] = b.x < c.x ? [b, c] : [c, b];
    expect(right.x - (left.x + 80)).toBeGreaterThanOrEqual(10 + 2 * 20 - 1e-6);
  });

  it('ends each route on the node\'s own box, not its margin', async () => {
    const plan = await elkPlan(fanned());
    const b = plan.moves.get('b')!;
    expect(plan.routes.get('ab')!.at(-1)!.y).toBeCloseTo(b.y);
  });
});
