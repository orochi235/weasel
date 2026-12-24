import { describe, expect, it } from 'vitest';
import { imageSourceInLatestFrame } from '../cache/GLImageCache';
import { glProgramHandle } from '../gpu/webgl/GlProgram';
import { dispatch } from '../draw';
import {
  createRecorderCtx, isBatchBuild, NOTCHED_CLIP, paintModes, positionsOfMode, stagedVertices,
} from './recorderCtx';

describe('isBatchBuild', () => {
  it('accepts every build a batch run draws with', () => {
    const { ctx } = createRecorderCtx();
    const variants = ctx.batchVariants!;
    for (const matrices of [false, true]) {
      for (const hulls of [false, true]) {
        for (const area of [false, true]) {
          expect(isBatchBuild(ctx, glProgramHandle(variants.get(matrices, hulls, area))), `${matrices} ${hulls} ${area}`).toBe(true);
        }
      }
    }
    expect(isBatchBuild(ctx, glProgramHandle(ctx.batchFill))).toBe(true);
    expect(isBatchBuild(ctx, glProgramHandle(ctx.pathFill))).toBe(false);
  });
});

describe('createRecorderCtx', () => {
  const key = {};

  it('answers for an image its test drew', () => {
    const { ctx } = createRecorderCtx();
    ctx.imageCache.upload(key, { width: 2, height: 2 } as unknown as ImageBitmap);
    expect(imageSourceInLatestFrame(key)).toBe(true);
  });

  it('stops answering once that test has finished', () => {
    expect(imageSourceInLatestFrame(key)).toBe(false);
  });
});

describe('stagedVertices', () => {
  const read = (...floats: number[]) => new Float32Array(floats);

  /** A recorder context with a vertex buffer bound and read by the batch's program. */
  function batchBuffer() {
    const { ctx, gl } = createRecorderCtx();
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.useProgram(glProgramHandle(ctx.batchFill));
    return { gl, staged: () => stagedVertices(ctx) };
  }

  it('leaves out an upload written over before the draw', () => {
    const { gl, staged } = batchBuffer();
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, read(1, 2, 3, 4));
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, read(5, 6, 7, 8));
    gl.drawArrays(gl.TRIANGLES, 0, 2);
    expect(staged()).toEqual(read(5, 6, 7, 8));
  });

  it('keeps the parts of an upload either side of a partial overwrite', () => {
    const { gl, staged } = batchBuffer();
    gl.bufferSubData(gl.ARRAY_BUFFER, 16, read(1, 2, 3, 4, 5, 6));
    gl.bufferSubData(gl.ARRAY_BUFFER, 24, new Uint8Array(8));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(staged()).toEqual(read(1, 2, 5, 6));
  });

  it('drops what a buffer held when it is reallocated', () => {
    const { gl, staged } = batchBuffer();
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, read(1, 2));
    gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 8, read(3, 4));
    gl.drawArrays(gl.TRIANGLES, 0, 2);
    expect(staged()).toEqual(read(3, 4));
  });

  it('gives an upload to the first draw that reads any of it', () => {
    for (const empty of ['vertices', 'instances']) {
      const { gl, staged } = batchBuffer();
      const batch = gl.getParameter(gl.CURRENT_PROGRAM);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, read(1, 2));
      gl.useProgram(null);
      if (empty === 'vertices') gl.drawArrays(gl.TRIANGLES, 0, 0);
      else gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, 0);
      gl.useProgram(batch);
      gl.drawArrays(gl.TRIANGLES, 0, 1);
      expect(staged(), empty).toEqual(read(1, 2));
    }
  });
});

it('drains an open batch into the log it reads', () => {
  const { ctx } = createRecorderCtx();
  dispatch(ctx, { kind: 'path', path: NOTCHED_CLIP, fill: { paint: { color: '#ff0000' } } });
  expect(paintModes(ctx)).toEqual(new Set([0]));
  expect(positionsOfMode(ctx, 0).slice(0, 4)).toEqual([0, 0, 10, 0]);
});
