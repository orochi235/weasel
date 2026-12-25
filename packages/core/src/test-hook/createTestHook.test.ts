import { describe, it, expect, vi } from 'vitest';
import { createTestHook } from './createTestHook';
import type { TestHookRefs } from './types';
import { createScene } from '../core/scene/scene';
import { asNodeId, type RectPose } from '../core/scene/types';

function refs(overrides: Partial<TestHookRefs> = {}): TestHookRefs {
  const fakeScene = { toJSON: () => ({ version: 1, systemLayers: [], nodes: [] }) } as never;
  return {
    getScene: () => fakeScene,
    getSelectionIds: () => [],
    getView: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
    getActiveToolId: () => null,
    ...overrides,
  };
}

describe('createTestHook', () => {
  it('ready resolves only after _markReady is called', async () => {
    const hook = createTestHook(refs());
    let resolved = false;
    void hook.ready.then(() => { resolved = true; });
    await Promise.resolve();
    expect(resolved).toBe(false);
    hook._markReady();
    await hook.ready;
    expect(resolved).toBe(true);
  });

  it('getScene returns the serialized snapshot', () => {
    const hook = createTestHook(refs());
    expect(hook.getScene()).toEqual({ version: 1, systemLayers: [], nodes: [] });
  });

  it('getScene throws if scene is not mounted', () => {
    const hook = createTestHook(refs({ getScene: () => null }));
    expect(() => hook.getScene()).toThrow(/scene not mounted/i);
  });

  it('getSelection returns a copy the caller can change without touching the source', () => {
    const ids = ['a'];
    const hook = createTestHook(refs({ getSelectionIds: () => ids }));
    const first = hook.getSelection();
    expect(first).toEqual(['a']);
    first.push('mine');
    expect(ids).toEqual(['a']);
    ids.push('b');
    expect(hook.getSelection()).toEqual(['a', 'b']);
  });

  it('probe returns undefined for unknown names', () => {
    const hook = createTestHook(refs());
    expect(hook.probe('nope')).toBeUndefined();
  });

  it('registered probes return their fn value; disposer unregisters', () => {
    const hook = createTestHook(refs());
    const fn = vi.fn(() => 42);
    const dispose = hook.registerProbe('answer', fn);
    expect(hook.probe<number>('answer')).toBe(42);
    expect(fn).toHaveBeenCalledTimes(1);
    dispose();
    expect(hook.probe('answer')).toBeUndefined();
  });

  it('getScene hands out a copy: writing to a typed array in it leaves the scene\'s own as it was', () => {
    const A = asNodeId('a');
    const scene = createScene<{ bytes: Float32Array }, 'l', RectPose>({
      systemLayers: [{ id: 'l' }],
      initial: [{ id: A, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { bytes: new Float32Array([1, 2]) } }],
    });
    const hook = createTestHook(refs({ getScene: () => scene as never }));
    const snap = hook.getScene() as unknown as { nodes: { data: { bytes: Float32Array } }[] };
    snap.nodes[0].data.bytes[0] = 9;
    expect(scene.get(A)!.data.bytes[0]).toBe(1);
  });

  it('disposing an earlier registration of the same getter leaves the later one answering', () => {
    const hook = createTestHook(refs());
    const fn = () => 7;
    const first = hook.registerProbe('p', fn);
    const second = hook.registerProbe('p', fn);
    first();
    expect(hook.probe<number>('p')).toBe(7);
    second();
    expect(hook.probe('p')).toBeUndefined();
  });
});
