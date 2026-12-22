import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { WebGLDevice } from './WebGLDevice';

const COMPLETION_STATUS_KHR = 0x91b1;

describe('WebGLDevice across a context restore', () => {
  it('enables parallel compiling again on the restored context, and says so honestly', () => {
    const rec = createGLRecorder();
    let offered = true;
    const asked: string[] = [];
    const gl = new Proxy(rec.gl, {
      get: (target, name) => name === 'getExtension'
        ? (ext: string) => (asked.push(ext), offered && ext === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR } : null)
        : Reflect.get(target, name),
    });
    const gpu = new WebGLDevice(gl);
    expect(gpu.compilesInBackground).toBe(true);
    asked.length = 0;
    offered = false;
    (gl.canvas as unknown as EventTarget).dispatchEvent(new Event('webglcontextrestored'));
    expect(asked).toEqual(['KHR_parallel_shader_compile']);
    expect(gpu.compilesInBackground).toBe(false);
    expect(gpu.completionStatus).toBeNull();
  });
});

it('watches restores until the last release and refreshes extensions on reacquire', () => {
  const rec = createGLRecorder();
  let offered = true;
  const gl = new Proxy(rec.gl, {
    get: (target, name) => name === 'getExtension'
      ? (ext: string) => offered && ext === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR } : null
      : Reflect.get(target, name),
  });
  const canvas = gl.canvas as EventTarget;
  const gpu = new WebGLDevice(gl);
  gpu.retain();
  gpu.retain();
  gpu.dispose();
  offered = false;
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(gpu.compilesInBackground).toBe(false);
  gpu.dispose();
  offered = true;
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(gpu.compilesInBackground).toBe(false);
  gpu.retain();
  expect(gpu.compilesInBackground).toBe(true);
  gpu.dispose();
});
