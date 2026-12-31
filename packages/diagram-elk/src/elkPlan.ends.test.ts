import type { Point as Vec2 } from '@weasel-js/geom';
import type { ElkNode } from 'elkjs/lib/elk-api.js';
import { describe, expect, it } from 'vitest';
import { plannerPlan, type GraphNode } from '@weasel-js/diagram/layout';
import { elkPlan, elkPlanner, type ElkRunner } from './elkPlan';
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

const onBox = (p: Vec2, box: { x: number; y: number }) =>
  (p.x >= box.x && p.x <= box.x + 80 && (p.y === box.y || p.y === box.y + 40)) ||
  (p.y >= box.y && p.y <= box.y + 40 && (p.x === box.x || p.x === box.x + 80));

describe('elkPlan route ends at a node with a margin', () => {
  it('carries an end ELK left in the margin beside the box onto the box, orthogonally', async () => {
    const graph = pair({ top: 30, right: 40, bottom: 0, left: 40 });
    const plan = await elkPlan(graph, { elk: laidAs({ x: 0, y: 200 }, [{ x: 10, y: 40 }, { x: 10, y: 200 }]) });
    const route = plan.routes.get('ab')!;
    expect(onBox(route.at(-1)!, plan.moves.get('b')!)).toBe(true);
    for (let i = 1; i < route.length; i++) expect(route[i]!.x === route[i - 1]!.x || route[i]!.y === route[i - 1]!.y).toBe(true);
  });

  it('ends a polyline on the port of the face its last leg, carried on, meets', async () => {
    const plan = await elkPlan(pair({ top: 30, right: 0, bottom: 0, left: 0 }), {
      elk: laidAs({ x: 0, y: 100 }, [{ x: 0, y: 0 }, { x: 60, y: 100 }]),
    });
    const box = plan.moves.get('b')!;
    expect(plan.ports!.get('ab')!.to).toBe('n');
    expect(plan.routes.get('ab')!.at(-1)).toEqual({ x: box.x + 40, y: box.y });
  });

  it('names the port on the face of the box the route meets, not the footprint\'s', async () => {
    const ports = [
      { id: 's', at: { u: 0.5, v: 1 } },
      { id: 'e', at: { u: 1, v: 0.5 } },
    ];
    const plan = await elkPlan(pair({ top: 0, right: 0, bottom: 60, left: 0 }, { ports }), {
      elk: laidAs({ x: 0, y: 100 }, [{ x: 60, y: 300 }, { x: 60, y: 140 }]),
    });
    expect(plan.ports?.get('ab')?.to).toBe('s');
  });

  it('plans the same through a live run as called directly', async () => {
    const graph = pair({ top: 30, right: 40, bottom: 6, left: 10 });
    const elk = laidAs({ x: 0, y: 200 }, [{ x: 10, y: 40 }, { x: 10, y: 200 }]);
    expect(await plannerPlan(elkPlanner({ elk }), graph)).toEqual(await elkPlan(graph, { elk }));
  });
});
