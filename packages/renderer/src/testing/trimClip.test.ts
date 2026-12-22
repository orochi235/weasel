import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createGLRecorder } from './glRecorder';
import { paint } from './trimClip';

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
