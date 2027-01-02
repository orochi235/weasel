import { describe, expect, it } from 'vitest';
import type { OngoingHandle } from '@weasel-js/routing';
import { previewLookup } from './previewLookup';
import { publishPreviews } from './publishPreviews';
import { resolvePreviews } from 'interactions/actions/previews/resolvePreviews';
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
    const handle = { previewIds: () => [id], previewData: () => ({ keep: 3 }) } as unknown as OngoingHandle;
    const stop = publishPreviews(scene, { inFlight: () => new Map([['g', handle]]), subscribe: () => () => {} });
    scene.update(id, { data: { valueOf: 1, keep: 2, other: 4 } });
    expect(nodeAsShown(scene.overrides, scene.get(id)!).data).toStrictEqual({ keep: 3, other: 4 });
    stop();
  });

  it('shows a write undone mid-gesture though the preview carried it', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { fill: 1, stroke: 1 } });
    const handle = { previewIds: () => [id], previewData: () => ({ ...scene.get(id)!.data, fill: 2 }) } as unknown as OngoingHandle;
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
    const handle = { previewIds: () => [id], previewData: () => ({ fill: 'blue' }) } as unknown as OngoingHandle;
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
    const handleOf = (data: () => unknown) => ({ previewIds: () => [id], previewData: data }) as unknown as OngoingHandle;
    let second = { fill: 1, stroke: 2 };
    const inFlight = new Map([['first', handleOf(() => ({ fill: 5, stroke: 1 }))], ['second', handleOf(() => second)]]);
    let notify = () => {};
    const stop = publishPreviews(scene, { inFlight: () => inFlight, subscribe: (fn) => { notify = fn; return () => {}; } });
    const shown = () => nodeAsShown(scene.overrides, scene.get(id)!).data;
    expect(shown()).toEqual({ fill: 5, stroke: 1 });

    scene.update(id, { data: { fill: 5, stroke: 1 } });
    inFlight.delete('first');
    notify();
    expect(shown()).toEqual({ fill: 5, stroke: 2 });

    // It reads the first one's commit back, and then keeps carrying it past a later write.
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
    const reshaper = { previewIds: () => [id], previewData: () => ({ path: 'new' }) } as unknown as OngoingHandle;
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
