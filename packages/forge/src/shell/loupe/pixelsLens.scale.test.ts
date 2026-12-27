import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endpoint, hosts, payload, request, revisions, settle, stubBitmaps } from './pixels.fixture';
import { createPixelsSource } from './pixelsSource';
import type { TrialHit } from './trialAt';

// A lens draws each host px at factor × host scale ÷ slot scale slot px, per axis, so the page shows it at `factor`
// however the story and the lens are each scaled: what labkit's own sources do through `lensFactor`.

const payloadFor = (hit: TrialHit) => payload(`story-of-${hit.trialId}`);

/** Shows host `a` at `sx` × `sy` of its 100 × 100 layout size, as a zoomed pane would. */
function scaleHost(a: HTMLElement, sx: number, sy: number) {
  a.getBoundingClientRect = () => new DOMRect(0, 0, 100 * sx, 100 * sy);
}

/** A 2D context stand-in recording each `drawImage`; jsdom's canvas has none. */
function stubContext() {
  const draws: number[][] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return {
      canvas: this,
      imageSmoothingEnabled: true,
      clearRect() {},
      drawImage: (_image: unknown, ...rest: number[]) => {
        draws.push(rest);
      },
    } as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
  return draws;
}

beforeEach(stubBitmaps);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('a Pixels lens over a scaled story or in a scaled slot', () => {
  const cases = [
    { name: 'a host shown at half size', host: [0.5, 0.5], slot: { x: 1, y: 1 }, drawn: { x: 2, y: 2 } },
    { name: 'a slot shown at half size', host: [1, 1], slot: { x: 0.5, y: 0.5 }, drawn: { x: 8, y: 8 } },
    { name: 'both, with unequal axes', host: [0.5, 1], slot: { x: 1, y: 0.25 }, drawn: { x: 2, y: 16 } },
  ] as const;

  it('mirrors its canvas, and says so of its capture, in a slot reflected where the story is not', async () => {
    stubContext();
    hosts();
    const { fetch, posts } = endpoint();
    const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
    const slot = document.createElement('div');
    const asked = { ...request(10), reticle: { x: 10, y: 10 }, slotScale: { x: -0.5, y: 1 } };
    const handle = source.attach(slot, asked);
    await settle();
    posts[0]!.answer();
    await settle();
    expect(slot.querySelector('canvas')!.style.transform).toBe('scale(-1, 1)');
    expect(await source.capture!(asked)).toMatchObject({ drawn: { x: 8, y: 4 }, mirrored: { x: true, y: false } });
    handle.detach();
  });

  for (const c of cases) {
    it(`reports the slot px it draws a host px at for ${c.name}`, async () => {
      const { a } = hosts();
      scaleHost(a, c.host[0], c.host[1]);
      const { fetch, posts } = endpoint();
      const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
      const got = source.capture!({ ...request(10), reticle: { x: 10, y: 10 }, slotScale: c.slot });
      await settle();
      posts[0]!.answer();
      expect(await got).toMatchObject({ drawn: c.drawn });
    });

    it(`paints the capture at that size about the reticle for ${c.name}`, async () => {
      const draws = stubContext();
      const { a } = hosts();
      scaleHost(a, c.host[0], c.host[1]);
      const { fetch, posts } = endpoint();
      const source = createPixelsSource({ base: '/', payloadFor, fetch, ...revisions() });
      const slot = document.createElement('div');
      // The reticle is at client (10, 10): host px (10 / sx, 10 / sy).
      const handle = source.attach(slot, { ...request(10), reticle: { x: 10, y: 10 }, slotScale: c.slot });
      await settle();
      posts[0]!.answer();
      await settle();
      const local = { x: 10 / c.host[0], y: 10 / c.host[1] };
      // The 100 × 100 px capture at dpr 1, into a 160 px lens on a 1x display.
      expect(draws.at(-1)).toEqual([
        Math.round(80 - local.x * c.drawn.x),
        Math.round(80 - local.y * c.drawn.y),
        100 * c.drawn.x,
        100 * c.drawn.y,
      ]);
      handle.detach();
    });
  }
});
