import type { CommandFill } from '@weasel-js/paint';
import { fillHasInk, strokeHasInk } from '@weasel-js/paint';
import { type DrawCommand, laidOutText, type PathDrawCommand, type TextDrawCommand } from '@weasel-js/renderer';
import { cachedPaintRuns, inkCellsOf, inksCell, type LaidOutLineBox, type PlacedGlyph } from '@weasel-js/text';
import { type DrawState, type PageCtx, writeParts } from './drawCommands';
import { rasterCommand } from './groupOps';
import { asOne, drop, leftOfParts } from './replay';
import { isSilentBlank, isSpace, outlineCommand, skipGlyph, skipNoOutline, sourceOutline } from './textOutlines';
import { text as pdfText, writeDict } from './objects';
import type { EmbeddedFont } from './fonts/embedFont';
import { type SegmentGlyph, type TextSegment, writeSegment } from './textSegment';

/** Whether `g` can join `seg`: one text object holds one line, run, face, size and baseline. A
 *  turned glyph turns about its own pen, so it is a text object of its own. */
function joins(seg: TextSegment, g: PlacedGlyph, line: number): boolean {
  if (seg.line !== line || g.rotate) return false;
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

/** What draws some of a command's glyphs. `cells` are theirs, as `InkCells` counts them. */
type TextItem = { cells: number[] } & (
  | { seg: TextSegment }
  | { command: DrawCommand; lang: string | undefined }
  /** Glyphs only the renderer can draw, for the raster hook. */
  | { raster: true; lang: string | undefined }
);

/** Says, once a document, that text in `g`'s face is drawn as an image; `threw` is what its outline lookup threw. */
function sayRastered(ctx: PageCtx, g: PlacedGlyph, threw?: string): void {
  const { family, weight, style } = g.resolved.resolved;
  const why = threw === undefined ? 'no outlines' : `no outlines (its font source threw "${threw}")`;
  const detail = `${family} ${weight} ${style} has no font file to embed and ${why}; its text is drawn as an image`;
  if (!ctx.skipped.some((k) => k.detail === detail)) ctx.skipped.push({ kind: 'font', detail });
}

/** The cells of `line` before the last of an emoji's, which draws them all as one color glyph. */
function colorLeads({ cells, glyphs }: LaidOutLineBox): ReadonlySet<number> {
  const out = new Set<number>();
  for (const g of glyphs) {
    if (!g.glyph?.color) continue;
    for (let i = g.cell - 1; i >= 0 && !cells[i]!.clusterEnd; i--) out.add(i);
  }
  return out;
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
 * placed as an image: the hook is handed the whole command, laid out as ever, with only those
 * glyphs inked. A color glyph goes to the hook too, since a PDF face draws it in one color.
 * Without the hook, and for what nothing can draw, a glyph is reported and left out, and the
 * glyphs after it keep their laid-out positions; a later raster that draws onto the page replays
 * the command without them, as the stream holds it.
 */
export async function writeText(ctx: PageCtx, cmd: TextDrawCommand, state: DrawState): Promise<void> {
  const { laid, dx, dy } = laidOutText(cmd, 'keep');

  const items: TextItem[] = [];
  /** The last item, while it is a text object glyphs can still join. */
  let open: { seg: TextSegment; cells: number[] } | undefined;
  let lost = false;
  let before = 0;
  for (const [line, box] of laid.lines.entries()) {
    const first = before;
    before += box.cells.length;
    const leads = ctx.opts.rasterize ? colorLeads(box) : undefined;
    for (const g of box.glyphs) {
      const cell = first + g.cell;
      const run = cmd.runs[g.run];
      // A glyph at size 0 has no ink, and a text object at that size divides by it.
      if (!inksCell(cmd.inkCells, cell) || !fillHasInk(run.fill) && !strokeHasInk(run.stroke) || g.fontSize === 0) continue;
      const space = isSpace(g.cp);
      if (isSilentBlank(g.cp) || leads?.has(g.cell)) continue;
      const leaveOut = () => {
        skipGlyph(ctx, g, 'has no glyph to draw');
        lost = true;
      };
      const raster = (threw?: string) => {
        sayRastered(ctx, g, threw);
        const last = items.at(-1);
        if (last && 'raster' in last && last.lang?.toLowerCase() === run.lang?.toLowerCase()) last.cells.push(cell);
        else items.push({ raster: true, lang: run.lang, cells: [cell] });
        open = undefined;
      };
      // A slot the layout left empty has no width, so drawing into it would land on its neighbor. One that
      // draws no ink, as a color emoji's leading code points do, is left out though its face has the glyph.
      const empty = !g.shaped && (!box.cells[g.cell]!.drawsInk || (g.resolved.source !== 'outline' && g.glyph === null));
      if (!space && empty) {
        leaveOut();
        continue;
      }
      if (!space && g.glyph?.color) {
        if (ctx.opts.rasterize) raster();
        else leaveOut();
        continue;
      }
      // A code point inside a cluster another one draws: the opening one carries its text.
      if (g.shaped?.glyphs.length === 0) continue;
      const { family, weight, style: fontStyle } = g.resolved.resolved;
      const font = await ctx.fonts.face(family, weight, fontStyle);
      const drawn = font && segmentGlyph(font, g);
      if (font && drawn) {
        if (!open || !joins(open.seg, g, line)) {
          open = { seg: { font, line, glyphs: [] }, cells: [] };
          items.push(open);
        }
        open.seg.glyphs.push(drawn);
        open.cells.push(cell);
        continue;
      }
      if (space) continue;
      const outline = sourceOutline(ctx, g);
      // The glyphs after it paint over it, so they cannot join the text drawn before it.
      if (typeof outline === 'string') {
        items.push({ command: outlineCommand(outline, g, cmd, dx, dy, state), lang: run.lang, cells: [cell] });
        open = undefined;
      } else if (ctx.opts.rasterize) raster(outline.threw);
      else {
        skipNoOutline(ctx, g, outline, 'has no glyph to draw');
        lost = true;
      }
    }
  }

  const left = await writeTextItems(ctx, items, cmd, dx, dy, state);

  const { decorations } = cachedPaintRuns(laid, cmd.runs, { inkCells: cmd.inkCells });
  const rules: PathDrawCommand[] = decorations.map((d) => ({
    kind: 'path',
    path: { kind: 'rect', x: d.x0 + dx, y: d.y0 + dy, width: d.x1 - d.x0, height: d.y1 - d.y0 },
    fill: d.fill as CommandFill,
  }));
  const rulesLeft = await writeParts(ctx, rules, state);
  if (!lost && !left && !rulesLeft) return;
  const cells = left ? left.cells : items.flatMap((item) => item.cells);
  const glyphs = cells.length > 0 ? [{ ...withoutRules(cmd), inkCells: inkCellsOf(cells) }] : [];
  drop(ctx, asOne([...glyphs, ...(left?.parts ?? []), ...(rulesLeft ?? rules)]));
}

/**
 * Writes the glyphs. Answers what the stream holds of them, or `null` for all: the `cells` it holds whole, and the
 * `parts` it holds of others.
 */
async function writeTextItems(
  ctx: PageCtx,
  items: readonly TextItem[],
  cmd: TextDrawCommand,
  dx: number,
  dy: number,
  state: DrawState,
): Promise<{ cells: number[]; parts: DrawCommand[] } | null> {
  const cells: number[] = [];
  const parts: DrawCommand[] = [];
  let whole = true;
  let open: string | undefined;
  for (const item of items) {
    const lang = 'seg' in item ? cmd.runs[item.seg.glyphs[0].g.run].lang : item.lang;
    const key = lang?.toLowerCase();
    const mark = key !== ctx.opts.lang?.toLowerCase() ? lang : undefined;
    const before = ctx.out.mark();
    if (mark?.toLowerCase() !== open?.toLowerCase()) {
      if (open) ctx.out.op('EMC');
      if (mark) ctx.out.op('BDC', '/Span', writeDict({ Lang: pdfText(mark) }));
    }
    const ink = ctx.out.mark();
    let held: boolean;
    if ('seg' in item) {
      await writeSegment(ctx, item.seg, cmd, dx, dy, state);
      held = leftOfParts(ctx, []) === null;
    } else if ('command' in item) {
      const left = await writeParts(ctx, [item.command], state);
      held = left === null;
      if (left) parts.push(...left);
    } else {
      held = await rasterCommand(ctx, { ...withoutRules(cmd), inkCells: inkCellsOf(item.cells) }, state, 'text');
    }
    if (held) cells.push(...item.cells);
    else whole = false;
    if (ctx.out.mark() === ink) ctx.out.rollback(before);
    else {
      open = mark;
      if (!ctx.langs.has(key)) ctx.langs.set(key, lang);
    }
  }
  if (open) ctx.out.op('EMC');
  return whole ? null : { cells, parts };
}
