import { describe, expect, it } from 'vitest';
import { createScene } from '../../../core/scene/scene';
import { asNodeId, type RectPose } from '../../../core/scene/types';
import { createFrameWriter } from './frameWriter';
import { createSceneMirror } from '../worker/sceneMirror';
import type { LayoutStrategy } from '../../../layout/types';
import type { AnyScene } from 'core/scene/anyScene';

type D = { fill?: string };
const id = asNodeId;
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/** A page scene and the worker's copy, each frame applied in the order the worker applies it. */
function pair() {
  const page = createScene<D, 'main' | 'top', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'top' }],
    initial: [
      { id: id('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} },
      { id: id('a'), kind: 'mark', layer: 'main', parent: id('g'), pose: { x: 1, y: 0, width: 10, height: 10 }, data: {} },
    ],
  });
  const writer = createFrameWriter();
  const mirror = createSceneMirror();
  page.overrides.subscribe(() => writer.overridesChanged());
  const sync = (alphaFor?: (id: string) => number) => {
    const msg = structuredClone(writer.write({ scene: page as unknown as AnyScene, view: VIEW, width: 10, height: 10, dpr: 1, alphaFor }));
    if (msg.scene) mirror.apply(msg.scene);
    if (msg.overrides) mirror.setOverrides(msg.overrides, msg.proposed);
    if (msg.scroll) mirror.setScroll(msg.scroll);
    return msg;
  };
  sync();
  return { page, sync, copy: () => mirror.scene as unknown as typeof page };
}

