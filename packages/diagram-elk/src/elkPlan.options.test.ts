import { describe, expect, it } from 'vitest';
import { elkPlan, elkPlanner } from './elkPlan';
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
