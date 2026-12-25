import { describe, expect, it } from 'vitest';
import { POSE, makeScene } from './testing/makeScene';

describe('Scene.update', () => {
  it('refuses a patch with no data, leaving the node and the history as they were', () => {
    const scene = makeScene();
    const id = scene.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const version = scene.getVersion();
    expect(() => scene.update(id, { pose: { ...POSE, width: 60 } } as never)).toThrow(/setPose/);
    expect(scene.get(id)!.data).toEqual({ label: 'a' });
    expect(scene.get(id)!.pose).toEqual(POSE);
    expect(scene.getVersion()).toBe(version);
  });

  it('writes data it is handed, undefined included', () => {
    const scene = makeScene();
    const id = scene.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    scene.update(id, { data: { label: 'b' } });
    expect(scene.get(id)!.data).toEqual({ label: 'b' });
    scene.update(id, { data: undefined as never });
    expect(scene.get(id)!.data).toBeUndefined();
    scene.undo();
    expect(scene.get(id)!.data).toEqual({ label: 'b' });
  });
});
