import ELK from 'elkjs/lib/elk.bundled.js';
import { describe, expect, it } from 'vitest';
import { elkRootOptions } from './elkPlan';
import { graphOf, INSET, node } from './elkGraph.fixture';
import { toElk } from './toElk';

/** a cluster G at least 300 wide, holding a. */
const wide = () => graphOf([node('a', { cluster: 'G' })], [], [{ id: 'G', members: ['a'], inset: INSET, minWidth: 300 }]);

describe('toElk reading the root options', () => {
  it('reads a direction in any case, as ELK does', () => {
    const labeled = graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b', label: { width: 40, height: 16, offset: 30 } }]);
    const label = toElk(labeled, elkRootOptions({ elkOptions: { 'elk.direction': 'right' } })).root.edges![0]!.labels![0]!;
    expect(label.height).toBe(2 * (30 + 16));
    const cluster = toElk(wide(), elkRootOptions({ elkOptions: { 'elk.direction': 'down' } })).root.children![0]!;
    expect(cluster.layoutOptions!['elk.nodeSize.minimum']).toBe('(0, 300)');
  });
});

describe('toElk cluster minimums', () => {
  for (const algorithm of ['layered', 'org.eclipse.elk.layered', 'mrtree', 'rectpacking']) {
    it(`holds a cluster to its minWidth across x under ${algorithm}`, async () => {
      const { root } = toElk(wide(), elkRootOptions({ elkOptions: { 'elk.algorithm': algorithm } }));
      const laid = await new ELK().layout(root);
      expect(laid.children![0]!.width).toBeGreaterThanOrEqual(300);
    });
  }
});

describe('toElk cluster spacing', () => {
  it('spaces nodes inside a cluster by the gaps asked for', async () => {
    const graph = graphOf(
      [node('a', { cluster: 'G' }), node('b', { cluster: 'G' }), node('c', { cluster: 'G' })],
      [{ id: 'ab', from: 'a', to: 'b' }, { id: 'ac', from: 'a', to: 'c' }],
      [{ id: 'G', members: ['a', 'b', 'c'], inset: INSET }],
    );
    const laid = await new ELK().layout(toElk(graph, elkRootOptions({ nodeGap: 80, rankGap: 150 })).root);
    const [a, b, c] = laid.children![0]!.children!;
    expect(b!.y! - (a!.y! + 40)).toBeGreaterThanOrEqual(150);
    expect(Math.abs(c!.x! - b!.x!) - 80).toBeGreaterThanOrEqual(80);
  });
});
