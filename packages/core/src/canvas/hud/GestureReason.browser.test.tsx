/**
 * The reason tag sits beside the pointer on a canvas under a transformed
 * ancestor, which becomes the containing block of the tag's `position: fixed`.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page as browser } from 'vitest/browser';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import type { Dispatcher, OngoingOverlay } from '@weasel-js/routing';
import type { View } from 'core/viewport/view';
import { GestureReason } from './GestureReason';

let root: Root | null = null;
let page: HTMLDivElement | null = null;

afterEach(() => {
  root?.unmount();
  page?.remove();
  root = null;
  page = null;
});

function fakeDispatcher(overlays: readonly OngoingOverlay[]): Dispatcher {
  return {
    inFlight: () => new Map([['g', { overlay: () => overlays }]]),
    subscribe: () => () => {},
  } as unknown as Dispatcher;
}

/** The tag's top-left and the pointer's client point, for a reason at world (20, 30) on a canvas under `transform`. */
async function shownUnder(transform: string, client?: [number, number]) {
  page = document.createElement('div');
  page.style.cssText = 'position: absolute; left: 0; top: 0; padding: 80px 0 0 120px;';
  const stage = document.createElement('div');
  stage.style.cssText = `transform: ${transform}; transform-origin: 0 0; margin: 40px 0 0 60px; width: 600px; height: 400px;`;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display: block; width: 400px; height: 300px; margin: 30px 0 0 50px;';
  const mount = document.createElement('div');
  stage.append(canvas, mount);
  page.append(stage);
  document.body.append(page);
  const view = { x: 10, y: 0, scale: { x: 2, y: 2 } } as View;
  const overlays: OngoingOverlay[] = [{ kind: 'reason', at: { x: 20, y: 30 }, text: 'Only effects go here' }];
  root = createRoot(mount);
  flushSync(() => {
    root!.render(createElement(GestureReason, { dispatcher: fakeDispatcher(overlays), canvasRef: { current: canvas }, viewRef: { current: view }, ...(client ? { worldToClient: () => client } : {}) }));
  });
  // The reason is read in an effect, so the tag arrives a render after the mount.
  const shown = await vi.waitFor(() => {
    const el = page!.querySelector('[role="status"]');
    if (!el) throw new Error('no reason tag yet');
    return el;
  });
  const tag = shown.getBoundingClientRect();
  const c = canvas.getBoundingClientRect();
  const k = c.width / 400;
  // World (20, 30) is screen (20, 60) on the canvas, its camera standing at x 10.
  return { tag, pointer: { x: c.left + 20 * k, y: c.top + 60 * k }, k };
}

describe('GestureReason under a transformed ancestor', () => {
  // Wide enough that the tag never reaches the window's edge, where it flips to the pointer's other side.
  beforeAll(() => browser.viewport(1400, 900));

  it.each(['none', 'scale(0.5)', 'translate(17px, 9px) scale(1.5)'])('sits just below and right of the pointer under %s', async (transform) => {
    const { tag, pointer, k } = await shownUnder(transform);
    expect(tag.left).toBeCloseTo(pointer.x + 14 * k, 0);
    expect(tag.top).toBeCloseTo(pointer.y + 14 * k, 0);
  });

  it('sits just below and right of the client point inside a rotated frame', async () => {
    const { tag } = await shownUnder('rotate(30deg)', [360, 300]);
    expect(tag.left).toBeCloseTo(374, 0);
    expect(tag.top).toBeCloseTo(314, 0);
  });
});
