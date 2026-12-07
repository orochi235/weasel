import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { EffectTargets } from './EffectTargets';

describe('EffectTargets around a tile bake', () => {
  it('frees what a bake made and takes back what it left on loan, keeping the frame\'s', () => {
    const rec = createGLRecorder();
    const targets = new EffectTargets(webglDevice(rec.gl));
    targets.release(targets.acquire(100, 100));
    const deletes = () => rec.calls.filter((c) => c.name === 'deleteFramebuffer').length;
    targets.beginBake();
    targets.acquire(100, 100);
    targets.acquire(64, 64);
    targets.endBake();
    expect(deletes()).toBe(1);
    // The frame's target is free again and still counts as borrowed by the frame before.
    const again = targets.acquire(100, 100);
    expect(deletes()).toBe(1);
    targets.release(again);
    targets.reclaim();
    expect(deletes()).toBe(1);
  });
});
