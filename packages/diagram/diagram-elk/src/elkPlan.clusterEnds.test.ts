import type { Point as Vec2 } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import type { Graph, LayoutFn, LayoutPlan } from '@weasel-js/diagram/layout';
import type { DiagramData } from '../../diagram/src/dataTypes';
import { diagramScene } from '../../diagram/src/fromData';
import { drawnEdgeRouter, edgeRouteOptionsOf } from '../../diagram/src/edge';
import { elkPlan, type ElkPlan } from './elkPlan';

/** `data` laid out by ELK, and each routed edge as the scene draws it once the plan is applied. */
async function applied(data: DiagramData): Promise<{ plan: ElkPlan; drawn: Map<string, readonly Vec2[]> }> {
  let graph: Graph | undefined;
  const capture = Object.assign(() => new Map(), { plan: (g: Graph): LayoutPlan => ((graph = g), { moves: new Map() }) }) as unknown as LayoutFn;
  diagramScene(data, { layout: capture });
  const plan = await elkPlan(graph!);
  const replay = Object.assign(() => plan.moves, { plan: (): LayoutPlan => plan }) as unknown as LayoutFn;
  const specs = diagramScene(data, { layout: replay, router: 'straight' });
  const byId = new Map(specs.map((s) => [s.id as string, s]));
  const route = drawnEdgeRouter();
  const drawn = new Map<string, readonly Vec2[]>();
  for (const spec of specs) {
    if (edgeRouteOptionsOf(spec.derivePath) === null) continue;
    const [from, to] = (spec.dependsOn ?? []) as readonly string[];
    const deps = [from, to].map((id) => {
      const dep = byId.get(id!)!;
      return { node: dep, pose: dep.pose };
    });
    const points = route(spec as never, deps as never)?.points;
    if (points !== undefined) drawn.set(spec.id as string, points);
  }
  return { plan, drawn };
}

function expectDrawnAsPlanned(plan: ElkPlan, drawn: ReadonlyMap<string, readonly Vec2[]>, ids: readonly string[]): void {
  for (const id of ids) {
    const route = plan.routes.get(id)!;
    const line = drawn.get(id)!;
    expect(line.length, id).toBe(route.length);
    line.forEach((p, i) => {
      expect(p.x, `${id} ${i}`).toBeCloseTo(route[i]!.x, 6);
      expect(p.y, `${id} ${i}`).toBeCloseTo(route[i]!.y, 6);
    });
    expect(route.slice(1).every((p, i) => Math.abs(p.x - route[i]!.x) < 1e-6 || Math.abs(p.y - route[i]!.y) < 1e-6), id).toBe(true);
  }
}

const n = (id: string) => ({ id, lines: [id] });

describe('elkPlan routes ending at a cluster', () => {
  it('ends on the port the diagram draws a plain cluster\'s edge from', async () => {
    const data: DiagramData = {
      nodes: [n('a'), n('b'), n('c'), n('z')],
      clusters: [{ id: 'G', members: ['b', 'c'] }],
      edges: [{ id: 'aG', from: 'a', to: 'G' }, { id: 'Gz', from: 'G', to: 'z' }, { id: 'bc', from: 'b', to: 'c' }],
    };
    const { plan, drawn } = await applied(data);
    expect(plan.ports!.get('aG')!.to).toBeDefined();
    expectDrawnAsPlanned(plan, drawn, ['aG', 'Gz']);
  });

  it('ends on the port the diagram draws a nested cluster\'s edge from', async () => {
    const data: DiagramData = {
      nodes: [n('a'), n('b'), n('c'), n('d')],
      clusters: [{ id: 'H', members: ['G', 'd'] }, { id: 'G', members: ['b', 'c'] }],
      edges: [{ id: 'aG', from: 'a', to: 'G' }, { id: 'aH', from: 'a', to: 'H' }, { id: 'bc', from: 'b', to: 'c' }],
    };
    const { plan, drawn } = await applied(data);
    expectDrawnAsPlanned(plan, drawn, ['aG', 'aH']);
  });

  it('ends on the box the diagram derives for a cluster widened to its label', async () => {
    const data: DiagramData = {
      nodes: [n('a'), n('b')],
      clusters: [{ id: 'G', members: ['b'], label: 'A cluster label far wider than its one member' }],
      edges: [{ id: 'aG', from: 'a', to: 'G' }],
    };
    const { plan, drawn } = await applied(data);
    expectDrawnAsPlanned(plan, drawn, ['aG']);
  });

  it('ends on the port an edge names at a cluster', async () => {
    const data: DiagramData = {
      nodes: [n('a'), n('b'), n('c')],
      clusters: [{ id: 'G', members: ['b', 'c'] }],
      edges: [{ id: 'aG', from: 'a', to: 'G', toPort: 'w' }, { id: 'bc', from: 'b', to: 'c' }],
    };
    const { plan, drawn } = await applied(data);
    expect(plan.ports!.get('aG')!.to).toBe('w');
    expectDrawnAsPlanned(plan, drawn, ['aG']);
  });
});
