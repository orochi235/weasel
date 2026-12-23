import { screenToWorld, type View, viewToTransform, worldToScreen } from '@weasel-js/core';
import type { CanvasSource } from '@weasel-js/loupe';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LoupeRenderArgs } from '../lite/types';
import type { LensSourceRequest } from './lensSource';
import { createPixelSource } from './pixelSource';
import { domLensContent } from './renderSource';
import { sceneLensView } from './sceneSource';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

type Scale = { x: number; y: number };
const FACTOR = 8;
const RETICLE = { x: 130, y: 70 };
const SIZE = { width: 80, height: 60 };

const requestAt = (slotScale: Scale): LensSourceRequest<null> => ({
  lensId: 'a',
  reticle: RETICLE,
  factor: FACTOR,
  size: SIZE,
  slotScale,
  conditions: null,
  dpr: 1,
});

/** A 400×200 host at (100, 50) in client px, drawn at `scale`. */
function hostAt(scale: Scale): HTMLElement {
  const el = document.body.appendChild(document.createElement('div'));
  Object.defineProperty(el, 'offsetWidth', { value: 400 });
  Object.defineProperty(el, 'offsetHeight', { value: 200 });
  el.getBoundingClientRect = () => new DOMRect(100, 50, 400 * scale.x, 200 * scale.y);
  return el;
}

/** The client point a pick reads `offset` slot px from the lens's middle. */
const pickedAt = (offset: Scale, slotScale: Scale) => ({
  x: RETICLE.x + (offset.x * slotScale.x) / FACTOR,
  y: RETICLE.y + (offset.y * slotScale.y) / FACTOR,
});

const OFFSET = { x: 24, y: -16 };
const SCALES: [string, Scale, Scale][] = [
  ['nothing scaled', { x: 1, y: 1 }, { x: 1, y: 1 }],
  ['the host scaled', { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  ['the slot scaled', { x: 1, y: 1 }, { x: 0.5, y: 0.5 }],
  ['both scaled alike', { x: 2, y: 2 }, { x: 2, y: 2 }],
  ['each scaled unevenly', { x: 2, y: 0.5 }, { x: 0.5, y: 1.5 }],
];

describe.each(SCALES)('a lens with %s', (_, hostScale, slotScale) => {
  const want = pickedAt(OFFSET, slotScale);

  it.each(['client px', 'its host’s px'])('draws from a canvas in %s what a pick reads', (unit) => {
    const host = unit === 'client px' ? null : hostAt(hostScale);
    const drawImage = vi.fn();
    const ctx = new Proxy({ drawImage }, { get: (t, k) => (k in t ? t.drawImage : () => {}) });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const canvas = { width: 1000, height: 1000 };

    const source = {
      canvas,
      captured: false,
      box: () => ({ x: 0, y: 0, width: 1000, height: 1000 }),
      capture: () => {},
      frame: () => canvas,
      pixel: () => null,
      retain: () => () => {},
      subscribeFrame: () => () => {},
    } as unknown as CanvasSource;
    let paint = () => {};
    createPixelSource<null>({
      source,
      host: () => host,
      onFrame: (run) => {
        paint = run;
      },
    }).attach(document.createElement('div'), requestAt(slotScale));
    paint();
    const [, sx, sy, sw, sh, x, y, w, h] = drawImage.mock.calls[0] as number[];
    const at = {
      x: sx + ((SIZE.width / 2 + OFFSET.x - x) / w) * sw,
      y: sy + ((SIZE.height / 2 + OFFSET.y - y) / h) * sh,
    };
    const client = host ? { x: 100 + at.x * hostScale.x, y: 50 + at.y * hostScale.y } : at;
    // Its first pixel lands on a whole px of the slot, up to half a slot px off.
    expect(Math.abs(client.x - want.x)).toBeLessThanOrEqual((0.5 * slotScale.x) / FACTOR + 1e-9);
    expect(Math.abs(client.y - want.y)).toBeLessThanOrEqual((0.5 * slotScale.y) / FACTOR + 1e-9);
  });

  it('draws from a scene what a pick reads', () => {
    const outer: View = { x: 10, y: -5, scale: { x: 2, y: 2 } };
    const inner = sceneLensView(outer, hostAt(hostScale), requestAt(slotScale));
    const lens = { x: SIZE.width / 2 + OFFSET.x, y: SIZE.height / 2 + OFFSET.y };
    const [wx, wy] = screenToWorld(lens.x, lens.y, viewToTransform(inner));
    const [x, y] = worldToScreen(wx, wy, viewToTransform(outer));
    expect(100 + x * hostScale.x).toBeCloseTo(want.x);
    expect(50 + y * hostScale.y).toBeCloseTo(want.y);
  });

  it('draws from DOM content what a pick reads', () => {
    let args!: LoupeRenderArgs;
    const content = domLensContent<null>({
      host: () => hostAt(hostScale),
      view: () => ({ zoom: 1, pan: { x: 0, y: 0 } }),
      render: (a) => {
        args = a;
        return null;
      },
    })(requestAt(slotScale)) as ReactElement<{ style: { transform: string } }>;
    const [tx, ty, , stretch = 1] = (
      content.props.style.transform.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []
    ).map(Number);
    const { zoom, pan } = args.view;
    const x = (SIZE.width / 2 + OFFSET.x - tx - pan.x) / zoom;
    const y = ((SIZE.height / 2 + OFFSET.y - ty) / stretch - pan.y) / zoom;
    expect(100 + x * hostScale.x).toBeCloseTo(want.x);
    expect(50 + y * hostScale.y).toBeCloseTo(want.y);
  });
});
