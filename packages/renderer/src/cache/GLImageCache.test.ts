import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { GLTextureCache } from './GLTextureCache';
import { GLImageCache, imageSourceInLatestFrame, maxImageTextureSide, releaseImageSource } from './GLImageCache';

/** The GL texture behind a cache's handle. */
const glOf = (tex: object): unknown => (tex as { handle: unknown }).handle;

const fakeImg1 = { width: 8, height: 8 } as ImageBitmap;
const fakeImg2 = { width: 4, height: 4 } as ImageBitmap;
// jsdom's vitest env may not have ImageData; use a duck-typed object.
const fakeImgData = { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) } as ImageData;

describe('GLImageCache', () => {
  it('upload() creates a texture and returns a GL texture handle', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    const tex = cache.upload(fakeImg1, fakeImgData);
    expect(tex).toBeTruthy();
    expect(calls.some((c) => c.name === 'createTexture')).toBe(true);
    expect(calls.some((c) => c.name === 'texImage2D')).toBe(true);
  });

  it('upload() is idempotent — second call for same identity skips createTexture', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    cache.upload(fakeImg1, fakeImgData);
    const countBefore = calls.filter((c) => c.name === 'createTexture').length;
    cache.upload(fakeImg1, fakeImgData);
    const countAfter = calls.filter((c) => c.name === 'createTexture').length;
    expect(countBefore).toBe(countAfter);
  });

  it('upload() for different identity creates separate textures', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    cache.upload(fakeImg1, fakeImgData);
    cache.upload(fakeImg2, fakeImgData);
    expect(calls.filter((c) => c.name === 'createTexture').length).toBe(2);
  });

  it('texture() hands back what upload() made, and counts it drawn this frame', () => {
    const { gl } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    const made = cache.upload(fakeImg1, fakeImgData);
    cache.beginFrame();
    expect(cache.drewInLatestFrame(fakeImg1)).toBe(false);
    expect(cache.texture(fakeImg1)).toBe(made);
    expect(cache.drewInLatestFrame(fakeImg1)).toBe(true);
  });

  it('a cache replacing another answers for the frame the old one drew', () => {
    const { gl } = createGLRecorder();
    const gpu = webglDevice(gl);
    const key = {};
    const old = new GLImageCache(gpu);
    old.beginFrame();
    old.upload(key, fakeImgData);
    old.dispose();
    const next = new GLImageCache(gpu, 'mipmap', old);
    expect(imageSourceInLatestFrame(key)).toBe(true);
    next.beginFrame();
    expect(imageSourceInLatestFrame(key)).toBe(false);
    next.dispose();
  });

  it('sets CLAMP_TO_EDGE wrap by default', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    cache.upload(fakeImg1, fakeImgData);
    const wrapCalls = calls.filter((c) => c.name === 'texParameteri');
    const hasClamp = wrapCalls.some((c) => c.args[2] === gl.CLAMP_TO_EDGE);
    expect(hasClamp).toBe(true);
  });
});

describe('releasing a source', () => {
  it('release() deletes the texture, and a later draw re-uploads', () => {
    const { gl, calls } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    const tex = cache.upload(fakeImg1, fakeImgData);
    cache.release(fakeImg1);
    expect(calls.filter((c) => c.name === 'deleteTexture').map((c) => c.args[0])).toEqual([glOf(tex)]);
    cache.upload(fakeImg1, fakeImgData);
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(2);
    cache.dispose();
  });

  it('releaseImageSource() reaches every live cache, and none that is disposed', () => {
    const a = createGLRecorder();
    const b = createGLRecorder();
    const cacheA = new GLImageCache(webglDevice(a.gl));
    const cacheB = new GLImageCache(webglDevice(b.gl));
    const key = {};
    cacheA.upload(key, fakeImgData);
    cacheB.upload(key, fakeImgData);
    cacheB.dispose();
    b.reset();
    releaseImageSource(key);
    expect(a.calls.some((c) => c.name === 'deleteTexture')).toBe(true);
    expect(b.calls.some((c) => c.name === 'deleteTexture')).toBe(false);
    cacheA.dispose();
  });

  it('dispose() deletes every texture it uploaded, once', () => {
    const rec = createGLRecorder();
    const cache = new GLImageCache(webglDevice(rec.gl));
    const t1 = cache.upload(fakeImg1, fakeImgData);
    const t2 = cache.upload(fakeImg2, fakeImgData);
    cache.release(fakeImg1);
    rec.reset();
    cache.dispose();
    cache.dispose();
    expect(rec.calls.filter((c) => c.name === 'deleteTexture').map((c) => c.args[0])).toEqual([glOf(t2)]);
    expect(t1).not.toBe(t2);
  });

  it('abandon() forgets its textures without deleting them', () => {
    const rec = createGLRecorder();
    const cache = new GLImageCache(webglDevice(rec.gl));
    cache.upload(fakeImg1, fakeImgData);
    rec.reset();
    cache.abandon();
    cache.dispose();
    expect(rec.calls.some((c) => c.name === 'deleteTexture')).toBe(false);
  });
});

