import { describe, expect, it } from 'vitest';
import { stubCanvasContext } from './stubCanvasContext';

describe('stubCanvasContext', () => {
  it('returns what puts the canvas prototype back', () => {
    const proto = HTMLCanvasElement.prototype;
    const was = [proto.getContext, proto.setPointerCapture, proto.releasePointerCapture];
    const restore = stubCanvasContext();
    expect(proto.getContext).not.toBe(was[0]);
    restore();
    expect([proto.getContext, proto.setPointerCapture, proto.releasePointerCapture]).toEqual(was);
  });
});
