import { describe, expect, it } from 'vitest';
import { createScene } from '../../../core/scene/scene';
import { asNodeId, type AddNodeSpec, type RectPose, type Scene } from '../../../core/scene/types';
import { createSceneDiff } from '../page/sceneDiff';
import { createSceneMirror, wireOverrides, wireProposed, wireScroll } from './sceneMirror';
import { scenePickIds } from '../../pixelReads/scenePickIds';

type D = { fill?: string };
type S = Scene<D, 'main' | 'top', RectPose>;
const id = asNodeId;
const box = (k: string, x: number, extra: Partial<AddNodeSpec<D, 'main' | 'top', RectPose>> = {}) => ({
  id: id(k), kind: 'mark' as const, layer: 'main' as const, pose: { x, y: 0, width: 10, height: 10 }, data: {}, ...extra,
});
const sceneOf = () => createScene<D, 'main' | 'top', RectPose>({
  systemLayers: [{ id: 'main' }, { id: 'top' }],
  initial: [box('g', 0, { kind: 'group' }), box('a', 1, { parent: id('g') }), box('b', 2), box('c', 3)],
});

/** A page scene, the worker's copy of it, and a sync that carries one delta across. */
function pair() {
  const page = sceneOf();
  const diff = createSceneDiff();
  const mirror = createSceneMirror();
  const sync = () => {
    const delta = diff.next(page as unknown as Scene<unknown, string, unknown>);
    if (delta) mirror.apply(structuredClone(delta));
    return delta;
  };
  sync();
  const copy = () => mirror.scene as unknown as S;
  return { page, sync, copy };
}

