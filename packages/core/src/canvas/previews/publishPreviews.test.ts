import { describe, expect, it } from 'vitest';
import type { OngoingHandle, PreviewData } from '@weasel-js/routing';
import { previewLookup } from './previewLookup';
import { publishPreviews } from './publishPreviews';
import { resolvePreviews, resolveShownPreviews } from 'interactions/actions/previews/resolvePreviews';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/types';

describe('publishPreviews', () => {
  it('drops a field the preview removes from a node written mid-gesture, whatever the field is named', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 },
      data: { valueOf: 1, keep: 2 },
    });
    const handle = { previewIds: () => [id], previewData: () => ({ base: { valueOf: 1, keep: 2 }, value: { keep: 3 } }) } as unknown as OngoingHandle;
    const stop = publishPreviews(scene, { inFlight: () => new Map([['g', handle]]), subscribe: () => () => {} });
    scene.update(id, { data: { valueOf: 1, keep: 2, other: 4 } });
    expect(nodeAsShown(scene.overrides, scene.get(id)!).data).toStrictEqual({ keep: 3, other: 4 });
    stop();
  });

  it('shows a write undone mid-gesture though the preview carried it', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { fill: 1, stroke: 1 } });
    const handle = { previewIds: () => [id], previewData: () => {
      const base = scene.get(id)!.data;
      return { base, value: { ...base, fill: 2 } };
    } } as unknown as OngoingHandle;
    let notify = () => {};
    const stop = publishPreviews(scene, { inFlight: () => new Map([['g', handle]]), subscribe: (fn) => { notify = fn; return () => {}; } });
    scene.update(id, { data: { fill: 1, stroke: 9 } });
    notify();
    expect(nodeAsShown(scene.overrides, scene.get(id)!).data).toStrictEqual({ fill: 2, stroke: 9 });
    scene.undo();
    expect(nodeAsShown(scene.overrides, scene.get(id)!).data).toStrictEqual({ fill: 2, stroke: 1 });
    stop();
  });

  it('keeps showing a field it proposes when another write stores the same value, and that write is undone', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { fill: 'red' } });
    // A fresh, equal object at every notification.
    const handle = { previewIds: () => [id], previewData: () => ({ base: { fill: 'red' }, value: { fill: 'blue' } }) } as unknown as OngoingHandle;
    let notify = () => {};
    const stop = publishPreviews(scene, { inFlight: () => new Map([['g', handle]]), subscribe: (fn) => { notify = fn; return () => {}; } });
    scene.update(id, { data: { fill: 'blue' } });
    notify();
    scene.undo();
    notify();
    expect(nodeAsShown(scene.overrides, scene.get(id)!).data).toStrictEqual({ fill: 'blue' });
    stop();
  });

  it('measures a preview that another one hid from its own start, once it shows', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { fill: 1, stroke: 1 } });
    const handleOf = (data: () => PreviewData) => ({ previewIds: () => [id], previewData: data }) as unknown as OngoingHandle;
    let second = { fill: 1, stroke: 2 };
    let secondBase = { fill: 1, stroke: 1 };
    const inFlight = new Map([['first', handleOf(() => ({ base: { fill: 1, stroke: 1 }, value: { fill: 5, stroke: 1 } }))], ['second', handleOf(() => ({ base: secondBase, value: second }))]]);
    let notify = () => {};
    const stop = publishPreviews(scene, { inFlight: () => inFlight, subscribe: (fn) => { notify = fn; return () => {}; } });
    const shown = () => nodeAsShown(scene.overrides, scene.get(id)!).data;
    expect(shown()).toEqual({ fill: 5, stroke: 1 });

    scene.update(id, { data: { fill: 5, stroke: 1 } });
    inFlight.delete('first');
    notify();
    expect(shown()).toEqual({ fill: 5, stroke: 2 });

    // It reads the first one's commit back, and then keeps carrying it past a later write.
    secondBase = { fill: 5, stroke: 1 };
    second = { fill: 5, stroke: 3 };
    notify();
    scene.update(id, { data: { fill: 6, stroke: 1 } });
    second = { fill: 5, stroke: 4 };
    notify();
    expect(shown()).toEqual({ fill: 6, stroke: 4 });
    stop();
  });

  it('shows one handle\'s pose and another\'s data together, as the preview ghost does', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { path: 'old' } });
    const moved = { x: 5, y: 5, width: 1, height: 1 };
    const poser = { previewIds: () => [id], previewPose: () => moved } as unknown as OngoingHandle;
    const reshaper = { previewIds: () => [id], previewData: () => ({ base: { path: 'old' }, value: { path: 'new' } }) } as unknown as OngoingHandle;
    const inFlight = new Map([['pose', poser], ['data', reshaper]]);
    const stop = publishPreviews(scene, { inFlight: () => inFlight, subscribe: () => () => {} });
    expect(scene.overrides.read(id)?.pose).toEqual(moved);
    expect(nodeAsShown(scene.overrides, scene.get(id)!).data).toStrictEqual({ path: 'new' });
    const [ghost] = resolvePreviews(inFlight.values(), scene);
    expect(ghost!.pose).toEqual(moved);
    expect(ghost!.data).toStrictEqual({ path: 'new' });
    stop();
  });
});


it('retains the membership of each lookup when a gesture reuses its set', () => {
  const ids = new Set(['a']);
  const source = { previewIds: () => ids, previewPose: (id: string) => id };
  const first = previewLookup([source]);
  ids.delete('a');
  ids.add('b');
  const second = previewLookup([source]);
  expect([first.pose('a'), first.pose('b')]).toEqual(['a', null]);
  expect([second.pose('a'), second.pose('b')]).toEqual([null, 'b']);
});

