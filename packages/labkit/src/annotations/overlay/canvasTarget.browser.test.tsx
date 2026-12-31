/** An export of a `canvas` instrument's own target, through real 2D canvases: what it draws, and where. */
import '@weasel-js/theme/tokens.css';
import { act, cleanup, render } from '@testing-library/react';
import { type AnnotationsApi, defineInstrument, Lab, useAnnotations } from '@weasel-js/labkit';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, expect, it } from 'vitest';

afterEach(cleanup);

let api: AnnotationsApi | null = null;
function Grab() {
  api = useAnnotations();
  return null;
}

/** A red box over the left half of the picture's top quarter, in a world that is centered and runs up, and a layer
 *  over it that erases its right end: on its own canvas, that erases nothing but its own ink. */
const drawing = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Drawing',
  initialState: () => ({}),
  render: () => <Grab />,
  canvas: {
    worldSpec: { origin: { x: 0.5, y: 0.5 }, yAxis: 'up' },
    initialView: { zoom: 3, pan: { x: 500, y: 500 } },
    layers: [
      {
        id: 'box',
        draw: (g) => {
          g.fillStyle = '#ff0000';
          g.fillRect(-50, 15, 50, 10);
        },
      },
      {
        id: 'eraser',
        draw: (g) => {
          g.globalCompositeOperation = 'destination-out';
          g.fillRect(-50, -25, 100, 50);
        },
      },
    ],
  },
  annotations: {
    targets: () => [
      { id: 'pic', canvas: { x: -50, y: -25, width: 100, height: 50 }, ground: '#0000ff' },
    ],
  },
});

async function pixels(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const g = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
  if (!g) throw new Error('no 2d context');
  g.drawImage(bitmap, 0, 0);
  const at = (x: number, y: number) => [...g.getImageData(x, y, 1, 1).data];
  return { width: bitmap.width, height: bitmap.height, at };
}

it('draws the layers over the whole target, wherever the camera is, with the marks in place', async () => {
  await act(async () => {
    render(<Lab instruments={[drawing]} />, { wrapper: withIcons });
  });
  await expect.poll(() => api?.targets().length).toBe(1);
  // A mark over the bottom right quarter, in fractions from the picture's top left.
  act(() => {
    api?.add({
      target: 'pic',
      kind: 'line',
      frac: { x: 0.5, y: 0.75, width: 0.5, height: 0 },
      points: [
        { x: 0.5, y: 0.75 },
        { x: 1, y: 0.75 },
      ],
      width: 10,
      color: '#00ff00',
    });
  });
  const result = await api?.capture('pic', { scale: 2 });
  if (!result) throw new Error('no capture');
  const png = await pixels(result.blob);
  expect([png.width, png.height]).toEqual([200, 100]);
  expect(png.at(50, 10)).toEqual([255, 0, 0, 255]);
  expect(png.at(150, 10)).toEqual([0, 0, 255, 255]);
  expect(png.at(50, 75)).toEqual([0, 0, 255, 255]);
  expect(png.at(150, 75)).toEqual([0, 255, 0, 255]);
});
