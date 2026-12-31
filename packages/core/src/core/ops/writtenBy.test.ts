import { createArrangeOp } from './arrange';

import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import { asNodeId } from 'core/scene/types';
import { createMoveToIndexOp } from './reorder';
import { createOpRegistry } from './registry';
import { createDeleteOp } from './delete';
import { createInsertOp } from './create';
import { createReparentOp } from './reparent';
import { createSetPoseOp } from './setPose';
import { createSetLockedOp } from './nodeFlags';
import { createSetChildOrderOp } from './reorder';
import { createSetLayerOp } from './setLayer';
import { createSetLayoutOp } from './setLayout';
import type { LayoutStrategy } from '../../layout/types';
import { createSetSelectionOp } from './select';
import { commitAdapter } from 'core/scene/testing/commitAdapter';
import { OUTPUT_GRID_KEY, quantizeSize } from 'core/scene/poseWrites/outputGrid';
import type { Op } from '@weasel-js/history';
import { writesLocked, writtenBy } from './writtenBy';

type Pose = { x: number; y: number; width: number; height: number };

function scene(opRegistry?: ReturnType<typeof createOpRegistry>) {
  const leaf = (id: string) => ({
    id: asNodeId(id), kind: 'mark' as const, layer: 'default' as const,
    pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
  });
  return createScene<unknown, 'default', Pose>({
    systemLayers: [{ id: 'default' }],
    initial: [leaf('a'), leaf('b'), leaf('c')],
    ...(opRegistry ? { opRegistry } : {}),
  });
}

const order = (sc: ReturnType<typeof scene>) => sceneMutators(sc).getChildren(null);

/** Seeded so a failure reproduces. */
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

