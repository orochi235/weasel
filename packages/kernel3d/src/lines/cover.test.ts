import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@weasel-js/geom/3d';
import { COVER_BIT, drawLineSpans, lineSpansOf } from './cover';
import { packLines, type Line3 } from './pack';

const v = (x: number, y = 0, z = 0): Vec3 => ({ x, y, z });
/** A headless straight line of `runs` runs, six vertices each: a shaft quad and no joint. */
const line = (alpha: number, runs = 1): Line3 => ({
  runs: Array.from({ length: runs }, (_, i) => ({ points: [v(0, i), v(1, i)] })),
  color: [1, 1, 1, alpha],
  head: null,
});

describe('lineSpansOf', () => {
  it('draws opaque lines in a row as one span and each translucent line alone, in order', () => {
    const spans = lineSpansOf(packLines([line(1), line(1, 2), line(0.5, 2), line(0.5), line(1)]));
    expect(spans).toEqual([
      { first: 0, count: 18, translucent: false },
      { first: 18, count: 12, translucent: true },
      { first: 30, count: 6, translucent: true },
      { first: 36, count: 6, translucent: false },
    ]);
  });

  it('draws nothing for no lines', () => {
    expect(lineSpansOf(new Float32Array(0))).toEqual([]);
  });
});

/** A WebGL2 context that names every constant itself and records every call; `stencilBits` is the framebuffer's. */
function recorder(stencilBits: number) {
  const calls: unknown[][] = [];
  const gl = new Proxy({}, {
    get(_, name: string) {
      if (/^[A-Z0-9_]+$/.test(name)) return name;
      return (...args: unknown[]) => {
        calls.push([name, ...args]);
        if (name === 'getParameter') return args[0] === 'STENCIL_BITS' ? stencilBits : args[0] === 'COLOR_WRITEMASK' ? [true, true, true, false] : 7;
        if (name === 'isEnabled') return false;
        return undefined;
      };
    },
  }) as unknown as WebGL2RenderingContext;
  return { gl, calls: () => calls.filter(([n]) => n !== 'getParameter' && n !== 'isEnabled') };
}

describe('drawLineSpans', () => {
  it('draws opaque lines without touching the stencil', () => {
    const { gl, calls } = recorder(8);
    drawLineSpans(gl, [{ first: 0, count: 6, translucent: false }]);
    expect(calls()).toEqual([['drawArrays', 'TRIANGLES', 0, 6]]);
  });

  it('marks a translucent line without color, then paints where marked, clearing the mark, and puts the host back', () => {
    const { gl, calls } = recorder(8);
    drawLineSpans(gl, [{ first: 0, count: 6, translucent: false }, { first: 6, count: 9, translucent: true }]);
    expect(calls()).toEqual([
      ['drawArrays', 'TRIANGLES', 0, 6],
      ['enable', 'STENCIL_TEST'],
      ['stencilMask', COVER_BIT],
      ['colorMask', false, false, false, false],
      ['stencilFunc', 'ALWAYS', COVER_BIT, COVER_BIT],
      ['stencilOp', 'KEEP', 'KEEP', 'REPLACE'],
      ['drawArrays', 'TRIANGLES', 6, 9],
      ['colorMask', true, true, true, false],
      ['stencilFunc', 'EQUAL', COVER_BIT, COVER_BIT],
      ['stencilOp', 'KEEP', 'KEEP', 'ZERO'],
      ['drawArrays', 'TRIANGLES', 6, 9],
      ['disable', 'STENCIL_TEST'],
      ['colorMask', true, true, true, false],
      ['stencilFuncSeparate', 'FRONT', 7, 7, 7],
      ['stencilOpSeparate', 'FRONT', 7, 7, 7],
      ['stencilMaskSeparate', 'FRONT', 7],
      ['stencilFuncSeparate', 'BACK', 7, 7, 7],
      ['stencilOpSeparate', 'BACK', 7, 7, 7],
      ['stencilMaskSeparate', 'BACK', 7],
    ]);
  });

  it('draws a translucent line once, as before, where the framebuffer has no stencil', () => {
    const { gl, calls } = recorder(0);
    drawLineSpans(gl, [{ first: 0, count: 9, translucent: true }]);
    expect(calls()).toEqual([['drawArrays', 'TRIANGLES', 0, 9]]);
  });

  it('restores disabled stencil state before drawing an opaque span', () => {
    const { gl, calls } = recorder(8);
    const translucent = { first: 0, count: 6, translucent: true };
    drawLineSpans(gl, [translucent, { first: 6, count: 6, translucent: false }]);
    expect(calls().slice(10)).toEqual([
      ['disable', 'STENCIL_TEST'],
      ['colorMask', true, true, true, false],
      ['stencilFuncSeparate', 'FRONT', 7, 7, 7],
      ['stencilOpSeparate', 'FRONT', 7, 7, 7],
      ['stencilMaskSeparate', 'FRONT', 7],
      ['stencilFuncSeparate', 'BACK', 7, 7, 7],
      ['stencilOpSeparate', 'BACK', 7, 7, 7],
      ['stencilMaskSeparate', 'BACK', 7],
      ['drawArrays', 'TRIANGLES', 6, 6],
    ]);
  });
});
