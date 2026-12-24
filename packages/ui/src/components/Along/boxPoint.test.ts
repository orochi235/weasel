import { afterEach, expect, it, vi } from 'vitest';
import { boxPoint } from './boxPoint';

afterEach(() => vi.unstubAllGlobals());

it('maps a client point into an HTML frame drawn at twice its size by an ancestor', () => {
  const frame = document.createElement('div');
  Object.defineProperty(frame, 'offsetWidth', { value: 100 });
  Object.defineProperty(frame, 'offsetHeight', { value: 20 });
  frame.getBoundingClientRect = () => DOMRect.fromRect({ x: 10, y: 5, width: 200, height: 40 });
  expect(boxPoint(frame, 110, 25)).toEqual({ x: 50, y: 10 });
});

it('inverts the screen matrix of an SVG frame from another window, as an iframe holds', () => {
  const iframe = document.createElement('iframe');
  document.body.append(iframe);
  try {
    const band = iframe.contentDocument!.createElementNS('http://www.w3.org/2000/svg', 'svg');
    expect(band instanceof SVGElement).toBe(false);
    // A quarter turn: client (x, y) maps back to (y, -x).
    (band as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({
      inverse: () => ({ apply: (x: number, y: number) => ({ x: y, y: -x }) }),
    });
    vi.stubGlobal('DOMPoint', class {
      constructor(private x: number, private y: number) {}
      matrixTransform(m: { apply(x: number, y: number): { x: number; y: number } }) {
        return m.apply(this.x, this.y);
      }
    });
    expect(boxPoint(band, 3, 7)).toEqual({ x: 7, y: -3 });
  } finally {
    iframe.remove();
  }
});
