import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { WebGLDevice } from './WebGLDevice';

describe('WebGLDevice canvas reads', () => {
  afterEach(() => vi.restoreAllMocks());

  it('warns that a context made without a preserved buffer reads zeros once the frame is shown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const kept = new WebGLDevice(createGLRecorder({ contextAttributes: { stencil: true, preserveDrawingBuffer: true } }).gl);
    kept.readCanvasSync({ x: 0, y: 0, width: 1, height: 1 });
    expect(warn).not.toHaveBeenCalled();
    const cleared = new WebGLDevice(createGLRecorder({ contextAttributes: { stencil: true, preserveDrawingBuffer: false } }).gl);
    cleared.readCanvasSync({ x: 0, y: 0, width: 1, height: 1 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('preserveDrawingBuffer'));
  });
});
