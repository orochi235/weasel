import type { CommandFill } from '@weasel-js/paint';
import { fillHasInk, strokeHasInk } from '@weasel-js/paint';
import { type DrawCommand, laidOutText, type PathDrawCommand, type TextDrawCommand } from '@weasel-js/renderer';
import { cachedPaintRuns, type PlacedGlyph } from '@weasel-js/text';
import { type DrawState, type PageCtx, writeCommands, writeParts } from './drawCommands';
import { rasterText } from './groupOps';
import { asOne, drop } from './replay';
import { isSilentBlank, isSpace, outlineCommand, skipGlyph, skipNoOutline } from './textOutlines';
import { text as pdfText, writeDict } from './objects';
import type { EmbeddedFont } from './fonts/embedFont';
import { type SegmentGlyph, type TextSegment, writeSegment } from './textSegment';
import { addSlot, outsideSlots, type SlotSpan } from './textSlots';

/** Whether `g` can join `seg`: one text object holds one line, run, face, size and baseline. A
 *  turned glyph turns about its own pen, so it is a text object of its own. */
function joins(seg: TextSegment | undefined, g: PlacedGlyph, line: number): seg is TextSegment {
  if (!seg || seg.line !== line || g.rotate) return false;
  const a = seg.glyphs[0].g;
  const [ra, rg] = [a.resolved, g.resolved];
  return (
    a.run === g.run &&
    a.fontSize === g.fontSize &&
    a.baselineY === g.baselineY &&
    ra.source === rg.source &&
    ra.resolved.family === rg.resolved.family &&
    ra.resolved.weight === rg.resolved.weight &&
    ra.resolved.style === rg.resolved.style &&
    ra.synthetic.bold === rg.synthetic.bold &&
    ra.synthetic.italic === rg.synthetic.italic
  );
}

/**
 * What `g` draws in `font`, or null when the face has no glyph for it. A shaped code point
 * draws its cluster's glyphs, one reading back as the cluster's text and the rest as nothing;
 * a cluster of more than one glyph carries its text as `actual` too.
 */
export function segmentGlyph(font: EmbeddedFont, g: PlacedGlyph): SegmentGlyph | null {
  if (!g.shaped) {
    const code = font.use(g.cp);
    return code === null ? null : { g, glyphs: [{ code, x: 0, y: 0 }] };
  }
  const { glyphs, text } = g.shaped;
  const placed: SegmentGlyph['glyphs'][number][] = [];
  // A cluster is drawn whole or not at all: one glyph the face lacks leaves the face untouched, since a font
  // object it reserved could not be taken back out of the file, and one that runs out of codes takes back
  // those before it.
  if (!glyphs.every(({ gid }) => font.hasGlyph(gid))) return null;
  const claim = widest(font, glyphs);
  const before = font.mark();
  for (const [i, { gid, x, y, advance }] of glyphs.entries()) {
    const reads = i === claim ? text : '';
    const code = font.useGlyph(gid, reads, advance === 0 ? markWidth(reads, x, g.shaped.rtl) : undefined);
    if (code === null) {
      font.rollback(before);
      return null;
    }
    placed.push({ code, gid, x, y });
  }
  return placed.length === 1 ? { g, glyphs: placed } : { g, glyphs: placed, actual: text };
}

/**
 * How far a glyph the shaper gave no advance moves the pen, in 1000/em: nowhere when it reads
 * as nothing, and otherwise to its cluster's pen when it sits before it, so a reader that boxes
 * each character by its advance (poppler) finds no gap between a mark and the base after it.
 * A right-to-left mark is drawn before its base, which starts at its pen; it moves back to a
 * hair short of that, wherever it sits, since poppler orders a word's pieces by where they start.
 */
function markWidth(reads: string, x: number, rtl: boolean): number {
  if (reads === '') return 0;
  return rtl ? Math.round(-x * 1000) - 1 : Math.max(0, Math.round(-x * 1000));
}

/**
 * The glyph a cluster's text goes on: its widest, the first of those as wide. A reader that
 * ignores `/ActualText` (pdf.js) moves past no glyph that reads as nothing, so the text belongs
 * on the base, and the marks and matras around it read as nothing.
 */
