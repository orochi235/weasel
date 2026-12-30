import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createGLRecorder } from './glRecorder';
import { pathFromD, type Path } from '@weasel-js/geom';
import { cutsOf, edgesOf, frame, offCuts, paint, STENCIL_USERS, TRIMS, zigzag } from './trimClip';
import { watchDraws } from './watchDraws';

let lost = 0;
const loseContext = (): void => { lost++; };

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    const { gl } = createGLRecorder();
    const stencil = new Map<number, unknown>();
    const set = {
      enable: (cap: number) => { stencil.set(cap, true); },
      disable: (cap: number) => { stencil.set(cap, false); },
      stencilMask: (mask: number) => { stencil.set(gl.STENCIL_WRITEMASK, mask); },
      stencilFunc: (compare: number) => { stencil.set(gl.STENCIL_FUNC, compare); },
      stencilOp: (_fail: number, _depthFail: number, pass: number) => { stencil.set(gl.STENCIL_PASS_DEPTH_PASS, pass); },
    };
    return new Proxy(gl, {
      get(target, prop) {
        if (prop === 'getExtension') return (name: string) => (name === 'WEBGL_lose_context' ? { loseContext } : null);
        if (prop === 'getParameter') return (parameter: number) => (parameter === gl.SAMPLES ? 0 : stencil.get(parameter) ?? gl.getParameter(parameter));
        if (Object.hasOwn(set, prop)) return Reflect.get(set, prop);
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

it('says when the browser gives no context', () => {
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce(null);
  expect(() => paint([], false, true)).toThrow('no WebGL2 context');
});

it('rejects a single-sampled drawing buffer for a multisample comparison', () => {
  const before = lost;
  expect(() => paint([], true, true)).toThrow('drawing buffer sample count');
  expect(lost).toBe(before + 1);
});

it('counts a program as drawn only by a call that draws something', () => {
  const { gl } = createGLRecorder();
  const program = gl.createProgram()!;
  const drawn = watchDraws(gl, [program]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.useProgram(program);
  gl.drawArrays(gl.TRIANGLES, 0, 0);
  gl.drawRangeElements(gl.TRIANGLES, 0, 3, 0, gl.UNSIGNED_SHORT, 0);
  gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 0);
  expect(drawn.programs.size).toBe(0);
  gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1);
  expect([...drawn.programs]).toEqual([program]);
});

it('counts the fills each stencil user draws through parity, and none of the trimmed stroke’s own passes', () => {
  const stroke = { width: 9, cap: 'round', join: 'round', paint: { color: '#ffb000', opacity: 0.5 }, trim: TRIMS[1] } as const;
  for (const [name, wrap, checks] of STENCIL_USERS) {
    const { programs, parityMarks } = paint(wrap(frame(zigzag, stroke)), false, true);
    expect(programs, name).toBe(1);
    expect(parityMarks, name).toBe(checks?.parityFills ?? 0);
  }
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

it('excuses a curved cut outline without hiding missing interior pixels', () => {
  const expected = new Uint8Array(200 * 160 * 4);
  const actual = expected.slice();
  const row = (159 - 50) * 200;
  actual[(row + 46) * 4] = 255;
  actual[(row + 50) * 4] = 255;
  const cut = { x: 50, y: 50.5, reach: 4.5, drift: 0.75, outlines: [50, 46, 50, 55] };
  expect(offCuts(actual, expected, [cut], [], 1 / 16)).toEqual(['46.5,50.5']);
});

it('rejects a frame that is not whole, on either side or both', () => {
  const row = new Uint8Array(200 * 4);
  const frame = new Uint8Array(200 * 160 * 4);
  for (const [a, b] of [[row, frame], [frame, row], [row, row]]) {
    expect(() => offCuts(a, b, [], [], 0)).toThrow(RangeError);
  }
});

it('reports a wrong pixel inside a stroke, beside a triangle’s diagonal or a buried join, and excuses one on its outline', () => {
  const at = (x: number, y: number) => ((159 - y) * 200 + x) * 4;
  const off = (path: Path, x: number, y: number) => {
    const actual = new Uint8Array(200 * 160 * 4);
    actual[at(x, y)] = 255;
    const edges = edgesOf(path, { width: 20, cap: 'butt', join: 'round', paint: { color: '#fff' } });
    return offCuts(actual, new Uint8Array(actual.length), [], edges, 0.75);
  };
  const line = pathFromD('M0 50 L100 50');
  expect(off(line, 50, 50)).toEqual(['50.5,50.5']);
  expect(off(line, 50, 40)).toEqual([]);
  // The first segment's end edge runs down x = 100 to y = 60, under the second segment.
  expect(off(pathFromD('M0 50 L100 50 L100 150'), 100, 56)).toEqual(['100.5,56.5']);
});

it('watches a program already in use and restores the draw methods between frames', () => {
  const { gl } = createGLRecorder();
  const program = gl.createProgram()!;
  gl.useProgram(program);
  const first = watchDraws(gl, [program]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  first.stop();
  expect([...first.programs]).toEqual([program]);
  expect(Object.hasOwn(gl, 'drawArrays')).toBe(false);
  const second = watchDraws(gl, [program]);
  expect(second.programs.size).toBe(0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  second.stop();
  expect([...second.programs]).toEqual([program]);
});

it('counts parity draws only while stencil writes are enabled', () => {
  const gl = document.createElement('canvas').getContext('webgl2', { stencil: true, preserveDrawingBuffer: true })!;
  const drawn = watchDraws(gl, []);
  gl.enable(gl.STENCIL_TEST);
  gl.stencilFunc(gl.ALWAYS, 0, 0xff);
  gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
  gl.stencilMask(0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  expect(drawn.parityMarks).toBe(0);
  gl.stencilMask(1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  expect(drawn.parityMarks).toBe(1);
  drawn.stop();
});

it('rejects a sided polygon whose trim requires the alignment cut', () => {
  const path = pathFromD('M10 10 L70 10 L50 40 Z');
  expect(() => edgesOf(path, { width: 4, align: 'inner', paint: { color: '#fff' }, trim: { end: 0.5 } }))
    .toThrow('ribbon shader');
});
