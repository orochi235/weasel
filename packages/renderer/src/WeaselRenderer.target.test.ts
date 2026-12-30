import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from './testing/fakeGpuDevice';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import { blur } from './effects/builtins';
import { mat3 } from '@weasel-js/geom';
import type { DrawCommand } from './DrawCommand';

describe('WeaselRenderer stencil requirement', () => {
  it('throws when the injected context has no stencil buffer', () => {
    const { gl } = createGLRecorder({ contextAttributes: { stencil: false } });
    expect(() => new WeaselRenderer({ gl, width: 100, height: 100, dpr: 1 }))
      .toThrow(/stencil/i);
  });

  it('constructs when the context reports no attributes at all', () => {
    // A stub that answers `undefined` must not be read as "no stencil": only an
    // explicit `stencil: false` is. Every non-browser harness passes one of these.
    const { gl } = createGLRecorder({ contextAttributes: undefined });
    const noAnswer = new Proxy(gl, {
      get: (t, p, r) => (p === 'getContextAttributes' ? () => undefined : Reflect.get(t, p, r)),
    });
    expect(() => new WeaselRenderer({ gl: noAnswer, width: 100, height: 100, dpr: 1 }))
      .not.toThrow();
  });

  it('constructs when the context lacks getContextAttributes entirely', () => {
    const { gl } = createGLRecorder();
    const absent = new Proxy(gl, {
      get: (t, p, r) => (p === 'getContextAttributes' ? undefined : Reflect.get(t, p, r)),
    });
    expect(absent.getContextAttributes).toBeUndefined();
    expect(() => new WeaselRenderer({ gl: absent, width: 100, height: 100, dpr: 1 }))
      .not.toThrow();
  });
});

describe('WeaselRenderer per-frame GL state', () => {
  it('re-establishes blend, depth, cull and clear colour on every render', () => {
    const recorder = createGLRecorder();
    const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
    // Constructor state is not the claim — a co-tenant moves all of it between
    // our frames, so the second frame must set it again just like the first.
    r.render([]);
    recorder.reset();
    r.render([]);

    const names = recorder.calls.map((c) => c.name);
    expect(names).toContain('blendFunc');
    expect(names).toContain('clearColor');

    const enabled = recorder.calls.filter((c) => c.name === 'enable').map((c) => c.args[0]);
    expect(enabled).toContain(recorder.gl.BLEND);

    const disabled = recorder.calls.filter((c) => c.name === 'disable').map((c) => c.args[0]);
    expect(disabled).toContain(recorder.gl.DEPTH_TEST);
    expect(disabled).toContain(recorder.gl.CULL_FACE);
  });

  it('restores the color mask and the bound VAO before clearing', () => {
    const recorder = createGLRecorder();
    const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
    r.render([]);
    recorder.reset();
    r.render([]);

    const clearAt = recorder.calls.findIndex((c) => c.name === 'clear');
    expect(clearAt).toBeGreaterThan(-1);
    const before = recorder.calls.slice(0, clearAt);
    expect(before).toContainEqual(
      expect.objectContaining({ name: 'colorMask', args: [true, true, true, true] }),
    );
    expect(before).toContainEqual(expect.objectContaining({ name: 'bindVertexArray', args: [null] }));
  });
});

