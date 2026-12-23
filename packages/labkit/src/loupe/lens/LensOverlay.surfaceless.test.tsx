import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireValue } from '../../testing/require';
import type { LensSource } from '../sources/lensSource';
import { LensOverlay } from './LensOverlay';
import { addLensOps, applyLensOps, createLensScene } from './lensScene';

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

  it('is a tab stop only while a lens is up, and keeps the focus it has when the last one goes', async () => {
    const scene = createLensScene<string>();
    await act(async () => {
      render(<LensOverlay scene={scene} container={host} />);
    });
    const input = requireValue(host.querySelector<HTMLElement>('.lk-lens-input'));
    expect(input.tabIndex).toBe(-1);
    const at = { body: { x: 150, y: 100 }, reticle: { x: 20, y: 20 } };
    await act(async () => applyLensOps(scene, addLensOps(scene, 'a', at)));
    expect(input.tabIndex).toBe(0);
    input.focus();
    await act(async () => scene.history.undo());
    expect(input.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(input);
  });

  it.each([
    { name: 'the page around it', shadow: false },
    { name: 'a shadow tree around it', shadow: true },
  ])('hands its source the reticle’s new client point when $name scrolls', async ({ shadow }) => {
    const scroller = document.createElement('div');
    if (shadow) {
      const outer = document.body.appendChild(document.createElement('div'));
      outer.attachShadow({ mode: 'open' }).append(scroller);
    } else document.body.append(scroller);
    scroller.append(host);
    let top = 50;
    const real = Element.prototype.getBoundingClientRect;
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this.classList.contains('lk-lens-layer')
        ? new DOMRect(0, top, 300, 200)
        : real.call(this);
    });
    const sent: number[] = [];
    const live: LensSource<string> = {
      kind: 'live',
      produces: 'dom',
      label: () => 'Live',
      status: () => true,
      subscribe: () => () => {},
      attach: (_slot, at) => {
        sent.push(at.reticle.y);
        return { update: (next) => sent.push(next.reticle.y), detach: () => {} };
      },
    };
    const scene = createLensScene<string>();
    applyLensOps(
      scene,
      addLensOps(scene, 'a', { body: { x: 150, y: 100 }, reticle: { x: 20, y: 20 } }),
    );
    try {
      await act(async () => {
        render(<LensOverlay scene={scene} container={host} sources={{ live }} />);
      });
      const before = requireValue(sent.at(-1));
      top = 10;
      await act(async () => {
        scroller.dispatchEvent(new Event('scroll'));
      });
      expect(sent.at(-1)).toBeCloseTo(before - 40);
    } finally {
      spy.mockRestore();
    }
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
