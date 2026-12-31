import { describe, expect, it } from 'vitest';
import { createGLRecorder } from './glRecorder';
import { recordedDraw } from './recordedVertices';
import { createUploadTracker } from './vertexUploads';

const floats = (...values: number[]) => new Float32Array(values);
const FIRST = [1, 1, 2, 2, 3, 3];
const SECOND = [4, 4, 5, 5, 6, 6];

/** A recorder, the uploads its tracker lists, and those each draw was given. */
function recording() {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  const tracker = createUploadTracker(recorder);
  gl.bindVertexArray(gl.createVertexArray());
  const buffer = (target: number, data?: number | Float32Array | Uint16Array) => {
    const made = gl.createBuffer();
    gl.bindBuffer(target, made);
    if (data !== undefined) gl.bufferData(target, data as Float32Array, gl.STATIC_DRAW);
    return made;
  };
  /** Bind `vertices` as the vertex buffer attribute 0 reads a vec2 from. */
  const read = (vertices: WebGLBuffer) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
  };
  /** Two triangles, uploaded apart, in the vertex buffer attribute 0 reads. */
  const twoTriangles = () => {
    read(gl.createBuffer());
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats(...FIRST));
    gl.bufferSubData(gl.ARRAY_BUFFER, 24, floats(...SECOND));
  };
  const drawIndexed = () => gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0);
  return {
    gl, buffer, read, twoTriangles, drawIndexed,
    listed: () => tracker.uploads().map(({ stride, data }) => ({ stride, data: [...data] })),
    given: () => recorder.calls.flatMap((call) => {
      const draw = recordedDraw(call);
      return draw ? [draw.uploads.map((u) => [...u])] : [];
    }),
  };
}

describe('index bytes', () => {
  const INDICES = new Uint16Array([0, 1, 2]);

  it('are known when written through a copy target before the first element binding', () => {
    const { gl, buffer, twoTriangles, drawIndexed, given } = recording();
    twoTriangles();
    const indices = buffer(gl.COPY_WRITE_BUFFER, INDICES);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    drawIndexed();
    expect(given()).toEqual([[FIRST]]);
  });

  it('are known when copied from a staging buffer', () => {
    const { gl, buffer, twoTriangles, drawIndexed, given } = recording();
    twoTriangles();
    buffer(gl.COPY_READ_BUFFER, INDICES);
    buffer(gl.ELEMENT_ARRAY_BUFFER, 6);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ELEMENT_ARRAY_BUFFER, 0, 0, 6);
    drawIndexed();
    expect(given()).toEqual([[FIRST]]);
  });

  it('are known again once written over bytes copied from an unknown source', () => {
    const { gl, buffer, twoTriangles, drawIndexed, given } = recording();
    twoTriangles();
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(4));
    buffer(gl.COPY_READ_BUFFER);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ELEMENT_ARRAY_BUFFER, 0, 0, 6);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, INDICES);
    drawIndexed();
    expect(given()).toEqual([[FIRST]]);
  });

  it('are unknown where any of the window was copied from an unknown source', () => {
    const { gl, buffer, twoTriangles, drawIndexed, given } = recording();
    twoTriangles();
    buffer(gl.ELEMENT_ARRAY_BUFFER, INDICES);
    buffer(gl.COPY_READ_BUFFER);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ELEMENT_ARRAY_BUFFER, 0, 4, 2);
    drawIndexed();
    expect(given()).toEqual([[FIRST, SECOND]]);
  });

  it('survive a copy of no bytes and a null upload', () => {
    const { gl, buffer, twoTriangles, drawIndexed, given } = recording();
    twoTriangles();
    const indices = buffer(gl.ELEMENT_ARRAY_BUFFER, INDICES);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, indices);
    buffer(gl.COPY_READ_BUFFER);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, 0);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, null, gl.STATIC_DRAW);
    drawIndexed();
    expect(given()).toEqual([[FIRST]]);
  });
});

