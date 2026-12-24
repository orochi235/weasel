import { describe, expect, it } from 'vitest';
import { createGLRecorder } from './glRecorder';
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
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, scratch, 2, 0);
  expect(tracker.uploads()).toEqual([{ stride: 2, data: scratch.slice(2) }]);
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

it('takes no stride from a draw of no vertices', () => {
  const { gl, tracker } = streaming();
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.drawArrays(gl.TRIANGLES, 0, 0);
  expect(tracker.uploads()[0].stride).toBe(2);
});
