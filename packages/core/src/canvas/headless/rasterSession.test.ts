import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { createRasterSession, renderSceneToPixels, type HeadlessCanvasLike } from './renderSceneToPixels';
import { createGLRecorder, type GLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { registerPaintDrawKind, WeaselRenderer, type DrawCommand } from '@weasel-js/renderer';
import type { Node, Scene } from 'core/scene/types';
import { createPoseOverrides } from 'core/scene/poseOverrides/poseOverrides';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composePose';

interface RectPose { x: number; y: number; width: number; height: number }

function leaf(id: string, pose: RectPose): Node<unknown, 'default', RectPose> {
  return { id, kind: 'mark', layer: 'default', parent: null, pose, data: null } as unknown as Node<unknown, 'default', RectPose>;
}

function fakeScene(nodes: Node<unknown, 'default', RectPose>[]): Scene<unknown, 'default', RectPose> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return {
    layers: [{ id: 'default', visible: true, locked: false }],
    nodes: byId,
    roots: nodes.map((n) => n.id),
    childrenOf: () => [],
    renderOrder: () => nodes.map((n) => n.id),
    renderOrderNodes: () => nodes,
    composition: IDENTITY_POSE_COMPOSITION,
    get: (id: string) => byId.get(id as never),
    overrides: createPoseOverrides<RectPose>((id) => byId.get(id as never)),
  } as unknown as Scene<unknown, 'default', RectPose>;
}

const M = 0, L = 1;
const BITMAP = { width: 8, height: 8 } as ImageBitmap;

/** Draws every node three ways, so a render touches each GL cache the
 *  session owns: an image (the bitmap texture cache), a radial-gradient
 *  stroke (unbatchable, so its ribbon takes the persistent mesh cache from
 *  its second sighting on), and a solid rect (the batch). */
const drawOne = (_node: unknown, p: RectPose): DrawCommand[] => [
  { kind: 'image', image: BITMAP, x: p.x, y: p.y, width: p.width, height: p.height },
  {
    kind: 'path',
    path: {
      kind: 'polygon',
      commands: new Uint8Array([M, L, L]),
      coords: new Float32Array([p.x, p.y, p.x + p.width, p.y, p.x + p.width, p.y + p.height]),
      fillRule: 'nonzero',
    },
    stroke: {
      paint: {
        kind: 'radial-gradient', center: { x: p.x, y: p.y }, radius: p.width,
        stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
      },
      width: 2,
    },
  },
  { kind: 'path', path: { kind: 'rect', x: p.x, y: p.y, width: 4, height: 4 }, fill: { paint: { kind: 'solid', color: '#00ff00' } } },
] as DrawCommand[];

const SCENE_A = fakeScene([leaf('a', { x: 0, y: 0, width: 20, height: 10 })]);
const SCENE_B = fakeScene([leaf('b', { x: 5, y: 5, width: 10, height: 30 })]);

const names = (rec: GLRecorder, name: string) => rec.calls.filter((c) => c.name === name).length;

/** GL objects created and never deleted, grouped by type. */
function liveObjects(rec: GLRecorder): Record<string, number> {
  const live = new Map<unknown, string>();
  for (const c of rec.calls) {
    const created = /^create(Shader|Program|Buffer|VertexArray|Texture|Framebuffer|Renderbuffer)$/.exec(c.name);
    if (created) { live.set(c.result, created[1]); continue; }
    if (/^delete(Shader|Program|Buffer|VertexArray|Texture|Framebuffer|Renderbuffer)$/.test(c.name)) {
      live.delete(c.args[0]);
    }
  }
  const out: Record<string, number> = {};
  for (const kind of live.values()) out[kind] = (out[kind] ?? 0) + 1;
  return out;
}