describe('WeaselRenderer.setTarget', () => {
  it.each(['pan', 'blur'] as const)('clips a %s composite to the default viewport and restores the scissor', (mode) => {
    const recorder = createGLRecorder({ drawingBufferWidth: 800, drawingBufferHeight: 300 });
    const { gl } = recorder;
    const r = new WeaselRenderer({ gl, width: 400, height: 300, dpr: 1 });
    const children: DrawCommand[] = [{
      kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 399, height: 50 },
      fill: { paint: { kind: 'solid', color: '#f00' } },
    }];
    if (mode === 'pan') r.render([{ kind: 'group', retain: 'pan', children }]);
    recorder.reset();
    r.render([mode === 'pan'
      ? { kind: 'group', retain: 'pan', transform: mat3.translated(mat3.identity(), 20, 0), children }
      : { kind: 'group', effects: blur({ radius: 6 }), children }]);
    if (mode === 'pan') expect(r.lastFrameStats().retained.composited).toBe(1);
    expect(recorder.calls.filter((c) => c.name === 'scissor').at(-1)?.args).toEqual([0, 0, 400, 300]);
    const scissorToggles = recorder.calls.filter((c) => c.args[0] === gl.SCISSOR_TEST &&
      (c.name === 'enable' || c.name === 'disable'));
    expect(scissorToggles.slice(-2).map((c) => c.name)).toEqual(['enable', 'disable']);
    r.dispose();
  });

  it('owns the whole buffer by default', () => {
    const recorder = createGLRecorder({ drawingBufferWidth: 800, drawingBufferHeight: 600 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
    recorder.reset();
    r.render([]);

    expect(r.getTarget()).toBeNull();
    const viewport = recorder.calls.filter((c) => c.name === 'viewport').at(-1)!;
    expect(viewport.args).toEqual([0, 0, 800, 600]);
    const disabled = recorder.calls.filter((c) => c.name === 'disable').map((c) => c.args[0]);
    expect(disabled).toContain(recorder.gl.SCISSOR_TEST);
  });

  it('flips the origin to GL bottom-left and scissors to the same rect', () => {
    // Buffer 820x400 CSS at dpr 1; a 380x360 renderer at CSS (420, 20).
    // GL y = 400 - 20 - 360 = 20.
    const recorder = createGLRecorder({ drawingBufferWidth: 820, drawingBufferHeight: 400 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 1 });
    r.setTarget({ origin: { x: 420, y: 20 } });
    recorder.reset();
    r.render([]);

    const viewport = recorder.calls.filter((c) => c.name === 'viewport').at(-1)!;
    expect(viewport.args).toEqual([420, 20, 380, 360]);
    const scissor = recorder.calls.filter((c) => c.name === 'scissor').at(-1)!;
    expect(scissor.args).toEqual([420, 20, 380, 360]);
    const enabled = recorder.calls.filter((c) => c.name === 'enable').map((c) => c.args[0]);
    expect(enabled).toContain(recorder.gl.SCISSOR_TEST);
  });

  it('scales origin and size by dpr', () => {
    const recorder = createGLRecorder({ drawingBufferWidth: 1640, drawingBufferHeight: 800 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 2 });
    r.setTarget({ origin: { x: 420, y: 20 } });
    recorder.reset();
    r.render([]);

    // GL y = 800 - 40 - 720 = 40.
    const viewport = recorder.calls.filter((c) => c.name === 'viewport').at(-1)!;
    expect(viewport.args).toEqual([840, 40, 760, 720]);
  });

  it('rounds a tile by its edges, so two that share one meet at a fractional dpr', () => {
    // At dpr 1.25 the shared edge at CSS 2 is device 2.5. Rounding the first
    // tile's origin and size separately ends it at 1 + 1 = 2 while the second
    // starts at 3.
    const rectAt = (x: number, y: number): number[] => {
      const recorder = createGLRecorder({ drawingBufferWidth: 100, drawingBufferHeight: 100 });
      const r = new WeaselRenderer({ gl: recorder.gl, width: 1, height: 1, dpr: 1.25 });
      r.setTarget({ origin: { x, y } });
      recorder.reset();
      r.render([]);
      const viewport = recorder.calls.filter((c) => c.name === 'viewport').at(-1)!.args as number[];
      expect(recorder.calls.filter((c) => c.name === 'scissor').at(-1)!.args).toEqual(viewport);
      return viewport;
    };
    const [ax, ay, aw] = rectAt(1, 1);
    const [bx] = rectAt(2, 1);
    expect(ax + aw).toBe(bx);
    const [, by, , bh] = rectAt(1, 2);
    expect(by + bh).toBe(ay);
  });

  it('re-applies the target on every frame, not just when it is set', () => {
    const recorder = createGLRecorder({ drawingBufferWidth: 820, drawingBufferHeight: 400 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 1 });
    r.setTarget({ origin: { x: 420, y: 20 } });
    r.render([]);
    recorder.reset();
    r.render([]);

    const scissor = recorder.calls.filter((c) => c.name === 'scissor').at(-1)!;
    expect(scissor.args).toEqual([420, 20, 380, 360]);
  });

  it('follows a resize without the target being set again', () => {
    const recorder = createGLRecorder({ drawingBufferWidth: 820, drawingBufferHeight: 400 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 1 });
    r.setTarget({ origin: { x: 420, y: 20 } });
    r.resize({ width: 200, height: 100, dpr: 1 });
    recorder.reset();
    r.render([]);

    // GL y = 400 - 20 - 100 = 280.
    const viewport = recorder.calls.filter((c) => c.name === 'viewport').at(-1)!;
    expect(viewport.args).toEqual([420, 280, 200, 100]);
  });

  it('setTarget(null) drops the offset and the scissor, and keeps the configured size', () => {
    const recorder = createGLRecorder({ drawingBufferWidth: 820, drawingBufferHeight: 400 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 1 });
    r.setTarget({ origin: { x: 420, y: 20 } });
    r.setTarget(null);
    recorder.reset();
    r.render([]);

    expect(r.getTarget()).toBeNull();
    const viewport = recorder.calls.filter((c) => c.name === 'viewport').at(-1)!;
    expect(viewport.args).toEqual([0, 0, 380, 360]);
    const disabled = recorder.calls.filter((c) => c.name === 'disable').map((c) => c.args[0]);
    expect(disabled).toContain(recorder.gl.SCISSOR_TEST);
  });
});

describe('WeaselRenderer clear policy', () => {
  const clearCalls = (recorder: ReturnType<typeof createGLRecorder>) =>
    recorder.calls.filter((c) => c.name === 'clear');

  it('clears colour and stencil by default', () => {
    const recorder = createGLRecorder();
    const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
    recorder.reset();
    r.render([]);
    const bits = recorder.gl.COLOR_BUFFER_BIT | recorder.gl.STENCIL_BUFFER_BIT;
    expect(clearCalls(recorder).some((c) => c.args[0] === bits)).toBe(true);
  });

  it('clears by default under a target too', () => {
    const recorder = createGLRecorder({ drawingBufferWidth: 820, drawingBufferHeight: 400 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 1 });
    r.setTarget({ origin: { x: 420, y: 20 } });
    recorder.reset();
    r.render([]);
    expect(clearCalls(recorder).length).toBeGreaterThan(0);
  });

  it('skips the frame clear when the target says clear: false', () => {
    const recorder = createGLRecorder({ drawingBufferWidth: 820, drawingBufferHeight: 400 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 1 });
    r.setTarget({ origin: { x: 420, y: 20 }, clear: false });
    recorder.reset();
    r.render([]);
    const bits = recorder.gl.COLOR_BUFFER_BIT | recorder.gl.STENCIL_BUFFER_BIT;
    expect(clearCalls(recorder).some((c) => c.args[0] === bits)).toBe(false);
  });

  it('enables the scissor before clearing, so the clear cannot outrun the rect', () => {
    // Ordering is the whole mechanism: gl.clear respects SCISSOR_TEST, so a
    // clear issued before the scissor is enabled erases every co-tenant.
    const recorder = createGLRecorder({ drawingBufferWidth: 820, drawingBufferHeight: 400 });
    const r = new WeaselRenderer({ gl: recorder.gl, width: 380, height: 360, dpr: 1 });
    r.setTarget({ origin: { x: 420, y: 20 } });
    recorder.reset();
    r.render([]);

    const names = recorder.calls.map((c) => c.name);
    const scissorEnabled = recorder.calls.findIndex(
      (c) => c.name === 'enable' && c.args[0] === recorder.gl.SCISSOR_TEST,
    );
    const firstClear = names.indexOf('clear');
    expect(scissorEnabled).toBeGreaterThanOrEqual(0);
    expect(firstClear).toBeGreaterThan(scissorEnabled);
  });
});

describe('WeaselRenderer drawing size on a canvas of its own', () => {
  it.each([[82.5, 1.4, 115], [50, 1.15, 57]])('covers the canvas and no more at %s CSS px and dpr %s', (css, dpr, side) => {
    const fake = fakeGpuDevice();
    const canvas = { width: 0, height: 0 };
    const r = new WeaselRenderer({
      gpu: { device: fake.device, canvas: canvas as unknown as HTMLCanvasElement, context: fake.contextOf(canvas) },
      width: css, height: css, dpr,
    });
    const recorder = createGLRecorder({ drawingBufferWidth: side, drawingBufferHeight: side });
    const onGl = new WeaselRenderer({ gl: recorder.gl, width: css, height: css, dpr });
    const check = () => {
      expect([canvas.width, canvas.height]).toEqual([side, side]);
      recorder.reset();
      onGl.render([]);
      expect(recorder.calls.filter((c) => c.name === 'viewport').at(-1)!.args).toEqual([0, 0, side, side]);
      const { width, height } = onGl.renderIds([]);
      expect([width, height]).toEqual([side, side]);
    };
    check();
    for (const each of [r, onGl]) {
      each.resize({ width: 10, height: 10, dpr: 1 });
      each.resize({ width: css, height: css, dpr });
    }
    check();
  });
});
