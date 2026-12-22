import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import { imageSourceInLatestFrame, maxImageTextureSide } from './cache/GLImageCache';
import { registerProgram, _resetProgramRegistryForTests } from './shaders/registerProgram';
import { mat3 } from '@weasel-js/geom';
import type { DrawCommand } from './DrawCommand';
import { stencilledEvenOdd } from './testing/stencilledEvenOdd';
import { rendererParts } from './rendererParts';

const MINIMAL_FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
void main() { outColor = vec4(0.0, 0.5, 1.0, 1.0); }
`;

describe('WeaselRenderer (constructor)', () => {
  let recorder: ReturnType<typeof createGLRecorder>;
  beforeEach(() => {
    recorder = createGLRecorder();
  });

  it('configures alpha blending', () => {
    new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
    const names = recorder.calls.map((c) => c.name);
    expect(names).toContain('enable');
    expect(names).toContain('blendFunc');
    const blendFuncCall = recorder.calls.find((c) => c.name === 'blendFunc')!;
    // Premultiplied alpha blend — matches shader output of (rgb * a, a).
    expect(blendFuncCall.args).toEqual([recorder.gl.ONE, recorder.gl.ONE_MINUS_SRC_ALPHA]);
  });

  it('draws its first frame over width × dpr by height × dpr', () => {
    new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 2 }).render([]);
    const viewportCall = recorder.calls.find((c) => c.name === 'viewport')!;
    expect(viewportCall.args).toEqual([0, 0, 1600, 1200]);
  });

  it('deletes every buffer and program it made when a buffer allocation fails mid-construction', () => {
    let buffers = 0;
    const failing = new Proxy(recorder.gl, {
      get(target, prop) {
        if (prop === 'createBuffer') return () => (++buffers > 1 ? null : target.createBuffer());
        return Reflect.get(target, prop);
      },
    });
    expect(() => new WeaselRenderer({ gl: failing, width: 10, height: 10, dpr: 1 })).toThrow(/createBuffer/);
    const results = (name: string) => recorder.calls.filter((c) => c.name === name).map((c) => c.result);
    const deleted = (name: string) => recorder.calls.filter((c) => c.name === name).map((c) => c.args[0]);
    expect(results('createProgram').length).toBeGreaterThan(0);
    expect(deleted('deleteProgram')).toEqual(expect.arrayContaining(results('createProgram')));
    expect(results('createBuffer')).toHaveLength(1);
    expect(deleted('deleteBuffer')).toEqual(expect.arrayContaining(results('createBuffer')));
  });
});

describe('WeaselRenderer.resize', () => {
  let recorder: ReturnType<typeof createGLRecorder>;
  beforeEach(() => {
    recorder = createGLRecorder();
  });

  it('draws the next frame over the new size after a resize', () => {
    const r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
    r.resize({ width: 1024, height: 768, dpr: 2 });
    recorder.reset();
    r.render([]);
    const viewportCall = recorder.calls.find((c) => c.name === 'viewport');
    expect(viewportCall).toBeDefined();
    expect(viewportCall!.args).toEqual([0, 0, 2048, 1536]);
  });

  it('updates the canvas drawingBuffer width/height', () => {
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => recorder.gl,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;
    const r = new WeaselRenderer({ canvas, width: 100, height: 100, dpr: 1 });
    r.resize({ width: 200, height: 150, dpr: 2 });
    expect(canvas.width).toBe(400);
    expect(canvas.height).toBe(300);
  });

  it('leaves the canvas CSS size alone, at construction and on resize', () => {
    const style = { width: '', height: '' };
    const canvas = {
      width: 0,
      height: 0,
      style,
      getContext: () => recorder.gl,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;
    const r = new WeaselRenderer({ canvas, width: 100, height: 100, dpr: 2 });
    r.resize({ width: 200, height: 150, dpr: 2 });
    expect(style).toEqual({ width: '', height: '' });
  });
});

describe('WeaselRenderer context loss', () => {
  let recorder: ReturnType<typeof createGLRecorder>;
  beforeEach(() => {
    recorder = createGLRecorder();
  });

  function makeFakeCanvas(gl: WebGL2RenderingContext = recorder.gl) {
    const listeners = new Map<string, EventListener>();
    return {
      width: 0,
      height: 0,
      getContext: () => gl,
      addEventListener: (type: string, listener: EventListener) => {
        listeners.set(type, listener);
      },
      removeEventListener: () => {},
      dispatchEvent: (type: string) => {
        listeners.get(type)?.(new Event(type) as unknown as Event);
        return true;
      },
    } as unknown as HTMLCanvasElement & { dispatchEvent: (t: string) => boolean };
  }

  it('frees GLMeshCache transient resources by the end of render()', () => {
    const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
    const cache = rendererParts(r).meshCache;
    // Simulate a stroke draw allocating a transient ribbon mesh.
    cache.uploadTransient({
      vertices: new Float32Array([0, 0, 1, 0, 1, 1]),
      indices: new Uint32Array([0, 1, 2]),
    });
    expect(cache._transientCount()).toBe(1);
    recorder.reset();
    r.render([]);
    expect(cache._transientCount()).toBe(0);
    expect(recorder.calls.some((c) => c.name === 'deleteBuffer')).toBe(true);
  });

  it('drains GLMeshCache pending deletes at the start of render()', () => {
    const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
    const cache = rendererParts(r).meshCache;
    cache._enqueueDeleteForTest({
      geometry: { kind: 'geometry', indexFormat: 'uint32', vao: { __id: 'vao_z' }, indexBuffer: {} },
      vbo: { kind: 'vertex', handle: { __id: 'vbo_z' } },
      ibo: { kind: 'index', handle: { __id: 'ibo_z' } },
    } as unknown as Parameters<typeof cache._enqueueDeleteForTest>[0]);
    expect(cache._pendingDeleteCount()).toBe(1);
    recorder.reset();
    r.render([]);
    // Render drained the queue; gl.deleteVertexArray + 2x gl.deleteBuffer fired,
    // and they came BEFORE gl.clear (so no draw runs against half-deleted state).
    const names = recorder.calls.map((c) => c.name);
    const idxClear = names.indexOf('clear');
    const idxFirstDelete = names.findIndex(
      (n) => n === 'deleteVertexArray' || n === 'deleteBuffer',
    );
    expect(idxFirstDelete).toBeGreaterThanOrEqual(0);
    expect(idxFirstDelete).toBeLessThan(idxClear);
    expect(cache._pendingDeleteCount()).toBe(0);
  });

  it('stops holding the images it drew once its context is lost', () => {
    const canvas = makeFakeCanvas();
    const r = new WeaselRenderer({ canvas, width: 100, height: 100, dpr: 1 });
    const key = {};
    rendererParts(r).imageCache.upload(key, { width: 2, height: 2 } as unknown as ImageBitmap);
    expect(imageSourceInLatestFrame(key)).toBe(true);
    canvas.dispatchEvent('webglcontextlost');
    expect(imageSourceInLatestFrame(key)).toBe(false);
    r.dispose();
  });

  it('leaves the canvas CSS size alone, at construction and on resize', () => {
    const style = { width: '', height: '' };
    const canvas = {
      width: 0,
      height: 0,
      style,
      getContext: () => recorder.gl,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;
    const r = new WeaselRenderer({ canvas, width: 100, height: 100, dpr: 2 });
    r.resize({ width: 200, height: 150, dpr: 2 });
    expect(style).toEqual({ width: '', height: '' });
  });
});

describe('WeaselRenderer context loss', () => {
  let recorder: ReturnType<typeof createGLRecorder>;
  beforeEach(() => {
    recorder = createGLRecorder();
  });

  function makeFakeCanvas(gl: WebGL2RenderingContext = recorder.gl) {
    const listeners = new Map<string, EventListener>();
    return {
      width: 0,
      height: 0,
      getContext: () => gl,
      addEventListener: (type: string, listener: EventListener) => {
        listeners.set(type, listener);
      },
      removeEventListener: () => {},
      dispatchEvent: (type: string) => {
        listeners.get(type)?.(new Event(type) as unknown as Event);
        return true;
      },
    } as unknown as HTMLCanvasElement & { dispatchEvent: (t: string) => boolean };
  }

  it('frees GLMeshCache transient resources by the end of render()', () => {
    const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
    const cache = rendererParts(r).meshCache;
    // Simulate a stroke draw allocating a transient ribbon mesh.
    cache.uploadTransient({
      vertices: new Float32Array([0, 0, 1, 0, 1, 1]),
      indices: new Uint32Array([0, 1, 2]),
    });
    expect(cache._transientCount()).toBe(1);
    recorder.reset();
    r.render([]);
    expect(cache._transientCount()).toBe(0);
    expect(recorder.calls.some((c) => c.name === 'deleteBuffer')).toBe(true);
  });

  it('drains GLMeshCache pending deletes at the start of render()', () => {
    const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
    const cache = rendererParts(r).meshCache;
    cache._enqueueDeleteForTest({
      geometry: { kind: 'geometry', indexFormat: 'uint32', vao: { __id: 'vao_z' }, indexBuffer: {} },
      vbo: { kind: 'vertex', handle: { __id: 'vbo_z' } },
      ibo: { kind: 'index', handle: { __id: 'ibo_z' } },
    } as unknown as Parameters<typeof cache._enqueueDeleteForTest>[0]);
    expect(cache._pendingDeleteCount()).toBe(1);
    recorder.reset();
    r.render([]);
    // Render drained the queue; gl.deleteVertexArray + 2x gl.deleteBuffer fired,
    // and they came BEFORE gl.clear (so no draw runs against half-deleted state).
    const names = recorder.calls.map((c) => c.name);
    const idxClear = names.indexOf('clear');
    const idxFirstDelete = names.findIndex(
      (n) => n === 'deleteVertexArray' || n === 'deleteBuffer',
    );
    expect(idxFirstDelete).toBeGreaterThanOrEqual(0);
    expect(idxFirstDelete).toBeLessThan(idxClear);
    expect(cache._pendingDeleteCount()).toBe(0);
  });

  it('stops holding the images it drew once its context is lost', () => {
    const canvas = makeFakeCanvas();
    const r = new WeaselRenderer({ canvas, width: 100, height: 100, dpr: 1 });
    const key = {};
    rendererParts(r).imageCache.upload(key, { width: 2, height: 2 } as unknown as ImageBitmap);
    expect(imageSourceInLatestFrame(key)).toBe(true);
    canvas.dispatchEvent('webglcontextlost');
    expect(imageSourceInLatestFrame(key)).toBe(false);
    r.dispose();
  });

  it('skips drawing when WebGL reports a loss before the event arrives', () => {
    let lost = false;
    const gl = new Proxy(recorder.gl, {
      get(target, prop) {
        return prop === 'isContextLost' ? () => lost : Reflect.get(target, prop);
      },
    });
    const r = new WeaselRenderer({ gl, width: 10, height: 10, dpr: 1 });
    lost = true;
    recorder.reset();
    expect(r.isContextLost()).toBe(true);
    r.render([]);
    expect(recorder.calls.some((call) => call.name === 'clear')).toBe(false);
    r.dispose();
  });

  it('leaves the canvas dimensions alone when resized after disposal', () => {
    const canvas = makeFakeCanvas();
    const r = new WeaselRenderer({ canvas, width: 10, height: 20, dpr: 2 });
    r.dispose();
    r.resize({ width: 100, height: 200, dpr: 1 });
    expect([canvas.width, canvas.height]).toEqual([20, 40]);
  });

  it('keeps the latest canvas image usage through an ID frame', () => {
    const r = new WeaselRenderer({ gl: recorder.gl, width: 10, height: 10, dpr: 1 });
    const visible = { width: 2, height: 2 } as ImageBitmap;
    const offscreen = { width: 2, height: 2 } as ImageBitmap;
    const image = (source: ImageBitmap): DrawCommand => ({
      kind: 'image', image: source, x: 0, y: 0, width: 2, height: 2,
    });
    r.render([image(visible)]);
    r.renderIds([{ kind: 'group', pickId: 1, children: [image(offscreen)] }]);
    expect(imageSourceInLatestFrame(visible)).toBe(true);
    expect(imageSourceInLatestFrame(offscreen)).toBe(false);
    const baked = { width: 2, height: 2 } as ImageBitmap;
    expect(r.tiles.bake([image(baked)], 8)).not.toBeNull();
    expect(imageSourceInLatestFrame(baked)).toBe(false);
    expect(imageSourceInLatestFrame(visible)).toBe(true);
    r.dispose();
  });

  it('reinitializes after webglcontextrestored', () => {
    const canvas = makeFakeCanvas();
    const r = new WeaselRenderer({ canvas, width: 100, height: 100, dpr: 1 });
    expect(r.isContextLost()).toBe(false);
    canvas.dispatchEvent('webglcontextlost');
    expect(r.isContextLost()).toBe(true);
    recorder.reset();
    canvas.dispatchEvent('webglcontextrestored');
    expect(r.isContextLost()).toBe(false);
    // New compileShader should appear in the recorded calls after restore.
    const names = recorder.calls.map((c) => c.name);
    expect(names).toContain('compileShader');
  });

  it('holds no context-loss listener on a canvas whose renderer failed mid-construction', () => {
    const lost = new Proxy(recorder.gl, {
      get(target, prop) {
        if (prop === 'getShaderParameter') return () => false;
        return Reflect.get(target, prop);
      },
    });
    const live = new Set<string>();
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => lost,
      addEventListener: (type: string) => { live.add(type); },
      removeEventListener: (type: string) => { live.delete(type); },
    } as unknown as HTMLCanvasElement;
    expect(() => new WeaselRenderer({ canvas, width: 10, height: 10, dpr: 1 })).toThrow();
    expect([...live]).toEqual([]);
  });

  it('builds no image cache for a disposed renderer when its minification changes', () => {
    const small = new Proxy(recorder.gl, {
      get(target, prop) {
        if (prop === 'getParameter') return (p: number) => (p === target.MAX_TEXTURE_SIZE ? 7 : target.getParameter(p));
        return Reflect.get(target, prop);
      },
    });
    const before = maxImageTextureSide();
    const r = new WeaselRenderer({ gl: small, width: 10, height: 10, dpr: 1 });
    r.dispose();
    r.setImageMinification('mipmap');
    expect(maxImageTextureSide()).toBe(before);
  });

  it('builds no live image cache for a lost context when its minification changes, and one once restored', () => {
    const small = new Proxy(recorder.gl, {
      get(target, prop) {
        if (prop === 'getParameter') return (p: number) => (p === target.MAX_TEXTURE_SIZE ? 7 : target.getParameter(p));
        return Reflect.get(target, prop);
      },
    });
    const before = maxImageTextureSide();
    const canvas = makeFakeCanvas(small);
    const r = new WeaselRenderer({ canvas, width: 10, height: 10, dpr: 1 });
    canvas.dispatchEvent('webglcontextlost');
    r.setImageMinification('mipmap');
    expect(maxImageTextureSide()).toBe(before);
    canvas.dispatchEvent('webglcontextrestored');
    expect(maxImageTextureSide()).toBe(7);
    r.dispose();
  });

  // A proxy, as with registerProgram below: the recorder answers every lookup,
  // so this proves only that the recompiled program asked for the vertex name.
  it('looks up vertex-stage uniforms when it recompiles a program after restore', () => {
    const canvas = makeFakeCanvas();
    const r = new WeaselRenderer({ canvas, width: 100, height: 100, dpr: 1 });
    const vert = `#version 300 es
