import { createCanvasSource } from '@weasel-js/loupe';
import { afterEach, expect, test } from 'vitest';
import { createLensRegions } from './regions/lensRegions';
import { createRoutedSource } from './regions/routedSource';
import type {
  LensCapture,
  LensSource,
  LensSourceHandle,
  LensSourceRequest,
} from './sources/lensSource';
import { createPixelSource } from './sources/pixelSource';

// The lens, the eyedropper and a capture must all read the pixel the page shows under the reticle, in the
// orientation the page shows it: through a frame, a mirror, and an object-fit letterbox. Only a browser lays these out.

const LENS = 40;
/** Four vertical bands, each a quarter of the canvas wide. */
const BANDS: Array<[number, number, number]> = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 255],
];
const hex = ([r, g, b]: [number, number, number]) =>
  `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;

const handles: LensSourceHandle<null>[] = [];
afterEach(() => {
  for (const h of handles.splice(0)) h.detach();
  document.body.replaceChildren();
});

/** A 200×100 canvas of {@link BANDS} in `doc`, styled by `css`. */
function bands(doc: Document, css: string): HTMLCanvasElement {
  const canvas = doc.createElement('canvas');
  canvas.width = 200;
  canvas.height = 100;
  canvas.style.cssText = css;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d');
  BANDS.forEach(([r, g, b], i) => {
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(i * 50, 0, 50, 100);
  });
  doc.body.append(canvas);
  return canvas;
}

const request = (x: number, y: number): LensSourceRequest<null> => ({
  lensId: 'a',
  reticle: { x, y },
  factor: 4,
  size: { width: LENS, height: LENS },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
});

const frames = (n: number): Promise<void> =>
  new Promise((resolve) => {
    const step = (k: number): void =>
      k === 0 ? resolve() : void requestAnimationFrame(() => step(k - 1));
    step(n);
  });

/** What the lens draws at its middle, what the eyedropper reads, and the captured pixel under the reticle, at the
 *  client point `(x, y)` over `canvas`. */
async function readings(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  source?: LensSource<null>,
) {
  const slot = document.createElement('div');
  slot.style.cssText = `position:fixed;left:600px;top:0;width:${LENS}px;height:${LENS}px`;
  document.body.append(slot);
  const pixels =
    source ??
    createPixelSource<null>({
      source: createCanvasSource(canvas),
      onFrame: (run) => requestAnimationFrame(run),
    });
  handles.push(pixels.attach(slot, request(x, y)));
  await frames(3);
  const lens = slot.querySelector<HTMLCanvasElement>('.lk-loupe__canvas');
  const at = Math.floor(lens ? lens.width / 2 : 0);
  const lensPx = [...(lens?.getContext('2d')?.getImageData(at, at, 1, 1).data ?? [])];
  const sample = pixels.sample?.({ x, y }) ?? null;
  const got = (await pixels.capture?.(request(x, y))) as LensCapture | { reason: string };
  let captured: number[] = [];
  if ('bitmap' in got) {
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    probe?.drawImage(
      got.bitmap,
      Math.floor(got.at.x * got.dpr),
      Math.floor(got.at.y * got.dpr),
      1,
      1,
      0,
      0,
      1,
      1,
    );
    captured = [...(probe?.getImageData(0, 0, 1, 1).data ?? [])];
  }
  return { lensPx, sample, captured };
}

const opaque = (c: [number, number, number]) => [...c, 255];

test('a mirrored canvas reads the band the page shows under the reticle in all three readers', async () => {
  const canvas = bands(
    document,
    'position:fixed;left:0;top:0;width:200px;height:100px;transform:scaleX(-1)',
  );
  // 20 px in from the visible left edge: the page shows the last band there.
  const r = await readings(canvas, 20, 50);
  expect(r.sample).toBe(hex(BANDS[3] as [number, number, number]));
  expect(r.lensPx).toEqual(opaque(BANDS[3] as [number, number, number]));
  expect(r.captured).toEqual(opaque(BANDS[3] as [number, number, number]));
});

test('scale: -1 1 mirrors too', async () => {
  const canvas = bands(document, 'position:fixed;left:0;top:0;width:200px;height:100px;scale:-1 1');
  const r = await readings(canvas, 70, 50);
  expect(r.sample).toBe(hex(BANDS[2] as [number, number, number]));
  expect(r.lensPx).toEqual(opaque(BANDS[2] as [number, number, number]));
});

test('a letterboxed canvas in an offset, bordered iframe reads nothing in the letterbox', async () => {
  const frame = document.createElement('iframe');
  frame.style.cssText =
    'position:fixed;left:300px;top:40px;width:220px;height:220px;border:5px solid black;padding:0';
  document.body.append(frame);
  const doc = frame.contentDocument as Document;
  doc.body.style.margin = '0';
  const canvas = bands(doc, 'display:block;width:200px;height:200px;object-fit:contain');
  // The image spans y 50 to 150 of the canvas, which starts at (305, 45) in this viewport.
  const inside = await readings(canvas, 305 + 60, 45 + 60);
  expect(inside.sample).toBe(hex(BANDS[1] as [number, number, number]));
  expect(inside.lensPx).toEqual(opaque(BANDS[1] as [number, number, number]));
  expect(inside.captured).toEqual(opaque(BANDS[1] as [number, number, number]));
  for (const h of handles.splice(0)) h.detach();
  const letterbox = await readings(canvas, 305 + 60, 45 + 20);
  expect(letterbox.sample).toBeNull();
  expect(letterbox.lensPx[3]).toBe(0);
});

test('a mirrored canvas in an iframe mirrored by its ancestor reads the shown band', async () => {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;left:100px;top:0;transform:scaleX(-1)';
  document.body.append(wrap);
  const frame = document.createElement('iframe');
  frame.style.cssText = 'display:block;width:200px;height:100px;border:0';
  wrap.append(frame);
  const doc = frame.contentDocument as Document;
  doc.body.style.margin = '0';
  const canvas = bands(doc, 'display:block;width:200px;height:100px;transform:scaleX(-1)');
  // Two mirrors undo each other: the page shows the bands in their own order.
  const r = await readings(canvas, 100 + 20, 50);
  expect(r.sample).toBe(hex(BANDS[0] as [number, number, number]));
  expect(r.lensPx).toEqual(opaque(BANDS[0] as [number, number, number]));
  expect(r.captured).toEqual(opaque(BANDS[0] as [number, number, number]));
});

test('an untransformed fractional iframe does not stretch its client coordinates', async () => {
  const { outOfFrame } = await import('./elementMap');
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:0;top:0;width:300.4px;height:100px;border:0';
  document.body.append(frame);
  expect(outOfFrame(frame, 299, 50)?.x).toBeCloseTo(299, 2);
});

test('upright and mirrored placements agree on fractional content geometry', async () => {
  const { placementOf } = await import('./placement');
  const canvas = bands(
    document,
    'position:fixed;left:0;top:0;width:200.4px;height:100px;border:0.5px solid black',
  );
  const upright = placementOf(canvas, null).box;
  canvas.style.transform = 'scaleX(-1)';
  const mirrored = placementOf(canvas, null).box;
  expect(mirrored.x).toBeCloseTo(upright.x, 2);
  expect(mirrored.width).toBeCloseTo(upright.width, 2);
});

test.each(['none', 'rotate(15deg)'])(
  'the lens and capture honor frame clipping with transform %s',
  async (transform) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:100px;border:0';
    document.body.append(frame);
    const doc = frame.contentDocument as Document;
    doc.body.style.margin = '0';
    const canvas = bands(doc, `display:block;transform:${transform}`);
    const inside = await readings(canvas, 80, 50);
    expect(inside.sample).toBe(hex(BANDS[1] as [number, number, number]));
    expect(inside.lensPx).toEqual(opaque(BANDS[1] as [number, number, number]));
    expect(inside.captured).toEqual(opaque(BANDS[1] as [number, number, number]));
    for (const handle of handles.splice(0)) handle.detach();
    const outside = await readings(canvas, 120, 50);
    expect(outside.sample).toBeNull();
    expect(outside.lensPx[3]).toBe(0);
    expect(outside.captured[3]).toBe(0);
  },
);

test.each([
  ['width:200px;height:100px;object-fit:fill;object-position:10px 0', 55, 50, 0],
  ['width:300px;height:200px;object-fit:none;object-position:right 10px bottom 20px', 130, 110, 0],
])('every pixel reader honors %s', async (style, x, y, band) => {
  const canvas = bands(document, `position:fixed;left:0;top:0;${style}`);
  const result = await readings(canvas, x, y);
  const color = BANDS[band] as [number, number, number];
  expect(result.sample).toBe(hex(color));
  expect(result.lensPx).toEqual(opaque(color));
  expect(result.captured).toEqual(opaque(color));
});

test('a routed region in an offset, scaled iframe reads the same pixel in all three readers', async () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  frame.style.cssText =
    'position:fixed;left:40px;top:30px;width:200px;height:100px;border:0;transform:scale(0.5);transform-origin:top left';
  const doc = frame.contentDocument as Document;
  doc.body.style.margin = '0';
  const canvas = bands(doc, 'display:block;width:200px;height:100px');
  const regions = createLensRegions<null>();
  const pixels = createPixelSource<null>({
    host: () => canvas,
    source: createCanvasSource(canvas),
    onFrame: (run) => requestAnimationFrame(run),
  });
  regions.register(canvas, { pixels });
  const routed = createRoutedSource(regions, 'pixels', null);
  const r = await readings(canvas, 75, 55, routed);
  expect(r.sample).toBe('#00ff00');
  expect(r.lensPx).toEqual([0, 255, 0, 255]);
  expect(r.captured).toEqual([0, 255, 0, 255]);
});
