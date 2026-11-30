import type { Vec2 } from '@weasel-js/core/math';
import type { ElkNode } from 'elkjs/lib/elk-api.js';
import { describe, expect, it } from 'vitest';
import type { GraphNode } from '@weasel-js/diagram/layout';
import { elkPlan, type ElkRunner } from './elkPlan';
import { graphOf, node } from './elkGraph.fixture';

/** An ELK that puts a's footprint at (0, 0), b's at `b`, and routes the one edge along `route`. */
function laidAs(b: Vec2, route: Vec2[]): ElkRunner {
  return {
    layout: (root: ElkNode) => {
      const [a, n] = root.children!;
      const [first, ...rest] = route;
      return Promise.resolve({
        ...root,
        children: [{ ...a!, x: 0, y: 0 }, { ...n!, ...b }],
        edges: root.edges!.map((e) => ({ ...e, sections: [{ id: 's', startPoint: first!, bendPoints: rest.slice(0, -1), endPoint: rest.at(-1)! }] })),
      });
    },
  } as ElkRunner;
}

/** a, above b, which is 80 × 40 inside `margin`. */
const pair = (margin: GraphNode['margin'], extra: Partial<GraphNode> = {}) =>
  graphOf([node('a'), node('b', { margin, ...extra })], [{ id: 'ab', from: 'a', to: 'b' }]);

describe('elkPlan route ends at a node with a margin', () => {
  it('names the port on the face of the box the route meets, not the footprint\'s', async () => {
    const ports = [
      { id: 's', at: { u: 0.5, v: 1 } },
      { id: 'e', at: { u: 1, v: 0.5 } },
    ];
    const plan = await elkPlan(pair({ top: 0, right: 0, bottom: 60, left: 0 }, { ports }), {
      elk: laidAs({ x: 0, y: 100 }, [{ x: 60, y: 300 }, { x: 60, y: 140 }]),
    });
    expect(plan.ports.get('ab')?.to).toBe('s');
  });
});
