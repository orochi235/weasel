import type { CanvasSource } from '@weasel-js/loupe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyAffine, invertAffine, placementOf, type SourcePlacement } from './placement';
import { drawSourceLens } from './sourceLens';
import { createPixelSource } from './sources/pixelSource';

/** jsdom parses no transform; the browser's `DOMMatrixReadOnly` reads the `matrix(…)` a computed style gives. */
class Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
  constructor(css: string) {
    [this.a, this.b, this.c, this.d] = (css.match(/-?[\d.]+/g) ?? []).map(Number) as number[];
  }
}
const view = window as { DOMMatrixReadOnly?: unknown };
let had: unknown;
beforeEach(() => {
  had = view.DOMMatrixReadOnly;
  view.DOMMatrixReadOnly = Matrix;
});
afterEach(() => {
  view.DOMMatrixReadOnly = had;
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
  } as DOMRect;
}

/** `el` laid out `width` × `height` and drawn at `drawn`. */
function lay(el: HTMLElement, drawn: DOMRect, width = drawn.width, height = drawn.height): void {
  el.getBoundingClientRect = () => drawn;
  Object.defineProperty(el, 'offsetWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'offsetHeight', { value: height, configurable: true });
}

function canvasIn(parent: ParentNode, width = 200, height = 100): HTMLCanvasElement {
  const doc = (parent as Node).ownerDocument ?? document;
  const c = doc.createElement('canvas');
  c.width = width;
  c.height = height;
  parent.append(c);
  return c;
}

function hostAt(left: number, top: number): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  lay(host, rect(left, top, 400, 300));
  return host;
}

/** Computed `object-fit` and `object-position` on `el`, which jsdom does not parse. */
function fitStyle(el: Element, objectFit: string, objectPosition = '50% 50%'): void {
  const win = el.ownerDocument.defaultView as Window;
  const real = win.getComputedStyle.bind(win);
  vi.spyOn(win, 'getComputedStyle').mockImplementation((target: Element) => {
    const style = real(target);
    if (target !== el) return style;
    return new Proxy(style, {
      get: (t, k) => {
        if (k === 'objectFit') return objectFit;
        if (k === 'objectPosition') return objectPosition;
        const v = Reflect.get(t, k, t);
        return typeof v === 'function' ? v.bind(t) : v;
      },
    });
  });
}

/** Which bitmap px a host point reads, through the placement. */
const bitmapAt = (p: SourcePlacement, x: number, y: number) => applyAffine(p.toBitmap, { x, y });

/** A source over `canvas` whose frame is the canvas's size, recording each pixel it is asked for. */
function sourceOver(canvas: HTMLCanvasElement) {
  // Like a canvas source's own: nothing outside the bitmap.
  const pixel = vi.fn((p: { x: number; y: number }) =>
    p.x >= 0 && p.y >= 0 && p.x < canvas.width && p.y < canvas.height ? [1, 2, 3, 255] : null,
  );
  const source = {
    canvas,
    captured: false,
    capture: () => {},
    frame: () => ({ width: canvas.width, height: canvas.height }),
    pixel,
    retain: () => () => {},
    subscribeFrame: () => () => {},
  } as unknown as CanvasSource;
  return { source, pixel };
}

/** What the pixel source's eyedropper reads at a client point: the bitmap px it asks for, or null. */
function sampled(
  canvas: HTMLCanvasElement,
  host: HTMLElement | null,
  client: { x: number; y: number },
) {
  const { source, pixel } = sourceOver(canvas);
  const pixels = createPixelSource<null>({ source, host: () => host, onFrame: () => {} });
  const got = pixels.sample?.(client) ?? null;
  return got === null ? null : (pixel.mock.calls.at(-1)?.[0] ?? null);
}

/** A same-origin frame at `left`, `top` with a `border` px border, holding a canvas drawn at `at` in its document. */
function framed(left: number, top: number, border: number, at: DOMRect) {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  lay(frame, rect(left, top, 300 + 2 * border, 200 + 2 * border));
  frame.style.border = `${border}px solid black`;
  const doc = frame.contentDocument as Document;
  const canvas = canvasIn(doc.body);
  lay(canvas, at);
  return { frame, canvas };
}

