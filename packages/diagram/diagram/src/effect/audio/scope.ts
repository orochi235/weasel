import type { AnalyserTap } from '@weasel-js/audio';
import { PREVIEW_DENSITY } from '../draw';

/** What a stage's preview slot shows while its graph plays. */
export type AudioPreview = 'off' | 'scope' | 'spectrum';

// Neutral enough to read on both the light and the dark theme; no image preview names a foreground to match.
const INK = '#8a8f98';
const BANDS = 32;
const LINE = 1.5;

function createScopeCanvas(size: { width: number; height: number }) {
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(size.width * PREVIEW_DENSITY)),
    Math.max(1, Math.round(size.height * PREVIEW_DENSITY)),
  );
  return { canvas, g: canvas.getContext('2d')!, width: canvas.width, height: canvas.height };
}

/** The waveform as a line across the bitmap, silence at mid-height: each column spans the lowest and highest
 *  samples it covers, so a tone too fast to plot point by point still shows its peaks. */
export function drawScope(tap: AnalyserTap, size: { width: number; height: number }): ImageBitmap {
  const { canvas, g, width: w, height: h } = createScopeCanvas(size);
  const wave = tap.waveform();
  const n = wave.length;
  g.strokeStyle = INK;
  g.lineWidth = LINE * PREVIEW_DENSITY;
  g.lineJoin = 'round';
  g.beginPath();
  let last = h / 2;
  for (let x = 0; x < w; x += 1) {
    const from = Math.min(n - 1, Math.floor((x * n) / w));
    const to = Math.max(from + 1, Math.floor(((x + 1) * n) / w));
    let lo = 255;
    let hi = 0;
    for (let i = from; i < to && i < n; i += 1) {
      lo = Math.min(lo, wave[i]!);
      hi = Math.max(hi, wave[i]!);
    }
    const [yLo, yHi] = [h - (lo / 255) * h, h - (hi / 255) * h];
    // Enter each column at the end nearer where the last one left off, so the line does not zigzag back.
    const [first, second] = Math.abs(yLo - last) <= Math.abs(yHi - last) ? [yLo, yHi] : [yHi, yLo];
    if (x === 0) g.moveTo(x, first);
    else g.lineTo(x, first);
    if (second !== first) g.lineTo(x, second);
    last = second;
  }
  g.stroke();
  return canvas.transferToImageBitmap();
}

/** The spectrum as filled bars rising from the bottom, low frequencies on the left. */
export function drawSpectrum(tap: AnalyserTap, size: { width: number; height: number }): ImageBitmap {
  const { canvas, g, width: w, height: h } = createScopeCanvas(size);
  const bands = tap.bands(BANDS);
  const slot = w / BANDS;
  g.fillStyle = INK;
  for (let i = 0; i < BANDS; i += 1) {
    const bar = bands[i]! * h;
    g.fillRect(i * slot, h - bar, slot * 0.8, bar);
  }
  return canvas.transferToImageBitmap();
}
