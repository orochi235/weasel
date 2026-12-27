import { describe, expect, it } from 'vitest';
import { createGLRecorder } from './glRecorder';
import { recordedDraw } from './recordedVertices';
import { createUploadTracker } from './vertexUploads';

describe('createUploadTracker', () => {
  it('reads a tightly packed attribute at its own size', () => {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const tracker = createUploadTracker(recorder);
    const colors = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colors);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(8), gl.STATIC_DRAW);
    expect(tracker.uploads().map((u) => u.stride)).toEqual([4]);
  });

  it('reads an interleaved attribute at its byte stride', () => {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const tracker = createUploadTracker(recorder);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(12), gl.STATIC_DRAW);
    expect(tracker.uploads().map((u) => u.stride)).toEqual([6]);
  });

  it('reads only uploads to the vertex buffer target', () => {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const tracker = createUploadTracker(recorder);
    const UNIFORM_BUFFER = 0x8a11;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(4), gl.STATIC_DRAW);
    gl.bindBuffer(UNIFORM_BUFFER, gl.createBuffer());
    gl.bufferData(UNIFORM_BUFFER, new Float32Array(16), gl.DYNAMIC_DRAW);
    expect(tracker.uploads().map((u) => u.data.length)).toEqual([4]);
  });
});

it('reads source windows and live bindings across a reset', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  const tracker = createUploadTracker(recorder);
  const scratch = new Float32Array([0, 1, 2, 3, 4, 5]);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, scratch, gl.STATIC_DRAW, 2, 2);
  expect(tracker.uploads()).toEqual([{ stride: 2, data: scratch.slice(2, 4) }]);
  recorder.reset();
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, scratch, 4, 0);
  expect(tracker.uploads()).toEqual([{ stride: 2, data: scratch.slice(4) }]);
});

it('keeps the layout used by each draw of a streaming buffer', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const size of [2, 3]) {
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(size * 3), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  expect(createUploadTracker(recorder).uploads().map(({ stride }) => stride)).toEqual([2, 3]);
});

it('reads the bound layout before drawing a shared streaming buffer', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  const xy = gl.createVertexArray();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bindVertexArray(xy);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(gl.createVertexArray());
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  recorder.reset();
  gl.bindVertexArray(xy);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
  expect(createUploadTracker(recorder).uploads()[0].stride).toBe(2);
});

it('restores the default layout when the bound vertex array is deleted', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
  const temporary = gl.createVertexArray();
  gl.bindVertexArray(temporary);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.deleteVertexArray(temporary);
  gl.enableVertexAttribArray(0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  expect(createUploadTracker(recorder).uploads()[0].stride).toBe(2);
});

it('gives each reader its own copy of uploaded vertices', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([1, 2]), gl.STATIC_DRAW);
  const tracker = createUploadTracker(recorder);
  tracker.uploads()[0].data.fill(0);
  expect(tracker.uploads()[0].data).toEqual(new Float32Array([1, 2]));
});

it('reads an upload from the sole recorded layout with its vertex array unbound', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
  expect(createUploadTracker(recorder).uploads()[0].stride).toBe(2);
});

it('refuses a stride for packed attribute blocks sharing a buffer', () => {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(18), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 24);
  const tracker = createUploadTracker(recorder);
  expect(() => tracker.uploads()).toThrow('ambiguous vertex stride');
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  expect(() => tracker.uploads()).toThrow('ambiguous vertex stride');
});

/** A recorder with a streaming vertex buffer bound, and a tracker over it. */
function streaming() {
  const recorder = createGLRecorder();
  const { gl } = recorder;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  return { gl, tracker: createUploadTracker(recorder) };
}

it('refuses a stride for equal-width attribute blocks sharing a buffer', () => {
  const { gl, tracker } = streaming();
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 24);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(12), gl.STATIC_DRAW);
  expect(() => tracker.uploads()).toThrow('ambiguous vertex stride');
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  expect(() => tracker.uploads()).toThrow('ambiguous vertex stride');
});

it('reads interleaved attributes that start partway into the buffer', () => {
  const { gl, tracker } = streaming();
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 240);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 248);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(12), gl.STATIC_DRAW);
  expect(tracker.uploads()[0].stride).toBe(6);
});