describe('frameWriter', () => {
  it('sends the nodes a frame hides for the page to ghost when they change, and again after a lost frame', () => {
    const scene = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }] }) as unknown as AnyScene;
    const writer = createFrameWriter();
    const write = (ghosts?: [string, number][]) => writer.write({ scene, view: VIEW, width: 10, height: 10, dpr: 1, ...(ghosts ? { ghosts } : {}) });
    // The worker starts with none.
    expect(write()).not.toHaveProperty('ghosts');
    expect(write([['a', 0.5]]).ghosts).toEqual([['a', 0.5]]);
    expect(write([['a', 0.5]])).not.toHaveProperty('ghosts');
    writer.lost();
    expect(write([['a', 0.5]]).ghosts).toEqual([['a', 0.5]]);
    expect(write([]).ghosts).toBeNull();
    writer.lost();
    expect(write().ghosts).toBeNull();
  });

  it('carries the nodes a gesture would add, and takes them back when it ends', () => {
    const { page, sync, copy } = pair();
    const hold = page.overrides.hold();
    const node = { id: 'new', kind: 'mark', layer: 'main', parent: 'g', index: 0, pose: { x: 2, y: 0, width: 10, height: 10 }, data: { fill: 'red' } } as const;
    hold.show([], [node]);
    sync();
    expect(copy().overrides.proposed()).toEqual([node]);
    expect(copy().get(id('new'))).toBeUndefined();
    hold.drop();
    sync();
    expect(copy().overrides.proposed()).toEqual([]);
  });

  it('keeps a proposed node through a reset, and sends the alpha a page ghosting it gives it', () => {
    const { page, sync, copy } = pair();
    page.overrides.hold().show([], [{ id: 'new', kind: 'mark', layer: 'main', pose: { x: 2, y: 0, width: 10, height: 10 }, data: {} }]);
    const hide = (n: string) => (n === 'new' ? 0 : 1);
    expect(sync(hide).alpha).toEqual([['new', 0]]);
    expect(sync(hide).alpha).toBeUndefined();
    page.setLayerVisible('top', false);
    expect(sync(hide)).toMatchObject({ scene: { reset: expect.anything() }, alpha: [['new', 0]] });
    expect(copy().overrides.proposed()).toHaveLength(1);
    page.overrides.clearAll();
    expect(sync(hide).alpha).toEqual([['new', 1]]);
  });

  it('keeps scroll offsets and pose overrides through a reset the layer stack caused', () => {
    const { page, sync, copy } = pair();
    page.scroll.set(id('g'), { x: 5, y: -2 });
    page.overrides.set(id('a'), { pose: { x: 40, y: 0, width: 10, height: 10 } });
    sync();
    page.setLayerVisible('top', false);
    expect(sync().scene).toHaveProperty('reset');
    expect(copy().scroll.get(id('g'))).toEqual({ x: 5, y: -2 });
    expect(copy().overrides.read(id('a'))?.pose).toEqual({ x: 40, y: 0, width: 10, height: 10 });
  });

  it('keeps a container scrolled through a layout change, which the worker\'s copy makes by putting the node back', () => {
    const strategy = (): LayoutStrategy<RectPose> => ({
      snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [],
      reflowPoses: () => new Map(), commitDrop: () => [],
    });
    const registry = { layout: { first: strategy(), second: strategy() } };
    const page = createScene<D, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry,
      initial: [{ id: id('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {}, layout: registry.layout.first }],
    });
    const writer = createFrameWriter();
    const mirror = createSceneMirror({ registry });
    const sync = () => {
      const msg = structuredClone(writer.write({ scene: page as unknown as AnyScene, view: VIEW, width: 10, height: 10, dpr: 1 }));
      if (msg.scene) mirror.apply(msg.scene);
      if (msg.scroll) mirror.setScroll(msg.scroll);
    };
    sync();
    page.scroll.set(id('g'), { x: 0, y: 30 });
    sync();
    page.setLayout(id('g'), 'second');
    sync();
    expect(mirror.scene!.scroll.get(id('g'))).toEqual({ x: 0, y: 30 });
  });

  it('shows a write to stored data through an override that shows data', () => {
    const { page, sync, copy } = pair();
    page.overrides.set(id('a'), { data: (stored) => ({ ...stored, fill: `${stored.fill ?? 'none'}!` }) });
    sync();
    expect(copy().overrides.read(id('a'))?.data?.({})).toEqual({ fill: 'none!' });
    page.update(id('a'), { data: { fill: 'red' } });
    sync();
    expect(copy().overrides.read(id('a'))?.data?.({})).toEqual({ fill: 'red!' });
  });


  it('carries an override set before its node was added, once the node is', () => {
    const { page, sync, copy } = pair();
    const pose = { x: 30, y: 0, width: 10, height: 10 };
    page.overrides.set(id('z'), { pose });
    sync();
    page.add({ id: id('z'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    sync();
    expect(copy().overrides.read(id('z'))?.pose).toEqual(pose);
  });
  it('forgets the alpha of a removed node, so one put back under its id paints whole', () => {
    const page = createScene<D, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: id('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: {} }],
    });
    const writer = createFrameWriter();
    // The worker's alphas, kept as `serveSceneRender` keeps them.
    const alphas = new Map<string, number>();
    let dim = 0.25;
    const sync = () => {
      const msg = writer.write({
        scene: page as unknown as AnyScene, view: VIEW, width: 10, height: 10, dpr: 1, alphaFor: (n) => (n === 'a' ? dim : 1),
      });
      for (const [n, a] of msg.alpha ?? []) {
        if (a === 1) alphas.delete(n);
        else alphas.set(n, a);
      }
    };
    sync();
    expect(alphas.get('a')).toBe(0.25);
    const node = page.get(id('a'))!;
    page.remove(id('a'));
    sync();
    dim = 1;
    page.add({ id: node.id, kind: node.kind, layer: 'main', pose: node.pose, data: {} });
    sync();
    expect(alphas.has('a')).toBe(false);
  });
});

describe('a frame whose write throws', () => {
  it('sends the scene whole next frame, so the changes it took reach the worker', () => {
    const { page, sync, copy } = pair();
    const throwing = { data: (): D => { throw new Error('boom'); } };
    page.overrides.set(id('a'), throwing);
    page.update(id('a'), { data: { fill: 'red' } });
    expect(() => sync()).toThrow('boom');
    page.overrides.clear(id('a'), throwing);
    sync();
    expect(copy().nodes.get(id('a'))?.data).toEqual({ fill: 'red' });
  });

  it('sends a view the page moved by writing to the object it passed before', () => {
    const page = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const writer = createFrameWriter();
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const write = () => writer.write({ scene: page as unknown as AnyScene, view, width: 10, height: 10, dpr: 1 });
    expect(write().view).toEqual({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    expect(write().view).toBeUndefined();
    view.x = 5;
    view.scale.y = 2;
    expect(write().view).toEqual({ x: 5, y: 0, scale: { x: 1, y: 2 } });
    expect(write().view).toBeUndefined();
  });
});

it('sends the selection by value, including a clear and a resend after a lost frame', () => {
  const { page } = pair();
  const writer = createFrameWriter();
  const selected = ['a'];
  const write = () => writer.write({ scene: page as unknown as AnyScene, view: VIEW, width: 10, height: 10, selected });
  const initial = write();
  expect(initial.selected).toEqual(['a']);
  expect(write()).not.toHaveProperty('selected');
  selected.splice(0, 1, 'g');
  expect(initial.selected).toEqual(['a']);
  expect(write().selected).toEqual(['g']);
  writer.lost();
  expect(write().selected).toEqual(['g']);
  selected.length = 0;
  expect(write().selected).toEqual([]);
});

it('identifies a scene replacement on reset and retains its identity after a lost reply', () => {
  const writer = createFrameWriter();
  const first = pair().page as unknown as AnyScene;
  const replacement = pair().page as unknown as AnyScene;
  const write = (scene: AnyScene) => writer.write({ scene, view: VIEW, width: 10, height: 10 });
  expect(write(first).sceneEpoch).toBeUndefined();
  writer.lost();
  expect(write(first).sceneEpoch).toBeUndefined();
  const epoch = writer.replaceScene();
  const reset = write(replacement);
  expect(reset.scene?.reset).toBeTruthy();
  expect(reset.sceneEpoch).toBe(epoch);
  expect(write(replacement).sceneEpoch).toBeUndefined();
  writer.lost();
  expect(write(replacement).sceneEpoch).toBe(epoch);
});