describe('writtenBy', () => {
  it('reads the pose a batch leaves a node, without writing the scene', () => {
    const sc = scene();
    const to = { x: 5, y: 0, width: 1, height: 1 };
    const written = writtenBy(sc as never, [createSetPoseOp({ id: 'a', from: sc.get(asNodeId('a'))!.pose, to })]);
    expect(written?.get('a')?.pose).toEqual(to);
    expect(sc.get(asNodeId('a'))!.pose).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('reads the pose a batch writes to a node it also inserts, and leaves out one only inserted', () => {
    const sc = scene();
    const pose = { x: 0, y: 0, width: 1, height: 1 };
    const node = (id: string) => ({ id, kind: 'mark', layer: 'default', pose, data: {}, parent: null });
    const to = { x: 9, y: 0, width: 1, height: 1 };
    const written = writtenBy(sc as never, [
      createInsertOp({ node: node('n') }), createInsertOp({ node: node('m') }),
      createSetPoseOp({ id: 'n', from: pose, to }),
    ]);
    expect(written?.get('n')).toEqual({ pose: to, data: {}, parent: null, posed: true });
    expect(written?.has('m')).toBe(false);
  });

  it('reads the parent a batch moves a node it poses into, whichever op comes first, and leaves out one only moved', () => {
    const sc = scene();
    const from = sc.get(asNodeId('a'))!.pose;
    const to = { x: 5, y: 0, width: 1, height: 1 };
    const into = (id: string) => createReparentOp({ id, fromParentId: null, toParentId: 'c' });
    expect(writtenBy(sc as never, [into('a'), createSetPoseOp({ id: 'a', from, to }), into('b')]))
      .toEqual(new Map([['a', { pose: to, data: {}, parent: 'c', posed: true }]]));
    expect(writtenBy(sc as never, [createSetPoseOp({ id: 'a', from, to }), into('a')])?.get('a')?.parent).toBe('c');
    expect(sc.get(asNodeId('a'))!.parent).toBe(null);
  });

  it('leaves an op its first apply, so its undo records the order the real apply finds', () => {
    const sc = scene();
    const m = sceneMutators(sc);
    const op: Op = createMoveToIndexOp({ ids: ['a'], parentId: null, index: 2 });
    writtenBy(sc as never, [op]);
    createMoveToIndexOp({ ids: ['c'], parentId: null, index: 0 }).apply(m);
    const found = order(sc);
    op.apply(m);
    op.invert().apply(m);
    expect(order(sc)).toEqual(found);
    expect((op.args as { prevPositions?: string[] }).prevPositions).toEqual(found);
  });

  it("rebuilds an op through the scene's own registry, not the kit default", () => {
    const registry = createOpRegistry({ parent: null });
    const applied: string[] = [];
    const hostOp = (tag: string): Op => ({
      name: 'host.nudge', args: { tag },
      apply(adapter) { applied.push(tag); (adapter as { setPose(id: string, p: unknown): void }).setPose('a', { x: 9, y: 0, width: 1, height: 1 }); },
      invert: () => hostOp(`${tag}-inverse`),
    });
    registry.register('host.nudge', (args) => hostOp(`${(args as { tag: string }).tag}-copy`));
    const sc = scene(registry);
    const written = writtenBy(sc as never, [hostOp('real')]);
    expect(applied).toEqual(['real-copy']);
    expect(written?.get('a')?.pose).toEqual({ x: 9, y: 0, width: 1, height: 1 });
  });
});

it('stages recorded layout poses and declines pending arrangements', () => {
  const sc = scene();
  const from = sc.get(asNodeId('a'))!.pose;
  const to = { ...from, x: 7 };
  const placed = [{ id: 'a', from, to }];
  expect(writtenBy(sc as never, [createArrangeOp({ placed })])?.get('a')?.pose).toEqual(to);
  expect(sc.get(asNodeId('a'))!.pose).toEqual(from);
  expect(writtenBy(sc as never, [createArrangeOp({}, () => placed)])).toBeNull();
  expect(writtenBy(sc as never, [createArrangeOp({})])).toEqual(new Map());
});

it('declines an unregistered named op before applying it', () => {
  const sc = scene(createOpRegistry({ parent: null }));
  const op = createMoveToIndexOp({ ids: ['a'], parentId: null, index: 2 });
  expect(writtenBy(sc as never, [op])).toBeNull();
  expect(op.args).toHaveProperty('prevPositions', undefined);
});

it('lets later ops read staged nodes and omits writes to removed descendants', () => {
  const registry = createOpRegistry();
  const sc = scene(registry);
  const from = sc.get(asNodeId('a'))!.pose;
  const to = { ...from, x: 7 };
  type Adapter = ReturnType<typeof sceneMutators<unknown, string, Pose>>;
  const hostOp = (): Op => ({
    name: 'host.copyPose',
    args: {},
    apply(adapter) {
      const a = adapter as Adapter;
      a.setData('b', a.getNode('n')?.pose);
    },
    invert: hostOp,
  });
  registry.register('host.copyPose', hostOp);
  const inserted = { id: 'n', kind: 'mark', layer: 'default', parent: 'a', pose: from, data: {} };
  const result = writtenBy(sc as never, [
    createInsertOp({ node: inserted }),
    createSetPoseOp({ id: 'n', from, to }),
    hostOp(),
    createDeleteOp({ node: sc.get(asNodeId('a'))! }),
  ]);
  expect(result).toEqual(new Map([['b', { pose: from, data: to, parent: null, posed: false }]]));
  expect(sc.get(asNodeId('a'))?.pose).toEqual(from);
});

describe('writtenBy and ops it cannot copy', () => {
  /** A guide-like op beside the scene: it re-reads what it replaces each time it applies, and has no name. */
  function guide() {
    const beside = { at: 80 };
    const move = (to: number): Op => {
      let held = beside.at;
      return { label: 'Move Guide', apply: () => { held = beside.at; beside.at = to; }, invert: () => move(held) };
    };
    return { beside, move };
  }

  it('answers null for an anonymous op and never applies it, so its first apply stays the real one', () => {
    const sc = scene();
    const { beside, move } = guide();
    const from = sc.get(asNodeId('a'))!.pose;
    const op = move(140);
    expect(writtenBy(sc as never, [createSetPoseOp({ id: 'a', from, to: { ...from, x: 4 } }), op])).toBeNull();
    expect(beside.at).toBe(80);
    op.apply(undefined);
    op.invert().apply(undefined);
    expect(beside.at).toBe(80);
  });

  it('leaves out a registered session-only op that writes outside the scene', () => {
    const registry = createOpRegistry();
    const { beside, move } = guide();
    const name = 'host.moveGuide';
    const op = { ...move(140), name, sessionOnly: true };
    registry.register(name, () => op);
    const sc = scene(registry);
    const from = sc.get(asNodeId('a'))!.pose;
    const to = { ...from, x: 4 };
    expect(writtenBy(sc as never, [op, createSetPoseOp({ id: 'a', from, to })])?.get('a')?.pose).toEqual(to);
    expect(beside.at).toBe(80);
  });

  it('leaves out an anonymous sessionOnly op without applying it', () => {
    const sc = scene();
    const { beside, move } = guide();
    const from = sc.get(asNodeId('a'))!.pose;
    const to = { ...from, x: 4 };
    const written = writtenBy(sc as never, [createSetPoseOp({ id: 'a', from, to }), { ...move(140), sessionOnly: true }]);
    expect(written?.get('a')?.pose).toEqual(to);
    expect(beside.at).toBe(80);
  });
});

describe('writtenBy holds a batch to the scene\'s rules', () => {
  type L = 'low' | 'high';
  const P = { x: 0, y: 0, width: 1, height: 1 };
  function tree(opRegistry?: ReturnType<typeof createOpRegistry>) {
    const node = (id: string, layer: L, parent: string | null, kind: 'mark' | 'group' = 'mark') => ({
      id: asNodeId(id), kind, layer, pose: P, data: {}, ...(parent ? { parent: asNodeId(parent) } : {}),
    });
    return createScene<unknown, L, Pose>({
      systemLayers: [{ id: 'low' }, { id: 'high' }],
      initial: [
        node('g', 'low', null, 'group'), node('c1', 'low', 'g'), node('c2', 'high', 'g'),
        node('h', 'high', null, 'group'), node('c3', 'high', 'h'), node('a', 'low', null),
      ],
      ...(opRegistry ? { opRegistry } : {}),
    });
  }
  type Adapter = { getNode(id: string): { layer: string } | undefined; setData(id: string, d: unknown): void; getSelection(): string[] };
  function hostRegistry() {
    const registry = createOpRegistry();
    const copyLayer = (): Op => ({
      name: 'host.copyLayer', args: {},
      apply(adapter) { const a = adapter as Adapter; a.setData('a', a.getNode('c1')?.layer); },
      invert: copyLayer,
    });
    const copySelection = (): Op => ({
      name: 'host.copySelection', args: {},
      apply(adapter) { const a = adapter as Adapter; a.setData('a', a.getSelection()); },
      invert: copySelection,
    });
    registry.register('host.copyLayer', copyLayer);
    registry.register('host.copySelection', copySelection);
    return { registry, copyLayer, copySelection };
  }

  it('answers staged children consistently through both node and order reads', () => {
    const registry = createOpRegistry();
    const copyChildren = (): Op => ({
      name: 'host.copyChildren', args: {},
      apply(adapter) {
        const a = adapter as ReturnType<typeof sceneMutators<unknown, L, Pose>>;
        a.setData('a', [a.getNode('g')?.children, a.getChildren('g')]);
      },
      invert: copyChildren,
    });
    registry.register('host.copyChildren', copyChildren);
    const sc = tree(registry);
    const ops = [createSetChildOrderOp({ orders: [{ parentId: 'g', ids: ['c2'] }] }), copyChildren()];
    const predicted = writtenBy(sc as never, ops)?.get('a')?.data;
    sc.applyBatch(ops, 'Reorder', commitAdapter(sc as never));
    expect(predicted).toEqual(sc.get(asNodeId('a'))?.data);
    expect(predicted).toEqual([['c2', 'c1'], ['c2', 'c1']]);
  });

  it('refuses root insertion on a missing layer', () => {
    const sc = tree();
    const insert = createInsertOp({ node: { id: 'inserted', kind: 'mark', layer: 'removed', parent: null, pose: P, data: {} } });
    const pose = createSetPoseOp({ id: 'inserted', from: P, to: { ...P, x: 2 } });
    expect(writtenBy(sc as never, [insert, pose])).toBeNull();
    expect(() => sc.applyBatch([insert, pose], 'Insert', commitAdapter(sc as never))).toThrow(/unknown layer/i);
  });

  it('refuses a turned pose on an upright page', () => {
    const sc = tree();
    const id = sc.add({ kind: 'group', page: {}, layer: 'low', pose: P, data: {} });
    const turned = { ...P, rotation: 0.5 };
    const pose = createSetPoseOp({ id, from: P, to: turned });
    expect(writtenBy(sc as never, [pose])).toBeNull();
    expect(() => sc.applyBatch([pose], 'Turn page', commitAdapter(sc as never))).toThrow(/upright/);
  });

  it('relayers the whole subtree, so a later op reads a child on its new layer', () => {
    const { registry, copyLayer } = hostRegistry();
    const sc = tree(registry);
    const written = writtenBy(sc as never, [createSetLayerOp({ id: 'g', from: 'low', to: 'high' }), copyLayer()]);
    expect(written?.get('a')?.data).toBe('high');
  });

  it('answers null for a reparent into the node\'s own child, as the scene refuses it', () => {
    const sc = tree();
    expect(writtenBy(sc as never, [
      createReparentOp({ id: 'g', fromParentId: null, toParentId: 'c2' }),
      createSetPoseOp({ id: 'g', from: P, to: { ...P, x: 3 } }),
    ])).toBeNull();
  });

  it('keeps only the outermost of selected ids, as the scene\'s selection does', () => {
    const { registry, copySelection } = hostRegistry();
    const sc = tree(registry);
    const written = writtenBy(sc as never, [createSetSelectionOp({ from: [], to: ['g', 'c1', 'g'] }), copySelection()]);
    expect(written?.get('a')?.data).toEqual(['g']);
  });

  it('answers null for a pose write to a node that is not there', () => {
    const sc = tree();
    expect(writtenBy(sc as never, [
      createSetPoseOp({ id: 'a', from: P, to: { ...P, x: 2 } }),
      createSetPoseOp({ id: 'gone', from: P, to: { ...P, x: 2 } }),
    ])).toBeNull();
  });

  it.each([false, true])('quantizes around the resize anchor with a duplicate write: %s', (duplicate) => {
    const sc = createScene<unknown, 'default', Pose>({
      systemLayers: [{ id: 'default' }],
      quantize: { stored: ({ pose }, _grid, anchor) => ({ pose: quantizeSize(pose, Math.round(pose.width), Math.round(pose.height), anchor) }) },
      doc: { [OUTPUT_GRID_KEY]: { pitch: 1, origin: { x: 0, y: 0 } } },
      initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 4, height: 4 }, data: {} }],
    });
    const to = { x: 0.6, y: 0, width: 3.4, height: 4 };
    const op = createSetPoseOp({ id: 'a', from: sc.get(asNodeId('a'))!.pose, to, anchor: { x: 'max', y: 'min' } });
    const ops = duplicate ? [op, createSetPoseOp({ id: 'a', from: to, to })] : [op];
    const predicted = writtenBy(sc as never, ops)?.get('a')?.pose;
    sc.applyBatch(ops, 'resize', commitAdapter(sc as never));
    expect(predicted).toEqual(sc.get(asNodeId('a'))!.pose);
    expect(predicted).toEqual({ x: 1, y: 0, width: 3, height: 4 });
  });

  it('agrees with the same batch committed to a copy of the scene, over random batches', () => {
    const ids = ['g', 'c1', 'c2', 'h', 'c3', 'a', 'gone'];
    for (let seed = 1; seed <= 300; seed++) {
      const rand = rng(seed);
      const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
      const { registry, copyLayer, copySelection } = hostRegistry();
      const sc = tree(registry);
      const copy = tree(registry);
      const ops: Op[] = [];
      const count = 1 + Math.floor(rand() * 5);
      for (let i = 0; i < count; i++) {
        const id = pick(ids);
        switch (Math.floor(rand() * 7)) {
          case 0: ops.push(createSetPoseOp({ id, from: P, to: { ...P, x: Math.floor(rand() * 9) } })); break;
          case 1: ops.push(createSetLayerOp({ id, from: 'low', to: pick(['low', 'high', 'nowhere']) })); break;
          case 2: ops.push(createReparentOp({ id, fromParentId: null, toParentId: pick([null, ...ids]) })); break;
          case 3: ops.push(createSetSelectionOp({ from: [], to: [pick(ids), pick(ids), pick(ids)] })); break;
          case 4: { const n = copy.get(asNodeId(id)); if (n) ops.push(createDeleteOp({ node: n })); break; }
          case 5: ops.push(copyLayer()); break;
          default: ops.push(copySelection());
        }
      }
      const predicted = writtenBy(sc as never, ops);
      let committed = true;
      try {
        copy.applyBatch(ops, 'batch', commitAdapter(copy as never));
      } catch {
        committed = false;
      }
      expect({ seed, readable: predicted !== null }).toEqual({ seed, readable: committed });
      if (!predicted) continue;
      for (const [id, w] of predicted) {
        const node = copy.get(asNodeId(id))!;
        expect({ seed, id, pose: w.pose, data: w.data, parent: w.parent })
          .toEqual({ seed, id, pose: node.pose, data: node.data, parent: node.parent });
      }
    }
  });
});

