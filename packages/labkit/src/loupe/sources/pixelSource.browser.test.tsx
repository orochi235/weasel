import '@weasel-js/theme/tokens.css';
import '../../styles.less';
import { type CanvasSource, createCanvasSource } from '@weasel-js/loupe';
import { afterEach, expect, test } from 'vitest';
import type { LoupeSource } from '../sourceLens';
import { captureOrigin } from './captureRect';
import type { LensCapture, LensSourceHandle, LensSourceRequest } from './lensSource';
import { createPixelSource } from './pixelSource';

// A foreign WebGL canvas — one labkit neither created nor draws — read by a
// lens. Its pixels only exist in the task that drew them, which is what a
// real browser shows and jsdom cannot.

const CSS_W = 100;
const CSS_H = 50;
/** The backing store is twice the CSS box, as on a 2x display. */
const SCALE = 2;
const LENS = 40;
/** Four vertical bands, each a quarter of the canvas wide. */
const BANDS: Array<[number, number, number]> = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 255],
];

const handles: LensSourceHandle<null>[] = [];
afterEach(() => {
  for (const h of handles.splice(0)) h.detach();
  document.body.replaceChildren();
});

function drawBands(gl: WebGLRenderingContext): void {
  const w = gl.drawingBufferWidth / BANDS.length;
  gl.enable(gl.SCISSOR_TEST);
  BANDS.forEach(([r, g, b], i) => {
    gl.scissor(i * w, 0, w, gl.drawingBufferHeight);
    gl.clearColor(r / 255, g / 255, b / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  });
  gl.disable(gl.SCISSOR_TEST);
}

function mountCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CSS_W * SCALE;
  canvas.height = CSS_H * SCALE;
  canvas.style.cssText = `display:block;position:fixed;left:0;top:0;width:${CSS_W}px;height:${CSS_H}px`;
  document.body.append(canvas);
  return canvas;
}

/** Stands in for an app's own WebGL view: it owns the context, draws on demand, and hands the lens a source. */
function webgl(captures: boolean): { gl: WebGLRenderingContext; source: CanvasSource } {
  const gl = mountCanvas().getContext('webgl', { preserveDrawingBuffer: false, antialias: false });
  if (!gl) throw new Error('no WebGL');
  const draw = (): void => {
    drawBands(gl);
    if (captures) source.capture();
  };
  const source = createCanvasSource(gl, { requestRedraw: draw });
  draw();
  return { gl, source };
}

const frames = (n: number): Promise<void> =>
  new Promise((resolve) => {
    const step = (k: number): void => {
      if (k === 0) resolve();
      else requestAnimationFrame(() => step(k - 1));
    };
    step(n);
  });

const request = (x: number, y: number): LensSourceRequest<null> => ({
  lensId: 'a',
  reticle: { x, y },
  factor: 4,
  size: { width: LENS, height: LENS },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
});

/** A lens slot on the page with the source attached at the client point `(x, y)`. */
function lensOver(target: LoupeSource, x: number, y: number) {
  const slot = document.createElement('div');
  slot.style.cssText = `position:fixed;left:200px;top:0;width:${LENS}px;height:${LENS}px`;
  document.body.append(slot);
  const pixels = createPixelSource<null>({
    source: target,
    onFrame: (run) => requestAnimationFrame(run),
  });
  const handle = pixels.attach(slot, request(x, y));
  handles.push(handle);
  return { slot, handle, pixels };
}

/** The lens pixel at a CSS point inside the lens. */
function lensPixel(slot: HTMLElement, x: number, y: number): number[] {
  const lens = slot.querySelector<HTMLCanvasElement>('.lk-loupe__canvas');
  if (!lens) throw new Error('no lens');
  const k = lens.width / LENS;
  const ctx = lens.getContext('2d');
  if (!ctx) throw new Error('no 2d');
  return [...ctx.getImageData(Math.floor(x * k), Math.floor(y * k), 1, 1).data];
}

async function until(check: () => void | Promise<void>, tries = 30): Promise<void> {
  for (let i = 0; ; i++) {
    try {
      await check();
      return;
    } catch (e) {
      if (i >= tries) throw e;
      await frames(1);
    }
  }
}

test('a WebGL canvas without preserveDrawingBuffer reads blank after its frame', async () => {
  // The premise the capture exists for. If this ever reads the bands, the
  // browser has started keeping the buffer and the lens would pass for free.
  const { gl } = webgl(false);
  await frames(3);
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  probe?.drawImage(gl.canvas as HTMLCanvasElement, 10, 10, 1, 1, 0, 0, 1, 1);
  expect([...(probe?.getImageData(0, 0, 1, 1).data ?? [])]).toEqual([0, 0, 0, 0]);
});

