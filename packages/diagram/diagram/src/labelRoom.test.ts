/** One rule for when layout keeps room for an edge's label and marks its route the author's, asked alike by the data
 *  path (`diagramScene`), the scene's graph (`buildGraph`) and the writer (`routeWrites`). */
import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { withDiagramRegistry } from './edge';
import { diagramScene, edgeIdOf, type DiagramData } from './fromData';
import { buildGraph, type Graph, type GraphNodeLike } from './graph';
import { layered } from './layered';
import { planOf, type LayoutFn } from './layout';
import { applyLayout } from './layoutAction';
import { sceneParticipants } from './portLayer';
import { routeWrites, routesOf } from './routeWrites';

const node = (id: string) => ({ id, lines: [id] });

const DATA: DiagramData = {
  nodes: [node('a'), node('b'), node('c'), node('d'), node('m')],
  edges: [
    { from: 'a', to: 'b', label: 'plain' },
    { from: 'a', to: 'c', label: 'avoids', router: 'avoid' },
    { from: 'b', to: 'c', label: 'own route', waypoints: [{ x: 400, y: 300 }] },
    { from: 'c', to: 'm', label: 'into the box' },
    { from: 'a', to: 'd', label: 'pinned', labelPlacement: { at: { near: { x: 0, y: 0 } } } },
    { from: 'b', to: 'd' },
  ],
  containers: [{ id: 'box', role: 'container', label: 'Box', members: ['m'], box: { x: 0, y: 0, width: 300, height: 200 } }],
};

/** Each edge as a graph asks of it: its ends, whether it wants label room, and whether its route is the author's. */
const asked = (graph: Graph) => graph.edges.map((e) => ({
  id: e.origin?.id ?? e.id, from: e.from, to: e.to, room: e.label !== undefined, authored: e.authored === true,
}));

describe('label room and authored routes', () => {
  it('are asked for alike by diagramScene and by buildGraph over the scene it builds', () => {
    let seen: Graph | undefined;
    const spy: LayoutFn = Object.assign((g: Graph) => layered(g), {
      plan: (g: Graph, o?: Parameters<NonNullable<typeof layered.plan>>[1]) => { seen = g; return layered.plan!(g, o); },
    });
    const specs = diagramScene(DATA, { layout: spy });
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: specs as never, registry: withDiagramRegistry() });
    const live = buildGraph<RectPose>(sceneParticipants(scene as never));
    expect(asked(live)).toEqual(asked(seen!));
    const byId = new Map(asked(live).map((e) => [e.id, e]));
    const of = (i: number) => byId.get(edgeIdOf(DATA.edges[i]!))!;
    expect([0, 1, 2, 3, 4].map((i) => [of(i).room, of(i).authored])).toEqual([
      [true, false], [false, false], [false, true], [false, false], [false, false],
    ]);
  });

  it('leaves an author\'s label point where it is when layout runs on the scene again', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: diagramScene(DATA) as never, registry: withDiagramRegistry() });
    const id = `${edgeIdOf(DATA.edges[4]!)}/label`;
    const before = (scene.get(id as never)!.data as { diagram: { label: unknown } }).diagram.label;
    expect(before).toMatchObject({ at: { near: { x: 0, y: 0 } } });
    const graph = buildGraph<RectPose>(sceneParticipants(scene as never));
    const plan = planOf(layered, graph);
    applyLayout(scene, plan.moves, { routes: routesOf(graph, plan) });
    expect((scene.get(id as never)!.data as { diagram: { label: unknown } }).diagram.label).toEqual(before);
  });

  it('keeps no label point a custom layout answers for an edge that asked for no room', () => {
    const point = { x: 7, y: 7 };
    const eager: LayoutFn = Object.assign((g: Graph) => layered(g), {
      plan: (g: Graph) => {
        const plan = layered.plan!(g);
        return { ...plan, waypoints: new Map(g.edges.map((e) => [e.id, [point]])), labels: new Map(g.edges.map((e) => [e.id, point])) };
      },
    });
    const data: DiagramData = { nodes: [node('a'), node('b')], edges: [{ from: 'a', to: 'b', label: 'x', labelPlacement: { at: 0.2 } }] };
    const label = diagramScene(data, { layout: eager }).find((s) => s.id === `${edgeIdOf(data.edges[0]!)}/label`)!;
    expect((label.data as { diagram: { label: { at: unknown } } }).diagram.label.at).toBe(0.2);
  });
});

describe('which of an edge\'s labels takes the room', () => {
  const pose = { x: 0, y: 0, width: 40, height: 20 };
  const participant = (id: string): GraphNodeLike => ({ id, kind: 'mark', data: { diagram: {} } });
  const edge: GraphNodeLike = { id: 'e', kind: 'mark', data: { diagram: { from: {}, to: {} } }, dependsOn: ['a', 'b'] };
  const label = (id: string): GraphNodeLike => ({ id, kind: 'mark', data: { diagram: { label: { at: 'mid' } } }, dependsOn: ['e'] });
  const chosen = (gates: Record<string, { hidden?: boolean; locked?: boolean }>, labels = ['first', 'second']) =>
    buildGraph(() => [participant('a'), participant('b'), edge, ...labels.map(label)]
      .map((node) => ({ node, pose, ...gates[node.id] }))).edges[0]!.labelId;

  it('is the first visible unlocked one, then a hidden one, never a locked one', () => {
    expect(chosen({})).toBe('first');
    expect(chosen({ first: { locked: true } })).toBe('second');
    expect(chosen({ first: { hidden: true } })).toBe('second');
    expect(chosen({ first: { hidden: true }, second: { locked: true } })).toBe('first');
    expect(chosen({ first: { hidden: true } }, ['first'])).toBe('first');
    expect(chosen({ first: { locked: true } }, ['first'])).toBeUndefined();
  });

  it('keeps none for a locked edge, and marks its route the author\'s', () => {
    const graph = buildGraph(() => [participant('a'), participant('b'), edge, label('first')]
      .map((node) => ({ node, pose, ...(node.id === 'e' ? { locked: true } : {}) })));
    expect(graph.edges[0]).toMatchObject({ authored: true });
    expect(graph.edges[0]!.labelId).toBeUndefined();
  });

  it('is chosen the same way by routeWrites when handed routes with no label ids', () => {
    const nodes = [edge, label('first'), label('second')];
    const scene = (gates: { hidden?: string; locked?: string }) => ({
      get: (id: string) => nodes.find((n) => n.id === id),
      isLocked: (id: string) => id === gates.locked,
      isHidden: (id: string) => id === gates.hidden,
      renderOrderNodes: () => nodes,
    });
    const routes = { edges: new Set(['e']), waypoints: new Map(), labels: new Map([['e', { x: 5, y: 40 }]]) };
    expect([...routeWrites(scene({ locked: 'first' }) as never, routes).keys()]).toEqual(['second']);
    expect([...routeWrites(scene({ hidden: 'first' }) as never, routes).keys()]).toEqual(['second']);
    expect([...routeWrites(scene({}) as never, routes).keys()]).toEqual(['first']);
  });
});