describe('maxImageTextureSide', () => {
  it('is the smallest MAX_TEXTURE_SIZE among live caches', () => {
    const rec = createGLRecorder();
    const asked: unknown[] = [];
    const gl = new Proxy(rec.gl, {
      get: (t, p) => (p === 'getParameter'
        ? (pname: unknown) => { asked.push(pname); return 1024; }
        : Reflect.get(t, p)),
    });
    const small = new GLImageCache(webglDevice(gl));
    expect(asked).toEqual([rec.gl.MAX_TEXTURE_SIZE]);
    expect(maxImageTextureSide()).toBe(1024);
    small.dispose();
    expect(maxImageTextureSide()).toBeGreaterThan(1024);
  });
});

describe('minification: mipmap', () => {
  const minFilters = (rec: ReturnType<typeof createGLRecorder>): unknown[] => rec.calls
    .filter((c) => c.name === 'texParameteri' && c.args[1] === rec.gl.TEXTURE_MIN_FILTER)
    .map((c) => c.args[2]);

  it('generates mipmaps at upload, and a draw that asks for them samples through them', () => {
    const rec = createGLRecorder();
    const cache = new GLImageCache(webglDevice(rec.gl), 'mipmap');
    const key = {};
    cache.upload(key, {} as ImageBitmap);
    expect(rec.calls.map((c) => c.name)).toContain('generateMipmap');
    cache.setMinFilter(key, true);
    expect(minFilters(rec).at(-1)).toBe(rec.gl.LINEAR_MIPMAP_LINEAR);
  });

  it('a draw that does not ask for them keeps one bilinear tap', () => {
    const rec = createGLRecorder();
    const cache = new GLImageCache(webglDevice(rec.gl), 'mipmap');
    const key = {};
    cache.upload(key, {} as ImageBitmap);
    cache.setMinFilter(key, true);
    cache.setMinFilter(key, false);
    expect(minFilters(rec).at(-1)).toBe(rec.gl.LINEAR);
  });

  it("'linear' never builds them, whatever a draw asks", () => {
    const rec = createGLRecorder();
    const cache = new GLImageCache(webglDevice(rec.gl), 'linear');
    const key = {};
    cache.upload(key, {} as ImageBitmap);
    cache.setMinFilter(key, true);
    expect(rec.calls.map((c) => c.name)).not.toContain('generateMipmap');
    const minFilter = rec.calls.find(
      (c) => c.name === 'texParameteri' && c.args[1] === rec.gl.TEXTURE_MIN_FILTER,
    );
    expect(minFilter?.args[2]).toBe(rec.gl.LINEAR);
  });
});

