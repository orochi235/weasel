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

  it("picks a composing adapter's child where it is painted, with no getWorldPose", () => {
    type N = { layer: string; dependsOn?: string[]; derivePath?: unknown };
    const nodes: Record<string, N> = {
      frame: { layer: 'main' },
      child: { layer: 'main' },
      edge: {
        layer: 'main', dependsOn: ['child'],
        derivePath: (_n: unknown, deps: readonly ({ pose: Pose } | undefined)[]) =>
          ({ kind: 'polyline', points: [{ x: deps[0]!.pose.x, y: deps[0]!.pose.y }, { x: 0, y: 0 }] }),
      },
    };
    const src = adapterPickSource<Pose>({
      getNode: (id) => nodes[id],
      getPose: (id) => (id === 'frame' ? { ...POSE, x: 50 } : POSE),
      getChildren: (id) => (id === null ? ['frame', 'edge'] : id === 'frame' ? ['child'] : []),
      composePose: (parent, child) => ({ ...child, x: parent.x + child.x, y: parent.y + child.y }),
    });
    const order = src.order();
    const child = order.find((n) => n.id === 'child')!;
    expect(src.poseOf(child)).toMatchObject({ x: 50 });
    expect(child.pose).toMatchObject({ x: 50 });
    expect(src.derivedPathOf?.(order.find((n) => n.id === 'edge')!)).toMatchObject({ points: [{ x: 50, y: 0 }, { x: 0, y: 0 }] });
  });
});

it('keeps separate candidates and poses for IDs backed by the same metadata', () => {
  const raw = Object.freeze({ kind: 'mark' });
  const source = adapterPickSource({
    getNode: () => raw,
    getPose: (id) => ({ ...POSE, x: id === 'a' ? 10 : 50 }),
    getChildren: (id) => id === null ? ['a', 'b'] : [],
  });
  const order = source.order();
  expect(order.map((node) => [node.id, source.poseOf(node).x])).toEqual([['a', 10], ['b', 50]]);
  expect(source.order()[0]).toBe(order[0]);
});

it('reads metadata with the original node as its receiver', () => {
  class Mark {
    #data = { fill: 'red' };
    get data() { return this.#data; }
    readData() { return this.#data; }
  }
  const raw = new Mark();
  const source = adapterPickSource({
    getNode: () => raw,
    getPose: () => POSE,
    getChildren: (id) => id === null ? ['a'] : [],
  });
  const [node] = source.order();
  expect(node!.data).toBe(raw.data);
  expect((node as unknown as Mark).readData()).toBe(raw.data);
});

it('drops an omitted layer between queries while still walking its children', () => {
  let layers = [{ id: 'main', visible: true }, { id: 'top', visible: true }];
  const source = adapterPickSource({
    getLayers: () => layers,
    getNode: (id) => ({ layer: id === 'parent' ? 'top' : 'main' }),
    getPose: () => POSE,
    getChildren: (id) => id === null ? ['mark', 'parent'] : id === 'parent' ? ['child'] : [],
  });
  const hits = () => source.order().filter((node) => passesPickGates(source, node)).map((node) => node.id);
  expect(hits()).toEqual(['mark', 'child', 'parent']);
  layers = layers.slice(0, 1);
  expect(hits()).toEqual(['mark', 'child']);
});

it.each([false, true])('picks a derived path without applying its parent turn again (world reads: %s)', (answersWorld) => {
  const frame = { ...POSE, rotation: Math.PI / 2 };
  const edge = {
    dependsOn: ['frame'],
    derivePath: () => ({ kind: 'polyline', points: [{ x: 10, y: 0 }, { x: 10, y: 20 }] }),
  };
  const composePose = (parent: Pose & { rotation?: number }, child: Pose) => ({ ...child, rotation: parent.rotation });
  const source = adapterPickSource<Pose & { rotation?: number }>({
    getNode: (id) => id === 'frame' ? {} : edge,
    getPose: (id) => id === 'frame' ? frame : POSE,
    getChildren: (id) => id === null ? ['frame'] : id === 'frame' ? ['edge'] : [],
    composePose,
    ...(answersWorld ? { getWorldPose: () => frame } : {}),
  });
  const [, candidate] = source.order();
  expect(source.derivedPathOf?.(candidate!)).not.toBeNull();
  expect(candidate!.pose.rotation).toBe(Math.PI / 2);
  expect(source.poseOf(candidate!).rotation).toBeUndefined();
});
