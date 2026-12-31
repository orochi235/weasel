import { describe, expect, it } from 'vitest';
import { registerMarker } from '@weasel-js/stroke';
import { PathBuilder } from '@weasel-js/geom';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/renderer';
import { registerBidi, type BidiEngine, type ResolvedRun } from '@weasel-js/text';
import type { ArrowStyle, LineObject, TextObject } from 'bil-lbx';
import { tapeForWidthMm } from '../tape';
import { lbxObjectsCommand } from './carried';
import { inkBox } from './shapes';
import { lbxConfig } from './writeLbx';

const tape = tapeForWidthMm(12)!;
const types = async (commands: DrawCommand[]) =>
  (await lbxConfig({ length: 144, tape, commands })).config.objects.map((o) => o.type);

describe('stroke joins', () => {
  const rect = (miterLimit?: number): DrawCommand => ({
    kind: 'path', path: { kind: 'rect', x: 10, y: 5, width: 40, height: 20 },
    stroke: { paint: { color: '#000' }, width: 2, join: 'miter', miterLimit },
  });

  it('rasterizes a rect whose miter limit bevels its corners', async () => {
    expect(await types([rect(1)])).toEqual([]);
    expect(await types([rect(1.5)])).toEqual(['rect']);
    expect(await types([rect()])).toEqual(['rect']);
  });
});

describe('polylines', () => {
  const line = (points: [number, number][], stroke: Record<string, unknown> = {}): DrawCommand => {
    const b = new PathBuilder().moveTo(...points[0]!);
    for (const p of points.slice(1)) b.lineTo(...p);
    return { kind: 'path', path: b.build(), stroke: { paint: { color: '#000' }, width: 1, ...stroke } };
  };
  const corner: [number, number][] = [[5, 0], [35, 10], [65, 0]];

  it('rasterizes a polyline whose corners are rounded, beveled, or past the miter limit', async () => {
    expect(await types([line(corner)])).toEqual(['line']);
    expect(await types([line(corner, { join: 'round' })])).toEqual([]);
    expect(await types([line(corner, { join: 'bevel' })])).toEqual([]);
    expect(await types([line([[5, 0], [10, 40], [15, 0]])])).toEqual([]);
    expect(await types([line([[5, 0], [65, 0]], { join: 'round' })])).toEqual(['line']);
  });

  it('rasterizes a line under auto length whose stroke reaches past the end, though its points do not', async () => {
    const auto = async (cmd: DrawCommand) =>
      (await lbxConfig({ length: 100, tape, commands: [cmd], autoLength: true })).config.objects.map((o) => o.type);
    expect(await auto(line([[10, 5], [100, 5]], { width: 6, cap: 'round' }))).toEqual([]);
    expect(await auto(line([[99, 5], [99, 30]], { width: 4, cap: 'butt' }))).toEqual([]);
    expect(await auto(line([[20, 5], [3, 10], [20, 15]], { width: 4 }))).toEqual([]);
    expect(await auto(line([[3, 5], [97, 5]], { width: 6, cap: 'round' }))).toEqual(['line']);
  });

  it('rasterizes a square-capped line, whose ends reach past its points', async () => {
    expect(await types([line([[5, 0], [65, 0]], { cap: 'square' })])).toEqual([]);
    expect(await types([line([[5, 0], [65, 0]], { cap: 'butt' })])).toEqual(['line']);
  });
});

