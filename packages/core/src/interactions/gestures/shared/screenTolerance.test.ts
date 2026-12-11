import { describe, it, expect } from 'vitest';
import { screenTolerance } from './screenTolerance';
import type { View } from 'core/viewport/view';
import { deriveParallaxView, planeMap } from 'core/viewport/parallax';

const view = { x: 0, y: 0, scale: { x: 2, y: 4 } } as unknown as View;

describe('screenTolerance', () => {
  it('reads a pixel through the camera', () => {
    expect(screenTolerance(8, { view })).toEqual({ x: 4, y: 2 });
  });

  it("reads a pixel through a parallax plane's own view once, not again through the plane", () => {
    // Under `inPlane` the gesture's view is the plane's, whose scale already carries the plane's factor.
    const camera = { x: 0, y: 0, scale: { x: 2, y: 2 } } as unknown as View;
    const parallax = { pan: 1, zoom: 0.5 };
    const planeView = deriveParallaxView(camera, parallax);
    const plane = planeMap(camera, parallax);
    expect(screenTolerance(8, { view: planeView, plane })).toEqual({ x: 8 / planeView.scale.x, y: 8 / planeView.scale.y });
  });

  it('is one unit per pixel with no view', () => {
    expect(screenTolerance(5, { view: null })).toEqual({ x: 5, y: 5 });
  });
});
