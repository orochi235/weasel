import { describe, expect, it } from 'vitest';
import { createScene } from '../scene';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { createOpRegistry } from 'core/ops/registry';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

interface App { count: number }

/** Sets the app's count, and nothing in the scene. */
const setCount = (from: number, to: number): Op => ({
  name: 'app:count', args: { from, to }, coalesceKey: 'count',
  apply: (app) => { (app as App).count = to; },
  invert: () => setCount(to, from),
});

function setup(options: { coalesceWindowMs?: number } = {}) {
  const opRegistry = createOpRegistry();
  opRegistry.register('app:count', (args) => {
    const { from, to } = args as { from: number; to: number };
    return setCount(from, to);
  });
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], opRegistry, ...options });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {} }) as NodeId;
  const app: App = { count: 0 };
  /** Moves the node and counts the move, naming the count as its outside part. */
  const move = (from: number, to: number): Op => ({
    coalesceKey: 'move',
    apply: (a) => { scene.setPose(id, box(to)); (a as App).count = to; },
    invert: () => move(to, from),
    external: () => setCount(from, to),
  });
  const state = () => [scene.get(id)!.pose.x, app.count];
  return { scene, id, app, move, state, opRegistry };
}

const fails: Op = { apply: () => { throw new Error('no'); }, invert: () => fails };

describe('an op that writes the scene and state elsewhere', () => {
  it.each(['bare', 'batch', 'journal'] as const)('undoes and redoes both halves (%s)', (how) => {
    const { scene, app, move, state } = setup();
    if (how === 'journal') scene.history.beginJournal({ label: 'j' });
    const edit = () => scene.applyBatch([move(0, 5)], 'Move', app);
    if (how === 'batch') scene.batch('outer', edit);
    else edit();
    expect(state()).toEqual([5, 5]);
    for (let round = 0; round < 2; round++) {
      scene.undo();
      expect(state()).toEqual([0, 0]);
      scene.redo();
      expect(state()).toEqual([5, 5]);
    }
  });

  it('takes back both halves when the edit fails, bare, in a batch, and in a nested batch that is caught', () => {
    const { scene, app, move, state } = setup();
    const depth = scene.history.undoDepth();
    expect(() => scene.applyBatch([move(0, 5), fails], 'Move', app)).toThrow('no');
    expect(state()).toEqual([0, 0]);
    expect(() => scene.batch('outer', () => { scene.applyBatch([move(0, 5)], 'Move', app); throw new Error('no'); })).toThrow('no');
    expect(state()).toEqual([0, 0]);
    expect(scene.history.undoDepth()).toBe(depth);
    scene.batch('outer', () => {
      scene.applyBatch([move(0, 5)], 'Move', app);
      expect(() => scene.batch('inner', () => { scene.applyBatch([move(5, 9)], 'Move', app); throw new Error('no'); })).toThrow('no');
    });
    expect(state()).toEqual([5, 5]);
    scene.undo();
    expect(state()).toEqual([0, 0]);
  });

  it('takes back only the outside part it names, so a node removed since does not stop it', () => {
    const { scene, id, app, move, state } = setup();
    expect(() => scene.batch('outer', () => {
      scene.applyBatch([move(0, 5)], 'Move', app);
      scene.remove(id);
      throw new Error('no');
    })).toThrow('no');
    expect(state()).toEqual([0, 0]);
  });

  it('records no outside part it answers undefined for, and none for an apply that changed nothing', () => {
    const { scene, app, move, state } = setup();
    scene.applyBatch([{ ...move(0, 5), external: () => undefined }], 'Move', app);
    app.count = 1;
    scene.undo();
    expect(state()).toEqual([0, 1]);
    const depth = scene.history.undoDepth();
    scene.applyBatch([{ ...move(0, 5), apply: () => 'noop' }], 'Move', app);
    expect(scene.history.undoDepth()).toBe(depth);
  });

  it('coalesces both halves', () => {
    const { scene, app, move, state } = setup({ coalesceWindowMs: 10_000 });
    scene.applyBatch([move(0, 5)], 'Move', app);
    const depth = scene.history.undoDepth();
    scene.applyBatch([move(5, 9)], 'Move', app);
    expect(scene.history.undoDepth()).toBe(depth);
    scene.undo();
    expect(state()).toEqual([0, 0]);
    scene.redo();
    expect(state()).toEqual([9, 9]);
  });

  it('is saved with the history, and replays through the history adapter once restored', () => {
    const { scene, id, app, move, opRegistry } = setup();
    scene.applyBatch([move(0, 5)], 'Move', app);
    const other = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], opRegistry });
    other.loadState(JSON.parse(JSON.stringify(scene.toJSON())));
    const restored: App = { count: 5 };
    other.setHistoryAdapter(() => restored);
    other.restoreHistory(JSON.parse(JSON.stringify(scene.serializeHistory())));
    other.undo();
    expect([other.get(id)!.pose.x, restored.count]).toEqual([0, 0]);
    other.redo();
    expect([other.get(id)!.pose.x, restored.count]).toEqual([5, 5]);
  });
});
