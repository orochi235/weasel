import { describe, expect, it, vi } from 'vitest';
import { mat3, PathBuilder } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand, TextDrawCommand } from '@weasel-js/renderer';
import type { ResolvedRun } from '@weasel-js/text';
import { parseLbx, type BarcodeObject, type ImageObject, type LineObject, type RectObject, type TextObject } from 'bil-lbx';
import { tapeForWidthMm } from '../tape';
import { lbxObjectsCommand } from './carried';
import { lbxConfig, writeLbx } from './writeLbx';

const tape = tapeForWidthMm(12)!;
const page = (commands: DrawCommand[]) => ({ length: 144, tape, commands });

const rect = (x: number, y: number, width: number, height: number, extra: Pick<Extract<DrawCommand, { kind: 'path' }>, 'fill' | 'stroke'> = {}): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', x, y, width, height },
  ...extra,
});

function run(text: string, over: Partial<ResolvedRun> = {}): ResolvedRun {
  return {
    text, fontFamily: 'Helvetica', fontSize: 12, fontWeight: 700, fontStyle: 'normal',
    fill: { paint: { color: '#000000' } }, letterSpacing: 0, underline: false, strikethrough: false,
    overline: false, baselineShift: 0, ...over,
  } as ResolvedRun;
}

const text = (runs: ResolvedRun[], over: Partial<TextDrawCommand> = {}): DrawCommand => ({
  kind: 'text', x: 10, y: 4, runs, width: 80, maxWidth: 80, height: 20, style: {}, align: 'center', verticalAlign: 'center', ...over,
});

