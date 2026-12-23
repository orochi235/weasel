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

  it.each(['FRAMEBUFFER', 'READ_FRAMEBUFFER'] as const)('reads the canvas when the caller has bound a buffer of its own to %s', (point) => {
    const recorder = createGLRecorder({ contextAttributes: { stencil: true, preserveDrawingBuffer: true } });
    const { gl } = recorder;
    const device = new WebGLDevice(gl);
    device.beginFrame();
    device.beginPass({ target: null, viewport: { x: 0, y: 0, width: 1, height: 1 } });
    device.endPass();
    gl.bindFramebuffer(gl[point], gl.createFramebuffer());
    recorder.reset();
    device.readCanvasSync({ x: 0, y: 0, width: 1, height: 1 });
    expect(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)).toBeNull();
    const calls = recorder.calls.map((c) => c.name);
    expect(recorder.calls).toContainEqual(expect.objectContaining({ name: 'readBuffer', args: [gl.BACK] }));
    expect(calls.indexOf('readBuffer')).toBeLessThan(calls.indexOf('readPixels'));
  });
});
