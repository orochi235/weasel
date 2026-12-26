import { describe, it, expect, beforeEach, vi } from 'vitest';
import { registerFont, FIXTURE_FONT, GLYPH_AREA_MARGIN } from '@weasel-js/font';
import { _resetFontRegistryForTests, _resetDynamicFontsForTests } from '@weasel-js/font/test-seams';
import type { DrawCommand, TextDrawCommand } from './DrawCommand';
import { dispatch, flushBatch } from './draw';
import { createRecorderCtx } from './testing/recorderCtx';
import { FLOATS_PER_VERTEX } from './drawBatch';
import { glProgramHandle, glUniformLocation } from './gpu/webgl/GlProgram';
import type { DrawContext } from './draw';

const ARRAY_BUFFER = 0x8892;
/** Float offset of `a_post` within a vertex. */
const POST_OFFSET = 8;

/**
 * The batch program's glyph taps cost every fragment of a program that has
 * them, so only a run holding glyphs small enough to need area coverage draws
 * with a build that does. The fixture atlas is 32 texels an em with a field
 * range of 4, so 8 field units an em: 12px text spans 0.67 a pixel, 72px 0.11.
 */
describe('drawText — which batch build a run of atlas glyphs draws with', () => {
  beforeEach(async () => {
    _resetFontRegistryForTests();
    _resetDynamicFontsForTests();
    const encoder = new TextEncoder();
    global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(FIXTURE_FONT) })
      : Promise.resolve({
        ok: true,
        blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })),
      }))) as typeof fetch;
    global.createImageBitmap = vi.fn().mockResolvedValue({
      width: 512, height: 512, close: vi.fn(),
    } as unknown as ImageBitmap);
    await registerFont('inter', { weight: 400, style: 'normal' }, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
  });

  const text = (fontSize: number, x = 0, extra: Partial<TextDrawCommand['runs'][0]> = {}): TextDrawCommand => ({
    kind: 'text', x, y: 0,
    runs: [{
      text: 'AB', fontFamily: 'inter', fontSize, fontWeight: 400, fontStyle: 'normal',
      fill: { paint: { kind: 'solid', color: '#000' } }, letterSpacing: 0,
      underline: false, strikethrough: false, overline: false, baselineShift: 0, ...extra,
    }],
    maxWidth: Infinity, align: 'left', style: {},
  });
  const rect: DrawCommand = {
    kind: 'path', path: { kind: 'rect', x: 0, y: 100, width: 10, height: 10 }, fill: { paint: { color: '#f00' } },
  };

  /** The program bound at each draw, after dispatching `cmds` and flushing. */
  function programsFor(...cmds: DrawCommand[]) {
    const { ctx, calls } = createRecorderCtx();
    for (const cmd of cmds) dispatch(ctx, cmd);
    flushBatch(ctx);
    const out: unknown[] = [];
    let live: unknown = null;
    for (const c of calls) {
      if (c.name === 'useProgram') live = c.args[0];
      else if (c.name === 'drawElements') out.push(live);
    }
    return { out, plain: glProgramHandle(ctx.batchFill), area: glProgramHandle(ctx.batchVariants!.get(false, false, true)) };
  }

  it('draws large text, and the solids around it, without the taps', () => {
    const { out, plain } = programsFor(rect, text(72));
    expect(out).toEqual([plain]);
  });

  it('draws a run holding small text with the taps, whatever else shares it', () => {
    const { out, area } = programsFor(rect, text(72), text(12, 200));
    expect(out).toEqual([area]);
  });

  /** Each staged glyph vertex's `a_post` and position, after drawing `cmd`. */
  function stagedGlyphs(cmd: DrawCommand) {
    const { ctx, calls } = createRecorderCtx();
    dispatch(ctx, cmd);
    flushBatch(ctx);
    const upload = calls.find((c) => c.name === 'bufferSubData' && c.args[0] === ARRAY_BUFFER)!;
    const data = upload.args[2] as Float32Array, n = upload.args[4] as number;
    const out: { x: number; post: number }[] = [];
    for (let at = 0; at < n; at += FLOATS_PER_VERTEX) out.push({ x: data[at], post: data[at + POST_OFFSET] });
    return out;
  }

  it('grows small text\'s quads by a margin and tells each vertex its corner', () => {
    const small = stagedGlyphs(text(12)), large = stagedGlyphs(text(72));
    expect(small.map((v) => v.post)).toEqual([0, 2, 6, 4, 0, 2, 6, 4]);
    expect(large.map((v) => v.post)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    // At DPR 1 the quad is GLYPH_AREA_MARGIN device pixels wider on each side than its atlas cell.
    const a = FIXTURE_FONT.chars.find((c) => c.id === 65)!;
    const cellPx = (a.width * 12) / FIXTURE_FONT.info.size;
    expect(small[1].x - small[0].x).toBeCloseTo(cellPx + 2 * GLYPH_AREA_MARGIN, 6);
  });

  it('decides each glyph\'s margin by its own size where one paint spans two sizes', () => {
    const large = text(72) as Extract<DrawCommand, { kind: 'text' }>;
    const mixed = { ...large, runs: [large.runs[0], { ...large.runs[0], fontSize: 12 }] } as DrawCommand;
    const posts = stagedGlyphs(mixed).map((v) => v.post);
    expect(posts).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 6, 4, 0, 2, 6, 4]);
    const { out, area } = programsFor(mixed);
    expect(out).toEqual([area]);
  });

  it('never cuts a grown quad, whose corner index an interpolated cut would misname', () => {
    const { ctx, calls } = createRecorderCtx();
    // A clip whose bottom edge runs through the middle of 12px glyphs.
    dispatch(ctx, { kind: 'group', clip: { kind: 'rect', x: -50, y: -50, width: 200, height: 55 }, children: [text(12)] });
    flushBatch(ctx);
    const posts: number[] = [];
    for (const c of calls) {
      if (c.name !== 'bufferSubData' || c.args[0] !== ARRAY_BUFFER) continue;
      const data = c.args[2] as Float32Array, n = c.args[4] as number;
      for (let at = 0; at < n; at += FLOATS_PER_VERTEX) posts.push(data[at + POST_OFFSET]);
    }
    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) expect([0, 2, 4, 6]).toContain(post);
  });

  describe('where the drawing buffer scales its two axes apart', () => {
    /** 800 CSS pixels across to 800 device ones, and 600 down to `deviceHeight`. */
    const sized = (ctx: DrawContext, deviceHeight: number): DrawContext =>
      Object.assign(ctx, { widthCss: 800, heightCss: 600, deviceWidth: 800, deviceHeight });
    // At 47px the fixture's glyphs read 8/47 = 0.170 field units a device pixel across. With 480 device pixels down
    // they read 0.213 down, and the shader's mean of the two, 0.191, is past the taps' start (0.18 with its tenth);
    // taking the horizontal scale for both would say 0.170.
    const SIZE = 47;
    const SHAPES: [string, Partial<TextDrawCommand['runs'][0]>][] = [
      ['upright', {}], ['quarter-turned', { rotate: 90 }], ['oblique', { fontStyle: 'italic' }],
    ];

    /** Whether the batch grew any glyph of `cmd`, and whether a text layer of it drew with the area build, and the
     *  device scale it gave that build. */
    function decide(cmd: TextDrawCommand, deviceHeight: number) {
      const batch = createRecorderCtx();
      dispatch(sized(batch.ctx, deviceHeight), cmd);
      flushBatch(batch.ctx);
      let grown = false;
      for (const c of batch.calls) {
        if (c.name !== 'bufferSubData' || c.args[0] !== ARRAY_BUFFER) continue;
        const data = c.args[2] as Float32Array, n = c.args[4] as number;
        for (let at = 0; at < n; at += FLOATS_PER_VERTEX) grown ||= data[at + POST_OFFSET] > 0;
      }
      const layered = createRecorderCtx();
      const ctx = sized(layered.ctx, deviceHeight);
      dispatch(ctx, { kind: 'text-layer', texts: [cmd] });
      flushBatch(ctx);
      const point = ctx.glyphLayerProgram!(false), area = ctx.glyphLayerProgram!(true);
      let live: unknown = null;
      const drawn: unknown[] = [];
      let devicePx: unknown[] = [];
      for (const c of layered.calls) {
        if (c.name === 'useProgram') live = c.args[0];
        else if (c.name === 'drawElementsInstanced') drawn.push(live);
        else if (c.name === 'uniform2f' && live === glProgramHandle(area) && c.args[0] === glUniformLocation(area, 'u_devicePx')) {
          devicePx = c.args.slice(1);
        }
      }
      expect(drawn, 'the layer drew with its own program').toHaveLength(1);
      expect([glProgramHandle(point), glProgramHandle(area)]).toContain(drawn[0]);
      return { grown, layerArea: drawn[0] === glProgramHandle(area), devicePx };
    }

    it.each(SHAPES)('decides area coverage for %s glyphs by each axis\'s own scale, in the batch and the layer alike', (_, extra) => {
      const alike = decide(text(SIZE, 0, extra), 600), apart = decide(text(SIZE, 0, extra), 480);
      expect(alike).toMatchObject({ grown: false, layerArea: false });
      expect(apart).toEqual({ grown: true, layerArea: true, devicePx: [1, 0.8] });
    });

    it('grows each side of a glyph by a device pixel along its own axis', () => {
      const { ctx, calls } = createRecorderCtx();
      dispatch(sized(ctx, 300), text(12));
      flushBatch(ctx);
      const upload = calls.find((c) => c.name === 'bufferSubData' && c.args[0] === ARRAY_BUFFER)!;
      const data = upload.args[2] as Float32Array;
      const a = FIXTURE_FONT.chars.find((c) => c.id === 65)!;
      const em = 12 / FIXTURE_FONT.info.size;
      // Top left, then bottom left: a device pixel is one CSS pixel wide here and two tall.
      expect(data[FLOATS_PER_VERTEX] - data[0]).toBeCloseTo(a.width * em + 2 * GLYPH_AREA_MARGIN, 5);
      expect(data[3 * FLOATS_PER_VERTEX + 1] - data[1]).toBeCloseTo(a.height * em + 2 * 2 * GLYPH_AREA_MARGIN, 5);
    });
  });

  it('starts the next run without them', () => {
    const { ctx, calls } = createRecorderCtx();
    dispatch(ctx, text(12));
    flushBatch(ctx);
    dispatch(ctx, rect);
    flushBatch(ctx);
    const used = calls.filter((c) => c.name === 'useProgram').map((c) => c.args[0]);
    expect(used.at(-1)).toBe(glProgramHandle(ctx.batchFill));
  });
});