function widest(font: EmbeddedFont, glyphs: readonly { gid: number }[]): number {
  let best = 0;
  for (let i = 1; i < glyphs.length; i++) if (font.glyphWidth(glyphs[i].gid) > font.glyphWidth(glyphs[best].gid)) best = i;
  return best;
}

/** Glyphs of one line, side by side, that only the renderer can draw: a span of the command to raster, in its frame. */
interface RasterSpan extends SlotSpan {
  raster: true;
  lang: string | undefined;
}

type TextItem = TextSegment | { command: DrawCommand; lang: string | undefined } | RasterSpan;

/** Says, once a document, that text in `g`'s face is drawn as an image. */
function sayRastered(ctx: PageCtx, g: PlacedGlyph): void {
  const { family, weight, style } = g.resolved.resolved;
  const detail = `${family} ${weight} ${style} has no font file to embed and no outlines; its text is drawn as an image`;
  if (!ctx.skipped.some((k) => k.detail === detail)) ctx.skipped.push({ kind: 'font', detail });
}

/** `cmd` with no rule under, through or over its runs: `writeText` writes those as paths beside the raster. */
function withoutRules(cmd: TextDrawCommand): TextDrawCommand {
  if (!cmd.runs.some((r) => r.underline || r.strikethrough || r.overline)) return cmd;
  return { ...cmd, runs: cmd.runs.map((r) => ({ ...r, underline: false, strikethrough: false, overline: false })) };
}

/**
 * Writes a text command as PDF text in its embedded faces, laid out exactly as `drawText`
 * lays it out. A glyph whose face cannot embed is drawn as its outline. One with neither, which
 * only the renderer draws (a canvas-tier face, an atlas), is drawn through `opts.rasterize` and
 * placed as an image: the whole command when nothing of it is written otherwise, else cut to the
 * slots of those glyphs on their line. A color glyph goes to the hook too, since a PDF face draws
 * it in one color. Without the hook, and for what nothing can draw, a glyph is reported and left
 * out, and the glyphs after it keep their laid-out positions; a later raster that draws onto the
 * page replays the command without them, as the stream holds it.
 */
export async function writeText(ctx: PageCtx, cmd: TextDrawCommand, state: DrawState): Promise<void> {
  const { laid, dx, dy } = laidOutText(cmd, 'keep');

  const items: TextItem[] = [];
  let seg: TextSegment | undefined;
  // Whether any of the command is written otherwise than through the raster.
  let written = false;
  // Slots of glyphs the renderer draws and the stream leaves out.
  const lost: SlotSpan[] = [];
  const around: SlotSpan = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [line, box] of laid.lines.entries()) {
    for (const g of box.glyphs) {
      const run = cmd.runs[g.run];
      // A glyph at size 0 has no ink, and a text object at that size divides by it.
      if (!fillHasInk(run.fill) && !strokeHasInk(run.stroke) || g.fontSize === 0) continue;
      const space = isSpace(g.cp);
      if (isSilentBlank(g.cp)) continue;
      const slot = { x0: g.x + dx, y0: box.y0 + dy, x1: g.x + g.advance + dx, y1: box.y1 + dy };
      around.x0 = Math.min(around.x0, slot.x0);
      around.y0 = Math.min(around.y0, slot.y0);
      around.x1 = Math.max(around.x1, slot.x1);
      around.y1 = Math.max(around.y1, slot.y1);
      const leaveOut = () => addSlot(lost, slot, (_last): _last is SlotSpan => true, () => ({ ...slot }));
      const raster = () => {
        sayRastered(ctx, g);
        const lang = run.lang?.toLowerCase();
        const joinsRaster = (last: TextItem): last is RasterSpan => 'raster' in last && last.lang?.toLowerCase() === lang;
        addSlot(items, slot, joinsRaster, (): RasterSpan => ({ raster: true, lang: run.lang, ...slot }));
        seg = undefined;
      };
      // A slot the layout left empty has no width, so drawing into it would land on its neighbor. One that
      // draws no ink, as a color emoji's leading code points do, is left out though its face has the glyph.
      const empty = !g.shaped && (!box.cells[g.cell]!.drawsInk || (g.resolved.source !== 'outline' && g.glyph === null));
      if (!space && empty) {
        skipGlyph(ctx, g, 'has no glyph to draw');
        continue;
      }
      if (!space && g.glyph?.color) {
        if (ctx.opts.rasterize) raster();
        else {
          skipGlyph(ctx, g, 'has no glyph to draw');
          leaveOut();
        }
        continue;
      }
      // A code point inside a cluster another one draws: the opening one carries its text.
      if (g.shaped?.glyphs.length === 0) continue;
      const { family, weight, style: fontStyle } = g.resolved.resolved;
      const font = await ctx.fonts.face(family, weight, fontStyle);
      const drawn = font && segmentGlyph(font, g);
      if (font && drawn) {
        if (!joins(seg, g, line)) {
          seg = { font, line, glyphs: [] };
          items.push(seg);
        }
        seg.glyphs.push(drawn);
        written = true;
        continue;
      }
      if (space) continue;
      const outline = outlineCommand(ctx, g, cmd, dx, dy, state);
      // The glyphs after it paint over it, so they cannot join the text drawn before it.
      if ('kind' in outline) {
        items.push({ command: outline, lang: run.lang });
        seg = undefined;
        written = true;
      } else if (ctx.opts.rasterize) {
        if (outline.threw !== undefined) skipNoOutline(ctx, g, outline, 'has no glyph to draw');
        raster();
      } else {
        skipNoOutline(ctx, g, outline, 'has no glyph to draw');
        leaveOut();
      }
    }
  }

  const drawn = await writeTextItems(ctx, items, cmd, dx, dy, written, state, lost);

  const { decorations } = cachedPaintRuns(laid, cmd.runs, {});
  const rules: PathDrawCommand[] = decorations.map((d) => ({
    kind: 'path',
    path: { kind: 'rect', x: d.x0 + dx, y: d.y0 + dy, width: d.x1 - d.x0, height: d.y1 - d.y0 },
    fill: d.fill as CommandFill,
  }));
  const rulesLeft = await writeParts(ctx, rules, state);
  if (!drawn || rulesLeft || lost.length > 0) {
    const glyphs = lost.length > 0 ? { kind: 'group' as const, clip: outsideSlots(around, lost), children: [withoutRules(cmd)] } : withoutRules(cmd);
    drop(ctx, asOne([...(drawn ? [glyphs] : []), ...(rulesLeft ?? rules)]));
  }
}