describe('lbxConfig', () => {
  it('writes a filled, stroked rect as a draw:rect framed at the stroke outer edge', async () => {
    const { config, skipped } = await lbxConfig(page([
      rect(10, 5, 40, 20, { fill: { paint: { color: 'white' } }, stroke: { paint: { color: '#000' }, width: 2 } }),
    ]));
    expect(skipped).toEqual([]);
    expect(config.objects).toEqual([{
      type: 'rect',
      shape: 'RECTANGLE',
      position: { x: 9, y: 4, width: 42, height: 22 },
      pen: { style: 'INSIDEFRAME', widthX: 2, widthY: 2, color: '#000000' },
      brush: { style: 'SOLID', color: '#ffffff' },
    } satisfies RectObject]);
  });

  it('frames a rect drawn with a negative extent where it lies', async () => {
    const { config } = await lbxConfig(page([
      rect(50, 25, -40, -20, { fill: { paint: { color: 'white' } }, stroke: { paint: { color: '#000' }, width: 2 } }),
    ]));
    expect((config.objects[0] as RectObject).position).toEqual({ x: 9, y: 4, width: 42, height: 22 });
  });

  it('places objects through group transforms', async () => {
    const { config } = await lbxConfig(page([{
      kind: 'group',
      transform: mat3.scaled(mat3.translated(mat3.identity(), 20, 2), 2, 2),
      children: [rect(1, 1, 5, 5, { fill: { paint: { color: '#000' } } })],
    }]));
    expect((config.objects[0] as RectObject).position).toEqual({ x: 22, y: 4, width: 10, height: 10 });
  });

  it('writes an open polyline as a draw:poly in page points', async () => {
    const path = new PathBuilder().moveTo(0, 0).lineTo(30, 10).lineTo(60, 0).build();
    const { config } = await lbxConfig(page([
      { kind: 'group', transform: mat3.translated(mat3.identity(), 5, 5), children: [{ kind: 'path', path, stroke: { paint: { color: '#000' }, width: 1, cap: 'round' } }] },
    ]));
    const line = config.objects[0] as LineObject;
    expect(line.type).toBe('line');
    expect(line.points).toEqual([{ x: 5, y: 5 }, { x: 35, y: 15 }, { x: 65, y: 5 }]);
    expect(line.position).toEqual({ x: 5, y: 5, width: 60, height: 10 });
    expect(line.arrowBegin).toBe('ROUND');
  });

  it('writes plain text in a box as a text:text', async () => {
    const { config } = await lbxConfig(page([text([run('Hello '), run('there', { underline: false })])]));
    const obj = config.objects[0] as TextObject;
    expect(obj).toMatchObject({
      type: 'text',
      data: 'Hello there',
      position: { x: 10, y: 4, width: 80, height: 20 },
      font: { name: 'Helvetica', size: 12, weight: 700, italic: false },
      horizontalAlignment: 'CENTER',
      verticalAlignment: 'CENTER',
      autoLF: true,
    });
  });

  it('rasterizes what an object cannot state, one image per run, in paint order', async () => {
    const rasterize = vi.fn(async (_commands: readonly DrawCommand[], r: { width: number; height: number }, scale: number) => {
      const width = Math.round(r.width * scale);
      const height = Math.round(r.height * scale);
      const data = new Uint8ClampedArray(width * height * 4);
      // One opaque pixel block at (10..13, 20..21) px.
      for (let y = 20; y < 22; y++) for (let x = 10; x < 14; x++) data[(y * width + x) * 4 + 3] = 255;
      return { width, height, data };
    });
    const translucent = rect(0, 0, 5, 5, { fill: { paint: { color: '#000', opacity: 0.5 } } });
    const mixed = text([run('a'), run('b', { fontSize: 20 })]);
    const solid = rect(50, 5, 5, 5, { fill: { paint: { color: '#000' } } });
    const { config } = await lbxConfig(page([translucent, mixed, solid, translucent]), { rasterize, rasterDpi: 72 });
    expect(config.objects.map((o) => o.type)).toEqual(['image', 'rect', 'image']);
    expect(rasterize).toHaveBeenCalledTimes(2);
    expect(rasterize.mock.calls[0]![0]).toHaveLength(2);
    expect((config.objects[0] as ImageObject).position).toEqual({ x: 10, y: 20, width: 4, height: 2 });
  });

  it('ends an image where the label does when the rasterizer rounds the label\'s size up a pixel', async () => {
    // 10.3pt at 180dpi is 25.75 dots, drawn 26 wide; the last column holds ink.
    const rasterize = vi.fn(async (_c: readonly DrawCommand[], r: { width: number; height: number }, scale: number) => {
      const width = Math.round(r.width * scale);
      const height = Math.round(r.height * scale);
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) data[(y * width + width - 1) * 4 + 3] = 255;
      return { width, height, data };
    });
    const translucent = rect(0, 0, 10.3, 5, { fill: { paint: { color: '#000', opacity: 0.5 } } });
    const { config } = await lbxConfig({ length: 10.3, tape, commands: [translucent], autoLength: true }, { rasterize });
    const { position } = config.objects[0] as ImageObject;
    expect(position.x + position.width).toBeCloseTo(10.3, 9);
    expect(position.y + position.height).toBeLessThanOrEqual(tape.widthPt + 1e-9);
  });

  it('reports what it could not draw without a rasterizer', async () => {
    const { config, skipped } = await lbxConfig(page([rect(0, 0, 5, 5, { fill: { paint: { color: '#000', opacity: 0.5 } } })]));
    expect(config.objects).toEqual([]);
    expect(skipped).toEqual([{ kind: 'path', detail: 'no rasterize hook for what .lbx cannot draw' }]);
  });

  describe('a group composite over objects drawn before it', () => {
    const inked = () => vi.fn(async (_c: readonly DrawCommand[], r: { width: number; height: number }) => {
      const width = Math.round(r.width), height = Math.round(r.height);
      return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) };
    });
    const black = rect(0, 0, 40, 20, { fill: { paint: { color: '#000' } } });
    const erase: DrawCommand = { kind: 'group', composite: 'destination-out', children: [rect(10, 5, 10, 10, { fill: { paint: { color: '#000' } } })] };
    const detail = 'group composite over .lbx objects drawn before it, which an image cannot composite onto';
    const barcode: BarcodeObject = { type: 'barcode', protocol: 'CODE128', data: 'A-123', position: { x: 50, y: 3, width: 40, height: 10 } };

    it('draws them into its run, so it composites onto them', async () => {
      const rasterize = inked();
      const { config, skipped } = await lbxConfig(page([black, erase]), { rasterize, rasterDpi: 72 });
      expect(skipped).toEqual([]);
      expect(config.objects.map((o) => o.type)).toEqual(['image']);
      expect(rasterize).toHaveBeenCalledTimes(1);
      const [drawn] = rasterize.mock.calls[0]!;
      expect(drawn).toHaveLength(2);
      expect((drawn[0] as GroupDrawCommand).children).toEqual([black]);
      expect((drawn[1] as GroupDrawCommand).children).toEqual([erase]);
      expect((await lbxConfig(page([erase, black]), { rasterize, rasterDpi: 72 })).config.objects.map((o) => o.type)).toEqual(['image', 'rect']);
    });

    it('keeps a carried object and what precedes it, which it cannot draw, and reports the group', async () => {
      const rasterize = inked();
      const later = rect(0, 22, 40, 5, { fill: { paint: { color: '#000' } } });
      const { config, skipped } = await lbxConfig(page([black, lbxObjectsCommand([barcode]), later, erase]), { rasterize, rasterDpi: 72 });
      expect(config.objects.map((o) => o.type)).toEqual(['rect', 'barcode', 'image']);
      expect(skipped).toEqual([{ kind: 'group', detail }]);
      expect((rasterize.mock.calls[0]![0][0] as GroupDrawCommand).children).toEqual([later]);
      expect((await lbxConfig(page([lbxObjectsCommand([barcode]), later, erase]), { rasterize, rasterDpi: 72 })).skipped).toEqual([{ kind: 'group', detail }]);
    });

    it('keeps the objects and reports the group without a rasterizer', async () => {
      const { config, skipped } = await lbxConfig(page([black, erase]));
      expect(config.objects.map((o) => o.type)).toEqual(['rect']);
      expect(skipped).toEqual([{ kind: 'group', detail }, { kind: 'group', detail: 'no rasterize hook for what .lbx cannot draw' }]);
    });
  });

  it('leaves out paint no opacity reaches, without reporting it, and keeps a shape whose other half paints', async () => {
    const solid = { paint: { color: '#000' } };
    const hidden = await lbxConfig(page([{ kind: 'group', alpha: 0, children: [rect(0, 0, 5, 5, { fill: solid })] }]));
    expect(hidden).toEqual({ config: expect.objectContaining({ objects: [] }), skipped: [] });
    const clear = { paint: { color: '#000', opacity: 0 } };
    const line: DrawCommand = { kind: 'path', path: new PathBuilder().moveTo(0, 10).lineTo(20, 10).build(), stroke: { ...clear, width: 1 } };
    const ghost = text([run('a', { fill: { paint: { color: 'transparent' } } })]);
    const none = await lbxConfig(page([line, ghost, rect(0, 0, 5, 5, { fill: clear })]));
    expect(none.skipped).toEqual([]);
    expect(none.config.objects).toEqual([]);
    const outlined = await lbxConfig(page([rect(10, 5, 40, 20, { fill: clear, stroke: { paint: { color: '#000' }, width: 2 } })]));
    expect(outlined.skipped).toEqual([]);
    expect(outlined.config.objects).toMatchObject([{ type: 'rect', brush: { style: 'NULL' }, pen: { style: 'INSIDEFRAME' } }]);
    const unfilled = await lbxConfig(page([rect(10, 5, 40, 20, { fill: solid, stroke: { ...clear, width: 2 } })]));
    expect(unfilled.config.objects).toMatchObject([{ type: 'rect', brush: { style: 'SOLID' }, pen: { style: 'NULL' } }]);
  });

  it('still rasterizes a hidden group whose composite reads the backdrop, which can clear it', async () => {
    const copy: DrawCommand = { kind: 'group', alpha: 0, composite: 'copy', children: [rect(0, 0, 5, 5, { fill: { paint: { color: '#000' } } })] };
    expect((await lbxConfig(page([copy]))).skipped).toEqual([{ kind: 'group', detail: 'no rasterize hook for what .lbx cannot draw' }]);
  });

  it('reports a skipped group by its own kind, not its only child\'s', async () => {
    const blurred: DrawCommand = { kind: 'group', isolate: true, children: [rect(0, 0, 5, 5, { fill: { paint: { color: '#000' } } })] };
    expect((await lbxConfig(page([blurred]))).skipped).toEqual([{ kind: 'group', detail: 'no rasterize hook for what .lbx cannot draw' }]);
  });

  it('rasterizes an object reaching past the label under auto length, as it crops what it rasterizes there', async () => {
    const over = rect(120, 2, 40, 5, { fill: { paint: { color: '#000' } } });
    expect((await lbxConfig({ ...page([over]), autoLength: true })).config.objects).toEqual([]);
    expect((await lbxConfig({ ...page([rect(-5, 2, 40, 5, { fill: { paint: { color: '#000' } } })]), autoLength: true })).config.objects).toEqual([]);
    expect((await lbxConfig(page([over]))).config.objects.map((o) => o.type)).toEqual(['rect']);
  });

  it('keeps a shape crossing either end of a fixed-length label an object, as P-touch crops it there', async () => {
    const fill = { fill: { paint: { color: '#000' } } };
    const lead = await lbxConfig(page([rect(-1, 2, 40, 5, fill)]));
    expect(lead.skipped).toEqual([]);
    expect(lead.config.objects).toMatchObject([{ type: 'rect', position: { x: -1, y: 2, width: 40, height: 5 } }]);
    const line: DrawCommand = { kind: 'path', path: new PathBuilder().moveTo(-3, 10).lineTo(20, 10).build(), stroke: { paint: { color: '#000' }, width: 1 } };
    expect((await lbxConfig(page([line]))).config.objects.map((o) => o.type)).toEqual(['line']);
    expect((await lbxConfig(page([text([run('a')], { x: -4 })]))).config.objects.map((o) => o.type)).toEqual(['text']);
  });

  it('refuses a raster dpi that is not a positive finite number', async () => {
    for (const rasterDpi of [0, -180, NaN, Infinity]) {
      await expect(lbxConfig(page([]), { rasterDpi })).rejects.toThrow(RangeError);
    }
    await expect(lbxConfig(page([]), { rasterDpi: 300 })).resolves.toBeDefined();
  });

  it('refuses an auto-length label longer than the ceiling P-touch parks its paper at', async () => {
    await expect(lbxConfig({ ...page([]), length: 3000, autoLength: true })).rejects.toThrow(RangeError);
    await expect(lbxConfig({ ...page([]), length: 2834.4, autoLength: true })).resolves.toBeDefined();
    await expect(lbxConfig({ ...page([]), length: 3000 })).resolves.toBeDefined();
  });

  it('writes the tape, the length and the cuts', async () => {
    const fixed = await lbxConfig({ ...page([]), cuts: [72, 0, 200, 36] });
    expect(fixed.config.paper).toMatchObject({ width: 33.6, format: 259, height: 144, autoLength: false });
    expect(fixed.config.cut).toEqual({ freeCut: [36, 72] });
    expect((await lbxConfig({ ...page([]), cuts: [72, 36, 72] })).config.cut).toEqual({ freeCut: [36, 72] });
    const auto = await lbxConfig({ ...page([]), autoLength: true });
    expect(auto.config.background!.width).toBeCloseTo(144 - 11.2, 9);
  });
});