function previewRig() {
  const pose = { x: 0, y: 0, width: 1, height: 1 };
  const scene = createScene<Record<PropertyKey, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const add = (data: Record<PropertyKey, unknown>) => scene.add({ kind: 'mark', layer: 'main', pose, data });
  const attach = (handle: OngoingHandle) => {
    let notify = () => {};
    const stop = publishPreviews(scene, {
      inFlight: () => new Map([['preview', handle]]),
      subscribe: (fn) => { notify = fn; return () => {}; },
    });
    return { update: () => notify(), stop };
  };
  const shown = (id: ReturnType<typeof add>) => nodeAsShown(scene.overrides, scene.get(id)!).data;
  return { pose, scene, add, attach, shown };
}

it('takes a fresh field diff when a proposal object is reused', () => {
  const { scene, add, attach, shown } = previewRig();
  const base = { x: 0, y: 0 };
  const id = add(base);
  const value = { x: 1, y: 0 };
  const edit = attach({ previewIds: () => [id], previewData: () => ({ base, value }) });
  const first = shown(id);
  edit.update();
  expect(shown(id)).toBe(first);
  scene.update(id, { data: { ...base, label: 'stored' } });
  value.y = 2;
  edit.update();
  expect(shown(id)).toEqual({ x: 1, y: 2, label: 'stored' });
  edit.stop();
});

it('uses the proposal base when a gesture revisits a target or resumes data previewing', () => {
  const { scene, add, attach, shown } = previewRig();
  const first = add({ x: 0, label: 'old' });
  const second = add({ x: 0 });
  let id = first;
  let active = true;
  let base = scene.get(id)!.data;
  const edit = attach({
    previewIds: () => [id],
    previewData: () => active ? { base, value: { ...base, x: 1 } } : undefined,
  });
  active = false;
  edit.update();
  expect(shown(first)).toEqual({ x: 0, label: 'old' });
  id = second;
  base = scene.get(id)!.data;
  active = true;
  edit.update();
  scene.update(first, { data: { x: 0, label: 'new' } });
  id = first;
  base = scene.get(id)!.data;
  edit.update();
  scene.update(first, { data: { x: 0, label: 'later' } });
  expect(shown(first)).toEqual({ x: 1, label: 'later' });
  expect(shown(second)).toEqual({ x: 0 });
  edit.stop();
});

it('keeps a proposed value when it coincides with a later stored write', () => {
  const { scene, add, attach, shown } = previewRig();
  const base = { x: 0 };
  const id = add(base);
  let x = 1;
  const edit = attach({ previewIds: () => [id], previewData: () => ({ base, value: { x } }) });
  scene.update(id, { data: { x: 2 } });
  x = 2;
  edit.update();
  scene.undo();
  expect(shown(id)).toEqual({ x: 2 });
  edit.stop();
});

it("resolves each view's ghost from its own proposal through competing publication and teardown", () => {
  const { scene, add, attach, shown } = previewRig();
  const base = { x: 0 };
  const id = add(base);
  const source = (x: number): OngoingHandle => ({
    previewIds: () => [id], previewData: () => ({ base, value: { x } }),
  });
  const first = source(1);
  const second = source(2);
  const a = attach(first);
  const b = attach(second);
  const ghost = (handle: OngoingHandle) => resolveShownPreviews([handle], scene)[0]!.data;
  expect(shown(id)).toEqual({ x: 2 });
  const firstGhost = ghost(first);
  expect(firstGhost).toEqual({ x: 1 });
  expect(ghost(second)).toEqual({ x: 2 });
  expect(ghost(first)).toBe(firstGhost);
  const heard: unknown[] = [];
  const unsubscribe = scene.overrides.subscribe(() => heard.push(ghost(second)));
  b.stop();
  expect(heard).toEqual([{ x: 2 }]);
  unsubscribe();
  a.stop();
});

it('publishes symbol changes and respects SameValue equality in plain data patches', () => {
  const { scene, add, attach, shown } = previewRig();
  const color = Symbol('color');
  const base = { [color]: 'red', threshold: NaN, offset: 0 };
  const id = add(base);
  const edit = attach({
    previewIds: () => [id],
    previewData: () => ({ base, value: { ...base, [color]: 'blue', offset: -0 } }),
  });
  scene.update(id, { data: { ...base, threshold: 5 } });
  expect(shown(id)).toStrictEqual({ [color]: 'blue', threshold: 5, offset: -0 });
  edit.stop();
});

it('omits removed targets and proposed descendants in a copy preview', () => {
  const { scene, pose } = previewRig();
  const parent = scene.add({ kind: 'group', layer: 'main', pose, data: {} });
  const child = { id: 'child', kind: 'mark', layer: 'main', pose, data: {} } as const;
  const sources: OngoingHandle[] = [
    { previewHidesSource: false, previewRemoves: () => [parent, 'proposed'] },
    { previewAdds: () => [
      { ...child, id: 'proposed', kind: 'group' },
      { ...child, id: 'descendant', parent: 'proposed' },
      { ...child, id: 'committed-descendant', parent },
      child,
    ] },
  ];
  const stop = publishPreviews(scene, {
    inFlight: () => new Map(sources.map((source, i) => [String(i), source])),
    subscribe: () => () => {},
  });
  expect(scene.overrides.read(parent)?.hidden).toBe(true);
  expect(scene.overrides.proposed()).toEqual([child]);
  expect(resolvePreviews(sources, scene).map(({ id }) => id)).toEqual(['child']);
  stop();
});
