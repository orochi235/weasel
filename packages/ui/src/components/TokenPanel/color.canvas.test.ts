import { describe, expect, it, vi } from 'vitest';
import { keepAlpha, toHex } from './color';

/** The 8-bit premultiplied pixel a canvas holds for a relative display-p3 fill, taken as sRGB here. */
function pixelOf(style: string): Uint8ClampedArray {
  const p3 = /^color\(from red display-p3 ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/.exec(style);
  if (!p3) return Uint8ClampedArray.of(0, 0, 0, 255);
  const [r, g, b] = p3.slice(1, 4).map(Number) as [number, number, number];
  const a = p3[4] === undefined ? 1 : Number(p3[4]);
  return Uint8ClampedArray.of(...[r * a, g * a, b * a, a].map((c) => Math.round(c * 255)));
}

/** A 2D context that serializes fill styles as a browser does: `currentColor` as the detached canvas's black, and
 *  a relative display-p3 color as written, which it paints in sRGB, translucent ones premultiplied and quantized. */
function browserContext() {
  let style = '#000000';
  return {
    get fillStyle() {
      return style;
    },
    set fillStyle(value: string) {
      const v = value.trim().toLowerCase();
      if (v === 'currentcolor') style = '#000000';
      else if (/^#[0-9a-f]{6}$/.test(v) || v.startsWith('color(from red display-p3 ')) style = v;
    },
    clearRect() {},
    fillRect() {},
    getImageData: () => ({ data: pixelOf(style) }),
    canvas: {},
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

  it('converts a color the browser serializes in a form the parser cannot read, such as a relative color', () => {
    expect(toHex('color(from red display-p3 1 0 0)')).toBe('#ff0000');
  });
});

describe('a translucent color through the browser', () => {
  const faint = 'color(from red display-p3 1 0 0 / 0.001)';

  it('keeps the channels of a color too faint for a canvas pixel to hold', () => {
    expect(toHex(faint)).toBe('#ff0000');
  });

  it('carries a faint alpha onto a pick, as it does for a parsed rgb()', () => {
    expect(keepAlpha('#00ff00', faint)).toBe('rgb(0 255 0 / 0.001)');
    expect(keepAlpha('#00ff00', 'color(from red display-p3 1 0 0 / 0.5)')).toBe('#00ff0080');
    expect(keepAlpha('#00ff00', 'color(from red display-p3 1 0 0 / 0)')).toBe('#00ff00');
  });
});
