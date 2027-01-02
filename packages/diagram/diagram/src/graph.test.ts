import { describe, it, expect } from 'vitest';
import { buildGraph, type GraphNodeLike, type GraphSource } from './graph';

interface Rect { x: number; y: number; width: number; height: number }

const box = (x: number, y: number): Rect => ({ x, y, width: 100, height: 40 });

function source(
  entries: readonly { node: GraphNodeLike; pose: Rect }[],
): GraphSource<Rect> {
  return () => entries;
}

const participant = (id: string, data: unknown = { diagram: {} }): GraphNodeLike =>
  ({ id, kind: 'mark', data });

const edge = (id: string, from: string, to: string): GraphNodeLike => ({
  id,
  kind: 'mark',
  data: { diagram: { from: {}, to: {} } },
  dependsOn: [from, to],
});

const degenerate: Rect = { x: 0, y: 0, width: 0, height: 0 };

describe('buildGraph', () => {
  it('reads participants and their current bounds', () => {
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(10, 20) },
      { node: participant('b'), pose: box(200, 20) },
    ]));
    expect(graph.nodes.map((n) => n.id)).toEqual(['a', 'b']);
    expect(graph.node('a')!.bounds).toEqual(box(10, 20));
  });

  it('leaves out a node with no diagram trait', () => {
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(0, 0) },
      { node: { id: 'note', kind: 'mark', data: { text: 'hi' } }, pose: box(0, 0) },
    ]));
    expect(graph.nodes.map((n) => n.id)).toEqual(['a']);
  });

  it('reads an edge from its dependencies, not from its trait', () => {
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(0, 0) },
      { node: participant('b'), pose: box(200, 0) },
      { node: edge('e1', 'a', 'b'), pose: degenerate },
    ]));
    expect(graph.edges).toEqual([{ id: 'e1', from: 'a', to: 'b' }]);
    expect(graph.outgoing('a')).toHaveLength(1);
    expect(graph.incoming('b')).toHaveLength(1);
    expect(graph.incoming('a')).toHaveLength(0);
  });

  it('reads the ports a node declares and the ports an edge names', () => {
    const ports = [{ id: 'in', at: { u: 0, v: 0.25 } }];
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(0, 0) },
      { node: participant('b', { diagram: { ports } }), pose: box(200, 0) },
      { node: { ...edge('e1', 'a', 'b'), data: { diagram: { from: {}, to: { port: 'in' } } } }, pose: degenerate },
    ]));
    expect(graph.node('a')!.ports).toBeUndefined();
    expect(graph.node('b')!.ports).toEqual(ports);
    expect(graph.edges).toEqual([{ id: 'e1', from: 'a', to: 'b', toPort: 'in' }]);
  });

  it('reads the ports and outline a cluster box declares', () => {
    const ports = [{ id: 'top', at: { u: 0.5, v: 0 } }];
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(0, 0) },
      { node: { ...participant('G', { diagram: { cluster: {}, ports, outline: 'ellipse' } }), dependsOn: ['a'] }, pose: box(0, 0) },
    ]));
    expect(graph.clusters).toEqual([{ id: 'G', members: ['a'], inset: expect.anything(), ports, outline: 'ellipse' }]);
  });

  it('is not fooled into treating an edge as a participant', () => {
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(0, 0) },
      { node: participant('b'), pose: box(200, 0) },
      { node: edge('e1', 'a', 'b'), pose: degenerate },
    ]));
    expect(graph.nodes.map((n) => n.id)).toEqual(['a', 'b']);
  });

  it('drops an edge whose endpoint is not in the diagram', () => {
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(0, 0) },
      { node: edge('e1', 'a', 'gone'), pose: degenerate },
    ]));
    expect(graph.edges).toEqual([]);
  });

  it('reads `pinned` off the trait', () => {
    const graph = buildGraph(source([
      { node: participant('a', { diagram: { pinned: true } }), pose: box(0, 0) },
      { node: participant('b'), pose: box(200, 0) },
    ]));
    expect(graph.node('a')!.pinned).toBe(true);
    expect(graph.node('b')!.pinned).toBe(false);
  });

  it('keeps adjacency in source order', () => {
    const graph = buildGraph(source([
      { node: participant('a'), pose: box(0, 0) },
      { node: participant('b'), pose: box(200, 0) },
      { node: participant('c'), pose: box(400, 0) },
      { node: edge('e2', 'a', 'c'), pose: degenerate },
      { node: edge('e1', 'a', 'b'), pose: degenerate },
    ]));
    expect(graph.outgoing('a').map((e) => e.id)).toEqual(['e2', 'e1']);
  });
});

it('keeps authored ports and leaves layout-owned ports for the next layout to choose', () => {
  const graph = buildGraph(source([
    { node: participant('a'), pose: box(0, 0) },
    { node: participant('b'), pose: box(200, 0) },
    {
      node: { ...edge('e1', 'a', 'b'), data: { diagram: { from: { port: 's', laidOut: 's' }, to: { port: 'w' } } } },
      pose: degenerate,
    },
  ]));
  expect(graph.edges).toEqual([{ id: 'e1', from: 'a', to: 'b', toPort: 'w' }]);
});

it('terminates on a cycle of parents, as a source built by hand may hold', () => {
  const graph = buildGraph(source([
    { node: { ...participant('a'), parent: 'b' }, pose: box(0, 0) },
    { node: { ...participant('b'), parent: 'a' }, pose: box(200, 0) },
    { node: edge('e1', 'a', 'b'), pose: degenerate },
  ]));
  expect(graph.nodes.map((n) => n.id)).toEqual(['a', 'b']);
  expect(graph.edges.map((e) => e.id)).toEqual(['e1']);
});

it('reserves room only when the connector draws its layout route', () => {
  const graphOf = (offPage?: object) => buildGraph(source([
    { node: participant('a'), pose: box(0, 0) },
    { node: participant('b'), pose: box(200, 0) },
    { node: { ...edge('e', 'a', 'b'), data: { diagram: { from: {}, to: {}, offPage } } }, pose: degenerate },
    { node: { ...participant('label', { diagram: { label: { at: 'mid' } } }), dependsOn: ['e'] }, pose: box(80, 0) },
  ]));
  expect(graphOf({ ref: 'A', from: 'p1', to: 'p2' }).edges[0]?.label).toBeUndefined();
  expect(graphOf().edges[0]?.label).toMatchObject({ width: 100, height: 40 });
});

it('reserves the turned bounds of a rotated label', () => {
  const graph = buildGraph(source([
    { node: participant('a'), pose: box(0, 0) },
    { node: participant('b'), pose: box(200, 0) },
    { node: edge('e', 'a', 'b'), pose: degenerate },
    { node: { ...participant('label', { diagram: { label: { at: 'mid' } } }), dependsOn: ['e'] },
      pose: { ...box(80, 0), rotation: Math.PI / 2 } as Rect },
  ]));
  expect(graph.edges[0]?.label?.width).toBeCloseTo(40);
  expect(graph.edges[0]?.label?.height).toBeCloseTo(100);
});
