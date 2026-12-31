import { describe, expect, it } from 'vitest';
import { canvasPassFor, deviceRectFor } from './targetRect';

/** The device edge where a tile at `origin` of CSS size `width` x `height` ends, on each axis. */
function farEdges(x: number, y: number, width: number, height: number, dpr: number): { right: number; bottom: number } {
  const r = deviceRectFor({ origin: { x, y } }, width, height, dpr);
  return { right: r.x + r.width, bottom: r.y + r.height };
}

const nearEdges = (x: number, y: number, dpr: number): { left: number; top: number } => {
  const r = deviceRectFor({ origin: { x, y } }, 1, 1, dpr);
  return { left: r.x, top: r.y };
};

describe('deviceRectFor', () => {
  it.each([
    // A clipped tile left of the origin beside one placed on its own: the sum nearly cancels to 0.5 device px.
    ['a negative origin whose sum nearly cancels', 2, -31.8, 32.05, 0.25],
    ['a fractional dpr', 1.25, 0.1, 64.3, 64.4],
  ])('ends a tile where the next begins with %s', (_name, dpr, origin, size, next) => {
    expect(farEdges(origin, 0, size, 1, dpr).right).toBe(nearEdges(next, 0, dpr).left);
    expect(farEdges(0, origin, 1, size, dpr).bottom).toBe(nearEdges(0, next, dpr).top);
  });

  it('sizes the canvas by plain rounding with no target', () => {
    expect(deviceRectFor(null, 10.25, 3.3, 2)).toEqual({ x: 0, y: 0, width: 21, height: 7 });
  });
});

it('keeps an oversized frame in logical coordinates while fitting the viewport to the buffer', () => {
  const target = { origin: { x: -18_000, y: -600 } };
  const pass = canvasPassFor({ x: -18_000, y: -600, width: 20_000, height: 1000 }, target,
    { canvasSize: () => ({ width: 100, height: 80 }) });
  expect(pass.viewport).toEqual({ x: 0, y: 0, width: 100, height: 80 });
  expect(pass.window).toEqual({ x: 18_000, y: 600, width: 100, height: 80 });
  expect(pass.fragOrigin).toEqual([-18_000, -320]);
});