in vec2 a_position;
uniform mat3 u_restoredModel;
void main() { gl_Position = vec4((u_restoredModel * vec3(a_position, 1.0)).xy, 0.0, 1.0); }
`;
    r.registerProgram(registerProgram('restore-vert-uniform-prog', { glsl: { vert: vert, frag: MINIMAL_FRAG } }));
    canvas.dispatchEvent('webglcontextlost');
    recorder.reset();
    canvas.dispatchEvent('webglcontextrestored');
    const asked = recorder.calls
      .filter((c) => c.name === 'getUniformLocation')
      .map((c) => c.args[1]);
    expect(asked).toContain('u_restoredModel');
  });
});

describe('WeaselRenderer.render — frame isolation', () => {
  /** Nested clipped groups past the depth limit: `drawGroup` throws out of
   *  `render`, leaving every enclosing group's frame on the state stack. */
  function tooDeep(): DrawCommand {
    let cmd: DrawCommand = { kind: 'group', children: [] };
    for (let i = 0; i < 8; i++) {
      cmd = {
        kind: 'group',
        transform: mat3.translated(mat3.identity(), 10, 0),
        clip: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
        children: [cmd],
      };
    }
    return cmd;
  }

  it('a frame that throws mid-tree does not shift the next frame', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    expect(() => r.render([tooDeep()])).toThrow(/clip nesting depth exceeded/);

    rec.reset();
    // A stencilled even-odd fill keeps out of the solid batch, so the draw uploads
    // `u_model` from the group state instead of folding it into vertices.
    r.render([{
      kind: 'path',
      path: stencilledEvenOdd({
        kind: 'polygon',
        commands: new Uint8Array([0, 1, 1, 3]),
        coords: new Float32Array([0, 0, 10, 0, 0, 10]),
      }),
      fill: { paint: { color: '#f00' } },
    }] as unknown as DrawCommand[]);

    // The seven groups that never popped composed to a 70px x-translation.
    const models = rec.calls
      .filter((c) => c.name === 'uniformMatrix3fv')
      .map((c) => c.args[2] as Float32Array);
    expect(models.length).toBeGreaterThan(0);
    expect(models.some((m) => m[6] === 70)).toBe(false);
  });

  it('clears its rect\'s stencil after a frame that threw, for a co-tenant that clears nothing', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    r.setTarget({ origin: { x: 0, y: 0 }, clear: false });
    rec.reset();
    expect(() => r.render([tooDeep()])).toThrow(/clip nesting depth exceeded/);
    const clears = rec.calls.filter((c) => c.name === 'clear');
    expect(clears.at(-1)?.args[0]).toBe(rec.gl.STENCIL_BUFFER_BIT);
  });

  it('frees, as the next frame starts, the transient meshes a frame that threw left behind', () => {
    const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 100, height: 100, dpr: 1 });
    const cache = rendererParts(r).meshCache;
    cache.uploadTransient({ vertices: new Float32Array([0, 0, 1, 0, 1, 1]), indices: new Uint32Array([0, 1, 2]) });
    // Left by a frame that threw before its end, where a frame frees them; this one throws too.
    expect(() => r.render([tooDeep()])).toThrow(/clip nesting depth exceeded/);
    expect(cache._transientCount()).toBe(0);
  });
});

describe('dispose', () => {
  beforeEach(() => _resetProgramRegistryForTests());

  it('deletes owned GL programs and shared geometry, removes canvas listeners', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    // The solid batch takes its buffers on the first flush, not at construction.
    r.render([{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
      fill: { paint: { color: '#f00' } },
    }] as never);
    // The rest are built on first use; build them so dispose has all to free.
    r._pathFill(); r._pathFillVColor(); r._gradFill(); r._patternFill();
    r.dispose();
    const names = rec.calls.map((c) => c.name);
    // Every built-in: pathFill, pathFillVColor, batchFill, gradFill, patternFill.
    // Exact, so dropping one from the list is caught.
    expect(names.filter((n) => n === 'deleteProgram').length).toBe(5);
    expect(names).toContain('deleteBuffer');
    // The solid batch's VAO must also be freed.
    expect(names).toContain('deleteVertexArray');
  });

  it('deletes the vertex arrays a shader command built over the shared quad', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    const program = registerProgram('dispose-quad-prog', { glsl: { frag: MINIMAL_FRAG } });
    r.registerProgram(program);
    rec.reset();
    r.render([{ kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 10, height: 10 } }]);
    const made = rec.calls.filter((c) => c.name === 'createVertexArray').map((c) => c.result);
    expect(made.length).toBeGreaterThan(0);
    r.dispose();
    const deleted = rec.calls.filter((c) => c.name === 'deleteVertexArray').map((c) => c.args[0]);
    for (const vao of made) expect(deleted).toContain(vao);
  });

  it('deletes a consumer-registered program alongside the built-ins', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    const handle = registerProgram('dispose-test-prog', { glsl: { frag: MINIMAL_FRAG } });
    r.registerProgram(handle);
    rec.reset();
    r.dispose();
    const names = rec.calls.map((c) => c.name);
    // The batch program, built with the renderer, + 1 registered. The other
    // built-ins were never drawn with, so never built.
    expect(names.filter((n) => n === 'deleteProgram').length).toBe(2);
  });

  it('builds the batch program alone until a frame draws with another', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    const links = () => rec.calls.filter((c) => c.name === 'linkProgram').length;
    expect(links()).toBe(1);
    r.render([{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
      fill: { paint: { color: '#f00' } },
    }] as never);
    expect(links()).toBe(1);
    // Per-vertex colors on a stencilled even-odd fill, which the batch cannot take, are
    // the vertex-color program's, built on this frame.
    const vertexColored = {
      kind: 'path',
      path: stencilledEvenOdd({
        kind: 'polygon',
        commands: new Uint8Array([0, 1, 1, 3]),
        coords: new Float32Array([0, 0, 10, 0, 0, 10]),
      }),
      fill: { paint: { kind: 'solid', color: '#fff' } },
      vertexColors: [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1],
    };
    r.render([vertexColored] as never);
    expect(links()).toBe(2);
    r.render([vertexColored] as never);
    expect(links()).toBe(2);
  });

  it('refuses a canvas that is not the canvas of the gl it came with', () => {
    const rec = createGLRecorder();
    const own = document.createElement('canvas');
    const gl = new Proxy(rec.gl, { get: (t, k) => (k === 'canvas' ? own : Reflect.get(t, k)) });
    expect(() => new WeaselRenderer({ gl, canvas: document.createElement('canvas'), width: 10, height: 10, dpr: 1 }))
      .toThrow(/not the canvas of the `gl`/);
    expect(() => new WeaselRenderer({ gl, canvas: own, width: 10, height: 10, dpr: 1 }).dispose()).not.toThrow();
  });

  it('builds a lazy program again on a restored context', () => {
    const canvas = document.createElement('canvas');
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, canvas, width: 10, height: 10, dpr: 1 });
    const first = r._pathFill();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(r._pathFill()).not.toBe(first);
  });

  it('looks up a uniform the program declares in its own vertex shader', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    const vert = `#version 300 es
