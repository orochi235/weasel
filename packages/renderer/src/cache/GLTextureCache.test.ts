import { describe, it, expect, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { GLTextureCache } from './GLTextureCache';

const fakeImage = { width: 4, height: 4, data: new Uint8ClampedArray(64) } as ImageData;

describe('GLTextureCache', () => {
  it('upload() returns an opaque handle string', () => {
    const { gl } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    const handle = cache.upload('inter', fakeImage);
    expect(typeof handle).toBe('string');
    expect(handle).toBe('inter');
  });

  it('upload() calls createTexture, texImage2D', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    cache.upload('inter', fakeImage);
    expect(calls.some((c) => c.name === 'createTexture')).toBe(true);
    expect(calls.some((c) => c.name === 'texImage2D')).toBe(true);
  });

  it('texture() hands back what upload() made, and throws for an id never uploaded', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    cache.upload('inter', fakeImage);
    const made = calls.find((c) => c.name === 'createTexture')!.result;
    expect((cache.texture('inter') as unknown as { handle: unknown }).handle).toBe(made);
    expect(() => cache.texture('missing')).toThrow(/not uploaded/);
  });

  it('upload() for the same id is a no-op on second call (cached)', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    cache.upload('inter', fakeImage);
    const countAfterFirst = calls.filter((c) => c.name === 'createTexture').length;
    cache.upload('inter', fakeImage);
    const countAfterSecond = calls.filter((c) => c.name === 'createTexture').length;
    expect(countAfterFirst).toBe(countAfterSecond);
  });

  it('upload() sends a new source under an uploaded id into the same texture', () => {
    // A font variant registered again with { replace: true } keeps its id
    // and brings another atlas; its glyphs must sample the new pixels.
    const { gl, calls, reset } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    const next = { width: 4, height: 4, data: new Uint8ClampedArray(64) } as ImageData;
    cache.upload('inter|400|normal', fakeImage);
    reset();
    cache.upload('inter|400|normal', next);
    const uploads = calls.filter((c) => c.name === 'texImage2D');
    expect(uploads.length).toBe(1);
    expect(uploads[0].args.at(-1)).toBe(next);
    expect(calls.filter((c) => c.name === 'createTexture').length).toBe(0);
  });

  it('re-applies the wrap mode when an already-uploaded id is claimed with a different one', () => {
    const { gl, calls, reset } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    // A registered image used first as a clamped shader texture, then as a
    // repeating pattern tile: the tile must not inherit CLAMP_TO_EDGE.
    cache.upload('tex_1', fakeImage);
    reset();
    cache.upload('tex_1', fakeImage, 'repeat');
    const wraps = calls.filter(
      (c) => c.name === 'texParameteri'
        && (c.args[1] === gl.TEXTURE_WRAP_S || c.args[1] === gl.TEXTURE_WRAP_T),
    );
    expect(wraps.map((c) => c.args[2])).toEqual([gl.REPEAT, gl.REPEAT]);
    expect(calls.filter((c) => c.name === 'createTexture').length).toBe(0);
  });

  it('does not touch texture parameters when the wrap mode is unchanged', () => {
    const { gl, calls, reset } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    cache.upload('tile', fakeImage, 'repeat');
    reset();
    cache.upload('tile', fakeImage, 'repeat');
    expect(calls.filter((c) => c.name === 'texParameteri').length).toBe(0);
  });

  it('has() returns true after upload, false otherwise', () => {
    const { gl } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    expect(cache.has('inter')).toBe(false);
    cache.upload('inter', fakeImage);
    expect(cache.has('inter')).toBe(true);
  });

  it('free() deletes every uploaded texture and clears the cache', () => {
    const { gl, calls, reset } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    cache.upload('a', fakeImage);
    cache.upload('b', fakeImage);
    reset();
    cache.free();
    expect(calls.filter((c) => c.name === 'deleteTexture').length).toBe(2);
    expect(cache.has('a')).toBe(false);
    expect(cache.has('b')).toBe(false);
  });

  describe('a registered texture', () => {
    const other = { width: 4, height: 4, data: new Uint8ClampedArray(64) } as ImageData;
    const live = (ids: string[], version: number) => ({
      getVersion: () => version,
      get: (id: string) => ids.includes(id) ? { source: fakeImage } : undefined,
    });

    it('uploads its pixels again, into the same texture, when its source changes', () => {
      const { gl, calls, reset } = createGLRecorder();
      const cache = new GLTextureCache(webglDevice(gl));
      cache.uploadRegistered('tex_1', fakeImage, 'repeat');
      reset();
      cache.uploadRegistered('tex_1', fakeImage, 'repeat');
      expect(calls.filter((c) => c.name === 'texImage2D').length).toBe(0);
      cache.uploadRegistered('tex_1', other, 'repeat');
      const uploads = calls.filter((c) => c.name === 'texImage2D');
      expect(uploads.length).toBe(1);
      expect(uploads[0].args.at(-1)).toBe(other);
      expect(calls.filter((c) => c.name === 'createTexture' || c.name === 'deleteTexture').length).toBe(0);
    });

    it.each([false, true])('uploads a new source for an image element (iframe: %s)', (foreign) => {
      const { gl, calls, reset } = createGLRecorder();
      const cache = new GLTextureCache(webglDevice(gl));
      const iframe = foreign ? document.body.appendChild(document.createElement('iframe')) : undefined;
      const img = (iframe?.contentDocument ?? document).createElement('img');
      expect(img instanceof HTMLImageElement).toBe(!foreign);
      let src = 'a.png';
      let complete = true;
      Object.defineProperty(img, 'currentSrc', { get: () => src });
      Object.defineProperty(img, 'complete', { get: () => complete });
      let naturalWidth = 8;
      Object.defineProperty(img, 'naturalWidth', { get: () => naturalWidth });
      cache.uploadRegistered('tex_img', img);
      reset();
      src = 'missing.png';
      complete = false;
      expect(cache.replaces('tex_img', img)).toBe(false);
      complete = true;
      naturalWidth = 0;
      expect(cache.replaces('tex_img', img)).toBe(false);
      cache.uploadRegistered('tex_img', img);
      expect(calls.filter((c) => c.name === 'texImage2D')).toEqual([]);
      src = 'b.png';
      naturalWidth = 8;
      expect(cache.replaces('tex_img', img)).toBe(true);
      cache.uploadRegistered('tex_img', img);
      cache.uploadRegistered('tex_img', img);
      expect(calls.filter((c) => c.name === 'texImage2D').length).toBe(1);
      reset();
      img.dispatchEvent(new Event('load'));
      expect(cache.replaces('tex_img', img)).toBe(true);
      cache.uploadRegistered('tex_img', img);
      cache.uploadRegistered('tex_img', img);
      expect(calls.filter((c) => c.name === 'texImage2D').length).toBe(1);
      iframe?.remove();
    });

    it('is deleted by a sweep once the registry no longer has its id', () => {
      const { gl, calls, reset } = createGLRecorder();
      const cache = new GLTextureCache(webglDevice(gl));
      cache.uploadRegistered('tex_1', fakeImage);
      cache.uploadRegistered('tex_2', fakeImage);
      cache.upload('atlas', fakeImage);
      const made = calls.filter((c) => c.name === 'createTexture').map((c) => c.result);
      reset();
      cache.sweep(live(['tex_2'], 1));
      const deleted = calls.filter((c) => c.name === 'deleteTexture');
      expect(deleted.map((c) => c.args[0])).toEqual([made[0]]);
      expect(cache.has('tex_1')).toBe(false);
      expect(cache.has('tex_2')).toBe(true);
      // Never in the registry, so never the sweep's to judge.
      expect(cache.has('atlas')).toBe(true);
    });

    it('is not walked again until the registry changes', () => {
      const { gl } = createGLRecorder();
      const cache = new GLTextureCache(webglDevice(gl));
      cache.uploadRegistered('tex_1', fakeImage);
      cache.sweep(live(['tex_1'], 1));
      let asked = 0;
      cache.sweep({ getVersion: () => 1, get: () => { asked++; return { source: fakeImage }; } });
      expect(asked).toBe(0);
    });

    it('is deleted by the next sweep when drawn after the registry dropped it', () => {
      // A command list built before `unregister` and drawn after the frame's sweep.
      const { gl } = createGLRecorder();
      const cache = new GLTextureCache(webglDevice(gl));
      cache.sweep(live([], 1));
      cache.uploadRegistered('stale', fakeImage);
      cache.sweep(live([], 1));
      expect(cache.has('stale')).toBe(false);
    });
  });

  it('writes an id\'s pixels again, with a warning, when a font atlas and a registered texture share it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { gl, calls, reset } = createGLRecorder();
      const cache = new GLTextureCache(webglDevice(gl));
      cache.upload('shared-alpha-id', fakeImage);
      reset();
      cache.uploadRegistered('shared-alpha-id', fakeImage);
      expect(calls.filter((c) => c.name === 'texImage2D').length).toBe(1);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/shared-alpha-id/));
      // The atlas took the id back, so a sweep that does not know it leaves it alone.
      cache.upload('shared-alpha-id', fakeImage);
      cache.sweep({ getVersion: () => 1, get: () => undefined });
      expect(cache.has('shared-alpha-id')).toBe(true);
    } finally {
      warn.mockRestore();
    }
  });

  it('replaces() says a registered upload rewrites a font atlas made from the same source', () => {
    const { gl } = createGLRecorder();
    const cache = new GLTextureCache(webglDevice(gl));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      cache.upload('shared', fakeImage);
      expect(cache.replaces('shared', fakeImage)).toBe(true);
      cache.uploadRegistered('shared', fakeImage);
      expect(cache.replaces('shared', fakeImage)).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });
});
