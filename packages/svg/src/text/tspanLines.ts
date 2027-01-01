/**
 * SVG has no line break: lines of text are written as one `<tspan>` per line,
 * each sent back to the anchor point by its own `x` and down by a `dy` or a
 * new `y`. This writes the `\n` the runs model stores in that shape, and
 * reads it back.
 */
import type { StyledRun } from '@weasel-js/text';
import { readFirstLength } from '../properties/lengths';
import { trimNumber } from '../geometry/transform';
import { deepEqual, escapeText } from '@weasel-js/registry';
import { appendAll } from './appendAll';
import { breaksAttrs, splitAtBreaks } from './hardBreaks';
import { runFromOf } from '../textRead/runOpacityFrom';

/**
 * How many lines a line-opening `<tspan>` steps down. A browser skips the
 * `dy` of a tspan holding no glyphs, so a blank line cannot be a tspan of its
 * own: it is folded into the next line's `dy`, and this says how many lines
 * that `dy` covers.
 */
export const LINES_ATTR = 'data-weasel-lines';

/** The `<text>` attribute stating its line height, which its lines' pitch
 *  cannot where there is one line or a layout placed them. */
export const LINE_HEIGHT_ATTR = 'data-weasel-line-height';

/** The `<text>` attribute keeping an alignment SVG's `text-anchor` cannot: `justify`, or under an auto direction a
 *  relative `start` or `end`. */
export const ALIGN_ATTR = 'data-weasel-align';

/** The `<text>` attribute saying its written `direction` was resolved from an auto direction, which reads back. */
export const DIRECTION_ATTR = 'data-weasel-direction';

/** Whether weasel wrote `text`: it states the box, which no other writer does. */
export const writtenByWeasel = (text: Element): boolean => text.hasAttribute('data-weasel-width');

/** The most lines one tspan may state it steps down, each of which the reader holds. */
export const MAX_STATED_LINES = 10_000;

/** Whether `tspan` says how many lines it steps down. */
export const statesLines = (tspan: Element): boolean => tspan.hasAttribute(LINES_ATTR);

/** Where a line opens other than at the text's `x`, and the attributes that anchor it there. */
export interface LineStart { x: number; attrs: readonly string[] }

/** A run's text, and its `<tspan>`'s attributes or `null` for bare text; `tspan` holds those bare text takes where a line it opens needs one. */
export interface LinePiece { text: string; attrs: readonly string[] | null; tspan?: readonly string[] }

/**
 * The body of a `<text>`: each piece as a `<tspan>`, split wherever its text
 * breaks, with the first glyphs on each new line sent back to `x` and down by
 * `pitch` per line stepped. Breaks that end the text go on an empty tspan,
 * which only weasel's reader acts on. `lead` is the `<text>`'s own `dy`, which
 * a tspan's `dy` replaces, so a tspan opening the first glyphs adds it to its own.
 * `starts`, by line, places a line that opens other than at `x`.
 */
export function linesXml(
  pieces: readonly LinePiece[], x: number, pitch: number, lead = 0, starts: readonly (LineStart | null)[] = [],
): string {
  let out = '';
  let pending = 0;
  let wrote = false;
  /** Which line of the text the pen is on. */
  let line = 0;
  /** The break characters of the lines `pending` counts, in order. */
  let seps: string[] = [];
  const tspan = (attrs: readonly string[], text: string): string =>
    `<tspan${attrs.map((a) => ` ${a}`).join('')}>${escapeText(text)}</tspan>`;
  const lineAttrs = (): string[] => {
    if (pending === 0) return [];
    const dy = trimNumber(pending * pitch + (wrote ? 0 : lead));
    // A count past what the reader holds goes on empty tspans first, each stating its share. A browser skips
    // their `dy`, so the whole distance goes on the tspan after them.
    const [last, ...before] = stepsOf(pending).reverse();
    for (const n of before.reverse()) {
      out += tspan([`x="${trimNumber(x)}"`, 'dy="0"', `${LINES_ATTR}="${n}"`, ...breaksAttrs(seps.slice(0, n))], '');
      seps = seps.slice(n);
    }
    pending = last;
    const start = starts[line];
    const attrs = [`x="${trimNumber(start?.x ?? x)}"`, `dy="${dy}"`, ...(start?.attrs ?? [])];
    // Before any text, or with a pitch too small to write, a line-opening
    // tspan reads as no break at all, so the count is stated there even when it is one.
    if (pending > 1 || !wrote || dy === '0') attrs.push(`${LINES_ATTR}="${pending}"`);
    attrs.push(...breaksAttrs(seps));
    pending = 0;
    seps = [];
    return attrs;
  };
  const split = splitAtBreaks(pieces.map((p) => p.text));
  for (const [k, piece] of pieces.entries()) {
    const { lines, breaks } = split[k]!;
    lines.forEach((text, i) => {
      if (i > 0) {
        pending++;
        line++;
        seps.push(breaks[i - 1]!);
      }
      if (text === '') return;
      const attrs = [...(piece.attrs ?? []), ...lineAttrs()];
      out += piece.attrs === null && attrs.length === 0 ? escapeText(text) : tspan([...(piece.tspan ?? []), ...attrs], text);
      wrote = true;
    });
  }
  if (pending === 0) return out;
  // A tspan with no glyphs opens a line only where it states its count.
  const attrs = lineAttrs();
  if (!attrs.some((a) => a.startsWith(`${LINES_ATTR}=`))) attrs.push(`${LINES_ATTR}="1"`);
  return out + tspan(attrs, '');
}