describe('text boxes', () => {
  const run = (text: string, over: Partial<ResolvedRun> = {}): ResolvedRun => ({
    text, fontFamily: 'Helvetica', fontSize: 12, fontWeight: 400, fontStyle: 'normal',
    fill: { paint: { color: '#000000' } }, letterSpacing: 0, underline: false, strikethrough: false,
    overline: false, baselineShift: 0, ...over,
  });
  const box = (over: Partial<TextDrawCommand> = {}, runs = [run('Label')]): DrawCommand => ({
    kind: 'text', x: 10, y: 4, runs, width: 80, maxWidth: 80, height: 20, style: {}, ...over,
  });
  const written = async (cmd: DrawCommand) =>
    (await lbxConfig({ length: 144, tape, commands: [cmd] })).config.objects[0] as TextObject | undefined;

  it('aligns a justified box\'s unspread lines by its align, rasterizing it where P-touch would set them at the left', async () => {
    expect((await written(box({ justify: true, align: 'left' })))?.horizontalAlignment).toBe('JUSTIFY');
    expect((await written(box({ justify: true, align: 'justify' })))?.horizontalAlignment).toBe('JUSTIFY');
    expect(await written(box({ justify: true, align: 'center' }))).toBeUndefined();
    expect(await written(box({ justify: true, style: { align: 'right' } }))).toBeUndefined();
    expect((await written(box({ justify: true, align: 'center', maxWidth: Infinity })))?.horizontalAlignment).toBe('CENTER');
  });

  it('turns auto line feed on only for a box that wraps', async () => {
    expect((await written(box()))?.autoLF).toBe(true);
    expect((await written(box({ maxWidth: Infinity })))?.autoLF).toBe(false);
    expect((await written(box({ maxWidth: undefined })))?.autoLF).toBe(false);
  });

  it('rasterizes a box that wraps at a width other than the one it aligns in', async () => {
    expect(await written(box({ width: 200, maxWidth: 100 }))).toBeUndefined();
    expect((await written(box({ width: undefined, maxWidth: 100 })))?.position.width).toBe(100);
    expect((await written(box({ width: 200, maxWidth: Infinity })))?.position.width).toBe(200);
  });

  it('rasterizes a box any of whose paragraphs the canvas lays out right to left', async () => {
    expect(await written(box({ direction: 'rtl' }))).toBeUndefined();
    expect(await written(box({ style: { direction: 'rtl' } }))).toBeUndefined();
    expect(await written(box({ direction: 'ltr', style: { direction: 'rtl' } }))).toBeDefined();
    // A stand-in engine reading Hebrew letters as right to left: the canvas resolves `auto` through the registered one.
    const hebrew = (cps: readonly number[]) => cps.some((cp) => cp >= 0x5d0 && cp <= 0x5ea);
    const off = registerBidi({ analyze: (cps: readonly number[]) => cps, paragraphLevel: (cps: never) => (hebrew(cps) ? 1 : 0) } as unknown as BidiEngine);
    try {
      expect(await written(box({}, [run('Label\n\u05e9\u05dc\u05d5\u05dd')]))).toBeUndefined();
      expect(await written(box({ direction: 'ltr' }, [run('\u05e9\u05dc\u05d5\u05dd')]))).toBeDefined();
      expect(await written(box())).toBeDefined();
    } finally {
      off();
    }
  });

  it('rasterizes a box whose runs turn on font features or hold their line at another size', async () => {
    expect(await written(box({}, [run('Label', { fontFeatures: ['smcp'] })]))).toBeUndefined();
    expect(await written(box({}, [run('a'), run('b', { strutSize: 16 })]))).toBeUndefined();
    expect(await written(box({}, [run('Label', { fontFeatures: [], strutSize: 12 })]))).toBeDefined();
  });

  it('rasterizes a box that inks only some of its cells', async () => {
    expect(await written(box({ inkCells: [[0, 2]] }))).toBeUndefined();
  });

  it('rasterizes a box whose runs name a language, which a text object cannot', async () => {
    expect(await written(box({}, [run('Label', { lang: 'sr' })]))).toBeUndefined();
    expect(await written(box({}, [run('a'), run('b', { lang: 'ja' })]))).toBeUndefined();
    expect(await written(box({}, [run('Label', { lang: '' })]))).toBeDefined();
  });

  it('rasterizes a box of more than one line at a line height of its own, or a tab at a tab size of its own', async () => {
    expect(await written(box({ style: { lineHeight: 2 } }, [run('one\ntwo')]))).toBeUndefined();
    expect(await written(box({ style: { lineHeight: 2 } }))).toBeUndefined();
    expect(await written(box({ maxWidth: Infinity, verticalAlign: 'center', style: { lineHeight: 2 } }))).toBeDefined();
    expect(await written(box({ style: { tabSize: 2 } }, [run('a\tb')]))).toBeUndefined();
    expect(await written(box({ style: { tabSize: 2 } }))).toBeDefined();
  });

  it('rasterizes one line at a line height of its own unless it is centered, since the leading moves it in the box', async () => {
    for (const verticalAlign of [undefined, 'top', 'bottom'] as const) {
      expect(await written(box({ maxWidth: Infinity, verticalAlign, style: { lineHeight: 2 } }))).toBeUndefined();
    }
    expect(await written(box({ maxWidth: Infinity, verticalAlign: 'center', style: { lineHeight: 2 } }))).toBeDefined();
    expect(await written(box({ maxWidth: Infinity, verticalAlign: 'top' }))).toBeDefined();
  });
});

