import { describe, it, expect, afterEach, vi } from 'vitest';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import { mat3 } from '@weasel-js/geom';
import type { Paint } from '@weasel-js/paint';
import { registerPaintDrawKind, type PaintBindContext } from './paintKinds';
import type { DrawCommand } from './DrawCommand';
import { CustomPrograms } from './shaders/CustomPrograms';

// A kind that binds nothing and only records what the renderer handed it.
const seen: PaintBindContext[] = [];
let unregister: (() => void) | null = null;

function register(): void {
  unregister = registerPaintDrawKind({
    id: 'probe-kind',
    bind: (ctx) => { seen.push(ctx); return null; },
  });
}

afterEach(() => {
  unregister?.();
  unregister = null;
  seen.length = 0;
});

const frame: DrawCommand[] = [{
  kind: 'path',
  path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
  fill: { paint: { kind: 'probe-kind' } as unknown as Paint },
} as DrawCommand];

function fakeCanvas(gl: WebGL2RenderingContext) {
  const listeners = new Map<string, EventListener>();
  return {
    width: 0,
    height: 0,
    getContext: () => gl,
    addEventListener: (type: string, listener: EventListener) => { listeners.set(type, listener); },
    removeEventListener: () => {},
    fire: (type: string) => listeners.get(type)?.(new Event(type)),
  };
}

describe('paint-kind resources', () => {
  it('hands every frame of one renderer the same lifetime, and releases it on dispose', () => {
    register();
    const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 10, height: 10, dpr: 1 });
    r.render(frame);
    r.render(frame);
    expect(seen).toHaveLength(2);
    expect(seen[0].resources).toBe(seen[1].resources);

    const release = vi.fn();
    seen[0].resources.onRelease(release);
    expect(release).not.toHaveBeenCalled();
    r.dispose();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('gives two renderers on one context separate lifetimes', () => {
    register();
    const gl = createGLRecorder().gl;
    new WeaselRenderer({ gl, width: 10, height: 10, dpr: 1 }).render(frame);
    new WeaselRenderer({ gl, width: 10, height: 10, dpr: 1 }).render(frame);
    expect(seen[0].resources).not.toBe(seen[1].resources);
  });

  it('releases the lifetime on a context restore and opens a new one', () => {
    register();
    const canvas = fakeCanvas(createGLRecorder().gl);
    const r = new WeaselRenderer({ canvas: canvas as unknown as HTMLCanvasElement, width: 10, height: 10, dpr: 1 });
    r.render(frame);
    const release = vi.fn();
    seen[0].resources.onRelease(release);
    canvas.fire('webglcontextlost');
    canvas.fire('webglcontextrestored');
    expect(release).toHaveBeenCalledTimes(1);
    r.render(frame);
    expect(seen[1].resources).not.toBe(seen[0].resources);
  });

  it('frees every built-in resource on dispose when a paint release throws, then rethrows it', () => {
    register();
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
    r.render(frame);
    seen[0].resources.onRelease(() => { throw new Error('paint release'); });
    rec.reset();
    expect(() => r.dispose()).toThrow('paint release');
    const names = rec.calls.map((c) => c.name);
    expect(names).toContain('deleteProgram');
    expect(names.filter((n) => n === 'deleteBuffer').length).toBeGreaterThanOrEqual(2);
    expect(names).toContain('deleteTexture');
  });

  it('rebuilds everything on a restore when a paint release throws, then rethrows it', () => {
    register();
    const rec = createGLRecorder();
    const canvas = fakeCanvas(rec.gl);
    const r = new WeaselRenderer({ canvas: canvas as unknown as HTMLCanvasElement, width: 10, height: 10, dpr: 1 });
    r.render(frame);
    seen[0].resources.onRelease(() => { throw new Error('paint release'); });
    canvas.fire('webglcontextlost');
    rec.reset();
    const programsRestored = vi.spyOn(CustomPrograms.prototype, 'restore');
    expect(() => canvas.fire('webglcontextrestored')).toThrow('paint release');
    expect(programsRestored).toHaveBeenCalledTimes(1);
    programsRestored.mockRestore();
    const names = rec.calls.map((c) => c.name);
    expect(names).toContain('linkProgram');
    expect(names.filter((n) => n === 'createBuffer').length).toBeGreaterThanOrEqual(2);
    expect(names).toContain('createTexture');
    r.render(frame);
    expect(seen[1].resources).not.toBe(seen[0].resources);
  });

  it('measures paint space in device pixels, pixel ratio included', () => {
    register();
    const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 10, height: 10, dpr: 2 });
    r.render(frame, mat3.scaled(mat3.identity(), 3, 3));
    const world = seen[0].spaceToDevice('world')!;
    expect(mat3.transformPoint(world, 1, 1)).toEqual([6, 6]);
    expect(seen[0].maxTextureSize).toBeGreaterThan(0);
  });

  it('measures paint space by each axis\'s own device scale where the buffer rounds them apart', () => {
    register();
    const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 100, height: 21, dpr: 1.25 });
    r.render(frame);
    const screen = seen[0].spaceToDevice('screen')!;
    const [x, y] = mat3.transformPoint(screen, 100, 21);
    expect(x).toBeCloseTo(125, 9);
    expect(y).toBeCloseTo(26, 9);
  });
});