it('measures a tightly packed attribute by its component type', () => {
  for (const [type, size, stride] of [
    ['UNSIGNED_BYTE', 4, 1], ['HALF_FLOAT', 2, 1], ['SHORT', 4, 2], ['INT_2_10_10_10_REV', 4, 1],
  ] as const) {
    const { gl, tracker } = streaming();
    gl.vertexAttribPointer(0, size, gl[type], true, 0, 0);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(4), gl.STATIC_DRAW);
    expect(tracker.uploads()[0].stride, type).toBe(stride);
  }
});

it('leaves a disabled attribute out of an upload’s layout before and after a draw', () => {
  const { gl, tracker } = streaming();
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(1);
  gl.disableVertexAttribArray(1);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
  expect(tracker.uploads()[0].stride).toBe(2);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  expect(tracker.uploads()[0].stride).toBe(2);
});

it('keeps an upload’s stride while another vertex array is set up over its buffer', () => {
  const { gl, tracker } = streaming();
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
  gl.bindVertexArray(gl.createVertexArray());
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 24);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  expect(tracker.uploads()[0].stride).toBe(2);
});

it('reads an upload whose array came from another realm', () => {
  const { gl, tracker } = streaming();
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, structuredClone(new Float32Array([1, 2])), gl.STATIC_DRAW);
  expect(tracker.uploads()).toEqual([{ stride: 2, data: new Float32Array([1, 2]) }]);
});

it('lists an upload written over before any layout read it, as it was sent', () => {
  const { gl, tracker } = streaming();
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([1, 2]), gl.STATIC_DRAW);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([3, 4]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  expect(tracker.uploads()).toEqual([
    { stride: 2, data: new Float32Array([1, 2]) }, { stride: 2, data: new Float32Array([3, 4]) },
  ]);
});

it('settles every upload written over while its layout was ambiguous alike', () => {
  const { gl, tracker } = streaming();
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 24);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  for (let i = 0; i < 3; i++) gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(18), gl.STREAM_DRAW);
  expect(() => tracker.uploads()).toThrow('ambiguous vertex stride');
  gl.disableVertexAttribArray(1);
  expect(tracker.uploads().map(({ stride }) => stride)).toEqual([2, 2, 2]);
  gl.enableVertexAttribArray(1);
  expect(() => tracker.uploads()).toThrow('ambiguous vertex stride');
});

it('takes no stride from a draw of no vertices', () => {
  const { gl, tracker } = streaming();
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.drawArrays(gl.TRIANGLES, 0, 0);
  expect(tracker.uploads()[0].stride).toBe(2);
});

it('leaves an upload written over before a draw whose indices are unknown as ambiguous as it was', () => {
  const { gl, tracker } = streaming();
  gl.bindVertexArray(gl.createVertexArray());
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 24);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(12), gl.STREAM_DRAW);
  gl.bindVertexArray(gl.createVertexArray());
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(4), gl.STREAM_DRAW);
  gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0);
  expect(() => tracker.uploads()).toThrow('ambiguous vertex stride');
});

