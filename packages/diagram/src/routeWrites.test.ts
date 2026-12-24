import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { withDiagramRegistry } from './edge';
import type { DiagramEdge } from './edgeTrait';
import { diagramScene, edgeIdOf, type DiagramData } from './fromData';
import { buildGraph } from './graph';
import { layered } from './layered';
import { planOf } from './layout';
import { applyLayout } from './layoutAction';
import { sceneParticipants } from './portLayer';
import { routeWrites, routesOf } from './routeWrites';
import { tree } from './tree';

function load(data: DiagramData) {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: diagramScene(data) as never,
    registry: withDiagramRegistry(),
  });
  const relayout = (fn = layered) => {
    const graph = buildGraph<RectPose>(sceneParticipants(scene as never));
    const plan = planOf(fn, graph);
    applyLayout(scene, plan.moves, { routes: routesOf(graph, plan) });
  };
  const edge = (id: string) => (scene.get(id as never)!.data as { diagram: DiagramEdge }).diagram;
  return { scene, relayout, edge };
}

// `x` comes first, so the walk that breaks the cycle reaches `b` before `a`
// and turns `a → b` around: it runs back up from `a` to `b`. With `x` gone,
// the walk starts at `a`, and `a → b` runs down.
const CYCLE: DiagramData = {
  nodes: [{ id: 'x', lines: ['x'] }, { id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }],
  edges: [{ from: 'x', to: 'b' }, { from: 'b', to: 'a' }, { from: 'a', to: 'b' }],
};
const AB = edgeIdOf({ from: 'a', to: 'b' });

describe('ports layout named', () => {
  it('are marked as layout\'s, and named again by a later layout', () => {
    const { scene, relayout, edge } = load(CYCLE);
    expect(edge(AB)).toMatchObject({ from: { port: 'n' }, to: { port: 's' } });
    scene.remove(edgeIdOf({ from: 'x', to: 'b' }) as never);
    scene.remove('x' as never);
    relayout();
    expect(edge(AB)).toMatchObject({ from: { port: 's' }, to: { port: 'n' } });
  });

  it('are left alone once someone names another', () => {
    const { scene, relayout, edge } = load(CYCLE);
    const data = scene.get(AB as never)!.data as { diagram: DiagramEdge };
    scene.update(AB as never, { data: { ...data, diagram: { ...data.diagram, from: { port: 'e' } } } });
    scene.remove(edgeIdOf({ from: 'x', to: 'b' }) as never);
    scene.remove('x' as never);
    relayout();
    expect(edge(AB).from).toEqual({ port: 'e' });
    expect(edge(AB).to).toMatchObject({ port: 'n' });
  });

  it('are taken back by a layout that names none', () => {
    const { relayout, edge } = load(CYCLE);
    relayout(tree);
    expect(edge(AB).from).toEqual({});
    expect(edge(AB).to).toEqual({});
  });
});

describe('an avoid connector under layout', () => {
  const SPAN: DiagramData = {
    nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }, { id: 'c', lines: ['c'] }],
    edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'a', to: 'c', router: 'avoid' }],
  };
  const AC = edgeIdOf({ from: 'a', to: 'c' });

  it('gets no waypoints from layout, but still its ports', () => {
    const { scene, relayout, edge } = load(SPAN);
    expect(edge(AC).waypoints).toBeUndefined();
    const data = scene.get(AC as never)!.data as { diagram: DiagramEdge };
    scene.update(AC as never, { data: { ...data, diagram: { ...data.diagram, from: {}, to: {} } } });
    relayout();
    expect(edge(AC).waypoints).toBeUndefined();
    expect(edge(AC).laidOut).toBeUndefined();
    expect(edge(AC).from).toMatchObject({ port: 's' });
  });

  it('is the only one layout leaves without waypoints', () => {
    const { relayout, edge } = load({ ...SPAN, edges: SPAN.edges.map(({ router: _r, ...e }) => e) });
    relayout();
    expect(edge(AC).waypoints?.length).toBeGreaterThan(0);
  });
});

describe('a locked connector', () => {
  it('keeps its label where it sits on the route it keeps', () => {
    const nodes = [
      { id: 'e', data: { diagram: { from: { node: 'a' }, to: { node: 'b' } } } },
      { id: 'e/label', data: { diagram: { label: { text: 'x', at: 'mid' } } }, dependsOn: ['e'] },
    ];
    const scene = {
      get: (id: string) => nodes.find((n) => n.id === id),
      isLocked: (id: string) => id === 'e',
      renderOrderNodes: () => nodes,
    };
    const writes = routeWrites(scene as never, {
      edges: new Set(['e']),
      waypoints: new Map([['e', [{ x: 5, y: 40 }]]]),
      labels: new Map([['e', { x: 5, y: 40 }]]),
    });
    expect(writes.size).toBe(0);
  });
});

it('uses the label chosen during planning even when another label comes first in the scene', () => {
  const edge = { id: 'e', kind: 'mark' as const, data: { diagram: { from: {}, to: {} } }, dependsOn: ['a', 'b'] };
  const label = (id: string) => ({ id, kind: 'mark' as const, data: { diagram: { label: { text: id, at: 'mid' } } }, dependsOn: ['e'] });
  const first = label('first');
  const planned = label('planned');
  const pose = { x: 0, y: 0, width: 40, height: 20 };
  const node = (id: string) => ({ id, kind: 'mark' as const, data: { diagram: {} } });
  const graph = buildGraph(() => [node('a'), node('b'), edge, planned, first].map((node) => ({ node, pose })));
  const near = { x: 5, y: 40 };
  const routes = routesOf(graph, { moves: new Map(), labels: new Map([['e', near]]) });
  const scene = (nodes: (typeof edge | typeof first)[], locked = false) => ({
    get: (id: string) => nodes.find((n) => n.id === id),
    isLocked: (id: string) => locked && id === 'planned',
    renderOrderNodes: () => nodes,
  });
  expect([...routeWrites(scene([edge, first, planned]), routes).keys()]).toEqual(['planned']);
  expect(routeWrites(scene([edge, first]), routes).size).toBe(0);
  expect(routeWrites(scene([edge, first, planned], true), routes).size).toBe(0);
});

it('leaves a connector to a region member routed to its actual endpoint', () => {
  const connector = { from: 'a', to: 'b' };
  const { edge, relayout } = load({
    nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }],
    edges: [connector],
    containers: [{ id: 'box', role: 'container', label: 'Box', members: ['b'], box: { x: 0, y: 0, width: 300, height: 200 } }],
  });
  const id = edgeIdOf(connector);
  const before = edge(id);
  relayout();
  expect(edge(id)).toEqual(before);
});