describe('lbxObjectsCommand', () => {
  const barcode: BarcodeObject = { type: 'barcode', protocol: 'CODE128', data: 'A-123', position: { x: 2, y: 3, width: 40, height: 10 } };

  it('skips carried objects reaching past either end of an auto-length label, which P-touch would grow it for', async () => {
    for (const x of [150, 120, -20]) {
      const { config, skipped } = await lbxConfig({ ...page([lbxObjectsCommand([{ ...barcode, position: { ...barcode.position, x } }])]), autoLength: true });
      expect(config.objects).toEqual([]);
      expect(skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand reaching past the end of an auto-length label' }]);
    }
    expect((await lbxConfig({ ...page([lbxObjectsCommand([barcode])]), autoLength: true })).config.objects).toHaveLength(1);
    expect((await lbxConfig(page([lbxObjectsCommand([{ ...barcode, position: { ...barcode.position, x: 150 } }])]))).config.objects).toHaveLength(1);
  });

  it('judges each carried object on its own, so one that cannot go in leaves the others', async () => {
    const past = { ...barcode, position: { ...barcode.position, x: 120 } };
    const auto = await lbxConfig({ ...page([lbxObjectsCommand([barcode, past, barcode])]), autoLength: true });
    expect(auto.config.objects).toEqual([barcode, barcode]);
    expect(auto.skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand reaching past the end of an auto-length label' }]);
    const cut = await lbxConfig(page([frame({ kind: 'rect', x: 0, y: 0, width: 60, height: 20 }, [lbxObjectsCommand([past, barcode])])]));
    expect(cut.config.objects).toEqual([{ ...barcode, position: { x: 12, y: 4, width: 40, height: 10 } }]);
    expect(cut.skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand not wholly inside an axis-aligned rect clip' }]);
  });

  it('puts carried objects in the file through the transforms above them, in paint order', async () => {
    const { config, skipped } = await lbxConfig(page([
      rect(0, 0, 5, 5, { fill: { paint: { color: '#000' } } }),
      { kind: 'group', transform: mat3.translated(mat3.identity(), 10, 1), children: [lbxObjectsCommand([barcode])] },
      rect(80, 0, 5, 5, { fill: { paint: { color: '#000' } } }),
    ]));
    expect(skipped).toEqual([]);
    expect(config.objects.map((o) => o.type)).toEqual(['rect', 'barcode', 'rect']);
    expect(config.objects[1]).toEqual({ ...barcode, position: { x: 12, y: 4, width: 40, height: 10 } });
  });

  it('skips carried objects under a rotation, which a position cannot say', async () => {
    const turned = mat3.fromAffine([0, 1, -1, 0, 0, 0]);
    const { config, skipped } = await lbxConfig(page([{ kind: 'group', transform: turned, children: [lbxObjectsCommand([barcode])] }]));
    expect(config.objects).toEqual([]);
    expect(skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand under a rotation, skew or mirror' }]);
  });

  const frame = (clip: GroupDrawCommand['clip'], children: DrawCommand[]): DrawCommand =>
    ({ kind: 'group', transform: mat3.translated(mat3.identity(), 10, 1), clip, children });

  it('places carried objects inside a rect clip, and rasterizes the clipped paint around them in order', async () => {
    const rasterize = vi.fn(async (_c: readonly DrawCommand[], r: { width: number; height: number }) => {
      const data = new Uint8ClampedArray(r.width * r.height * 4).fill(255);
      return { width: r.width, height: r.height, data };
    });
    const fill = { fill: { paint: { color: '#000' } } };
    const { config, skipped } = await lbxConfig(page([
      frame({ kind: 'rect', x: 0, y: 0, width: 60, height: 20 }, [rect(0, 0, 5, 5, fill), lbxObjectsCommand([barcode]), rect(50, 0, 5, 5, fill)]),
    ]), { rasterize, rasterDpi: 72 });
    expect(skipped).toEqual([]);
    expect(config.objects.map((o) => o.type)).toEqual(['image', 'barcode', 'image']);
    expect(config.objects[1]).toEqual({ ...barcode, position: { x: 12, y: 4, width: 40, height: 10 } });
    const first = rasterize.mock.calls[0]![0][0] as GroupDrawCommand;
    expect(first.clip).toEqual({ kind: 'rect', x: 0, y: 0, width: 60, height: 20 });
  });

  it('places carried objects inside a rect clip drawn from its far corner', async () => {
    const { config, skipped } = await lbxConfig(page([
      frame({ kind: 'rect', x: 60, y: 20, width: -60, height: -20 }, [lbxObjectsCommand([barcode])]),
    ]));
    expect(skipped).toEqual([]);
    expect(config.objects).toEqual([{ ...barcode, position: { x: 12, y: 4, width: 40, height: 10 } }]);
  });

  it('places carried objects inside a rect clip drawn under a mirror', async () => {
    const { config, skipped } = await lbxConfig(page([{
      kind: 'group', transform: mat3.fromAffine([1, 0, 0, -1, 0, 30]), clip: { kind: 'rect', x: 0, y: 0, width: 100, height: 30 },
      children: [{ kind: 'group', transform: mat3.fromAffine([1, 0, 0, -1, 10, 29]), children: [lbxObjectsCommand([barcode])] }],
    }]));
    expect(skipped).toEqual([]);
    expect(config.objects).toEqual([{ ...barcode, position: { x: 12, y: 4, width: 40, height: 10 } }]);
  });

  it('drops carried objects a transform collapses to a line, as it does the paint beside them', async () => {
    const { config, skipped } = await lbxConfig(page([
      { ...(frame({ kind: 'rect', x: 0, y: 0, width: 100, height: 30 }, [lbxObjectsCommand([barcode])]) as GroupDrawCommand), transform: mat3.scaled(mat3.identity(), 0, 1) },
    ]));
    expect(skipped).toEqual([]);
    expect(config.objects).toEqual([]);
  });

  it('skips a carried line whose pen reaches past a clip its points lie inside', async () => {
    const line: LineObject = {
      type: 'line', position: { x: 0, y: 10, width: 50, height: 0 }, points: [{ x: 0, y: 10 }, { x: 50, y: 10 }],
      arrowBegin: 'ROUND', arrowEnd: 'ROUND', pen: { style: 'SOLID', widthX: 6, widthY: 6, color: '#000000' }, brush: { style: 'NULL' },
    };
    const clipped = (width: number, height: number) => lbxConfig(page([{
      kind: 'group', clip: { kind: 'rect', x: -3, y: 10 - height / 2, width, height }, children: [lbxObjectsCommand([line])],
    }]));
    const thin = await clipped(56, 4);
    expect(thin.config.objects).toEqual([]);
    expect(thin.skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand not wholly inside an axis-aligned rect clip' }]);
    const wide = await clipped(56, 6);
    expect(wide.skipped).toEqual([]);
    expect(wide.config.objects).toEqual([line]);
  });

  it('skips carried objects a clip would cut, or under a group the writer must rasterize', async () => {
    const narrow = await lbxConfig(page([frame({ kind: 'rect', x: 0, y: 0, width: 20, height: 20 }, [lbxObjectsCommand([barcode])])]));
    expect(narrow.config.objects).toEqual([]);
    expect(narrow.skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand not wholly inside an axis-aligned rect clip' }]);

    const blended = await lbxConfig(page([{ kind: 'group', composite: 'lighter', children: [{ kind: 'group', children: [lbxObjectsCommand([barcode])] }] }]));
    expect(blended.config.objects).toEqual([]);
    expect(blended.skipped).toContainEqual({ kind: 'group', detail: 'lbxObjectsCommand under a group effect, isolate, color matrix or blend' });
  });

  it('reads a carrier\'s own group fields as a wrapping group\'s', async () => {
    const own: Omit<GroupDrawCommand, 'kind' | 'children'>[] = [
      { transform: mat3.translated(mat3.identity(), 10, 1) },
      { alpha: 0 },
      { alpha: 0.5 },
      { clip: { kind: 'rect', x: 0, y: 0, width: 60, height: 20 } },
      { clip: { kind: 'rect', x: 0, y: 0, width: 20, height: 20 } },
      { composite: 'lighter' },
      { transform: mat3.translated(mat3.identity(), 10, 1), clip: { kind: 'rect', x: 0, y: 0, width: 60, height: 20 } },
    ];
    for (const fields of own) {
      const carrier = { ...(lbxObjectsCommand([barcode]) as GroupDrawCommand), ...fields };
      const wrapped: DrawCommand = { kind: 'group', ...fields, children: [lbxObjectsCommand([barcode])] };
      expect(await lbxConfig(page([carrier]))).toEqual(await lbxConfig(page([wrapped])));
    }
    const moved = await lbxConfig(page([{ ...(lbxObjectsCommand([barcode]) as GroupDrawCommand), transform: mat3.translated(mat3.identity(), 10, 1) }]));
    expect(moved.config.objects).toEqual([{ ...barcode, position: { x: 12, y: 4, width: 40, height: 10 } }]);
    const blended = await lbxConfig(page([{ ...(lbxObjectsCommand([barcode]) as GroupDrawCommand), composite: 'lighter' }]));
    expect(blended.skipped).toContainEqual({ kind: 'group', detail: 'lbxObjectsCommand under a group effect, isolate, color matrix or blend' });
  });

  it('drops carried objects at alpha 0 and skips them under partial alpha', async () => {
    const gone = await lbxConfig(page([{ kind: 'group', alpha: 0, children: [lbxObjectsCommand([barcode])] }]));
    expect(gone.config.objects).toEqual([]);
    expect(gone.skipped).toEqual([]);

    const faded = await lbxConfig(page([{ kind: 'group', alpha: 0.5, children: [lbxObjectsCommand([barcode])] }]));
    expect(faded.config.objects).toEqual([]);
    expect(faded.skipped).toEqual([{ kind: 'group', detail: 'lbxObjectsCommand under partial opacity' }]);
  });
});

describe('writeLbx', () => {
  it('writes a file bil-lbx reads back', async () => {
    const { bytes } = await writeLbx(page([
      rect(10, 5, 40, 20, { stroke: { paint: { color: '#000' }, width: 1 } }),
      text([run('Label')]),
    ]));
    const back = await parseLbx(bytes);
    expect(back.paper.width).toBe(33.6);
    expect(back.objects.map((o) => o.type)).toEqual(['rect', 'text']);
    expect((back.objects[1] as TextObject).data).toBe('Label');
  });

  it('writes a polyline of a million points without overflowing the call stack', async () => {
    const b = new PathBuilder().moveTo(20, 0);
    for (let i = 1; i < 1_000_000; i++) b.lineTo(20 + (i % 60), i % 2 === 0 ? 0 : 10);
    const { config } = await lbxConfig(page([{ kind: 'path', path: b.build(), stroke: { paint: { color: '#000' }, width: 1, cap: 'round', miterLimit: 20 } }]));
    expect((config.objects[0] as LineObject).position).toEqual({ x: 20, y: 0, width: 59, height: 10 });
  });
});