describe('a draw', () => {
  const floats = (...values: number[]) => new Float32Array(values);

  /** Two programs drawing two uploads to separate ranges of one buffer, and what each draw was given. */
  function twoRanges(drawFirst: (gl: WebGL2RenderingContext) => void, drawSecond: (gl: WebGL2RenderingContext) => void) {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const [a, b] = [gl.createProgram(), gl.createProgram()];
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats(1, 1, 2, 2, 3, 3));
    gl.bufferSubData(gl.ARRAY_BUFFER, 24, floats(4, 4, 5, 5, 6, 6));
    gl.useProgram(b);
    drawSecond(gl);
    gl.useProgram(a);
    drawFirst(gl);
    return recorder.calls.flatMap((call) => {
      const draw = recordedDraw(call);
      return draw ? [{ program: draw.program === a ? 'a' : 'b', uploads: draw.uploads.map((u) => [...u]) }] : [];
    });
  }

  it('takes only the uploads in the vertices drawArrays reads', () => {
    expect(twoRanges((gl) => gl.drawArrays(gl.TRIANGLES, 0, 3), (gl) => gl.drawArrays(gl.TRIANGLES, 3, 3))).toEqual([
      { program: 'b', uploads: [[4, 4, 5, 5, 6, 6]] },
      { program: 'a', uploads: [[1, 1, 2, 2, 3, 3]] },
    ]);
  });

  it('takes only the uploads in the vertices its indices name', () => {
    const indexed = (indices: number[]) => (gl: WebGL2RenderingContext) => {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0xFFFF, ...indices]), gl.STATIC_DRAW);
      gl.drawElements(gl.TRIANGLES, 4, gl.UNSIGNED_SHORT, 0);
    };
    expect(twoRanges(indexed([0, 1, 2]), indexed([5, 4, 3]))).toEqual([
      { program: 'b', uploads: [[4, 4, 5, 5, 6, 6]] },
      { program: 'a', uploads: [[1, 1, 2, 2, 3, 3]] },
    ]);
  });

  /** Two uploads, of one vertex each, to the first two slots of a buffer that attribute 0 reads with `divisor`. */
  function twoSlots(divisor: number) {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, divisor);
    gl.enableVertexAttribArray(0);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats(1, 1));
    gl.bufferSubData(gl.ARRAY_BUFFER, 8, floats(2, 2));
    const given = () => recorder.calls.flatMap((call) => {
      const draw = recordedDraw(call);
      return draw ? [draw.uploads.map((u) => [...u])] : [];
    });
    return { gl, given };
  }

  it('reads an instanced attribute by instance, whatever vertices it draws', () => {
    const { gl, given } = twoSlots(1);
    gl.drawArraysInstanced(gl.TRIANGLES, 100, 3, 1);
    gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 2);
    expect(given()).toEqual([[[1, 1]], [[2, 2]]]);
  });

  it('reads the whole buffer where its indices are unknown', () => {
    const { gl, given } = twoSlots(0);
    gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0);
    expect(given()).toEqual([[[1, 1], [2, 2]]]);
  });

  /** A buffer read by one float every 16 bytes, and what each draw was given of it. */
  function padded() {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const readAt = (offset: number) => gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 16, offset);
    readAt(0);
    gl.enableVertexAttribArray(0);
    const drawIndices = (...indices: number[]) => {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    };
    const given = () => recorder.calls.flatMap((call) => {
      const draw = recordedDraw(call);
      return draw ? [draw.uploads.map((u) => [...u])] : [];
    });
    return { gl, readAt, drawIndices, given };
  }

  /** Three floats, each read as a pair of SHORTs, then `patch`ed, and what a draw of all three was given. */
  function patched(patch: (bytes: (at: number, length: number) => void, gl: WebGL2RenderingContext) => void) {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.SHORT, false, 4, 0);
    gl.enableVertexAttribArray(0);
    gl.bufferData(gl.ARRAY_BUFFER, floats(1, 2, 3), gl.DYNAMIC_DRAW);
    patch((at, length) => gl.bufferSubData(gl.ARRAY_BUFFER, at, new Uint8Array(length)), gl);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return recorder.calls.flatMap((call) => recordedDraw(call)?.uploads.map((u) => [...u]) ?? []);
  }

  it('is given a float whole while any byte of it is left', () => {
    expect(patched((write) => write(5, 2))).toEqual([[1, 2, 3]]);
    expect(patched((write) => write(6, 4))).toEqual([[1, 2, 3]]);
  });

  it('is given no float that several writes covered between them', () => {
    expect(patched((write) => { write(6, 2); write(4, 2); })).toEqual([[1], [3]]);
    expect(patched((write) => write(3, 6))).toEqual([[1], [3]]);
  });

  it('is given an upload for the half of a float left, and not for the half written over', () => {
    const half = (at: number) => patched((write, gl) => {
      write(4, 8);
      write(at, 2);
      gl.vertexAttribPointer(0, 1, gl.SHORT, false, 4, 0);
    });
    expect(half(2)).toEqual([[1]]);
    expect(half(0)).toEqual([]);
  });

  it('is given no empty upload, though the tracker lists it', () => {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bufferSubData(gl.ARRAY_BUFFER, 12, floats());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0);
    expect(recorder.calls.flatMap((call) => recordedDraw(call)?.uploads ?? [])).toEqual([]);
    expect(createUploadTracker(recorder).uploads()).toEqual([{ stride: 2, data: floats() }]);
  });

  it('leaves an upload in the padding between its vertices to the draw that reads it', () => {
    const { gl, readAt, given } = padded();
    gl.bufferSubData(gl.ARRAY_BUFFER, 8, floats(7));
    gl.drawArrays(gl.TRIANGLES, 0, 2);
    readAt(8);
    gl.drawArrays(gl.TRIANGLES, 0, 2);
    expect(given()).toEqual([[], [[7]]]);
  });

  it('leaves an upload to a vertex its indices skip, and to the padding beside one they name', () => {
    const { gl, readAt, drawIndices, given } = padded();
    gl.bufferSubData(gl.ARRAY_BUFFER, 16, floats(1));
    gl.bufferSubData(gl.ARRAY_BUFFER, 40, floats(2));
    gl.bufferSubData(gl.ARRAY_BUFFER, 48, floats(3));
    drawIndices(3, 0, 2);
    drawIndices(0, 1, 2);
    readAt(8);
    drawIndices(2, 0, 3);
    expect(given()).toEqual([[[3]], [[1]], [[2]]]);
  });

  it('keeps the index bytes across a reset, and forgets them with the buffer', () => {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    const indices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([1]), gl.STATIC_DRAW);
    recorder.reset();
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats(1, 1));
    gl.bufferSubData(gl.ARRAY_BUFFER, 8, floats(2, 2));
    gl.drawElements(gl.TRIANGLES, 1, gl.UNSIGNED_SHORT, 0);
    gl.deleteBuffer(indices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.drawElements(gl.TRIANGLES, 1, gl.UNSIGNED_SHORT, 0);
    expect(recorder.calls.flatMap((call) => recordedDraw(call)?.uploads.map((u) => [...u]) ?? [])).toEqual([[2, 2], [1, 1]]);
  });

  /** A triangle uploaded under its own vertex array, its buffer deleted while `bound` is bound, then drawn through
   *  its own vertex array again. */
  function deletedUnder(bound: 'own' | 'other') {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const own = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(own);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bufferData(gl.ARRAY_BUFFER, floats(1, 1, 2, 2, 3, 3), gl.STATIC_DRAW);
    gl.bindVertexArray(bound === 'own' ? own : null);
    gl.deleteBuffer(buffer);
    gl.bindVertexArray(own);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return recorder.calls.flatMap((call) => recordedDraw(call)?.uploads.map((u) => [...u]) ?? []);
  }

  it('reads an upload whose buffer was deleted while another vertex array held it', () => {
    expect(deletedUnder('other')).toEqual([[1, 1, 2, 2, 3, 3]]);
  });

  it('reads nothing of a buffer deleted while its own vertex array was bound', () => {
    expect(deletedUnder('own')).toEqual([]);
  });

  /** A triangle uploaded to a vertex buffer drawn through attribute 0, the buffer left bound to COPY_WRITE_BUFFER. */
  function copyTarget() {
    const recorder = createGLRecorder();
    const { gl } = recorder;
    const buffer = gl.createBuffer();
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bufferData(gl.ARRAY_BUFFER, floats(1, 1, 2, 2, 3, 3), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
    const given = () => recorder.calls.flatMap((call) => {
      const draw = recordedDraw(call);
      return draw ? [draw.uploads.map((u) => [...u])] : [];
    });
    return { gl, given, tracker: createUploadTracker(recorder) };
  }

  it('reads a vertex upload written through a copy target', () => {
    const { gl, given, tracker } = copyTarget();
    gl.bufferSubData(gl.COPY_WRITE_BUFFER, 0, floats(7, 7, 8, 8, 9, 9));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[[7, 7, 8, 8, 9, 9]]]);
    expect(tracker.uploads().map((u) => [...u.data])).toEqual([[1, 1, 2, 2, 3, 3], [7, 7, 8, 8, 9, 9]]);
  });

  it('reads nothing of an upload copyBufferSubData wrote over', () => {
    const { gl, given } = copyTarget();
    gl.bindBuffer(gl.COPY_READ_BUFFER, gl.createBuffer());
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, 24);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    expect(given()).toEqual([[]]);
  });
});
