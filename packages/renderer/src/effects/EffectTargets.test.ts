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

describe('the cap on pooled bytes', () => {
  const MB = 1024 * 1024;
  // 512 × 256 pixels of color and stencil.
  const SIDE = 512;

  function pool(maxBytes: number) {
    const gpu = webglDevice(createGLRecorder().gl);
    let bytes = 0;
    let made = 0;
    const create = gpu.createTarget.bind(gpu);
    const remove = gpu.deleteTarget.bind(gpu);
    gpu.createTarget = (desc) => {
      const t = create(desc);
      bytes += t.bytes;
      made++;
      return t;
    };
    gpu.deleteTarget = (t) => {
      bytes -= t.bytes;
      remove(t);
    };
    return { targets: new EffectTargets(gpu, maxBytes), bytes: () => bytes, made: () => made };
  }

  it('holds a frame of many sizes to the cap plus what is on loan', () => {
    const { targets, bytes } = pool(8 * MB);
    for (let frame = 0; frame < 3; frame++) {
      targets.reclaim();
      const outer = targets.acquire(1024, 1024);
      for (let i = 1; i <= 40; i++) {
        const own = targets.acquire(SIDE, 64 * (i % 20 + 1));
        expect(bytes()).toBeLessThanOrEqual(8 * MB + outer.target.bytes + own.target.bytes);
        targets.release(own);
      }
      targets.release(outer);
    }
  });

  it('frees the target released longest ago for a new size, and never one on loan', () => {
    const { targets, made } = pool(3 * MB);
    const held = targets.acquire(SIDE, 256);
    const a = targets.acquire(SIDE, 255);
    const b = targets.acquire(SIDE, 254);
    targets.release(b);
    targets.release(a);
    const c = targets.acquire(SIDE, 253);
    targets.release(c);
    expect(made()).toBe(4);
    expect(targets.acquire(SIDE, 255)).toBe(a);
    targets.release(held);
    expect(targets.acquire(SIDE, 256)).toBe(held);
    targets.acquire(SIDE, 254);
    expect(made()).toBe(5);
  });

  it('keeps the order of release across frames, those still on loan last', () => {
    const { targets } = pool(3 * MB);
    const a = targets.acquire(SIDE, 256);
    const b = targets.acquire(SIDE, 255);
    const c = targets.acquire(SIDE, 254);
    targets.release(c);
    targets.release(b);
    targets.reclaim();
    targets.acquire(SIDE, 253);
    expect(targets.acquire(SIDE, 255)).toBe(b);
    expect(targets.acquire(SIDE, 256)).toBe(a);
  });

  /** Targets made in each of `frames` frames borrowing and releasing `heights` in turn. */
  function madePerFrame(p: ReturnType<typeof pool>, heights: readonly number[], frames: number): number[] {
    return Array.from({ length: frames }, () => {
      const before = p.made();
      p.targets.reclaim();
      for (const h of heights) p.targets.release(p.targets.acquire(SIDE, h));
      return p.made() - before;
    });
  }

  it('rebuilds only what does not fit of a frame that repeats itself', () => {
    // Ten targets of about 1 MB under a cap that holds nine.
    const heights = Array.from({ length: 10 }, (_, i) => 256 - i);
    expect(madePerFrame(pool(9 * MB), heights, 8).slice(-4).every((n) => n <= 2)).toBe(true);
  });

  it('keeps a size the repeating frame still needs', () => {
    const heights = Array.from({ length: 10 }, (_, i) => [200, 256 - i]).flat();
    expect(madePerFrame(pool(8 * MB), heights, 8).slice(-4).every((n) => n <= 5)).toBe(true);
  });

  it('frees the last frame\'s sizes once the frame has changed', () => {
    const p = pool(4 * MB);
    madePerFrame(p, [256, 255, 254, 253], 3);
    expect(madePerFrame(p, [240, 239, 240, 239, 240, 239], 1)).toEqual([2]);
  });

  it('makes a target larger than the cap, freeing everything released', () => {
    const { targets, bytes } = pool(MB);
    targets.release(targets.acquire(SIDE, 256));
    const big = targets.acquire(1024, 1024);
    expect(bytes()).toBe(big.target.bytes);
  });

  it('a bake that frees a frame\'s target leaves the rest of the frame\'s pooled', () => {
    const { targets, bytes } = pool(2 * MB);
    const a = targets.acquire(SIDE, 256);
    const b = targets.acquire(SIDE, 255);
    targets.release(a);
    targets.release(b);
    targets.beginBake();
    targets.release(targets.acquire(SIDE, 200));
    targets.endBake();
    expect(bytes()).toBe(b.target.bytes);
    expect(targets.acquire(SIDE, 255)).toBe(b);
  });
});
