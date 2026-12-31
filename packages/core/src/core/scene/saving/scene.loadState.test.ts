import { describe, it, expect } from 'vitest';
import { createScene } from '../scene';
import { asNodeId } from '../types';
import { SnapshotShapeError } from './snapshotShape';

const POSE = { x: 0, y: 0, width: 10, height: 10 };

function makeScene() {
  const scene = createScene<{ label: string }, 'default'>({ systemLayers: [{ id: 'default' }] });
  const add = (id: string) =>
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', pose: { ...POSE }, data: { label: id } });
  return { scene, add };
}

describe('Scene — loadState', () => {
  it.each([null, undefined, 'a', {}])('refuses a snapshot whose systemLayers is %j as malformed, keeping the document', (systemLayers) => {
    const { scene, add } = makeScene();
    add('a');
    const json = { ...scene.toJSON(), systemLayers } as unknown as ReturnType<typeof scene.toJSON>;
    expect(() => scene.loadState(json)).toThrow(SnapshotShapeError);
    expect(scene.get(asNodeId('a'))).toBeDefined();
  });

  it('refuses inside untracked, and leaves batches grouping edits afterward', () => {
    const { scene, add } = makeScene();
    add('a');
    const json = scene.toJSON();

    expect(() => scene.untracked(() => scene.loadState(json))).toThrow(/loadState/);
    expect(scene.get(asNodeId('a'))).toBeDefined();

    const depth = scene.history.undoDepth();
    scene.batch('two', () => { add('b'); add('c'); });
    expect(scene.history.undoDepth()).toBe(depth + 1);
    scene.undo();
    expect(scene.get(asNodeId('b'))).toBeUndefined();
    expect(scene.get(asNodeId('c'))).toBeUndefined();
  });

  it('refuses inside a batch, which keeps its own edits', () => {
    const { scene, add } = makeScene();
    const json = scene.toJSON();

    scene.batch('adds', () => {
      add('a');
      expect(() => scene.loadState(json)).toThrow(/loadState/);
    });
    expect(scene.get(asNodeId('a'))).toBeDefined();
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(scene.get(asNodeId('a'))).toBeUndefined();
  });

  it('drops selected ids and overrides the loaded document does not carry over', () => {
    const { scene, add } = makeScene();
    add('a');
    const onlyA = scene.toJSON();
    add('b');
    scene.setSelection([asNodeId('a'), asNodeId('b')]);
    scene.overrides.set(asNodeId('a'), { alpha: 0.5 });

    scene.loadState(onlyA);
    expect(scene.getSelection()).toEqual([asNodeId('a')]);
    expect(scene.overrides.ids()).toEqual([]);
  });

  it('drops a selected id the loaded document puts on a locked layer', () => {
    const scene = createScene<{ label: string }, 'base' | 'art'>({ systemLayers: [{ id: 'base' }, { id: 'art' }] });
    const add = (id: string, layer: 'base' | 'art') =>
      scene.add({ id: asNodeId(id), kind: 'mark', layer, pose: { ...POSE }, data: { label: id } });
    add('free', 'base');
    add('art', 'art');
    scene.setLayerLocked('art', true);
    const locked = scene.toJSON();
    scene.setLayerLocked('art', false);
    scene.setSelection([asNodeId('free'), asNodeId('art')]);

    scene.loadState(locked);
    expect(scene.isLocked(asNodeId('art'))).toBe(true);
    expect(scene.getSelection()).toEqual([asNodeId('free')]);
  });

  it('leaves the document it had when the snapshot cannot be built', () => {
    const { scene, add } = makeScene();
    add('a');
    scene.setPose(asNodeId('a'), { ...POSE, x: 5 });
    const good = scene.toJSON();
    const bad = {
      ...good,
      nodes: [{ id: 'b', kind: 'mark' as const, layer: 'default' as const, pose: POSE, data: { label: 'b' }, parent: 'missing' }],
    };

    expect(() => scene.loadState(bad)).toThrow(/missing/);
    expect(scene.toJSON()).toEqual(good);
    expect(scene.history.undoDepth()).toBe(2);
  });

  it('clears history once the loaded document is built, so a history listener edits that document', () => {
    const { scene, add } = makeScene();
    add('a');
    add('b');
    const json = scene.toJSON();
    scene.remove(asNodeId('b'));
    const seen: boolean[] = [];
    let armed = true;
    scene.history.subscribe(() => {
      if (!armed) return;
      armed = false;
      seen.push(scene.get(asNodeId('b')) !== undefined);
      if (scene.get(asNodeId('b')) === undefined) add('b');
      add('extra');
    });
    let notified = 0;
    scene.subscribe(() => { notified++; });

    expect(() => scene.loadState(json)).not.toThrow();
    expect(seen).toEqual([true]);
    expect(scene.get(asNodeId('extra'))).toBeDefined();
    expect(scene.history.undoDepth()).toBe(1);
    expect(notified).toBe(1);
    scene.undo();
    expect(scene.get(asNodeId('extra'))).toBeUndefined();
    expect(scene.get(asNodeId('b'))).toBeDefined();
  });
});

describe('Scene — loadState tells view-state listeners once the load is done', () => {
  it.each(['scroll', 'overrides'] as const)('a %s listener reads the loaded document, and a journal it opens is on its history', (store) => {
    const { scene, add } = makeScene();
    add('b');
    const loaded = scene.toJSON();
    scene.remove(asNodeId('b'));
    add('a');
    if (store === 'scroll') scene.scroll.set(asNodeId('a'), { x: 4, y: 0 });
    else scene.overrides.set(asNodeId('a'), { pose: { ...POSE, x: 9 } });
    const read: boolean[] = [];
    const held: { journal?: ReturnType<typeof scene.history.beginJournal> } = {};
    scene[store].subscribe(() => {
      read.push(scene.get(asNodeId('b')) !== undefined);
      held.journal ??= scene.history.beginJournal({ label: 'opened by a listener' });
    });
    scene.loadState(loaded);
    expect(read).toEqual([true]);
    expect(scene.history.openJournals()).toEqual([held.journal]);
    scene.setPose(asNodeId('b'), { ...POSE, x: 3 });
    held.journal?.cancel();
    expect(scene.get(asNodeId('b'))!.pose.x).toBe(0);
  });
});
