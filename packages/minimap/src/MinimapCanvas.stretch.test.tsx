/**
 * A class can size `<MinimapCanvas>`'s element away from its `width` and
 * `height`, which stretches the drawing to fit. A press lands on the point
 * drawn under it, not the one at the same CSS offset in the unstretched drawing.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, render } from '@testing-library/react';
import { createScene, RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { MinimapCanvas } from './MinimapCanvas';
import { computeFitView } from './minimapMath';

type P = { x: number; y: number; width: number; height: number };

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as HTMLCanvasElement['getContext'];
});

describe('<MinimapCanvas> stretched by CSS', () => {
  it('recenters the main view on the point drawn under the press', () => {
    const scene = createScene<unknown, 'main', P>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'mark', data: {}, layer: 'main', pose: { x: 0, y: 0, width: 200, height: 200 } });
    const onChange = vi.fn();
    const { container } = render(
      <MinimapCanvas
        scene={scene} mainView={{ x: 0, y: 0, scale: { x: 1, y: 1 } }} mainViewDims={{ width: 400, height: 300 }}
        onMainViewChange={onChange} width={200} height={200}
      />,
    );
    const canvas = container.querySelector('canvas') as HTMLCanvasElement;
    canvas.setPointerCapture = vi.fn();
    canvas.hasPointerCapture = vi.fn().mockReturnValue(true);
    // Shown at 100 × 100 CSS px: half its drawing size.
    Object.defineProperty(canvas, 'offsetWidth', { value: 100 });
    Object.defineProperty(canvas, 'offsetHeight', { value: 100 });
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });

    const down = createEvent.pointerDown(canvas, { pointerId: 1, buttons: 1 });
    Object.defineProperty(down, 'clientX', { value: 50 });
    Object.defineProperty(down, 'clientY', { value: 50 });
    fireEvent(canvas, down);

    const fit = computeFitView(scene, { width: 200, height: 200 }, 'scene', RECT_POSE_DESCRIPTOR as PoseDescriptor<P>);
    const center = { x: fit.x + 100 / fit.scale.x, y: fit.y + 100 / fit.scale.y };
    const got = onChange.mock.calls[0]?.[0] as View;
    expect(got.x).toBeCloseTo(center.x - 200, 6);
    expect(got.y).toBeCloseTo(center.y - 150, 6);
  });
});
