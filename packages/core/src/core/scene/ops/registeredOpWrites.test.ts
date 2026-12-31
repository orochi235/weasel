/**
 * A registered op whose handler writes the scene through its methods is one undo step: its revert undoes those
 * writes, so they go in no entry of their own.
 */
import { describe, expect, it } from 'vitest';
import { POSE, makeScene } from '../testing/makeScene';

function setup() {
  const scene = makeScene();
  const id = scene.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
  scene.history.clear();
  scene.registerOp<{ from: string; to: string }>('app:relabel', {
    apply: ({ to }) => scene.update(id, { data: { label: to } }),
    revert: ({ from }) => scene.update(id, { data: { label: from } }),
  });
  scene.registerOp<number>('app:shift', {
    apply: (dx) => scene.setPose(id, { ...scene.get(id)!.pose, x: scene.get(id)!.pose.x + dx }),
    revert: (dx) => scene.setPose(id, { ...scene.get(id)!.pose, x: scene.get(id)!.pose.x - dx }),
  });
  scene.registerOp<string>('app:boom', {
    apply: (to) => { scene.update(id, { data: { label: to } }); throw new Error('boom'); },
    revert: () => {},
  });
  return { scene, label: () => scene.get(id)!.data.label, x: () => scene.get(id)!.pose.x };
}

describe.each(['bare', 'batched'] as const)('a registered op writing through scene methods, %s', (how) => {
  const run = (scene: ReturnType<typeof setup>['scene'], fn: () => void) => (how === 'bare' ? fn() : scene.batch('Edit', fn));

  it('takes one undo step for an absolute op, through undo and redo', () => {
    const { scene, label } = setup();
    run(scene, () => scene.recordOp({ kind: 'app:relabel', payload: { from: 'a', to: 'b' } }));
    expect(label()).toBe('b');
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(label()).toBe('a');
    expect(scene.canUndo()).toBe(false);
    scene.redo();
    expect(label()).toBe('b');
  });

  it('applies a relative op once on redo', () => {
    const { scene, x } = setup();
    const origins: string[] = [];
    scene.onPoseWrite((writes) => origins.push(...writes.map((write) => write.origin)));
    run(scene, () => scene.recordOp({ kind: 'app:shift', payload: 5 }));
    origins.length = 0;
    expect(x()).toBe(5);
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(x()).toBe(0);
    scene.redo();
    expect(x()).toBe(5);
    expect(origins).toEqual(['undo', 'redo']);
  });

  it('takes back the write a handler made before it threw', () => {
    const { scene, label } = setup();
    if (how === 'bare') {
      expect(() => scene.recordOp({ kind: 'app:boom', payload: 'b' })).toThrow('boom');
    } else {
      scene.batch('Edit', () => {
        expect(() => scene.recordOp({ kind: 'app:boom', payload: 'b' })).toThrow('boom');
      });
    }
    expect(label()).toBe('a');
    expect(scene.history.undoDepth()).toBe(0);
  });
});