/** `lines` as the counts that step them, each at most `MAX_STATED_LINES`, the remainder last. */
export function stepsOf(lines: number): number[] {
  const out: number[] = [];
  let left = lines;
  for (; left > MAX_STATED_LINES; left -= MAX_STATED_LINES) out.push(MAX_STATED_LINES);
  out.push(left);
  return out;
}

/** Where a `<text>`'s own `x` list puts a glyph it places: where the glyph's line started, or anywhere else. */
export type ListedX = 'start' | 'elsewhere';

/** The line height a `<text>` has when nothing states one. */
export const DEFAULT_LINE_HEIGHT = 1.2;

/** Tracks the pen's `y` through a `<text>`: where the current line's baseline
 *  is, how far a glyph moved off it, and how far down each new line was
 *  placed. */
export class LineTracker {
  /** The current line's baseline, in user units. */
  private lineY: number;
  /** Where the pen is, in user units. */
  private at: number;
  /** Each step down between lines: how far, and over how many lines. */
  private readonly pitches: { span: number; lines: number }[] = [];
  /** The lines stated by glyphless tspans that moved nothing, which the next step's distance covers. */
  private held = 0;
  /** The first line's baseline, once a glyph has landed on it. */
  private first: number | undefined;
  /** Whether the text opens with blank lines it states, below the text's `y`. */
  private keepsTop = false;

  /** `fontSize` is the text's, which an `em` in its `y` is of. */
  constructor(text: Element, private readonly onWarn: (message: string) => void, fontSize?: number) {
    this.at = this.lineY = readFirstLength(text, 'y', 0, onWarn, fontSize);
  }

  /** The current line's baseline, in user units. */
  get baseline(): number { return this.lineY; }

  /** How far the pen sits above the current line's baseline, in user units. */
  get rise(): number { return this.lineY - this.at; }

  /** Move the pen to `y`, when given, and then down by `dy`. */
  move(y: number | undefined, dy: number): void { this.at = (y ?? this.at) + dy; }

  /** Say that a glyph sits at the pen. The first settles the first line where it sits, wherever the text's `y` was:
   *  a line is placed by its glyphs. */
  land(): void {
    if (this.first !== undefined) return;
    if (!this.keepsTop) this.lineY = this.at;
    this.first = this.lineY;
  }

  /** The baseline the box's first line sits on: the text's `y` where the text
   *  opens with blank lines it states, otherwise where the first glyph landed.
   *  `undefined` before any glyph has. */
  get firstBaseline(): number | undefined { return this.keepsTop ? undefined : this.first; }

  /** How many lines down `tspan`'s first glyph opens a new line: 0 for one a layout wrapped onto, which breaks
   *  nothing, and `null` when it stays on the current one. It opens one when the tspan has its own `x` and moves the
   *  pen off the line's baseline, or states how many lines it steps, which a pitch written as 0 does not show;
   *  without an `x` it only moves its glyphs off the line. `inherited` is the enclosing `<text>`'s `y` and `dy` for
   *  that glyph, used where the tspan has none of its own, and where its `x` list places it: see {@link stepsTo}.
   *  Call once per tspan, in order. `afterText` is whether any text precedes it: the first line's own placement is no
   *  break, and not a pitch. A tspan with no glyphs (`glyphs` false) positions no character, so it moves nothing and
   *  opens no line unless it states one, as weasel's writer does for breaks. */
  startsLine(tspan: Element, afterText: boolean, inherited: { y?: number; dy?: number; x?: ListedX; ownX?: boolean } = {}, glyphs = true): number | null {
    if (!glyphs && !statesLines(tspan)) return null;
    const from = this.lineY;
    const y = tspan.hasAttribute('y') ? readFirstLength(tspan, 'y', this.at, this.onWarn) : inherited.y;
    const dy = tspan.hasAttribute('dy') ? readFirstLength(tspan, 'dy', 0, this.onWarn) : inherited.dy ?? 0;
    const stated = Number(tspan.getAttribute(LINES_ATTR) ?? NaN);
    const ownX = inherited.ownX ?? Number.isFinite(readFirstLength(tspan, 'x', NaN, () => {}));
    if (!ownX && !(stated >= 0)) return this.stepsTo(y, dy, inherited.x === 'start', afterText);
    this.move(y, dy);
    if (!afterText && this.first === undefined && statesLines(tspan)) this.keepsTop = true;
    // Only a vertical move of its own steps down: an `x` alone keeps a pen raised by earlier glyphs where it is.
    const moved = (y !== undefined || dy !== 0) && this.at - from >= 1e-9;
    if (!(ownX || inherited.x !== undefined) || !(moved || stated > 0)) return null;
    this.lineY = this.at;
    const fits = !(stated > MAX_STATED_LINES);
    if (!fits) this.onWarn(`<tspan ${LINES_ATTR}="${tspan.getAttribute(LINES_ATTR)}"> states more than ${MAX_STATED_LINES} lines; read as one`);
    const lines = Number.isInteger(stated) && stated >= 0 && fits ? stated : 1;
    if (!afterText && !statesLines(tspan)) return null;
    if (afterText && lines > 0) this.sample(moved ? this.at - from : 0, lines, glyphs);
    return lines;
  }

