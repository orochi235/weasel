/** A target's allocation, and a resolve's intermediate copy, either succeed whole or free what they made and throw. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { WebGLDevice } from './WebGLDevice';

function setup() {
  const rec = createGLRecorder();
  const gpu = new WebGLDevice(rec.gl);
  gpu.beginFrame();
  const gl = rec.gl as unknown as Record<string, unknown>;
  /** Answer `value` from the `nth` call to `name` from now, and what the recorder would from every other. */
  const fail = (name: string, value: unknown, nth = 1): void => {
    const real = gl[name] as (...args: unknown[]) => unknown;
    let calls = 0;
    gl[name] = (...args: unknown[]) => (++calls === nth ? value : real(...args));
  };
  const named = (name: string) => rec.calls.filter((c) => c.name === name);
  /** Handles made and not yet deleted. */
  const alive = () => ['Texture', 'Renderbuffer', 'Framebuffer'].flatMap((kind) => {
    const deleted = named(`delete${kind}`).map((c) => (c.args[0] as { __id: string }).__id);
    return named(`create${kind}`).map((c) => (c.result as { __id: string }).__id).filter((id) => !deleted.includes(id));
  });
  return { rec, gpu, fail, named, alive };
}

const INCOMPLETE = 0x8CD6;

describe('a WebGL target that cannot be allocated', () => {
  it.each([
    ['its ids texture', 'createTexture', null, 2],
    ['its stencil', 'createRenderbuffer', null, 1],
    ['its framebuffer', 'createFramebuffer', null, 1],
    ['a complete framebuffer', 'checkFramebufferStatus', INCOMPLETE, 1],
  ] as const)('throws without %s, frees what it made, and is made on a retry', (_, name, value, nth) => {
    const { gpu, fail, named, alive } = setup();
    fail(name, value, nth);
    const desc = { width: 8, height: 8, ids: true, stencil: true };
    expect(() => gpu.createTarget(desc)).toThrow();
    expect(alive()).toEqual([]);
    if (name === 'createFramebuffer') expect(named('framebufferTexture2D')).toEqual([]);
    expect(gpu.createTarget(desc).ids).not.toBeNull();
    expect(alive()).toHaveLength(4);
  });
});

describe('a multisampled resolve whose intermediate copy cannot be allocated', () => {
  it.each([
    ['createRenderbuffer', null],
    ['createFramebuffer', null],
    ['checkFramebufferStatus', INCOMPLETE],
  ] as const)('throws on %s before touching either target, and resolves on a retry', (name, value) => {
    const { rec, gpu, fail, named, alive } = setup();
    const source = gpu.createTarget({ width: 8, height: 8, samples: 4 });
    const dest = gpu.createTarget({ width: 16, height: 16 });
    gpu.generateMipmaps(dest.color!);
    gpu.setScissor({ x: 1, y: 2, width: 3, height: 4 });
    const before = alive();
    const bytes = source.bytes;
    rec.reset();
    fail(name, value);
    expect(() => gpu.resolve(source, dest, 8, 8, 4, 4)).toThrow();
    for (const call of ['blitFramebuffer', 'invalidateFramebuffer', 'disable', 'texParameteri']) expect(named(call)).toEqual([]);
    expect(alive()).toEqual([]);
    expect(source.bytes).toBe(bytes);
    gpu.resolve(source, dest, 8, 8, 4, 4);
    expect(named('blitFramebuffer')).toHaveLength(2);
    expect(named('invalidateFramebuffer')).toHaveLength(1);
    expect(before).toHaveLength(4);
  });
});