describe('a stroke with no paint', () => {
  const filled = (markerMid?: string): DrawCommand => ({
    kind: 'path', path: { kind: 'rect', x: 10, y: 5, width: 40, height: 15 }, fill: { paint: { color: '#000' } }, stroke: { width: 2, markerMid },
  });

  it('leaves a rectangle to the rasterizer where its heads paint themselves, and an object where none does', async () => {
    const dispose = registerMarker({ id: 'test-lbx-red-dot', fill: { color: '#ff0000' }, path: ({ size }) => ({ kind: 'rect', x: 0, y: 0, width: size, height: size }) });
    try {
      expect(await types([filled('test-lbx-red-dot')])).toEqual([]);
      expect(await types([filled('arrow')])).toEqual(['rect']);
      expect(await types([filled()])).toEqual(['rect']);
    } finally {
      dispose();
    }
  });

  it('keeps a rectangle an object where its heads are only an outline with no width', async () => {
    const dispose = registerMarker({
      id: 'test-lbx-no-ring', fill: 'none', outline: { width: 0, paint: { color: '#ff0000' } },
      path: ({ size }) => ({ kind: 'rect', x: 0, y: 0, width: size, height: size }),
    });
    try {
      expect(await types([filled('test-lbx-no-ring')])).toEqual(['rect']);
    } finally {
      dispose();
    }
  });
});

describe('a stroke that says nothing a pen cannot', () => {
  it('is an object with every field at its default', async () => {
    const stroke = { paint: { color: '#000' }, width: 2, dash: [], dashOffset: 0, trim: { start: 0, end: 1 }, vertexWidths: [], vertexColors: [], nib: { angle: 0, ratio: 1 } };
    expect(await types([{ kind: 'path', path: { kind: 'rect', x: 10, y: 5, width: 40, height: 15 }, stroke }])).toEqual(['rect']);
  });
});