describe('the render worker scene copy', () => {
  it('loads node data that refers back to itself, at the first load and in a later change', () => {
    type Linked = { name: string; next?: Linked };
    const linked = (name: string): Linked => {
      const a: Linked = { name };
      a.next = { name: `${name}'`, next: a };
      return a;
    };
    const page = createScene<Linked, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: id('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: linked('one') }],
    });
    const diff = createSceneDiff();
    const mirror = createSceneMirror();
    const sync = () => mirror.apply(structuredClone(diff.next(page as unknown as Scene<unknown, string, unknown>)!));
    sync();
    const read = () => mirror.scene!.get(id('a'))!.data as Linked;
    expect(read().next!.next).toBe(read());
    page.update(id('a'), { data: linked('two') });
    sync();
    expect(read().name).toBe('two');
    expect(read().next!.next).toBe(read());
  });

  it("reads every reset under the mirror's unknownKeys policy, not only the first", () => {
    const skipped: unknown[] = [];
    const mirror = createSceneMirror({ unknownKeys: 'skip', onSkip: (s) => skipped.push(s) });
    const json = {
      version: 3 as const, systemLayers: [{ id: 'main' }],
      nodes: [{ id: 'g', kind: 'group' as const, layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {}, layoutKey: 'gone' }],
    };
    mirror.apply({ reset: structuredClone(json) } as never);
    expect(() => mirror.apply({ reset: structuredClone(json) } as never)).not.toThrow();
    expect(skipped).toHaveLength(2);
    expect(mirror.scene?.get(id('g'))).toBeDefined();
  });

  it('starts from a reset and matches the page', () => {
    const { page, copy } = pair();
    expect(copy().toJSON()).toEqual(page.toJSON());
  });

  it('sends nothing when nothing changed, and only the changed node when one did', () => {
    const { page, sync, copy } = pair();
    expect(sync()).toBeNull();
    page.setPose(id('b'), { x: 50, y: 0, width: 10, height: 10 });
    const delta = sync();
    expect(delta).toEqual({ nodes: [expect.objectContaining({ id: 'b' })] });
    expect(copy().get(id('b'))!.pose.x).toBe(50);
  });

  it('follows data, removals, additions, reparenting and reorders', () => {
    const { page, sync, copy } = pair();
    page.update(id('a'), { data: { fill: 'red' } });
    page.remove(id('c'));
    page.add(box('d', 9, { parent: id('g') }));
    page.move(id('b'), id('g'), 0);
    sync();
    expect(copy().toJSON()).toEqual(page.toJSON());
    page.reorder(id('d'), 0);
    sync();
    expect(copy().toJSON()).toEqual(page.toJSON());
    expect([...copy().renderOrder()]).toEqual([...page.renderOrder()]);
  });

  it('numbers nodes as the page does, though the copy is asked in another order', () => {
    const page = sceneOf();
    const diff = createSceneDiff();
    const mirror = createSceneMirror();
    // The page numbers c and b first, as a pick of them would.
    const pageIds = scenePickIds(page);
    const [c, b] = [pageIds.pickIdOf('c'), pageIds.pickIdOf('b')];
    const sync = () => { const d = diff.next(page as unknown as Scene<unknown, string, unknown>); if (d) mirror.apply(structuredClone(d)); };
    sync();
    const copyIds = scenePickIds(mirror.scene!);
    for (const k of ['g', 'a', 'b', 'c']) expect(copyIds.idOfPickId(pageIds.pickIdOf(k))).toBe(k);
    expect([copyIds.pickIdOf('c'), copyIds.pickIdOf('b')]).toEqual([c, b]);
    page.remove(id('a'));
    page.add(box('d', 9));
    sync();
    expect(copyIds.idOfPickId(pageIds.pickIdOf('d'))).toBe('d');
    expect(copyIds.pickIdOf('d')).toBe(pageIds.pickIdOf('d'));
    expect(copyIds.idOfPickId(pageIds.pickIdOf('c'))).toBe('c');
  });

  it('resets when the layer stack changes', () => {
    const { page, sync, copy } = pair();
    page.setLayerVisible('top', false);
    expect(sync()).toHaveProperty('reset');
    expect(copy().layers.find((l) => l.id === 'top')!.visible).toBe(false);
  });

  it('carries pose overrides, with the data they show evaluated on the page', () => {
    const { page, copy } = pair();
    page.overrides.set(id('b'), { pose: { x: 70, y: 0, width: 10, height: 10 }, alpha: 0.5, data: () => ({ fill: 'blue' }) });
    const mirror = createSceneMirror();
    mirror.apply({ reset: structuredClone(page.toJSON()) as never });
    mirror.setOverrides(structuredClone(wireOverrides(page as unknown as Scene<unknown, string, unknown>)));
    const shown = mirror.scene!.overrides.read(id('b'))!;
    expect(shown.pose).toEqual({ x: 70, y: 0, width: 10, height: 10 });
    expect(shown.alpha).toBe(0.5);
    expect(shown.data!({})).toEqual({ fill: 'blue' });
    expect(copy().overrides.ids()).toEqual([]);
  });

  it('preserves worker plies when page overrides change or leave', () => {
    const mirror = createSceneMirror();
    mirror.apply({ reset: structuredClone(sceneOf().toJSON()) as never });
    const overrides = mirror.scene!.overrides;
    const worker = overrides.hold();
    const pose = { x: 30, y: 0, width: 10, height: 10 };
    worker.set([[id('a'), pose]]);
    mirror.setOverrides([{ id: 'b', pose: { ...pose, x: 50 }, alpha: 0.5 }]);
    expect(overrides.read(id('a'))?.pose).toEqual(pose);
    worker.set([[id('a'), pose], [id('b'), pose]]);
    mirror.setOverrides([{ id: 'b', pose: { ...pose, x: 70 }, alpha: 0.75 }]);
    expect(overrides.read(id('b'))).toMatchObject({ pose, alpha: 0.75 });
    mirror.setOverrides([]);
    expect(overrides.read(id('a'))?.pose).toEqual(pose);
    expect(overrides.read(id('b'))?.pose).toEqual(pose);
    expect(overrides.read(id('b'))?.alpha).toBe(1);
  });

  it('releases only the page proposals when they leave', () => {
    const page = sceneOf();
    const mirror = createSceneMirror();
    mirror.apply({ reset: structuredClone(page.toJSON()) as never });
    const overrides = mirror.scene!.overrides;
    overrides.hold().show([], [box('worker-preview', 5)]);
    page.overrides.hold().show([], [box('page-preview', 10)]);
    mirror.setOverrides([], wireProposed(page as unknown as Scene<unknown, string, unknown>));
    expect(overrides.proposed().map((node) => node.id)).toEqual(['worker-preview', 'page-preview']);
    mirror.setOverrides([]);
    expect(overrides.proposed().map((node) => node.id)).toEqual(['worker-preview']);
  });

  it('carries scroll offsets', () => {
    const { page, copy } = pair();
    page.scroll.set(id('g'), { x: 5, y: -2 });
    const mirror = createSceneMirror();
    mirror.apply({ reset: structuredClone(page.toJSON()) as never });
    mirror.setScroll(structuredClone(wireScroll(page as unknown as Scene<unknown, string, unknown>)));
    expect(mirror.scene!.scroll.get(id('g'))).toEqual({ x: 5, y: -2 });
    expect([...copy().scroll.ids()]).toEqual([]);
  });
});