describe('createRasterSession', () => {
  it('compiles the built-in programs once across many renders', () => {
    const rec = createGLRecorder();
    const session = createRasterSession({ gl: rec.gl });
    session.render({ scene: SCENE_A, drawOne: drawOne as never, sourceRect: { x: 0, y: 0, width: 20, height: 10 }, scale: { x: 1, y: 1 } });
    const afterOne = names(rec, 'createProgram');
    expect(afterOne).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) {
      session.render({ scene: i % 2 ? SCENE_A : SCENE_B, drawOne: drawOne as never, sourceRect: { x: 0, y: 0, width: 20 + i, height: 40 }, scale: { x: 2, y: 1 } });
    }
    expect(names(rec, 'createProgram')).toBe(afterOne);
    expect(names(rec, 'linkProgram')).toBe(afterOne);
    session.dispose();
  });

  it('uploads a bitmap once across renders rather than once per render', () => {
    const rec = createGLRecorder();
    const session = createRasterSession({ gl: rec.gl });
    const args = { scene: SCENE_A, drawOne: drawOne as never, sourceRect: { x: 0, y: 0, width: 20, height: 10 }, scale: { x: 1, y: 1 } };
    session.render(args);
    const texImages = names(rec, 'texImage2D');
    session.render(args);
    session.render(args);
    expect(names(rec, 'texImage2D')).toBe(texImages);
    session.dispose();
  });

  it('filters images and flattens curves as its options say, a render naming its own flatness over them', () => {
    const args = { scene: SCENE_A, drawOne: drawOne as never, sourceRect: { x: 0, y: 0, width: 20, height: 10 }, scale: { x: 1, y: 1 } };
    const mipmaps = (imageMinification?: 'linear') => {
      const rec = createGLRecorder();
      const session = createRasterSession({ gl: rec.gl, ...(imageMinification ? { imageMinification } : {}) });
      session.render(args);
      session.dispose();
      return names(rec, 'generateMipmap');
    };
    expect(mipmaps()).toBeGreaterThan(0);
    expect(mipmaps('linear')).toBe(0);
    const set = vi.spyOn(WeaselRenderer.prototype, 'setFlattenTolerance');
    const rec = createGLRecorder();
    const session = createRasterSession({ gl: rec.gl, flattenTolerance: { px: 2 } });
    session.render(args);
    session.render(args);
    session.render({ ...args, flattenTolerancePx: 1 });
    expect(set.mock.calls.map(([t]) => t)).toEqual([{ px: 2 }, { px: 1 }]);
    session.dispose();
    set.mockRestore();
  });

  it('dispose frees every GL object the session created, caches included', () => {
    const rec = createGLRecorder();
    const session = createRasterSession({ gl: rec.gl });
    const args = { scene: SCENE_A, drawOne: drawOne as never, sourceRect: { x: 0, y: 0, width: 20, height: 10 }, scale: { x: 1, y: 1 } };
    // Three sightings: the stroke ribbon goes persistent on the second.
    session.render(args);
    session.render(args);
    session.render({ ...args, scene: SCENE_B });
    session.render(args);
    expect(names(rec, 'createVertexArray')).toBeGreaterThan(0);
    expect(names(rec, 'createTexture')).toBeGreaterThan(0);
    session.dispose();
    expect(liveObjects(rec)).toEqual({});
  });

  it('a one-shot render on a caller-owned context leaves nothing behind', () => {
    const rec = createGLRecorder();
    const args = { scene: SCENE_A, drawOne: drawOne as never, sourceRect: { x: 0, y: 0, width: 20, height: 10 }, scale: { x: 1, y: 1 }, gl: rec.gl };
    renderSceneToPixels(args);
    renderSceneToPixels(args);
    expect(liveObjects(rec)).toEqual({});
  });

  it('refuses to render after dispose, and dispose is idempotent', () => {
    const rec = createGLRecorder();
    const session = createRasterSession({ gl: rec.gl });
    session.dispose();
    session.dispose();
    expect(() => session.render({ scene: SCENE_A, sourceRect: { x: 0, y: 0, width: 1, height: 1 }, scale: { x: 1, y: 1 } }))
      .toThrow(/disposed/);
  });

  it('creates its own canvas on first render and keeps its longest sides', () => {
    const rec = createGLRecorder();
    const created: Array<[number, number]> = [];
    const canvas: HeadlessCanvasLike = { width: 0, height: 0, getContext: () => rec.gl };
    const session = createRasterSession({
      createCanvas: (w, h) => { created.push([w, h]); return canvas; },
    });
    expect(created).toEqual([]);
    session.render({ scene: SCENE_A, sourceRect: { x: 0, y: 0, width: 20, height: 10 }, scale: { x: 1, y: 1 } });
    expect(created).toEqual([[20, 10]]);
    expect([canvas.width, canvas.height]).toEqual([20, 10]);
    session.render({ scene: SCENE_A, sourceRect: { x: 0, y: 0, width: 8, height: 30 }, scale: { x: 1, y: 1 } });
    expect(created).toHaveLength(1);
    expect([canvas.width, canvas.height]).toEqual([20, 30]);
    // The render reads back its own size from the bottom-left of the buffer.
    const reads = rec.calls.filter((c) => c.name === 'readPixels');
    expect(reads.at(-1)!.args.slice(0, 4)).toEqual([0, 0, 8, 30]);
    const viewports = rec.calls.filter((c) => c.name === 'viewport');
    expect(viewports.at(-1)!.args).toEqual([0, 0, 8, 30]);
    session.dispose();
  });

  it('fits a tall render after a wide one where the device cannot hold both sides at once', () => {
    const rec = createGLRecorder();
    const MAX_AREA = 400;
    const canvas: HeadlessCanvasLike = { width: 0, height: 0, getContext: () => rec.gl };
    const side = (own: 'width' | 'height') => () => (canvas.width * canvas.height > MAX_AREA ? 10 : canvas[own]);
    const gl = new Proxy(rec.gl, {
      get: (t, key) => (key === 'drawingBufferWidth' ? side('width')() : key === 'drawingBufferHeight' ? side('height')() : Reflect.get(t, key)),
    });
    const session = createRasterSession({ createCanvas: () => Object.assign(canvas, { getContext: () => gl }) });
    const at = (width: number, height: number) => session.render({ scene: SCENE_A, sourceRect: { x: 0, y: 0, width, height }, scale: { x: 1, y: 1 } });
    at(40, 10);
    expect(at(10, 40).height).toBe(40);
    expect([canvas.width, canvas.height]).toEqual([10, 40]);
    expect(() => at(40, 40)).toThrow(/does not fit/);
    session.dispose();
  });

  it('answers the buffer its context gives for a frame, the size asked where it fits and the capped one where not', () => {
    const rec = createGLRecorder();
    const MAX_AREA = 400;
    const canvas: HeadlessCanvasLike = { width: 0, height: 0, getContext: () => rec.gl };
    const side = (own: 'width' | 'height') => () => (canvas.width * canvas.height > MAX_AREA ? 10 : canvas[own]);
    const gl = new Proxy(rec.gl, {
      get: (t, key) => (key === 'drawingBufferWidth' ? side('width')() : key === 'drawingBufferHeight' ? side('height')() : Reflect.get(t, key)),
    });
    const session = createRasterSession({ createCanvas: () => Object.assign(canvas, { getContext: () => gl }) });
    expect(session.bufferSize(40, 10)).toEqual({ width: 40, height: 10 });
    // A tall frame after the wide one is asked for alone, not beside it.
    expect(session.bufferSize(10, 40)).toEqual({ width: 10, height: 40 });
    expect(session.bufferSize(40, 40)).toEqual({ width: 10, height: 10 });
    session.dispose();
    expect(() => session.bufferSize(1, 1)).toThrow(/disposed/);
  });

  it('answers a caller\'s gl buffer as it is', () => {
    const rec = createGLRecorder();
    const gl = new Proxy(rec.gl, {
      get: (t, key) => (key === 'drawingBufferWidth' ? 64 : key === 'drawingBufferHeight' ? 32 : Reflect.get(t, key)),
    });
    const session = createRasterSession({ gl });
    expect(session.bufferSize(1000, 1000)).toEqual({ width: 64, height: 32 });
    expect(session.bufferSize(8, 8)).toEqual({ width: 64, height: 32 });
    session.dispose();
  });

  it('dispose loses the context of a canvas its factory made, and keeps one passed as gl', () => {
    const contextOf = () => {
      let lost = 0;
      const { gl } = createGLRecorder();
      gl.getExtension = ((name: string) =>
        (name === 'WEBGL_lose_context' ? { loseContext: () => { lost++; }, restoreContext: () => {} } : null)) as never;
      return { gl, lost: () => lost };
    };
    const args = { scene: SCENE_A, sourceRect: { x: 0, y: 0, width: 20, height: 10 }, scale: { x: 1, y: 1 } };
    const made = contextOf();
    renderSceneToPixels({ ...args, createCanvas: () => ({ width: 0, height: 0, getContext: () => made.gl }) });
    expect(made.lost()).toBe(1);
    const kept = contextOf();
    renderSceneToPixels({ ...args, gl: kept.gl });
    expect(kept.lost()).toBe(0);
  });

  it('rejects gl together with createCanvas', () => {
    const rec = createGLRecorder();
    expect(() => createRasterSession({ gl: rec.gl, createCanvas: () => ({ width: 0, height: 0, getContext: () => rec.gl }) }))
      .toThrow(/mutually exclusive/);
  });

  it('throws on a lost caller-owned context', () => {
    const rec = createGLRecorder();
    const lost = new Proxy(rec.gl, {
      get: (t, p) => (p === 'isContextLost' ? () => true : (t as never)[p]),
    });
    const session = createRasterSession({ gl: lost });
    expect(() => session.render({ scene: SCENE_A, sourceRect: { x: 0, y: 0, width: 1, height: 1 }, scale: { x: 1, y: 1 } }))
      .toThrow(/lost/);
  });
});

