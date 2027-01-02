import { describe, expect, it } from 'vitest';
import { buildGraph, type GraphNodeLike } from './graph';
import type { Rect } from '@weasel-js/geom';
import { LAYOUTS } from './layoutAction';
import { movesFrom, untilSettled, type LayoutFn, type LayoutOptions } from './layout';

// Unsettled by one pass: two pins off the places a layout would give them, and side edges `chain` widens its gap for.
const port = (id: string, u: number, v: number) => ({ id, at: { u, v } });
const node = (id: string, x: number, y: number) => ({
  node: { id, kind: 'mark', data: { diagram: { ports: [port('l', 0.2, 1), port('r', 0.8, 1), port('t', 0.5, 0)] } } } as GraphNodeLike,
  pose: { x, y, width: 100, height: 40 },
});
const edge = (id: string, from: string, fromPort: string, to: string, toPort: string) => ({
  node: { id, kind: 'mark', data: { diagram: { from: { port: fromPort }, to: { port: toPort } } }, dependsOn: [from, to] } as GraphNodeLike,
  pose: { x: 0, y: 0, width: 0, height: 0 },
});
const graph = buildGraph<Rect>(() => [
  node('hub', 0, 0), node('a', 310, 25), node('b', -170, 90), node('c', 45, 260), node('d', 500, -80),
  edge('e0', 'a', 't', 'hub', 'r'), edge('e1', 'b', 't', 'hub', 'l'), edge('e2', 'hub', 'l', 'c', 't'), edge('e3', 'c', 'r', 'd', 't'),
]);
const PINS = ['a', 'c'];

/** A consumer's layout, reading its pins itself. */
const nudge: LayoutFn = (g, opts = {}) => {
  const pinned = new Set(opts.pin);
  return movesFrom(g, new Map(g.nodes.map((n) => [n.id, { x: n.bounds.x / 2, y: n.bounds.y }])), pinned);
};
const settled: LayoutFn = (g, opts) => untilSettled(nudge, g, opts, 3);

describe.each([...Object.entries(LAYOUTS), ['a layout run untilSettled', settled] as const])('%s', (_name, layout) => {
  it('holds pins given as a set as it holds them given as an array, on every run of the same options', () => {
    const base: LayoutOptions = { direction: 'right', nodeGap: 8, chain: ['hub'] };
    const listed = layout(graph, { ...base, pin: PINS });
    expect(listed.size).toBeGreaterThan(0);
    const held: LayoutOptions = { ...base, pin: new Set(PINS) };
    expect([...layout(graph, held)]).toEqual([...listed]);
    expect([...layout(graph, held)]).toEqual([...listed]);
  });
});

describe('LayoutOptions.pin', () => {
  it('takes a list or a set, and refuses an iterator, which a second read finds empty', () => {
    const listed: LayoutOptions = { pin: PINS };
    const set: LayoutOptions = { pin: new Set(PINS) };
    // @ts-expect-error an iterator is read once
    const once: LayoutOptions = { pin: new Set(PINS).values() };
    expect([listed, set, once]).toHaveLength(3);
  });
});