test('the lens magnifies the frame a foreign WebGL canvas captured', async () => {
  const { source } = webgl(true);
  await frames(3);
  // On the boundary between the green and blue bands, at 4x: the lens spans
  // 10 CSS px of the canvas, half of each.
  const { slot, handle } = lensOver(source, 50, 25);
  await until(() => expect(lensPixel(slot, 10, 20)).toEqual([0, 255, 0, 255]));
  expect(lensPixel(slot, 30, 20)).toEqual([0, 0, 255, 255]);

  handle.update(request(12, 25));
  await until(() => expect(lensPixel(slot, 20, 20)).toEqual([255, 0, 0, 255]));
});

test('without capture the lens has nothing to show', async () => {
  const { source } = webgl(false);
  await frames(3);
  const { slot } = lensOver(source, 50, 25);
  await frames(3);
  expect(lensPixel(slot, 10, 20)).toEqual([0, 0, 0, 0]);
});

test('captures the patch under a lens from a captured WebGL canvas', async () => {
  const { source } = webgl(true);
  await frames(3);
  const { pixels } = lensOver(source, 80, 25);
  let answer: LensCapture | { reason: string } = { reason: 'not yet' };
  await until(async () => {
    answer = (await pixels.capture?.(request(80, 25))) ?? answer;
    expect('bitmap' in answer).toBe(true);
  });
  const got = answer as LensCapture | { reason: string };
  if (!('bitmap' in got)) throw new Error(got.reason);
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
  expect([...(probe?.getImageData(0, 0, 1, 1).data ?? [])]).toEqual([255, 255, 255, 255]);
});

test('samples the captured color under a point', async () => {
  const { source } = webgl(true);
  await frames(3);
  const { pixels } = lensOver(source, 80, 25);
  await until(() => expect(pixels.sample?.({ x: 80, y: 25 })).toBe('#ffffff'));
  expect(pixels.sample?.({ x: 30, y: 25 })).toBe('#00ff00');
});

test('a still point follows the canvas as it redraws', async () => {
  const gl = mountCanvas().getContext('webgl', { preserveDrawingBuffer: false, antialias: false });
  if (!gl) throw new Error('no WebGL');
  let solid: [number, number, number] | null = null;
  const draw = (): void => {
    if (solid) {
      gl.clearColor(solid[0] / 255, solid[1] / 255, solid[2] / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    } else drawBands(gl);
    source.capture();
  };
  const source = createCanvasSource(gl, { requestRedraw: draw });
  draw();
  await frames(3);
  const { pixels } = lensOver(source, 80, 25);
  await until(() => expect(pixels.sample?.({ x: 80, y: 25 })).toBe('#ffffff'));
  solid = [255, 0, 255];
  draw();
  await until(() => expect(pixels.sample?.({ x: 80, y: 25 })).toBe('#ff00ff'));
});

test('reads a plain 2D canvas directly, with no capture', async () => {
  const canvas = mountCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d');
  ctx.fillStyle = '#ff00ff';
  ctx.fillRect(0, 0, CSS_W * SCALE, CSS_H * SCALE);
  await frames(2);
  const { slot } = lensOver(() => canvas, 50, 25);
  await until(() => expect(lensPixel(slot, 20, 20)).toEqual([255, 0, 255, 255]));
});

test('enlarges each pixel from where the pixel grid draws its line, whatever DPR the lens asks for', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = CSS_W;
  canvas.height = CSS_H;
  canvas.style.cssText = `display:block;position:fixed;left:0;top:0;width:${CSS_W}px;height:${CSS_H}px`;
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, CSS_W, CSS_H);
  ctx.fillStyle = '#000';
  for (let x = 1; x < CSS_W; x += 2) ctx.fillRect(x, 0, 1, CSS_H);
  const asked = { ...request(50.3, 25), factor: 8, dpr: 3 };
  const { slot, handle, pixels } = lensOver(() => canvas, 50, 25);
  handle.update(asked);
  const got = await pixels.capture?.(asked);
  if (!got || 'reason' in got) throw new Error('no capture');
  await frames(3);
  const lens = slot.querySelector<HTMLCanvasElement>('.lk-loupe__canvas');
  const row = lens?.getContext('2d')?.getImageData(0, 4, lens.width, 1).data;
  if (!lens || !row) throw new Error('no lens');
  const origin = captureOrigin(LENS, got.at.x, asked.factor, devicePixelRatio);
  const first = Math.floor(50.3 - LENS / 8 / 2);
  const drawn: boolean[] = [];
  const gridded: boolean[] = [];
  for (let i = 0; i < lens.width; i++) {
    drawn.push((row[i * 4] ?? 0) < 128);
    const pixel = first + Math.floor(((i + 0.5) / devicePixelRatio - origin) / asked.factor);
    gridded.push(pixel % 2 === 1);
  }
  expect(drawn).toEqual(gridded);
});
