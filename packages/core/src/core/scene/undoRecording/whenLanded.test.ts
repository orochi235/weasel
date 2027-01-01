import { describe, expect, it, vi } from 'vitest';
import { createScene } from '../scene';
import { createEditingSession } from '../sessions/editingSession';
import { sceneMutators } from '../store/sceneMutators';
import { createSetPoseOp } from '../../ops';
import type { RectPose } from '../types';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: {} });
  const heard: string[] = [];
  /** Register both hooks, each logging itself under `name`. */
  const wait = (name: string) => scene.whenLanded({
    commit: () => heard.push(`${name} landed`), revert: () => heard.push(`${name} reverted`),
  });
  const x = () => scene.get(id)!.pose.x;
  const fail = () => { throw new Error('no'); };
  return { scene, id, heard, wait, x, fail };
}

describe('scene.whenLanded', () => {
  it('commits at once outside any edit, a throw reaching the caller', () => {
    const { scene, heard, wait, fail } = setup();
    wait('a');
    expect(heard).toEqual(['a landed']);
    expect(() => scene.whenLanded({ commit: fail })).toThrow('no');
  });

  it('waits for the outermost batch, once its entry is recorded and before subscribers hear', () => {
    const { scene, id, heard, wait } = setup();
    const depth = scene.history.undoDepth();
    scene.subscribe(() => heard.push('notified'));
    scene.batch('outer', () => {
      wait('a');
      scene.batch('inner', () => { scene.setPose(id, box(1)); wait('b'); });
      scene.whenLanded({ commit: () => heard.push(`depth ${scene.history.undoDepth() - depth}`) });
      heard.push('body over');
    });
    expect(heard).toEqual(['body over', 'a landed', 'b landed', 'depth 1', 'notified']);
  });

  it('reverts newest first once the scene is as it was, and commits nothing', () => {
    const { scene, id, heard, wait, x, fail } = setup();
    expect(() => scene.batch('outer', () => {
      scene.whenLanded({ revert: () => heard.push(`x ${x()}`) });
      wait('a');
      scene.batch('inner', () => { scene.setPose(id, box(1)); wait('b'); });
      fail();
    })).toThrow('no');
    expect(heard).toEqual(['b reverted', 'a reverted', 'x 0']);
    scene.setPose(id, box(2));
    expect(heard).toHaveLength(3);
  });

  it('reverts a nested batch whose throw is caught before the outer one goes on, and commits the rest', () => {
    const { scene, id, heard, wait, fail } = setup();
    scene.batch('outer', () => {
      wait('a');
      try {
        scene.batch('inner', () => { wait('b'); scene.setPose(id, box(1)); fail(); });
      } catch { heard.push('caught'); }
      wait('c');
    });
    expect(heard).toEqual(['b reverted', 'caught', 'a landed', 'c landed']);
  });

  it('waits through untracked, applyBatch, a registered op, an undo, and a redo', () => {
    const { scene, id, heard, wait } = setup();
    scene.batch('outer', () => { scene.untracked(() => wait('a')); heard.push('in batch'); });
    expect(heard.splice(0)).toEqual(['in batch', 'a landed']);
    scene.untracked(() => { wait('b'); heard.push('in untracked'); });
    expect(heard.splice(0)).toEqual(['in untracked', 'b landed']);
    scene.registerOp('note', { apply: () => { wait('do'); heard.push('ran'); }, revert: () => { wait('undo'); heard.push('ran back'); } });
    scene.recordOp({ kind: 'note', payload: 1 });
    expect(heard.splice(0)).toEqual(['ran', 'do landed']);
    scene.undo();
    expect(heard.splice(0)).toEqual(['ran back', 'undo landed']);
    scene.redo();
    expect(heard.splice(0)).toEqual(['ran', 'do landed']);
    const op = createSetPoseOp({ id, from: box(0), to: box(4) });
    scene.applyBatch([{ ...op, apply: (a) => { wait('op'); return op.apply(a); } }], 'Move', sceneMutators(scene));
    expect(heard).toEqual(['op landed']);
  });

  it('drops what an op registers while a failed edit is taken back', () => {
    const { scene, heard, wait, fail } = setup();
    scene.registerOp('note', { apply: () => wait('do'), revert: () => wait('undo') });
    expect(() => scene.batch('b', () => { scene.recordOp({ kind: 'note', payload: 1 }); fail(); })).toThrow('no');
    expect(heard).toEqual(['do reverted']);
  });

  it('makes an edit a hook makes one of its own, or part of the edit still open', () => {
    const { scene, id, x, fail } = setup();
    const depth = scene.history.undoDepth();
    scene.batch('outer', () => {
      scene.setPose(id, box(1));
      scene.whenLanded({ commit: () => scene.setPose(id, box(2)) });
    });
    expect([x(), scene.history.undoDepth() - depth]).toEqual([2, 2]);
    scene.undo();
    expect(x()).toBe(1);
    expect(() => scene.batch('fails', () => {
      scene.whenLanded({ revert: () => scene.setPose(id, box(3)) });
      fail();
    })).toThrow('no');
    expect(x()).toBe(3);
    scene.undo();
    expect(x()).toBe(1);
    expect(() => scene.batch('outer', () => {
      try {
        scene.batch('inner', () => { scene.whenLanded({ revert: () => scene.setPose(id, box(4)) }); fail(); });
      } catch { /* goes on */ }
      expect(x()).toBe(4);
      fail();
    })).toThrow('no');
    expect(x()).toBe(1);
  });

  it('logs a hook that throws and runs the rest', () => {
    const { scene, heard, wait, fail } = setup();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    scene.batch('b', () => { scene.whenLanded({ commit: fail }); wait('a'); });
    expect(heard).toEqual(['a landed']);
    expect(logged).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });

  it('answers through an editing session, read-only or not', () => {
    const { scene, heard } = setup();
    const session = createEditingSession(scene, { readOnly: true });
    session.batch('b', () => { session.whenLanded({ commit: () => heard.push('landed') }); heard.push('body'); });
    expect(heard).toEqual(['body', 'landed']);
  });
});
