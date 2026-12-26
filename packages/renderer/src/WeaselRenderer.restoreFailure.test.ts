import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandPaint } from '@weasel-js/paint';
import { registerPaintDrawKind, type PaintBindContext } from './paintKinds';
import { rendererParts } from './rendererParts';
import type { DrawCommand } from './DrawCommand';
import { registerProgram, _resetProgramRegistryForTests } from './shaders/registerProgram';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';

const CREATES = ['createShader', 'createProgram', 'createBuffer', 'createVertexArray', 'createTexture', 'createFramebuffer', 'createRenderbuffer'];

/** A renderer on a context whose `failAt`th creation from `watch()` on answers null, as one out of memory does. */
function open() {
  const rec = createGLRecorder();
  const live = new Set<unknown>();
  /** Every handle made since the last `watch`, and what was deleted that is not one of them. */
  const known = new Set<unknown>();
  const strangers: unknown[] = [];
  let made = 0;
  let failAt = Infinity;
  const gl = new Proxy(rec.gl, {
    get(target, name, receiver) {
      const real = Reflect.get(target, name, receiver);
      if (typeof name !== 'string' || typeof real !== 'function') return real;
      if (CREATES.includes(name)) {
        return (...args: unknown[]) => {
          if (++made === failAt) return null;
          real(...args);
          const handle = { name };
          live.add(handle);
          known.add(handle);
          return handle;
        };
      }
      if (name.startsWith('delete')) {
        return (handle: unknown) => {
          live.delete(handle);
          if (handle && !known.has(handle)) strangers.push(handle);
          return real(handle);
        };
      }
      return real;
    },
  });
  const listeners = new Map<string, () => void>();
  const canvas = {
    width: 0, height: 0, getContext: () => gl, removeEventListener: (type: string) => { listeners.delete(type); },
    addEventListener: (type: string, listener: (e: Event) => void) => { listeners.set(type, () => { listener(new Event(type)); }); },
  };
  const renderer = new WeaselRenderer({ canvas: canvas as unknown as HTMLCanvasElement, width: 10, height: 10, dpr: 1 });
  return {
    renderer, rec, live, strangers, fire: (type: string) => { listeners.get(type)!(); },
    watch(at: number) {
      live.clear();
      known.clear();
      strangers.length = 0;
      made = 0;
      failAt = at;
    },
    get made() { return made; },
  };
}

const program = { id: 'restore-fx' };
const FRAME: DrawCommand[] = [
  { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 }, fill: { paint: { kind: 'solid', color: '#f00' } } },
  { kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 5, height: 5 } },
];

describe('a context restore that runs out of memory partway', () => {
  beforeEach(() => {
    _resetProgramRegistryForTests();
    registerProgram(program.id, { glsl: { frag: '#version 300 es\nprecision highp float;\nout vec4 c;\nvoid main() { c = vec4(1.0); }' } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('frees what it made at every step it can fail at, stays lost, and draws after the next restore', () => {
    const counted = open();
    counted.fire('webglcontextlost');
    counted.watch(Infinity);
    counted.fire('webglcontextrestored');
    const steps = counted.made;
    expect(steps).toBeGreaterThan(4);

    for (let at = 1; at <= steps; at++) {
      const r = open();
      r.renderer.render(FRAME);
      r.fire('webglcontextlost');
      r.watch(at);
      expect(() => r.fire('webglcontextrestored'), `step ${at}`).toThrow('returned null');
      expect([...r.live], `step ${at}`).toEqual([]);
      expect(r.strangers, `deleted at step ${at} from before the loss`).toEqual([]);
      expect(r.renderer.isContextLost()).toBe(true);

      r.fire('webglcontextlost');
      r.watch(Infinity);
      r.fire('webglcontextrestored');
      expect(r.renderer.isContextLost()).toBe(false);
      r.rec.reset();
      r.renderer.render(FRAME);
      expect(r.rec.calls.filter((c) => c.name.startsWith('drawElements')).length).toBeGreaterThan(1);
      r.renderer.dispose();
      expect([...r.live], `disposed after step ${at}`).toEqual([]);
    }
  });
});

describe('a context lost for good', () => {
  it('holds no image the lost context drew from', () => {
    const { renderer, fire } = open();
    const image = { width: 4, height: 4 } as ImageBitmap;
    const { textureCache } = rendererParts(renderer);
    textureCache.uploadRegistered('lost-for-good', image);
    fire('webglcontextlost');
    expect(rendererParts(renderer).textureCache.has('lost-for-good')).toBe(false);
    renderer.dispose();
  });
});

describe('a paint release that disposes the renderer during a restore', () => {
  let unregister: (() => void) | undefined;
  afterEach(() => { unregister?.(); });

  it.each([['returns', false], ['throws', true]])('leaves nothing made on the restored context when it %s', (_, throws) => {
    const r = open();
    let resources: PaintBindContext['resources'] | undefined;
    unregister = registerPaintDrawKind({ id: 'disposing-kind', bind: (ctx) => { resources = ctx.resources; return null; } });
    const paint = { kind: 'disposing-kind' } as unknown as CommandPaint;
    r.renderer.render([...FRAME, { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 }, fill: { paint } }]);
    resources!.onRelease(() => {
      r.renderer.dispose();
      if (throws) throw new Error('paint release');
    });
    r.fire('webglcontextlost');
    r.watch(Infinity);
    const restore = () => r.fire('webglcontextrestored');
    if (throws) expect(restore).toThrow('paint release');
    else restore();
    r.renderer.render(FRAME);
    r.renderer.dispose();
    expect(r.made).toBe(0);
    expect(r.strangers).toEqual([]);
  });
});