describe('vertex uploads', () => {
  it('are listed and drawn when written before the first vertex buffer binding, in upload order', () => {
    const { gl, buffer, read, listed, given } = recording();
    const vertices = buffer(gl.COPY_WRITE_BUFFER, floats(...FIRST));
    buffer(gl.ARRAY_BUFFER, floats(...SECOND));
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    expect(listed()).toEqual([{ stride: 2, data: SECOND }]);
    read(vertices!);
    expect(listed()).toEqual([{ stride: 2, data: FIRST }, { stride: 2, data: SECOND }]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[FIRST]]);
  });

  it('go to the first draw that reads them through a copy, once', () => {
    const { gl, buffer, read, listed, given } = recording();
    const staging = buffer(gl.COPY_READ_BUFFER, floats(0, ...FIRST));
    const vertices = buffer(gl.ARRAY_BUFFER, 24);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ARRAY_BUFFER, 4, 0, 24);
    read(vertices!);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    read(staging!);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[FIRST], []]);
    expect(listed()).toEqual([{ stride: 2, data: [0, ...FIRST] }]);
  });

  it('keep what a copy within one buffer moved', () => {
    const { gl, buffer, read, given } = recording();
    const vertices = buffer(gl.ARRAY_BUFFER, 48);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats(...FIRST));
    gl.bindBuffer(gl.COPY_READ_BUFFER, vertices);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ARRAY_BUFFER, 0, 24, 24);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats(...SECOND));
    read(vertices!);
    gl.drawArrays(gl.TRIANGLES, 3, 3);
    expect(given()).toEqual([[FIRST]]);
  });

  it('stay pending where a draw’s indices skip them', () => {
    const { gl, buffer, read, drawIndexed, given } = recording();
    read(buffer(gl.ARRAY_BUFFER, 24)!);
    for (const i of [0, 1, 2]) gl.bufferSubData(gl.ARRAY_BUFFER, i * 8, floats(i, i));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([2, 0, 0xFFFF]));
    drawIndexed();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[[0, 0], [2, 2]], [[1, 1]]]);
  });

  it('stay pending where a draw’s attribute strides over them', () => {
    const { gl, buffer, given } = recording();
    buffer(gl.ARRAY_BUFFER, 32);
    gl.enableVertexAttribArray(0);
    gl.bufferSubData(gl.ARRAY_BUFFER, 8, floats(1, 1));
    for (const offset of [0, 8]) {
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, offset);
      gl.drawArrays(gl.LINES, 0, 2);
    }
    expect(given()).toEqual([[], [[1, 1]]]);
  });

  it.each(['before', 'after'])('have no one stride in a buffer read by vertex and by instance, the divisor set %s them', (when) => {
    const { gl, buffer, listed, given } = recording();
    buffer(gl.ARRAY_BUFFER);
    const upload = () => gl.bufferData(gl.ARRAY_BUFFER, floats(1, 1, 2, 2), gl.STATIC_DRAW);
    for (const index of [0, 1]) {
      gl.vertexAttribPointer(index, 2, gl.FLOAT, false, 16, index * 8);
      gl.enableVertexAttribArray(index);
    }
    if (when === 'after') upload();
    gl.vertexAttribDivisor(1, 1);
    if (when === 'before') upload();
    expect(listed).toThrow('ambiguous vertex stride');
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 1, 1);
    expect(given()).toEqual([[[1, 1, 2, 2]]]);
    expect(listed).toThrow('ambiguous vertex stride');
  });

  it('takes one instance stride only when every attribute advances at the same rate', () => {
    const { gl, buffer, listed } = recording();
    buffer(gl.ARRAY_BUFFER, floats(1, 1, 2, 2));
    for (const index of [0, 1]) {
      gl.vertexAttribPointer(index, 2, gl.FLOAT, false, 16, index * 8);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribDivisor(index, index + 1);
    }
    expect(listed).toThrow('ambiguous vertex stride');
    gl.vertexAttribDivisor(0, 2);
    expect(listed()).toEqual([{ stride: 4, data: [1, 1, 2, 2] }]);
  });

  it('take nothing from a write WebGL refuses', () => {
    const { gl, buffer, read, listed, given } = recording();
    read(buffer(gl.ARRAY_BUFFER, floats(...FIRST))!);
    gl.bufferData(gl.ARRAY_BUFFER, null, gl.STATIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 20, floats(...SECOND));
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats(...SECOND));
    expect(listed()).toEqual([{ stride: 2, data: FIRST }]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[FIRST]]);
  });
});
