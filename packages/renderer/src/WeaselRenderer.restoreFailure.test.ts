import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrawCommand } from './DrawCommand';
import { registerProgram, _resetProgramRegistryForTests } from './shaders/registerProgram';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';

const CREATES = ['createShader', 'createProgram', 'createBuffer', 'createVertexArray', 'createTexture', 'createFramebuffer', 'createRenderbuffer'];

/** A renderer on a context whose `failAt`th creation from `watch()` on answers null, as one out of memory does. */
function open() {
  const rec = createGLRecorder();
  const live = new Set<unknown>();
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
          return handle;
        };
      }
      if (name.startsWith('delete')) {
        return (handle: unknown) => {
          live.delete(handle);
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
    renderer, rec, live, fire: (type: string) => { listeners.get(type)!(); },
    watch(at: number) {
      live.clear();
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
