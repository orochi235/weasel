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
    const calls = recorder.calls.map((c) => c.name);
    const bind = recorder.calls.find((c) => c.name === 'bindFramebuffer');
    expect(bind?.args).toEqual([gl.READ_FRAMEBUFFER, null]);
    expect(recorder.calls).toContainEqual(expect.objectContaining({ name: 'readBuffer', args: [gl.BACK] }));
    expect(calls.indexOf('readBuffer')).toBeLessThan(calls.indexOf('readPixels'));
  });

  it('puts back the caller\'s own draw and read framebuffers after reading the canvas or a target\'s ids', () => {
    const { gl } = createGLRecorder();
    const device = new WebGLDevice(gl);
    device.beginFrame();
    const target = device.createTarget({ width: 4, height: 4, ids: true });
    const [draw, read] = [gl.createFramebuffer(), gl.createFramebuffer()];
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
    const rect = { x: 0, y: 0, width: 1, height: 1 };
    for (const readBack of [() => device.readCanvasSync(rect), () => device.readIdsSync(target, rect)]) {
      readBack();
      expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBe(draw);
      expect(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)).toBe(read);
    }
  });

  it('leaves an open pass drawing into its own target', () => {
    const { gl } = createGLRecorder();
    const device = new WebGLDevice(gl);
    device.beginFrame();
    const target = device.createTarget({ width: 4, height: 4 });
    const other = device.createTarget({ width: 4, height: 4, ids: true });
    device.beginPass({ target, viewport: { x: 0, y: 0, width: 4, height: 4 } });
    const bound = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    device.readIdsSync(other, { x: 0, y: 0, width: 1, height: 1 });
    device.clearStencilBits(1);
    expect(bound).not.toBeNull();
    expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBe(bound);
    device.endPass();
  });
});
