import { describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { webglDevice } from './WebGLDevice';
import { openWebGL } from './openWebGL';

describe('openWebGL', () => {
  it('opens a canvas context that keeps its drawing buffer, so the canvas reads back after the frame', () => {
    const asked: unknown[] = [];
    const { gl } = createGLRecorder();
    const canvas = { getContext: (_: string, attrs: unknown) => (asked.push(attrs), gl) } as unknown as HTMLCanvasElement;
    openWebGL({ canvas });
    expect(asked).toEqual([{ preserveDrawingBuffer: true, stencil: true }]);
  });

  it('refuses a straight-alpha canvas, before holding its device', () => {
    const { gl } = createGLRecorder({ contextAttributes: { stencil: true, alpha: true, premultipliedAlpha: false } });
    const retained = vi.spyOn(webglDevice(gl), 'retain');
    expect(() => openWebGL({ gl })).toThrow(/premultipliedAlpha: true/);
    expect(retained).not.toHaveBeenCalled();
  });

  it.each([
    ['opaque', { stencil: true, alpha: false, premultipliedAlpha: false }],
    ['premultiplied', { stencil: true, alpha: true, premultipliedAlpha: true }],
    ['that does not say', { stencil: true }],
  ])('takes a canvas %s', (_, contextAttributes) => {
    expect(() => openWebGL({ gl: createGLRecorder({ contextAttributes }).gl })).not.toThrow();
  });
});
