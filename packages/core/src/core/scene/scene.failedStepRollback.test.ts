import { describe, expect, it, vi } from 'vitest';
import type { Op } from '@weasel-js/history';
import { createScene } from './scene';
import { asNodeId, type RectPose } from './types';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const N = asNodeId('n');

/** A scene holding `n`, previewed and scrolled, and a registered kind that removes `n` and throws once armed. */
function setup() {
  const scene = createScene<{ label: string }, 'main'>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: N, kind: 'group', layer: 'main', pose: box(0), data: { label: 'n' } });
  scene.history.clear();
  const armed = { on: false };
  const drop = (): void => {
    if (!armed.on) return;
    scene.remove(N);
    throw new Error('refused');
  };
  scene.registerOp('app:drop', { apply: drop, revert: drop });
  const view = () => {
    scene.overrides.set(N, { pose: box(50) });
    scene.scroll.set(N, { x: 5, y: 0 });
  };
  const kept = () => {
    expect(scene.get(N)).toBeDefined();
    expect(scene.overrides.read(N)?.pose).toEqual(box(50));
    expect(scene.scroll.get(N)).toEqual({ x: 5, y: 0 });
  };
  return { scene, armed, view, kept };
}

describe('a failed engine step keeps the view state of the nodes its rollback restores', () => {
  it('replay', () => {
    const { scene, armed, view, kept } = setup();
    armed.on = true;
    view();
    const heard = vi.fn();
    scene.subscribe(heard);
    expect(() => scene.replay([{ name: 'app:drop', args: null }])).toThrow('refused');
    kept();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('undo', () => {
    const { scene, armed, view, kept } = setup();
    scene.recordOp({ kind: 'app:drop', payload: null });
    armed.on = true;
    view();
    const heard = vi.fn();
    scene.subscribe(heard);
    expect(() => scene.undo()).toThrow('refused');
    kept();
    expect([scene.history.undoDepth(), scene.history.redoDepth()]).toEqual([1, 0]);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('history.applyOps', () => {
    const { scene, view, kept } = setup();
    view();
    const op: Op = { apply: () => { scene.remove(N); throw new Error('refused'); }, invert: () => op };
    expect(() => scene.history.applyOps([op], 'drop')).toThrow('refused');
    kept();
    expect(scene.history.undoDepth()).toBe(0);
  });
});

describe('a failed engine step whose rollback writes through scene methods', () => {
  /** A kind whose halves write `n`'s label through `scene.update`, and a kind that always throws. */
  const labeled = () => {
    const s = setup();
    const { scene } = s;
    const calls = { apply: 0, revert: 0 };
    scene.registerOp<{ from: string; to: string }>('app:label', {
      apply: (p) => { calls.apply++; scene.update(N, { data: { label: p.to } }); },
      revert: (p) => { calls.revert++; scene.update(N, { data: { label: p.from } }); },
    });
    scene.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => { throw new Error('refused'); } });
    return { ...s, calls };
  };

  it('replay records nothing, and leaves undo and redo as they were', () => {
    const { scene } = labeled();
    scene.update(N, { data: { label: 'mine' } });
    scene.undo();
    const entries = scene.historyEntries();
    expect(() => scene.replay([
      { name: 'app:label', args: { from: 'n', to: 'theirs' } },
      { name: 'app:refuse', args: null },
    ])).toThrow('refused');
    expect(scene.get(N)!.data.label).toBe('n');
    expect(scene.historyEntries()).toEqual(entries);
    expect([scene.history.undoDepth(), scene.history.redoDepth()]).toEqual([0, 1]);
  });

  it('a bare registered op whose apply throws after writing records nothing', () => {
    const { scene } = labeled();
    scene.registerOp<string>('app:labelThenRefuse', {
      apply: (to) => { scene.update(N, { data: { label: to } }); throw new Error('refused'); },
      revert: () => {},
    });
    expect(() => scene.recordOp({ kind: 'app:labelThenRefuse', payload: 'x' })).toThrow('refused');
    expect(scene.get(N)!.data.label).toBe('n');
    expect(scene.history.undoDepth()).toBe(0);
  });
});
