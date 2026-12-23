import { describe, expect, it } from 'vitest';
import type { ElkNode } from 'elkjs/lib/elk-api.js';
import { graphOf, node } from './elkGraph.fixture';
import { fromElk } from './fromElk';
import { toElk } from './toElk';

describe('fromElk', () => {
  it('joins an edge\'s sections in the order their links run, not the order ELK lists them', () => {
    const { index } = toElk(graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b' }]), {});
    const p = (x: number, y: number) => ({ x, y });
    const laid: ElkNode = {
      id: 'root',
      children: [{ id: 'n0', x: 0, y: 0 }, { id: 'n1', x: 0, y: 200 }],
      edges: [{
        id: 'e0',
        sources: ['n0'],
        targets: ['n1'],
        sections: [
          { id: 's2', startPoint: p(40, 100), endPoint: p(40, 200), incomingSections: ['s1'] },
          { id: 's1', startPoint: p(40, 40), bendPoints: [p(40, 70)], endPoint: p(40, 100), outgoingSections: ['s2'] },
        ],
      }],
    };
    expect(fromElk(laid, index).routes.get('ab')).toEqual([p(40, 40), p(40, 70), p(40, 100), p(40, 200)]);
  });

  it('follows links that sections give only as incoming', () => {
    const { index } = toElk(graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b' }]), {});
    const p = (x: number, y: number) => ({ x, y });
    const laid: ElkNode = {
      id: 'root',
      children: [{ id: 'n0', x: 0, y: 0 }, { id: 'n1', x: 0, y: 300 }],
      edges: [{
        id: 'e0',
        sources: ['n0'],
        targets: ['n1'],
        sections: [
          { id: 'C', startPoint: p(40, 200), endPoint: p(40, 300), incomingSections: ['B'] },
          { id: 'B', startPoint: p(40, 100), endPoint: p(40, 200), incomingSections: ['A'] },
          { id: 'A', startPoint: p(40, 40), endPoint: p(40, 100) },
        ],
      }],
    };
    expect(fromElk(laid, index).routes.get('ab')).toEqual([p(40, 40), p(40, 100), p(40, 200), p(40, 300)]);
  });

  it('leaves out a label ELK did not place', () => {
    const graph = graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b', label: { width: 30, height: 12 } }]);
    const { root, index } = toElk(graph, {});
    const laid: ElkNode = {
      ...root,
      children: [{ id: 'n0', x: 0, y: 0 }, { id: 'n1', x: 0, y: 200 }],
      edges: root.edges!.map((e) => ({ ...e, sections: [{ id: 's', startPoint: { x: 40, y: 40 }, endPoint: { x: 40, y: 200 } }] })),
    };
    expect(fromElk(laid, index).labels.has('ab')).toBe(false);
  });
});
