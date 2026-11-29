import { describe, expect, it } from 'vitest';
import { elkPlan } from './elkPlan';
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
