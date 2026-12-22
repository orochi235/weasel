import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createGLRecorder } from './glRecorder';
import { pathFromD } from '@weasel-js/geom';
import { cutsOf, edgesOf, paint } from './trimClip';

let lost = 0;
const loseContext = (): void => { lost++; };

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    const { gl } = createGLRecorder();
    return new Proxy(gl, {
      get(target, prop) {
        if (prop === 'getExtension') return (name: string) => (name === 'WEBGL_lose_context' ? { loseContext } : null);
        if (prop === 'getParameter') return (parameter: number) => (parameter === gl.SAMPLES ? 0 : undefined);
        return Reflect.get(target, prop);
      },
    }) as never;
  });
});
afterAll(() => { vi.restoreAllMocks(); });

it('releases each context as soon as its pixels have been copied', () => {
  paint([], false, false);
  expect(lost).toBe(1);
  paint([], false, true);
  expect(lost).toBe(2);
});

it('rejects a single-sampled drawing buffer for a multisample comparison', () => {
  const before = lost;
  expect(() => paint([], true, true)).toThrow('drawing buffer sample count');
  expect(lost).toBe(before + 1);
});

it('locates cuts using the stroke trim’s distance and anchor pacing', () => {
  const path = pathFromD('M0 0 L100 0 L100 20');
  expect(cutsOf(path, { start: { length: 40 }, end: 0.5, pace: 'anchor' })).toEqual([
    { x: 40, y: 0 }, { x: 100, y: 0 },
  ]);
  expect(cutsOf(pathFromD(''), { end: 0.5 })).toEqual([]);
});

it('only excuses edges on the visible side of a trim window', () => {
  const path = pathFromD('M0 50 L100 50');
  const edges = edgesOf(path, { width: 4, cap: 'butt', paint: { color: '#fff' }, trim: { end: 0.23 } });
  const xs = edges.filter((_, i) => i % 2 === 0);
  expect(Math.max(...xs)).toBeCloseTo(23);
});