describe('placementOf', () => {
  it('places a canvas in an offset, bordered iframe where the parent viewport shows it', () => {
    const host = hostAt(100, 50);
    const { canvas } = framed(300, 40, 5, rect(20, 10, 100, 50));
    const p = placementOf(canvas, host);
    // 300 + 5 + 20 − 100 across, 40 + 5 + 10 − 50 down.
    expect(p.box).toEqual({ x: 225, y: 5, width: 100, height: 50 });
    expect(p.upright).toEqual(p.box);
    expect(sampled(canvas, host, { x: 330, y: 60 })).toEqual({ x: 10, y: 10 });
  });

  it('reads nothing from the letterbox of a canvas fitted with object-fit: contain', () => {
    const host = hostAt(0, 0);
    const canvas = canvasIn(host);
    lay(canvas, rect(0, 0, 200, 200));
    fitStyle(canvas, 'contain');
    const p = placementOf(canvas, host);
    expect(p.upright).toEqual({ x: 0, y: 50, width: 200, height: 100 });
    expect(bitmapAt(p, 20, 60)).toEqual({ x: 20, y: 10 });
    expect(sampled(canvas, host, { x: 20, y: 60 })).toEqual({ x: 20, y: 10 });
    expect(sampled(canvas, host, { x: 20, y: 40 })).toBeNull();
    expect(sampled(canvas, host, { x: 20, y: 160 })).toBeNull();
  });

  it('reads only the part a canvas fitted with object-fit: cover shows', () => {
    const host = hostAt(0, 0);
    const canvas = canvasIn(host, 200, 200);
    lay(canvas, rect(0, 0, 200, 100));
    fitStyle(canvas, 'cover');
    const p = placementOf(canvas, host);
    // The 200×200 bitmap covers the box from y = −50: its top and bottom quarters are cut off.
    expect(p.upright).toEqual({ x: 0, y: -50, width: 200, height: 200 });
    expect(p.shown).toEqual({ x: 0, y: 50, width: 200, height: 100 });
    expect(p.box).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    expect(sampled(canvas, host, { x: 10, y: 10 })).toEqual({ x: 10, y: 60 });
    expect(sampled(canvas, host, { x: 10, y: -10 })).toBeNull();
  });

  it('reads a mirrored canvas from the side of the bitmap the page shows under the reticle', () => {
    const host = hostAt(0, 0);
    const canvas = canvasIn(host);
    canvas.style.transform = 'matrix(-1, 0, 0, 1, 0, 0)';
    lay(canvas, rect(0, 0, 200, 100));
    const p = placementOf(canvas, host);
    expect(p.upright).toBeNull();
    expect(p.box).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    expect(sampled(canvas, host, { x: 20, y: 10 })).toEqual({ x: 180, y: 10 });
  });

  it('reads host and canvas mirrored by one ancestor as the page shows them', () => {
    const flip = document.createElement('div');
    flip.style.transform = 'matrix(-1, 0, 0, 1, 0, 0)';
    document.body.append(flip);
    const host = document.createElement('div');
    flip.append(host);
    lay(host, rect(0, 0, 400, 300));
    const canvas = canvasIn(host);
    lay(canvas, rect(200, 0, 200, 100));
    expect(sampled(canvas, host, { x: 220, y: 10 })).toEqual({ x: 180, y: 10 });
  });

  it('follows a mirrored canvas fitted with contain inside an offset, bordered iframe', () => {
    const host = hostAt(100, 50);
    const { canvas } = framed(300, 40, 5, rect(20, 10, 200, 200));
    canvas.style.transform = 'matrix(-1, 0, 0, 1, 0, 0)';
    fitStyle(canvas, 'contain');
    const p = placementOf(canvas, host);
    expect(p.box).toEqual({ x: 225, y: 55, width: 200, height: 100 });
    // 20 px in from the visible left edge, 10 px into the shown image.
    expect(sampled(canvas, host, { x: 345, y: 115 })).toEqual({ x: 180, y: 10 });
    expect(sampled(canvas, host, { x: 345, y: 100 })).toBeNull();
  });

  it('keeps an upright canvas in the host’s document on the same numbers', () => {
    const host = hostAt(100, 50);
    const canvas = canvasIn(host);
    lay(canvas, rect(120, 60, 100, 50));
    const p = placementOf(canvas, host);
    expect(p.upright).toEqual({ x: 20, y: 10, width: 100, height: 50 });
    expect(p.box).toBe(p.upright);
  });
});

