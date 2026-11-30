import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LensOverlay } from './LensOverlay';
import { createLensScene } from './lensScene';

function mountHost(width: number, height: number): HTMLDivElement {
  const el = document.createElement('div');
  // jsdom lays nothing out; the overlay sizes its canvas from this box.
  el.getBoundingClientRect = () =>
    ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height }) as DOMRect;
  document.body.append(el);
  return el;
}

describe('LensOverlay with no lab surface', () => {
  let host: HTMLDivElement;
  const dpr = window.devicePixelRatio;
  beforeEach(() => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    host = mountHost(300, 200);
  });
  afterEach(() => {
    Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
    host.remove();
  });

  it('portals its layer into the container and paints into a canvas of its own', async () => {
    const scene = createLensScene<string>();
    await act(async () => {
      render(<LensOverlay scene={scene} container={host} />);
    });
    const layer = host.querySelector('.lk-lens-layer');
    expect(layer).not.toBeNull();
    const canvases = layer?.querySelectorAll('canvas') ?? [];
    expect(canvases).toHaveLength(1);
    const canvas = canvases[0] as HTMLCanvasElement;
    expect(canvas.classList.contains('lk-lens-own-canvas')).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([600, 400]);
  });

  it('renders nothing with neither a surface nor a container', async () => {
    const scene = createLensScene<string>();
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<LensOverlay scene={scene} />);
    });
    expect(document.querySelector('.lk-lens-layer')).toBeNull();
    view.unmount();
  });
});
