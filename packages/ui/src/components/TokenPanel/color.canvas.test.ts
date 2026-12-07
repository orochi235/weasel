import { describe, expect, it, vi } from 'vitest';
import { toHex } from './color';

/** A 2D context that serializes fill styles as a browser does: `currentColor` as the detached canvas's black, and
 *  a display-p3 color in its own space, which it paints in sRGB. */
function browserContext() {
  let style = '#000000';
  return {
    get fillStyle() {
      return style;
    },
    set fillStyle(value: string) {
      const v = value.trim().toLowerCase();
      if (v === 'currentcolor') style = '#000000';
      else if (/^#[0-9a-f]{6}$/.test(v) || v.startsWith('color(display-p3 ')) style = v;
    },
    clearRect() {},
    fillRect() {},
    getImageData: () => ({ data: style.startsWith('color(') ? Uint8ClampedArray.of(255, 0, 0, 255) : Uint8ClampedArray.of(0, 0, 0, 255) }),
  };
}

vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
  () => browserContext() as unknown as CanvasRenderingContext2D,
);

describe('toHex through the browser', () => {
  it('gives no picker hex for currentColor, which only its context can resolve', () => {
    expect(toHex('currentColor')).toBeNull();
    expect(toHex('color-mix(in srgb, currentcolor 50%, red)')).toBeNull();
  });

  it('converts a color the browser serializes in a space the parser cannot read, such as display-p3', () => {
    expect(toHex('color(display-p3 1 0 0)')).toBe('#ff0000');
  });
});