/** Writes the glyphs. Answers whether the stream holds them, as far as a raster of the whole command goes, and adds
 *  to `lost` each span a raster of part of it failed to draw. */
async function writeTextItems(
  ctx: PageCtx,
  items: readonly TextItem[],
  cmd: TextDrawCommand,
  dx: number,
  dy: number,
  written: boolean,
  state: DrawState,
  lost: SlotSpan[],
): Promise<boolean> {
  const languageOf = (item: (typeof items)[number]) =>
    'glyphs' in item ? cmd.runs[item.glyphs[0].g.run].lang : item.lang;
  const languages = new Set(items.map((item) => languageOf(item)?.toLowerCase()));
  const whole = !written && languages.size === 1;
  const rastered = withoutRules(cmd);
  let open: string | undefined;
  let drawn = true;
  for (const item of items) {
    const lang = languageOf(item);
    const key = lang?.toLowerCase();
    const mark = key !== ctx.opts.lang?.toLowerCase() ? lang : undefined;
    const before = ctx.out.mark();
    if (mark?.toLowerCase() !== open?.toLowerCase()) {
      if (open) ctx.out.op('EMC');
      if (mark) ctx.out.op('BDC', '/Span', writeDict({ Lang: pdfText(mark) }));
    }
    const ink = ctx.out.mark();
    if ('glyphs' in item) await writeSegment(ctx, item, cmd, dx, dy, state);
    else if ('command' in item) await writeCommands(ctx, [item.command], state);
    else if (whole) {
      drawn = await rasterText(ctx, rastered, undefined, state);
    } else {
      const clip = { kind: 'rect' as const, x: item.x0, y: item.y0, width: item.x1 - item.x0, height: item.y1 - item.y0 };
      if (!await rasterText(ctx, rastered, clip, state)) lost.push({ x0: item.x0, y0: item.y0, x1: item.x1, y1: item.y1 });
    }
    if (ctx.out.mark() === ink) ctx.out.rollback(before);
    else {
      open = mark;
      if (!ctx.langs.has(key)) ctx.langs.set(key, lang);
    }
    if (whole) break;
  }
  if (open) ctx.out.op('EMC');
  return drawn;
}