describe('drawSourceLens on a mirrored canvas', () => {
  it('centres the lens on the bitmap px the eyedropper reads', () => {
    const host = hostAt(0, 0);
    const canvas = canvasIn(host);
    canvas.style.transform = 'matrix(-1, 0, 0, 1, 0, 0)';
    lay(canvas, rect(0, 0, 200, 100));
    const placement = placementOf(canvas, host);
    const { source } = sourceOver(canvas);
    const transforms: number[][] = [];
    const drawImage = vi.fn();
    const ctx = {
      canvas: { width: 40, height: 40 },
      save() {},
      restore() {},
      setTransform: (...m: number[]) => transforms.push(m),
      clearRect() {},
      beginPath() {},
      rect() {},
      clip() {},
      drawImage,
      imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;
    drawSourceLens(ctx, {
      aim: { x: 20, y: 10 },
      factor: 4,
      diameter: 40,
      dpr: 1,
      source,
      placement,
    });
    expect(drawImage).toHaveBeenCalled();
    const [a, b, c, d, e, f] = transforms.at(-1) as number[];
    const toLens = { a, b, c, d, e, f };
    // The bitmap px the eyedropper reads at the aim lands in the lens's middle, and the one to its right to the left.
    expect(applyAffine(toLens, { x: 180, y: 10 })).toEqual({ x: 20, y: 20 });
    expect(applyAffine(toLens, { x: 181, y: 10 }).x).toBeLessThan(20);
    expect(invertAffine(toLens)).not.toBeNull();
  });
});

it.each([
  ['fill', '10px 0px', 10, 0],
  ['none', 'right 10px bottom 20px', 90, 80],
  ['none', 'calc(10px + 50%) center', 60, 50],
])('positions a %s bitmap using %s', (fit, position, x, y) => {
  const canvas = canvasIn(document.body, 100, 100);
  fitStyle(canvas, fit, position);
  lay(canvas, rect(0, 0, 200, 200));
  expect(bitmapAt(placementOf(canvas, null), x, y)).toEqual({ x: 0, y: 0 });
});

it.each([0, 100])('reports an empty rotated bitmap at content width %s', (width) => {
  const canvas = canvasIn(document.body, 100, 100);
  canvas.style.transform = 'matrix(0.6, 0.8, -0.8, 0.6, 0, 0)';
  canvas.style.padding = '10px';
  fitStyle(canvas, 'none', width === 0 ? 'center' : '120px 0px');
  lay(canvas, rect(0, 0, 120, 120), width + 20, 120);
  Object.defineProperties(canvas, {
    clientWidth: { value: width + 20 },
    clientHeight: { value: 120 },
  });
  expect(placementOf(canvas, null).box).toEqual({ x: 0, y: 0, width: 0, height: 0 });
});

it('places a canvas in a sibling iframe and in a nested host frame', () => {
  const { canvas } = framed(300, 40, 5, rect(20, 10, 100, 50));
  const { frame } = framed(100, 20, 0, rect(0, 0, 100, 50));
  const host = canvasIn((frame.contentDocument as Document).body);
  lay(host, rect(10, 5, 200, 120));
  expect(placementOf(canvas, host).box).toEqual({ x: 215, y: 30, width: 100, height: 50 });
  const nested = host.ownerDocument.createElement('iframe');
  nested.style.border = '0';
  host.ownerDocument.body.append(nested);
  lay(nested, rect(20, 10, 200, 120));
  const nestedHost = canvasIn((nested.contentDocument as Document).body);
  lay(nestedHost, rect(10, 5, 100, 50));
  expect(placementOf(canvas, nestedHost).box).toEqual({ x: 195, y: 20, width: 100, height: 50 });
  nested.style.display = 'none';
  expect(placementOf(canvas, nestedHost).box.width).toBe(0);
});

it('reads only the portion of a canvas visible inside an iframe viewport', () => {
  const { canvas } = framed(300, 40, 0, rect(200, 0, 200, 100));
  expect(placementOf(canvas, null).shown).toEqual({ x: 0, y: 0, width: 100, height: 100 });
  expect(sampled(canvas, null, { x: 550, y: 60 })).toEqual({ x: 50, y: 20 });
  expect(sampled(canvas, null, { x: 650, y: 60 })).toBeNull();
  lay(canvas, rect(310, 0, 200, 100));
  expect(placementOf(canvas, null).box.width).toBe(0);
});

it('clips a rotated canvas against the frame in client space', () => {
  const { canvas } = framed(300, 40, 0, rect(150, 0, 200, 220));
  canvas.style.transform = 'matrix(0.6, 0.8, -0.8, 0.6, 0, 0)';
  lay(canvas, rect(150, 0, 200, 220), 200, 100);
  expect(placementOf(canvas, null).clip).toBeDefined();
  expect(sampled(canvas, null, { x: 610, y: 160 })).toBeNull();
  expect(sampled(canvas, null, { x: 570, y: 150 })).not.toBeNull();
});