describe('a raster the context cannot hold', () => {
  const args = { scene: SCENE_A, drawOne: drawOne as never, scale: { x: 1, y: 1 } };

  it('throws rather than return an image cropped to the drawing buffer', () => {
    const rec = createGLRecorder({ drawingBufferWidth: 100, drawingBufferHeight: 50 });
    const session = createRasterSession({ gl: rec.gl });
    expect(() => session.render({ ...args, sourceRect: { x: 0, y: 0, width: 101, height: 50 } }))
      .toThrow(/101 × 50.*100 × 50/);
    expect(() => session.render({ ...args, sourceRect: { x: 0, y: 0, width: 100, height: 51 } }))
      .toThrow(/100 × 51.*100 × 50/);
    expect(names(rec, 'readPixels')).toBe(0);
    expect(session.render({ ...args, sourceRect: { x: 0, y: 0, width: 100, height: 50 } }).width).toBe(100);
  });
  it('reports a paint kind\'s program it cannot draw by the source that kind declares', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => { vi.restoreAllMocks(); });
    onTestFinished(registerPaintDrawKind({
      id: 'wgsl-only-kind', bind: () => ({ program: 'p' }),
      programs: { p: { wgsl: { frag: 'fn fragment(in: PaintVaryings) -> vec4f { return vec4f(1.0); }' } } },
    }));
    const report = vi.fn();
    const session = createRasterSession({ gl: createGLRecorder().gl, report });
    onTestFinished(() => { session.dispose(); });
    const rect = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: { kind: 'wgsl-only-kind' } } };
    session.renderCommands([rect as unknown as DrawCommand], { width: 10, height: 10 });
    expect(report.mock.calls).toEqual([[{
      kind: 'shader', subject: 'p',
      message: 'the shader program "p" of paint kind "wgsl-only-kind" has no GLSL source; what it draws is left out',
    }]]);
  });
});