describe('writtenBy settles declared layouts as the commit does', () => {
  const L0 = { x: 0, y: 0, width: 1, height: 1 };
  /** Children side by side, each 10 wide and as tall as the container, which `fit` grows around them. */
  const row = (fits: boolean): LayoutStrategy<Pose> => {
    const childPoses: LayoutStrategy<Pose>['childPoses'] = ({ bounds }, children) =>
      new Map(children.map((c, i) => [c.id, { x: bounds.x + i * 10, y: bounds.y, width: 10, height: bounds.height }]));
    return {
      snap: { pickTarget: () => null }, childPoses, getDropTargets: () => [], reflowPoses: () => new Map(), commitDrop: () => [],
      ...(fits ? {
        fit: (container, children) => ({
          bounds: { ...container.bounds, width: children.length * 10 }, poses: childPoses(container, children),
        }),
      } : {}),
    };
  };
  function laidOut(rows: { row: LayoutStrategy<Pose>; hug: LayoutStrategy<Pose> }) {
    const node = (id: string, parent: string | null, kind: 'mark' | 'group', layout?: LayoutStrategy<Pose>) => ({
      id: asNodeId(id), kind, layer: 'default' as const, pose: L0, data: {},
      ...(parent ? { parent: asNodeId(parent) } : {}), ...(layout ? { layout } : {}),
    });
    return createScene<unknown, 'default', Pose>({
      systemLayers: [{ id: 'default' }],
      registry: { layout: rows },
      initial: [
        node('outer', null, 'group', rows.row), node('inner', 'outer', 'group', rows.hug), node('i1', 'inner', 'mark'),
        node('i2', 'inner', 'mark'), node('o1', 'outer', 'mark'),
        node('plain', null, 'group'), node('p1', 'plain', 'mark'), node('p2', 'plain', 'mark'), node('a', null, 'mark'),
      ],
    });
  }

  it('over random batches of poses, moves, orders, inserts, removals, and layouts', () => {
    const rows = { row: row(false), hug: row(true) };
    const ids = ['outer', 'inner', 'i1', 'i2', 'o1', 'plain', 'p1', 'p2', 'a'];
    const groups = ['outer', 'inner', 'plain'];
    let arranged = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const rand = rng(seed);
      const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
      const sc = laidOut(rows);
      const copy = laidOut(rows);
      const ops: Op[] = [];
      const posed = new Set<string>();
      const count = 1 + Math.floor(rand() * 4);
      for (let i = 0; i < count; i++) {
        const id = pick(ids);
        switch (Math.floor(rand() * 7)) {
          case 0:
          case 1: {
            const to = { x: Math.floor(rand() * 9), y: 0, width: 1 + Math.floor(rand() * 9), height: 1 + Math.floor(rand() * 9) };
            posed.add(id);
            ops.push(createSetPoseOp({ id, from: L0, to }));
            break;
          }
          case 2: ops.push(createReparentOp({ id, fromParentId: null, toParentId: pick([null, ...groups]) })); break;
          case 3: ops.push(createReparentOp({ id, fromParentId: null, toParentId: pick([null, ...groups]), toIndex: Math.floor(rand() * 3) })); break;
          case 4: ops.push(createSetLayoutOp({ id: pick(groups), from: null, to: pick(['row', 'hug', null]) })); break;
          case 5: {
            const node = { id: `n${i}`, kind: 'mark' as const, layer: 'default', pose: L0, data: {}, parent: pick(groups) };
            ops.push(createInsertOp({ node }));
            break;
          }
          default: ops.push(createDeleteOp({ node: copy.get(asNodeId(id))! }));
        }
      }
      const before = new Map(ids.map((id) => [id, copy.get(asNodeId(id))!.pose]));
      const predicted = writtenBy(sc as never, ops);
      let committed = true;
      try {
        copy.applyBatch(ops, 'batch', commitAdapter(copy as never));
      } catch {
        committed = false;
      }
      expect({ seed, readable: predicted !== null }).toEqual({ seed, readable: committed });
      if (!predicted) continue;
      for (const [id, w] of predicted) {
        expect({ seed, id, pose: w.pose }).toEqual({ seed, id, pose: copy.get(asNodeId(id))!.pose });
      }
      for (const [id, pose] of before) {
        const now = copy.get(asNodeId(id))?.pose;
        if (now === undefined || JSON.stringify(now) === JSON.stringify(pose)) continue;
        if (!posed.has(id)) arranged++;
        expect({ seed, id, predicted: predicted.has(id) }).toEqual({ seed, id, predicted: true });
      }
    }
    expect(arranged).toBeGreaterThan(100);
  });

  it('answers null where an arrival handler would arrange the batch, and reads one that reaches no container', () => {
    const sc = laidOut({ row: row(false), hug: row(true) });
    sc.setArrivalHandler(() => new Map());
    const move = (id: string) => createSetPoseOp({ id, from: L0, to: { ...L0, x: 3 } });
    expect(writtenBy(sc as never, [move('p1')])).toBeNull();
    expect(writtenBy(sc as never, [move('a')])?.get('a')?.pose).toEqual({ ...L0, x: 3 });
  });

  it('counts a locked child the layout would move as a lock the batch meets', () => {
    const sc = laidOut({ row: row(false), hug: row(true) });
    sc.setLocked(asNodeId('p2'), true);
    const lay = createSetLayoutOp({ id: 'plain', from: null, to: 'row' });
    expect(writesLocked(sc as never, [lay])).toBe(true);
    expect(writtenBy(sc as never, [lay])?.has('p2')).toBe(true);
  });
});

