import { screenToWorld, viewToTransform, worldToScreen } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { CanvasSource } from '@weasel-js/loupe';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LoupeRenderArgs } from '../lite/types';
import type { LensSourceRequest } from './lensSource';
import { createPixelSource } from './pixelSource';
import { domLensContent } from './renderSource';
import { createSceneSource, sceneLensView } from './sceneSource';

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
  ['the slot reflected', { x: 1, y: 1 }, { x: -1, y: 1 }],
  ['the slot reflected and scaled', { x: 1, y: 2 }, { x: 2, y: -0.5 }],
];

/** Where the box `transform` is set on draws the parent's point `p`, in the box's own px, for a box that scales about
 *  `origin`. */
function into(transform: string, p: Scale, origin: Scale = { x: 0, y: 0 }): Scale {
  let { x, y } = { x: p.x - origin.x, y: p.y - origin.y };
  for (const [, fn, args = ''] of transform.matchAll(/(translate|scale)\(([^)]*)\)/g)) {
    const [ax = 0, ay = 0] = args.split(',').map((n) => Number.parseFloat(n));
    [x, y] = fn === 'scale' ? [x / ax, y / ay] : [x - ax, y - ay];
  }
  return { x: x + origin.x, y: y + origin.y };
}

const MIDDLE = { x: SIZE.width / 2, y: SIZE.height / 2 };
const LENS_POINT = { x: MIDDLE.x + OFFSET.x, y: MIDDLE.y + OFFSET.y };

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
    const slot = document.createElement('div');
    createPixelSource<null>({
      source,
      host: () => host,
      onFrame: (run) => {
        paint = run;
      },
    }).attach(slot, requestAt(slotScale));
    paint();
    const cell = slot.querySelector('canvas') as HTMLCanvasElement;
    const lens = into(cell.style.transform, LENS_POINT, MIDDLE);
    const [, sx, sy, sw, sh, x, y, w, h] = drawImage.mock.calls[0] as number[];
    const at = {
      x: sx + ((lens.x - x) / w) * sw,
      y: sy + ((lens.y - y) / h) * sh,
    };
    const client = host ? { x: 100 + at.x * hostScale.x, y: 50 + at.y * hostScale.y } : at;
    // Its first pixel lands on a whole px of the slot, up to half a slot px off.
    expect(Math.abs(client.x - want.x)).toBeLessThanOrEqual(
      (0.5 * Math.abs(slotScale.x)) / FACTOR + 1e-9,
    );
    expect(Math.abs(client.y - want.y)).toBeLessThanOrEqual(
      (0.5 * Math.abs(slotScale.y)) / FACTOR + 1e-9,
    );
  });

  it('draws from a scene what a pick reads', () => {
    const outer: View = { x: 10, y: -5, scale: { x: 2, y: 2 } };
    const el = hostAt(hostScale);
    const inner = sceneLensView(outer, el, requestAt(slotScale));
    const source = createSceneSource<null, unknown, string, unknown>({
      spec: () => ({ scene: {} as never, view: outer, drawOne: () => [] }),
      host: () => el,
    });
    const drawn = source.content(requestAt(slotScale)) as ReactElement<{
      style?: { transform: string };
    }>;
    const lens = into(drawn.props.style?.transform ?? '', LENS_POINT, MIDDLE);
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
    const at = into(content.props.style.transform, LENS_POINT);
    const { zoom, pan } = args.view;
    const x = (at.x - pan.x) / zoom;
    const y = (at.y - pan.y) / zoom;
    expect(100 + x * hostScale.x).toBeCloseTo(want.x);
    expect(50 + y * hostScale.y).toBeCloseTo(want.y);
  });
});
