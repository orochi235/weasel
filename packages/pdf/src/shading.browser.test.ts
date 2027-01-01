/** Gradient fills drawn by pdf.js, where the canvas and PDF's own rules for a ramp's ends and breaks differ. */
import { invert, transformPoint } from '@weasel-js/geom';
import { colorSampler, type CommandPaint, type GradientPaint, type GradStop } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import * as pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { describe, expect, it } from 'vitest';
import { NO_FONTS } from './testing/noFonts';
import { writePdf } from './writePdf';

GlobalWorkerOptions.workerSrc = workerUrl;
(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = pdfWorker;

/** The color at each `[x, y]` of a 200 by 100 page filled with `paint`, under `colorMatrix`. */
async function colorsAt(paint: CommandPaint, points: readonly (readonly [number, number])[], colorMatrix?: number[]): Promise<number[][]> {
  const fill: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 200, height: 100 }, fill: { paint } };
  const { bytes } = await writePdf([{ width: 200, height: 100, commands: [{ kind: 'group', colorMatrix, children: [fill] }] }], { fonts: NO_FONTS });
  const page = await (await getDocument({ data: bytes, verbosity: 0 }).promise).getPage(1);
  const canvas = document.createElement('canvas');
  canvas.width = 200;
  canvas.height = 100;
  const canvasContext = canvas.getContext('2d')!;
  await page.render({ canvas, canvasContext, viewport: page.getViewport({ scale: 1 }), background: '#ffffff' }).promise;
  return points.map(([x, y]) => [...canvasContext.getImageData(x, y, 1, 1).data.slice(0, 3)]);
}

const cliff = (end: string): GradStop[] => [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#ff0000' }, { offset: 1, color: end }];
const linear = (stops: GradStop[]): CommandPaint => ({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, units: 'local', stops });
const radial = (stops: GradStop[]): CommandPaint => ({ kind: 'radial-gradient', center: { x: 0, y: 50 }, radius: 100, units: 'local', stops });

describe('a gradient in a PDF', () => {
  it('shows the last stop past an end several stops share', async () => {
    const at = [[50, 50], [90, 50], [110, 50], [190, 50]] as const;
    for (const paint of [linear, radial]) {
      expect(await colorsAt(paint(cliff('#0000ff')), at)).toEqual([[255, 0, 0], [255, 0, 0], [0, 0, 255], [0, 0, 255]]);
      expect(await colorsAt(paint(cliff('transparent')), at)).toEqual([[255, 0, 0], [255, 0, 0], [255, 255, 255], [255, 255, 255]]);
    }
  });

  it('draws a radial and a conic gradient as their transform shapes them', async () => {
    const transform = [1.6, 0.3, 0.9, 0.7] as const;
    const center = { x: 90, y: 45 };
    const stops = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
    const back = invert([...transform, 0, 0])!;
    const grid = Array.from({ length: 200 }, (_, i) => [(i * 37) % 200, (i * 23) % 100] as const);
    /** Each pixel the ramp position `at` answers for, `u` and `v` being where it is before the transform, to within `off` levels. */
    const expectShaped = async (paint: GradientPaint, off: number, at: (u: number, v: number) => number | null) => {
      const read = colorSampler(paint);
      (await colorsAt(paint as CommandPaint, grid)).forEach((color, i) => {
        const [x, y] = grid[i]!;
        const t = at(...transformPoint(back, x + 0.5 - center.x, y + 0.5 - center.y));
        if (t !== null) color.forEach((c, k) => expect(Math.abs(c - read(t)[k]! * 255), `${paint.kind} at ${x}, ${y}`).toBeLessThanOrEqual(off));
      });
    };
    await expectShaped({ kind: 'radial-gradient', center, radius: 50, transform, units: 'local', stops }, 2, (u, v) => Math.min(1, Math.hypot(u, v) / 50));
    await expectShaped({ kind: 'conic-gradient', center, angle: 0.7, transform, units: 'local', stops }, 6, (u, v) => {
      const turn = (Math.atan2(v, u) - 0.7) / (2 * Math.PI);
      const t = turn - Math.floor(turn);
      // A pixel by the center, or on the ray where the sweep meets itself, spans many colors.
      return Math.hypot(u, v) < 10 || t < 0.02 || t > 0.98 ? null : t;
    });
  });

  it('reaches full red halfway under a matrix that doubles it', async () => {
    const doubleRed = [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    const [quarter, past] = await colorsAt(linear([{ offset: 0, color: '#000000' }, { offset: 1, color: '#ff0000' }]), [[25, 50], [55, 50]], doubleRed);
    expect(Math.abs(quarter![0]! - 128)).toBeLessThan(6);
    expect(past).toEqual([255, 0, 0]);
  });
});
