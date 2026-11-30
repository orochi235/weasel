import { describe, expect, it } from 'vitest';
import { adapterPickSource } from './adapterPickSource';
import { passesPickGates } from './pickWalk';

type Pose = { x: number; y: number; width: number; height: number };
const POSE: Pose = { x: 0, y: 0, width: 10, height: 10 };

describe('adapterPickSource', () => {
  it('skips a child id the adapter has no node for, with its subtree, as painting does', () => {
    const nodes: Record<string, object> = { a: { layer: 'main' }, c: { layer: 'main' } };
    const src = adapterPickSource<Pose>({
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a', 'ghost'] : id === 'ghost' ? ['c'] : []),
    });
    expect(src.order().map((n) => n.id)).toEqual(['a']);
  });

  it('does not pick a node on a layer the adapter reports hidden', () => {
    const nodes: Record<string, object> = { a: { layer: 'main' }, b: { layer: 'off' } };
    const src = adapterPickSource<Pose>({
      getLayers: () => [{ id: 'main', visible: true }, { id: 'off', visible: false }],
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a', 'b'] : []),
    });
    expect(src.order().filter((n) => passesPickGates(src, n)).map((n) => n.id)).toEqual(['a']);
  });

  it("asks the view's layer gate after the adapter's own visible, never instead of it", () => {
    const nodes: Record<string, object> = { a: { layer: 'main' }, b: { layer: 'off' }, c: { layer: 'viewOff' } };
    const src = adapterPickSource<Pose>({
      getLayers: () => [{ id: 'main', visible: true }, { id: 'off', visible: false }, { id: 'viewOff', visible: true }],
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a', 'b', 'c'] : []),
    }, { layerIsPainted: (layer) => layer !== 'viewOff' });
    expect(src.order().filter((n) => passesPickGates(src, n)).map((n) => n.id)).toEqual(['a']);
  });

  it('locks a node on a locked layer, with its subtree, but not a page on one', () => {
    const nodes: Record<string, object> = { a: { layer: 'bg' }, kid: { layer: 'main' }, page: { layer: 'bg', page: {} }, free: { layer: 'main' } };
    const src = adapterPickSource<Pose>({
      getLayers: () => [{ id: 'bg', visible: true, locked: true }, { id: 'main', visible: true }],
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a', 'page', 'free'] : id === 'a' ? ['kid'] : []),
    });
    const order = src.order();
    expect(Object.fromEntries(order.map((n) => [n.id, src.isLocked?.(n)]))).toEqual({ a: true, kid: true, page: false, free: false });
  });

  it('orders candidates back-to-front by layer, as the canvas paints them', () => {
    const nodes: Record<string, object> = { a: { layer: 'ui' }, b: { layer: 'base' } };
    const src = adapterPickSource<Pose>({
      getLayers: () => [{ id: 'base', visible: true }, { id: 'ui', visible: true }],
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a', 'b'] : []),
    });
    expect(src.order().map((n) => n.id)).toEqual(['b', 'a']);
  });

  it('walks each node once when the tree reports a cycle', () => {
    const src = adapterPickSource<Pose>({
      getNode: () => ({ layer: 'main' }),
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a'] : id === 'a' ? ['b'] : ['a']),
    });
    expect(src.order().map((n) => n.id)).toEqual(['a', 'b']);
  });

  it("reads hidden and locked through a node's own accessors", () => {
    class Flagged {
      constructor(readonly layer: string, private readonly flags: { hidden?: boolean; locked?: boolean }) {}
      get hidden() { return this.flags.hidden === true; }
      get locked() { return this.flags.locked === true; }
    }
    const nodes: Record<string, Flagged> = { gone: new Flagged('main', { hidden: true }), held: new Flagged('main', { locked: true }) };
    const src = adapterPickSource<Pose>({
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['gone', 'held'] : []),
    });
    const order = src.order();
    expect(order.map((n) => n.id)).toEqual(['held']);
    expect(src.isLocked?.(order[0]!)).toBe(true);
  });

  it('hands back the same candidate for an unchanged node across walks, so its memoized shape is kept', () => {
    const nodes: Record<string, object> = { a: { layer: 'main', data: {} } };
    const adapter = { getNode: (id: string) => nodes[id], getPose: () => POSE, getChildren: (id: string | null) => (id === null ? ['a'] : []) };
    const first = adapterPickSource<Pose>(adapter).order()[0];
    expect(adapterPickSource<Pose>(adapter).order()[0]).toBe(first);
  });
});
