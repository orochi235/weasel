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

it('reuses color and picking targets across alternating frames and retires idle picking targets', () => {
  const rec = createGLRecorder();
  const targets = new EffectTargets(webglDevice(rec.gl));
  targets.reclaim('color');
  const color = targets.acquire(100, 100);
  targets.reclaim('id');
  const plainPick = targets.acquire(50, 50);
  const pick = targets.acquire(100, 100, true);
  targets.reclaim('color');
  expect(targets.acquire(100, 100)).toBe(color);
  targets.reclaim('id');
  expect(targets.acquire(50, 50)).toBe(plainPick);
  expect(targets.acquire(100, 100, true)).toBe(pick);
  for (let i = 0; i < 4; i++) {
    targets.reclaim('color');
    targets.acquire(100, 100);
  }
  expect(rec.calls.filter((c) => c.name === 'deleteFramebuffer')).toHaveLength(2);
});
