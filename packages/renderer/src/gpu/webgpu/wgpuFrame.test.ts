import { describe, expect, it, vi } from 'vitest';
import { Frame, type UniformRing } from './wgpuFrame';
import type { PassAttachments } from './wgpuTargets';
import type { UtilityDraws } from './wgpuUtility';

/** A device whose render passes refuse a second `end`, as WebGPU's do. */
function frameOnStrictDevice(): Frame {
  const pass = () => {
    let ended = false;
    return {
      setViewport() {}, setScissorRect() {},
      end() {
        if (ended) throw new Error('pass already ended');
        ended = true;
      },
    };
  };
  const device = {
    createCommandEncoder: () => ({ beginRenderPass: pass, finish: () => ({}) }),
    queue: { submit() {} },
  } as unknown as GPUDevice;
  return new Frame(device, { upload() {} } as unknown as UniformRing, {} as UtilityDraws);
}

const TARGET = {
  width: 8, height: 8, stencil: false,
  markUsed() {}, colorView: () => ({}), resolveView: () => undefined, idsView: () => null, depthView: () => null,
} as unknown as PassAttachments;

describe('a WebGPU frame', () => {
  it('leaves an open pass to end once after work outside it throws', () => {
    const frame = frameOnStrictDevice();
    frame.begin({ target: null, viewport: { x: 0, y: 0, width: 8, height: 8 } }, TARGET);
    expect(() => frame.outsidePass(() => { throw new Error('encode failed'); })).toThrow('encode failed');
    expect(() => frame.end()).not.toThrow();
  });
});

it('presents only when submitting a split pass', () => {
  const frame = frameOnStrictDevice();
  const finish = vi.fn();
  const target = { ...TARGET, finish };
  frame.begin({ target: null, viewport: { x: 0, y: 0, width: 8, height: 8 } }, target);
  frame.outsidePass(() => {});
  expect(finish).not.toHaveBeenCalled();
  frame.flush();
  expect(finish).toHaveBeenCalledTimes(1);
  frame.end();
  expect(finish).toHaveBeenCalledTimes(2);
});