in vec2 a_position;
uniform mat3 u_model;
uniform mat3 u_ownMatrix;
void main() { gl_Position = vec4((u_ownMatrix * u_model * vec3(a_position, 1.0)).xy, 0.0, 1.0); }
`;
    rec.reset();
    r.registerProgram(registerProgram('vert-uniform-prog', { glsl: { vert: vert, frag: MINIMAL_FRAG } }));

    // A proxy: the recorder answers every `getUniformLocation`, so this cannot
    // prove a location exists — only that the renderer asked for these names.
    // That is the defect, though: a name never looked up is written through
    // `null`, which GL accepts in silence while the uniform keeps its zero
    // default, and a zeroed `u_model` collapses the geometry to a point.
    const asked = rec.calls
      .filter((c) => c.name === 'getUniformLocation')
      .map((c) => c.args[1]);
    expect(asked).toContain('u_model');
    expect(asked).toContain('u_ownMatrix');
  });

  it('deletes the program it replaces when a handle is re-registered', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    const handle = registerProgram('reregister-test-prog', { glsl: { frag: MINIMAL_FRAG } });
    r.registerProgram(handle);
    rec.reset();
    r.registerProgram(handle);
    expect(rec.calls.filter((c) => c.name === 'deleteProgram')).toHaveLength(0);
    registerProgram('reregister-test-prog', { glsl: { frag: `${MINIMAL_FRAG}\n` } }, { replace: true });
    r.registerProgram(handle);
    expect(rec.calls.filter((c) => c.name === 'deleteProgram')).toHaveLength(1);
  });

  it('ignores registerProgram() after dispose (does not compile into the cleared registry)', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    r.dispose();
    const handle = registerProgram('post-dispose-prog', { glsl: { frag: MINIMAL_FRAG } });
    rec.reset();
    r.registerProgram(handle);
    const names = rec.calls.map((c) => c.name);
    expect(names).not.toContain('compileShader');
    expect(names).not.toContain('linkProgram');
  });

  it('is idempotent', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    r.dispose();
    const countAfterFirst = rec.calls.filter((c) => c.name === 'deleteProgram').length;
    r.dispose();
    expect(rec.calls.filter((c) => c.name === 'deleteProgram').length).toBe(countAfterFirst);
  });

  it('removes context-loss listeners from a supplied canvas, using the same function references passed to addEventListener', () => {
    const rec = createGLRecorder();
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => rec.gl,
      addEventListener,
      removeEventListener,
    } as unknown as HTMLCanvasElement;
    const r = new WeaselRenderer({ canvas, width: 10, height: 10, dpr: 1 });
    r.dispose();

    const addedByType = new Map(addEventListener.mock.calls.map((c) => [c[0], c[1]]));
    const removedByType = new Map(removeEventListener.mock.calls.map((c) => [c[0], c[1]]));

    expect(addedByType.has('webglcontextlost')).toBe(true);
    expect(addedByType.has('webglcontextrestored')).toBe(true);
    expect(removedByType.get('webglcontextlost')).toBe(addedByType.get('webglcontextlost'));
    expect(removedByType.get('webglcontextrestored')).toBe(addedByType.get('webglcontextrestored'));
  });
});