describe('GLImageCache — a source the garbage collector reclaimed', () => {
  /** Stands in for the engine: records what was registered and lets the test
   *  play the collector. */
  function stubFinalizers() {
    const held = new Map<object, WebGLTexture>();
    let collected: (tex: WebGLTexture) => void = () => {};
    vi.stubGlobal('FinalizationRegistry', class {
      constructor(cb: (tex: WebGLTexture) => void) { collected = cb; }
      register(key: object, tex: WebGLTexture) { held.set(key, tex); }
      unregister(key: object) { return held.delete(key); }
    });
    return {
      held,
      collect(key: object) {
        const tex = held.get(key);
        held.delete(key);
        if (tex) collected(tex);
      },
    };
  }

  afterEach(() => { vi.unstubAllGlobals(); });

  it('deletes the texture at the next drain', () => {
    const gc = stubFinalizers();
    const { gl, calls } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    const tex = cache.upload(fakeImg1, fakeImgData);
    cache.upload(fakeImg2, fakeImgData);

    gc.collect(fakeImg1);
    expect(calls.filter((c) => c.name === 'deleteTexture')).toHaveLength(0);
    cache.drainPendingDeletes();
    const deletes = calls.filter((c) => c.name === 'deleteTexture');
    expect(deletes).toHaveLength(1);
    expect(deletes[0].args[0]).toBe(glOf(tex));

    cache.dispose();
    expect(calls.filter((c) => c.name === 'deleteTexture')).toHaveLength(2);
  });

  it('stops watching a source released by hand', () => {
    const gc = stubFinalizers();
    const { gl, calls } = createGLRecorder();
    const cache = new GLImageCache(webglDevice(gl));
    cache.upload(fakeImg1, fakeImgData);
    cache.release(fakeImg1);
    expect(gc.held.has(fakeImg1)).toBe(false);
    cache.drainPendingDeletes();
    expect(calls.filter((c) => c.name === 'deleteTexture')).toHaveLength(1);
    cache.dispose();
  });
});

describe('a cache never disposed', () => {
  it('stops answering once nothing holds it', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const key = {};
    (() => {
      const { gl } = createGLRecorder();
      new GLImageCache(webglDevice(gl)).upload(key, fakeImgData);
    })();
    expect(imageSourceInLatestFrame(key)).toBe(true);
    for (let i = 0; i < 5 && imageSourceInLatestFrame(key); i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      gc();
    }
    expect(imageSourceInLatestFrame(key)).toBe(false);
  });

  it('uploads afresh after dispose rather than handing back a deleted texture', () => {
    const rec = createGLRecorder();
    const cache = new GLImageCache(webglDevice(rec.gl));
    const before = cache.upload(fakeImg1, fakeImgData);
    cache.dispose();
    const after = cache.upload(fakeImg1, fakeImgData);
    expect(after).not.toBe(before);
    rec.reset();
    cache.dispose();
    expect(rec.calls.filter((c) => c.name === 'deleteTexture').map((c) => c.args[0])).toEqual([glOf(after)]);
  });

  it('answers releaseImageSource again once it uploads after dispose', () => {
    const rec = createGLRecorder();
    const cache = new GLImageCache(webglDevice(rec.gl));
    cache.upload(fakeImg1, fakeImgData);
    cache.dispose();
    const after = cache.upload(fakeImg2, fakeImgData);
    rec.reset();
    releaseImageSource(fakeImg2);
    expect(rec.calls.filter((c) => c.name === 'deleteTexture').map((c) => c.args[0])).toEqual([glOf(after)]);
    cache.dispose();
  });
});

it('forgets what it drew before a disposal once it uploads again', () => {
  const cache = new GLImageCache(webglDevice(createGLRecorder().gl));
  const [before, after] = [{}, {}];
  cache.beginFrame();
  cache.upload(before, fakeImgData);
  cache.dispose();
  cache.upload(after, fakeImgData);
  expect([before, after].map(imageSourceInLatestFrame)).toEqual([false, true]);
  cache.dispose();
});

it('tracks and releases a registered-only draw after disposal', () => {
  const { gl } = createGLRecorder();
  const cache = new GLImageCache(webglDevice(gl));
  cache.dispose();
  cache.beginFrame();
  const key = {};
  cache.noteDrawn(key);
  expect(imageSourceInLatestFrame(key)).toBe(true);
  releaseImageSource(key);
  expect(imageSourceInLatestFrame(key)).toBe(false);
  cache.dispose();
});

it.each(['image', 'registered'])('leaves a failed %s upload out of draw history', (kind) => {
  const { gl } = createGLRecorder();
  const gpu = webglDevice(gl);
  const cache = new GLImageCache(gpu);
  const textures = new GLTextureCache(gpu, (source) => cache.noteDrawn(source));
  const allocation = vi.spyOn(gpu, 'createTexture').mockImplementation(() => { throw new Error('allocation failed'); });
  const source = { width: 8, height: 8 } as ImageBitmap;
  try {
    cache.beginFrame();
    const upload = () => kind === 'image' ? cache.upload(source, source) : textures.uploadRegistered('image', source);
    expect(upload).toThrow('allocation failed');
    expect(imageSourceInLatestFrame(source)).toBe(false);
  } finally {
    allocation.mockRestore();
    cache.dispose();
  }
});