describe('writesLocked', () => {
  const pose: Pose = { x: 0, y: 0, width: 10, height: 10 };
  /** `box` on `main` holding `kid`, beside the roots `a`, `b`, and `c`. */
  function boxed() {
    const sc = createScene<unknown, 'main' | 'top', Pose>({ systemLayers: [{ id: 'main' }, { id: 'top' }] });
    sc.add({ id: asNodeId('box'), kind: 'group', layer: 'main', pose, data: {} });
    sc.add({ id: asNodeId('kid'), kind: 'mark', layer: 'main', parent: asNodeId('box'), pose, data: {} });
    for (const id of ['a', 'b', 'c']) sc.add({ id: asNodeId(id), kind: 'mark', layer: 'main', pose, data: {} });
    return sc;
  }
  const node = (id: string, layer: 'main' | 'top' = 'main', parent: string | null = null) =>
    ({ id, kind: 'mark', layer, pose, data: {}, parent });
  const to = { ...pose, x: 5 };
  const unlock = (id: string) => createSetLockedOp({ id, from: true, to: false });

  it.each<[string, string, Op[]]>([
    ['a pose write', 'a', [createSetPoseOp({ id: 'a', from: pose, to })]],
    ['a pose write of the pose it has', 'a', [createSetPoseOp({ id: 'a', from: pose, to: pose })]],
    ['a pose write inside a locked group', 'box', [createSetPoseOp({ id: 'kid', from: pose, to })]],
    ['a removal', 'a', [createDeleteOp({ node: node('a') })]],
    ['a removal of what holds it', 'kid', [createDeleteOp({ node: { ...node('box'), kind: 'group' } })]],
    ['a move', 'a', [createReparentOp({ id: 'a', fromParentId: null, toParentId: 'box' })]],
    ['a move into it', 'box', [createReparentOp({ id: 'a', fromParentId: null, toParentId: 'box' })]],
    ['an insert under it', 'box', [createInsertOp({ node: node('n', 'main', 'box') })]],
    ['a relayer of what holds it', 'kid', [createSetLayerOp({ id: 'box', from: 'main', to: 'top' })]],
  ])('is true for %s, and false once it is unlocked, by the scene or by the batch', (_what, id, ops) => {
    const sc = boxed();
    expect(writesLocked(sc as never, ops)).toBe(false);
    sc.setLocked(asNodeId(id), true);
    expect(writesLocked(sc as never, ops)).toBe(true);
    expect(writesLocked(sc as never, [unlock(id), ...ops])).toBe(false);
  });

  it('is true for a node put on a locked layer', () => {
    const sc = boxed();
    sc.setLayerLocked('top', true);
    expect(writesLocked(sc as never, [createInsertOp({ node: node('n', 'top') })])).toBe(true);
    expect(writesLocked(sc as never, [createSetLayerOp({ id: 'a', from: 'main', to: 'top' })])).toBe(true);
    expect(writesLocked(sc as never, [createSetPoseOp({ id: 'a', from: pose, to })])).toBe(false);
  });

  it('is true for an order that swaps two locked siblings, and false for one that goes around them', () => {
    const sc = boxed();
    sc.setLocked(asNodeId('a'), true);
    sc.setLocked(asNodeId('b'), true);
    const order = (ids: string[]): Op[] => [createSetChildOrderOp({ orders: [{ parentId: null, ids }] })];
    expect(writesLocked(sc as never, order(['c', 'a', 'b', 'box']))).toBe(false);
    expect(writesLocked(sc as never, order(['box', 'b', 'a', 'c']))).toBe(true);
  });

  it('is false for a selection, and for what comes after an op it cannot read', () => {
    const sc = boxed();
    sc.setLocked(asNodeId('a'), true);
    const write = createSetPoseOp({ id: 'a', from: pose, to });
    const unnamed: Op = { apply() {}, invert: () => unnamed };
    expect(writesLocked(sc as never, [createSetSelectionOp({ from: [], to: ['a'] })])).toBe(false);
    expect(writesLocked(sc as never, [unnamed, write])).toBe(false);
    expect(writesLocked(sc as never, [write, unnamed])).toBe(true);
    expect(writesLocked(sc as never, [{ ...unnamed, sessionOnly: true }, write])).toBe(true);
  });
});

it('meets no lock inside scene.unlocked, as the scene does not', () => {
  const sc = scene();
  const a = asNodeId('a');
  const from = sc.get(a)!.pose;
  sc.setLocked(a, true);
  const op = createSetPoseOp({ id: 'a', from, to: { ...from, x: 7 } });
  expect(writesLocked(sc as never, [op])).toBe(true);
  expect(sc.unlocked(() => writesLocked(sc as never, [op]))).toBe(false);
  expect(writesLocked(sc as never, [op])).toBe(true);
});
