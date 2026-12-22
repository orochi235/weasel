import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createGLRecorder } from './glRecorder';
import { pathFromD } from '@weasel-js/geom';
import { cutsOf, paint } from './trimClip';

let lost = 0;
const loseContext = (): void => { lost++; };

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    const { gl } = createGLRecorder();
    return new Proxy(gl, {
      get: (target, prop) => (prop === 'getExtension'
        ? (name: string) => (name === 'WEBGL_lose_context' ? { loseContext } : null)
        : Reflect.get(target, prop)),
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


it('locates cuts using the stroke trim’s distance and anchor pacing', () => {
  const path = pathFromD('M0 0 L100 0 L100 20');
  expect(cutsOf(path, { start: { length: 40 }, end: 0.5, pace: 'anchor' })).toEqual([
    { x: 40, y: 0 }, { x: 100, y: 0 },
  ]);
  expect(cutsOf(pathFromD(''), { end: 0.5 })).toEqual([]);
});
