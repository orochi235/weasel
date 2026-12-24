import { describe, expect, it } from 'vitest';
import { stubCanvasContext } from './stubCanvasContext';

describe('stubCanvasContext', () => {
  it('returns what puts the canvas prototype back, without what it did not have', () => {
    const proto = HTMLCanvasElement.prototype;
    const own = () => (['getContext', 'setPointerCapture', 'releasePointerCapture'] as const)
      .map((key) => Object.getOwnPropertyDescriptor(proto, key));
    const was = own();
    const restore = stubCanvasContext();
    expect(proto.getContext).not.toBe(was[0]?.value);
    restore();
    expect(own()).toEqual(was);
  });
});