  /** Move the pen to a glyph no tspan's own `x` places, as {@link move} does, and answer as {@link startsLine} does.
   *  It opens a line where it steps down to a new baseline and `atStart`, the `<text>`'s `x` list putting it back
   *  where the line started. Elsewhere it stays on its line, moved off it, since a line opens at the box edge. */
  stepsTo(y: number | undefined, dy: number, atStart: boolean, afterText: boolean): number | null {
    const from = this.lineY;
    this.move(y, dy);
    if (!atStart || !afterText || (y === undefined && dy === 0) || this.at - from < 1e-9) return null;
    this.lineY = this.at;
    this.sample(this.at - from, 1, true);
    return 1;
  }

  /** Count a step of `span` over `lines` toward the pitch, unless it goes up. */
  private sample(span: number, lines: number, glyphs: boolean): void {
    if (!glyphs && span === 0) {
      this.held += lines;
      return;
    }
    if (span >= 0) this.pitches.push({ span, lines: lines + this.held });
    this.held = 0;
  }

  /**
   * The line height the lines were pitched at, as a multiple of `fontSize`:
   * `stated` for a single line or for lines pitched as it says, otherwise
   * `undefined` at the default pitch. The model holds one line height, so
   * uneven pitches give their mean over every line stepped, which keeps the
   * block's height.
   */
  lineHeight(fontSize: number, stated?: number): number | undefined {
    const { pitches } = this;
    const span = pitches.reduce((sum, p) => sum + p.span, 0);
    // Lines all on one baseline are pitched too finely to write, which says nothing of the pitch.
    if (span === 0 || !(fontSize > 0)) return stated;
    const mean = span / pitches.reduce((sum, p) => sum + p.lines, 0);
    if (pitches.some((p) => Math.abs(p.span / p.lines - mean) > 1e-3 * fontSize)) {
      this.onWarn('<text> lines are pitched unevenly; they take the mean pitch as one line height');
    }
    if (stated !== undefined && Math.abs(mean - stated * fontSize) <= 1e-3 * fontSize) return stated;
    const lineHeight = Math.round((mean / fontSize) * 1e6) / 1e6;
    return Math.abs(lineHeight - DEFAULT_LINE_HEIGHT) < 1e-6 ? undefined : lineHeight;
  }
}

/** Whether two runs differ in nothing but their text. */
function sameStyle(a: StyledRun, b: StyledRun): boolean {
  const style = (run: StyledRun): string => JSON.stringify(
    Object.entries(run).filter(([k, v]) => k !== 'text' && v !== undefined).sort(([j], [k]) => (j < k ? -1 : 1)),
  );
  return style(a) === style(b) && deepEqual(runFromOf(a), runFromOf(b));
}

/**
 * The lines' runs as one list, each line after the first opening with `\n`.
 * A line left with no runs still counts: it is a blank line, and `leading` is
 * how many of those open the text. A line that opens in the style the last one
 * closed in continues that run, since a run broken across lines is written as
 * a tspan per line.
 */
export function joinLines(lines: StyledRun[][], leading = 0, seps: readonly string[] = []): StyledRun[] {
  const out: StyledRun[] = [];
  let breaks = leading;
  let used = 0;
  const breakText = (n: number): string => {
    let t = '';
    for (let k = 0; k < n; k++) t += seps[used++] ?? '\n';
    return t;
  };
  for (const line of lines) {
    if (line.length > 0) {
      const first = line[0]!;
      const head = breaks > 0 ? { ...first, text: breakText(breaks) + first.text } : first;
      const last = out[out.length - 1];
      if (breaks > 0 && last && sameStyle(last, head)) {
        out[out.length - 1] = { ...last, text: last.text + head.text };
      } else {
        out.push(head);
      }
      appendAll(out, line.slice(1));
      breaks = 0;
    }
    if (out.length > 0) breaks++;
  }
  return out;
}