describe('inkBox', () => {
  const line = (points: { x: number; y: number }[], end: ArrowStyle, widthX = 2, widthY = widthX): LineObject => ({
    type: 'line', position: { x: 0, y: 0, width: 0, height: 0 }, points, arrowBegin: end, arrowEnd: end,
    pen: { style: 'SOLID', widthX, widthY, color: '#000000' }, brush: { style: 'NULL' },
  });

  it('stops a square end at its point, reaching only across the segment', () => {
    expect(inkBox(line([{ x: 10, y: 5 }, { x: 30, y: 5 }], 'SQUARE'))).toEqual({ x0: 10, y0: 4, x1: 30, y1: 6 });
    expect(inkBox(line([{ x: 10, y: 5 }, { x: 10, y: 25 }], 'SQUARE'))).toEqual({ x0: 9, y0: 5, x1: 11, y1: 25 });
    const diagonal = inkBox(line([{ x: 0, y: 0 }, { x: 30, y: 40 }], 'SQUARE', 10));
    expect(diagonal.x0).toBeCloseTo(-4, 12);
    expect(diagonal.y0).toBeCloseTo(-3, 12);
    expect(diagonal.x1).toBeCloseTo(34, 12);
    expect(diagonal.y1).toBeCloseTo(43, 12);
  });

  it('reaches a round end by the whole half-width, and a pen by its own width on each axis', () => {
    expect(inkBox(line([{ x: 10, y: 5 }, { x: 30, y: 5 }], 'ROUND'))).toEqual({ x0: 9, y0: 4, x1: 31, y1: 6 });
    expect(inkBox(line([{ x: 10, y: 5 }, { x: 30, y: 5 }], 'ROUND', 1, 6))).toEqual({ x0: 9.5, y0: 2, x1: 30.5, y1: 8 });
    expect(inkBox(line([{ x: 10, y: 5 }, { x: 30, y: 5 }], 'SQUARE', 1, 6))).toEqual({ x0: 10, y0: 2, x1: 30, y1: 8 });
  });

  it('takes the larger half on both axes at an end whose shape is not stated, or a segment of no length', () => {
    expect(inkBox(line([{ x: 10, y: 5 }, { x: 30, y: 5 }], 'ARROW', 1, 6))).toEqual({ x0: 7, y0: 2, x1: 33, y1: 8 });
    expect(inkBox(line([{ x: 10, y: 5 }, { x: 10, y: 5 }], 'SQUARE'))).toEqual({ x0: 9, y0: 4, x1: 11, y1: 6 });
  });
});

describe('pen reach at a clip and at the label\'s ends', () => {
  const carried = (points: { x: number; y: number }[], widthX: number, widthY: number, end: ArrowStyle = 'SQUARE'): DrawCommand =>
    lbxObjectsCommand([{
      type: 'line', position: { x: 0, y: 0, width: 0, height: 0 }, points, arrowBegin: end, arrowEnd: end,
      pen: { style: 'SOLID', widthX, widthY, color: '#000000' }, brush: { style: 'NULL' },
    }]);
  const clipped = (child: DrawCommand) => lbxConfig({
    length: 144, tape, commands: [{ kind: 'group', clip: { kind: 'rect', x: 10, y: 0, width: 30, height: 20 }, children: [child] }],
  });

  it('keeps a butt-ended line that starts at a clip\'s edge', async () => {
    const { config, skipped } = await clipped(carried([{ x: 10, y: 10 }, { x: 30, y: 10 }], 2, 2));
    expect(skipped).toEqual([]);
    expect(config.objects).toHaveLength(1);
    expect((await clipped(carried([{ x: 20, y: 0 }, { x: 20, y: 15 }], 2, 2))).config.objects).toHaveLength(1);
    expect((await clipped(carried([{ x: 12, y: 1 }, { x: 30, y: 15 }], 2, 2))).config.objects).toHaveLength(1);
  });

  it('skips a line whose taller pen reaches above a clip', async () => {
    const { config, skipped } = await clipped(carried([{ x: 15, y: 1 }, { x: 30, y: 1 }], 1, 6));
    expect(config.objects).toEqual([]);
    expect(skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand not wholly inside an axis-aligned rect clip' }]);
  });

  it('keeps a butt-capped line starting at x = 0 an object under auto length, and rasterizes a round one there', async () => {
    const path = new PathBuilder().moveTo(0, 10).lineTo(40, 10).build();
    const at = (cap: 'butt' | 'round') =>
      lbxConfig({ length: 144, tape, autoLength: true, commands: [{ kind: 'path', path, stroke: { paint: { color: '#000' }, width: 2, cap } }] });
    expect((await at('butt')).config.objects.map((o) => o.type)).toEqual(['line']);
    expect((await at('round')).skipped).toEqual([{ kind: 'path', detail: 'no rasterize hook for what .lbx cannot draw' }]);
  });
});
