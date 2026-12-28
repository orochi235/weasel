/**
 * A `<tspan dx>` list read as letter spacing. `dx` moves a glyph, and every
 * glyph after it, along the line; the same distance as extra advance on the
 * glyph before it draws the same text, and takes no font to work out. An `x`
 * list placing each glyph reads the same way once a loaded face says how far
 * each glyph would have gone on its own.
 *
 * `dx` moves toward +x whichever way the text reads, so in right-to-left text,
 * where the glyphs after one sit to its left, it narrows the gap before the
 * glyph instead of widening it.
 */
import { resolveScreenLength } from '@weasel-js/core';
import { holdsRtl, layoutRuns, resolveRuns, resolveTextStyle, type StyledRun, type TextStyle } from '@weasel-js/text';
import { resolveLength } from '../properties/lengths';
import { hasFoldedSpace, preservesSpace } from './textWhitespace';
import { leftOutOfText } from '../read/hiddenElement';
import { tagOf } from '../read/svgTag';
import { nested } from '../read/nestingLimit';
import { LAID_ATTR } from '../text/laidLines';
import { ALIGN_ATTR, JUSTIFY_ATTR } from '../text/tspanLines';
import { advancesOf, anchorChunks, anchorShare, anchorsAtStart, extentOf, lastListed, lineCompensation } from './textChunks';

/** Whether `text`, `el`'s own by default, has white space SVG's default
 *  handling would drop or fold, which moves every glyph after it to another
 *  place in a list. `xml:space="preserve"` keeps every character a glyph. */
export const collapses = (el: Element, text?: string): boolean =>
  text !== undefined ? hasFoldedSpace(text) && !preservesSpace(el) : collapsesWithin(el);

/** Whether any text in `el` has white space SVG collapses, each read in the `xml:space` of the element it sits in. */
function collapsesWithin(el: Element): boolean {
  return nested(undefined, () => Array.from(el.childNodes).some((child) =>
    child.nodeType === 1
      ? !leftOutOfText(child as Element) && collapsesWithin(child as Element)
      : (child.nodeType === 3 || child.nodeType === 4) && hasFoldedSpace(child.textContent ?? '') && !preservesSpace(el))) ?? false;
}

/** A glyph positioning list: `x`, `dx`, `y` or `dy`, an `em` in it of `fontSize` where given, else of `el`'s ancestors'. */
export function readList(el: Element, name: 'x' | 'dx' | 'y' | 'dy', onWarn: (m: string) => void, fontSize?: number): number[] {
  const raw = el.getAttribute(name)?.trim();
  if (!raw) return [];
  const axis = name.endsWith('x') ? 'x' : 'y';
  return raw.split(/[\s,]+/).map((v) => resolveLength(v, el, name, axis, 0, onWarn, fontSize));
}

/** The lists one run is placed by, and where they were written. */
interface Lists {
  /** The element the run is read from, whose `xml:space` applies. */
  el: Element;
  tag: string;
  dx: readonly number[];
  x: readonly number[];
  /** The `dx` and `x` attributes as written, for messages. */
  raw: { dx: string | null; x: string | null };
}

type Line = ReturnType<typeof layoutRuns>['lines'][number];
type Cells = Line['cells'];

/** Each glyph's pen, by cell: its left edge, or in right-to-left text the
 *  right edge of the glyph itself. A cell's advance would carry the kerning
 *  before the glyph to its left past that edge. */
function pensOf(line: Line, rtl: boolean): number[] {
  const pens = line.cells.map((c) => c.x);
  if (rtl) for (const g of line.glyphs) pens[g.cell] = g.x + g.advance;
  return pens;
}

/** `run`'s cells on a line of its own, or `null` where the layout does not
 *  give one per glyph. */
function cellsOf(run: StyledRun, style: TextStyle, rtl: boolean): { cells: Cells; line: Line; width: number } | null {
  const resolved = resolveTextStyle(style);
  const { lines } = layoutRuns(resolveRuns([run], resolved), {
    maxWidth: Infinity, lineHeight: resolved.lineHeight, align: rtl ? 'right' : 'left',
    direction: rtl ? 'rtl' : 'ltr', tabSize: resolved.tabSize,
  });
  const line = lines[0];
  if (lines.length !== 1 || !line || line.cells.length !== Array.from(run.text).length) return null;
  return { cells: line.cells, line, width: line.x1 - line.x0 };
}

/** Whether a bidi engine lays every glyph of `run` the paragraph's way, measured or not. */
function readsAllOneWay(run: StyledRun, style: TextStyle, rtl: boolean): boolean {
  const laid = cellsOf(run, style, rtl);
  return !!laid && allRead(laid.cells, rtl);
}

/** Whether every cell reads the paragraph's way: a shift that moves the
 *  glyphs after one moves only those on one side of it. */
const allRead = (cells: Cells, rtl: boolean): boolean => cells.every((c) => c.level % 2 === (rtl ? 1 : 0));

/** Where each glyph's pen sits on a line of its own, from the first glyph's:
 *  its left edge, or in right-to-left text its right; and how far each glyph
 *  carries the pen. `null` where no loaded face measures them all or a glyph
 *  reads against the paragraph. */
function measuredPens(run: StyledRun, style: TextStyle, rtl: boolean): { pens: number[]; adv: number[] } | null {
  const laid = cellsOf(run, style, rtl);
  if (!laid || !(laid.width > 0) || !allRead(laid.cells, rtl)) return null;
  const pens = pensOf(laid.line, rtl);
  return { pens: pens.map((p) => p - pens[0]!), adv: advancesOf(laid.line, pens, rtl) };
}

/**
 * The `dx` list with the `x` list folded in: how far toward +x glyph `i` moves
 * from where the one before it leaves it, `dx[0]` moving the first. `null`
 * when it moves nothing. An `x` list placing more than its first glyph is
 * read only where a loaded face measures `run`'s glyphs; otherwise it is
 * reported.
 */
function foldPositions(
  lists: Lists, run: StyledRun, style: TextStyle, rtl: boolean, onWarn: (m: string) => void,
): number[] | null {
  const { dx, x } = lists;
  const measured = x.length > 1 ? measuredPens(run, style, rtl) : null;
  if (x.length > 1 && !measured) {
    onWarn(`<${lists.tag} x="${lists.raw.x?.trim()}"> positions each glyph; only the first value is read`);
  }
  if (!measured) return dx.some((v) => v !== 0) ? [...dx] : null;
  const { pens, adv } = measured;
  const placed = Math.min(x.length, pens.length);
  // Where each pen lands: placed by its `x`, or carried on from the one before.
  const pen: number[] = [];
  for (let i = 0; i < pens.length; i++) {
    const own = dx[i] ?? 0;
    pen.push(i < placed ? x[i]! + own : pen[i - 1]! + pens[i]! - pens[i - 1]! + own);
  }
  const share = anchorShare(style, rtl);
  const at = anchorChunks(pen, (i) => i < placed, adv, share, rtl);
  const lead = (dx[0] ?? 0) + (at[0]! - pen[0]!) + lineCompensation(extentOf(at, adv, 0, at.length - 1, rtl), share, rtl);
  const out = Array.from({ length: Math.max(dx.length, pens.length) }, (_, i) => {
    if (i >= pens.length || (i > 0 && i >= placed)) return dx[i] ?? 0;
    return i === 0 ? lead : at[i]! - at[i - 1]! - (pens[i]! - pens[i - 1]!);
  });
  return out.some((v) => v !== 0) ? out : null;
}

const spacingOf = (run: StyledRun, inherited: TextStyle['letterSpacing']): number =>
  resolveScreenLength(run.letterSpacing ?? inherited ?? 0, 1);

/** `run` as one run per stretch of glyphs spaced alike, glyph `i` taking
 *  `extra[i]` on top of the spacing it had. */
function spread(run: StyledRun, extra: readonly number[], style: TextStyle): StyledRun[] {
  const base = spacingOf(run, style.letterSpacing);
  const out: StyledRun[] = [];
  let last: number | undefined;
  Array.from(run.text).forEach((glyph, i) => {
    const more = extra[i] ?? 0;
    if (out.length > 0 && more === last) out[out.length - 1].text += glyph;
    else out.push(more === 0 ? { ...run, text: glyph } : { ...run, text: glyph, letterSpacing: base + more });
    last = more;
  });
  return out;
}

/** Add `run` to the last of `lines`, spaced as `lists` say. See `placeTspanRun`. */
function placeRun(
  lists: Lists, run: StyledRun, lines: StyledRun[][], style: TextStyle, onWarn: (m: string) => void,
): number {
  const line = lines[lines.length - 1];
  // A list names this run's glyphs and no more: a value past its last glyph moves nothing.
  const glyphs = Array.from(run.text).length;
  if (lists.dx.length > glyphs || lists.x.length > glyphs) lists = { ...lists, dx: lists.dx.slice(0, glyphs), x: lists.x.slice(0, glyphs) };
  const namesIn = (l: Lists) => (['dx', 'x'] as const).filter((n) => (n === 'dx' ? l.dx.some((v) => v !== 0) : l.x.length > 1));
  const named = `<${lists.tag} ${namesIn(lists).map((n) => `${n}="${lists.raw[n]}"`).join(' ')}>`;
  // Collapsing white space moves the glyphs after the first, never the first, so a list keeps its first value.
  if (collapses(lists.el, run.text)) {
    if (lists.dx.slice(1).some((v) => v !== 0) || lists.x.length > 1) {
      onWarn(`${named} is read only to its first value: its text has white space SVG collapses, which moves the glyphs the list names`);
    }
    lists = { ...lists, dx: lists.dx.slice(0, 1), x: lists.x.slice(0, 1) };
  }
  const names = namesIn(lists);
  const rtl = style.direction === 'rtl';
  const shifts = names.length > 0 ? foldPositions(lists, run, style, rtl, onWarn) : null;
  if (!shifts) {
    line.push(run);
    return 0;
  }
  const dx = rtl ? shifts.map((v) => -v) : shifts;
  let before = line.length - 1;
  while (before >= 0 && line[before].text === '') before--;
  // A move of the first glyph with nothing before it moves the whole line, a distance toward +x either way.
  const opens = before < 0 && lines.length === 1;
  const lead = opens ? shifts[0] : 0;
  // Spacing moves the glyphs after one to one side only, which a glyph read against the paragraph's direction does
  // not keep. Text holding nothing that reads right to left reads left to right with or without a face to lay it.
  if ((rtl || holdsRtl(run.text)) && !readsAllOneWay(run, style, rtl)) {
    if (dx.slice(opens ? 1 : 0).some((v) => v !== 0)) {
      const way = rtl ? 'right to left' : 'left to right';
      onWarn(opens && dx[0] !== 0
        ? `${named} is read only to its first value, which moves the line: past it a list is read only where a bidi engine says every glyph reads ${way}`
        : `${named} is not read: it is read only where a bidi engine says every glyph reads ${way}`);
    }
    line.push(run);
    return lead;
  }
  if (dx[0] !== 0 && before >= 0) {
    const glyphs = Array.from(line[before].text);
    line.splice(before, 1, ...spread(line[before], [...glyphs.slice(1).map(() => 0), dx[0]], style));
  } else if (dx[0] !== 0 && !opens) {
    onWarn(`${named} opens a line; the line starts at the box edge, and the rest of the list is read`);
  }
  line.push(...spread(run, dx.slice(1), style));
  return lead;
}

/**
 * Add `tspan`'s run to the last of `lines`, spaced as its `dx` and `x` lists
 * say, in `style`, the text's own. `tspan` may be a `<text>` holding only
 * text, whose lists read the same way. `inherited` is the stretch of the
 * enclosing `<text>`'s `dx` list over this run's glyphs, which the tspan's own
 * values replace where it has them.
 * Glyph `i` takes `dx[i + 1]` as extra advance, and `dx[0]` goes on the glyph
 * before the tspan. With no glyph before it, `dx[0]` moves where the line
 * starts: returned for the first line, whose start is the text's own `x`, and
 * reported for a later one, which the model starts at the box edge.
 * `fontSize` is what an `em` in its lists is of, where not its ancestors' size.
 */
export function placeTspanRun(
  tspan: Element,
  run: StyledRun,
  lines: StyledRun[][],
  style: TextStyle,
  onWarn: (m: string) => void,
  inherited: Inherited = { dx: [], raw: null },
  fontSize?: number,
): number {
  // A list the text's `x` list was merged with is already in `inherited`.
  const own = inherited.merged ? [] : readList(tspan, 'dx', onWarn, fontSize);
  const borrows = own.length < inherited.dx.length;
  // Name the text in a message about a list that is all the text's.
  const theirs = borrows && own.length === 0;
  return placeRun({
    el: tspan,
    tag: theirs ? 'text' : tagOf(tspan),
    dx: borrows ? [...own, ...inherited.dx.slice(own.length)] : own,
    x: inherited.merged ? [] : readList(tspan, 'x', onWarn, fontSize),
    raw: { dx: theirs ? inherited.raw : tspan.getAttribute('dx'), x: tspan.getAttribute('x') },
  }, run, lines, style, onWarn);
}

/** A stretch of a `<text>`'s `dx` list, and the list as written. `merged`
 *  says the stretch already holds the tspan's own `x` and `dx` lists. */
export interface Inherited { dx: readonly number[]; raw: string | null; merged?: boolean }

/** One of a `<text>`'s runs, and the `<tspan>` it came from, or `null` for bare text. */
export interface Piece { tspan: Element | null; run: StyledRun }

/** Whether weasel wrote `text` with each word of its justified lines at an `x` of its own, which its layout works out again. */
const spreadByLayout = (text: Element): boolean =>
  text.hasAttribute(LAID_ATTR) && (text.getAttribute(ALIGN_ATTR) === 'justify' || text.getAttribute(JUSTIFY_ATTR) === 'true');

/** The last of `pieces` whose `<tspan>` places a glyph with an `x` of its own
 *  on the line a glyph before it is on, or -1 for none. `opens` says which
 *  pieces open a line. */
function lastPlacedOnLine(pieces: readonly Piece[], opens: readonly boolean[], onWarn: (m: string) => void): number {
  let last = -1;
  for (let k = 0, glyphs = 0; k < pieces.length; k++) {
    const { tspan, run } = pieces[k]!;
    if (tspan && glyphs > 0 && run.text !== '' && !opens[k] && readList(tspan, 'x', onWarn).length > 0) last = k;
    glyphs += Array.from(run.text).length;
  }
  return last;
}

/** `runs`, `glyphs` glyphs, laid out on a line of their own in `style`, or
 *  why they cannot be measured. */
function measureLine(runs: readonly StyledRun[], glyphs: number, style: TextStyle, rtl: boolean): Line | string {
  const resolved = resolveTextStyle(style);
  const { lines } = layoutRuns(resolveRuns(runs, resolved), {
    maxWidth: Infinity, lineHeight: resolved.lineHeight, align: rtl ? 'right' : 'left',
    direction: rtl ? 'rtl' : 'ltr', tabSize: resolved.tabSize,
  });
  const line = lines.length === 1 ? lines[0]! : null;
  if (!line || line.cells.length !== glyphs || !(line.x1 > line.x0)) return 'no loaded face measures its glyphs';
  if (!allRead(line.cells, rtl)) {
    return 'in right-to-left text it is read only where a bidi engine says every glyph reads right to left';
  }
  return line;
}

/**
 * A `<text>`'s `x` list folded into its `dx` list, as `foldPositions` folds a
 * run's, or the reason it cannot be. The glyphs it places are measured
 * together, through every run they fall in, in `style`, the text's own, one
 * line at a time, a new one wherever `opens` says a piece starts one. The
 * glyphs are read through piece `through` at least, past the end of `x`.
 * Each glyph takes its
 * `x` and `dx` from its own `<tspan>` where that has a value for it, and
 * otherwise from the text, as SVG does; `reached` is how many glyphs the
 * lists were merged over.
 */
function foldTextPositions(
  x: readonly number[], dx: readonly number[], pieces: readonly Piece[], opens: readonly boolean[], through: number,
  style: TextStyle, onWarn: (m: string) => void,
): { dx: number[]; reached: number } | string {
  const rtl = style.direction === 'rtl';
  const share = anchorShare(style, rtl);
  let end = 0;
  for (let at = 0; end < pieces.length && (at < x.length || end <= through); end++) at += Array.from(pieces[end]!.run.text).length;
  // An anchored chunk runs on to its line's end, so the line is measured whole.
  if (!anchorsAtStart(share, rtl)) while (end < pieces.length && !opens[end]) end++;
  const segments: { runs: StyledRun[]; start: number }[] = [];
  const xs: (number | undefined)[] = [];
  const dxs: number[] = [];
  for (let at = 0, k = 0; k < end; k++) {
    const { tspan, run } = pieces[k]!;
    const ownX = tspan ? readList(tspan, 'x', onWarn) : [];
    const ownDx = tspan ? readList(tspan, 'dx', onWarn) : [];
    if (segments.length === 0 || opens[k]) segments.push({ runs: [], start: xs.length });
    const n = Array.from(run.text).length;
    for (let i = 0; i < n; i++) {
      xs.push(i < ownX.length ? ownX[i] : x[at + i]);
      dxs.push(i < ownDx.length ? ownDx[i]! : dx[at + i] ?? 0);
    }
    segments[segments.length - 1]!.runs.push(run);
    at += n;
  }
  const glyphs = xs.length;
  const pens: number[] = [];
  const adv: number[] = [];
  for (const [s, { runs, start }] of segments.entries()) {
    const line = measureLine(runs, (segments[s + 1]?.start ?? glyphs) - start, style, rtl);
    if (typeof line === 'string') return line;
    const own = pensOf(line, rtl);
    pens.push(...own);
    adv.push(...advancesOf(line, own, rtl));
  }
  const starts = new Set(segments.map((s) => s.start));
  // Where each glyph's pen lands: placed by its `x`, or carried on from the one before.
  const pen: number[] = [];
  for (let i = 0; i < glyphs; i++) {
    const own = xs[i];
    pen.push(own !== undefined ? own + dxs[i]! : pen[i - 1]! + pens[i]! - pens[i - 1]! + dxs[i]!);
  }
  // Each absolute `x` starts a chunk its anchor places alone; a later line's first stays at the box edge.
  const at = anchorChunks(pen, (i) => xs[i] !== undefined || starts.has(i), adv, share, rtl, (i) => i > 0 && starts.has(i));
  const firstLine = (segments[1]?.start ?? glyphs) - 1;
  const lead = at[0]! - x[0]! + lineCompensation(extentOf(at, adv, 0, firstLine, rtl), share, rtl);
  // The first glyph moves the text from its own `x`, which places it. A later
  // line starts at the box edge, its own `x` unread, as a lone tspan `x` is.
  const out = Array.from({ length: Math.max(dx.length, glyphs) }, (_, i) => {
    if (i >= glyphs) return dx[i] ?? 0;
    if (i === 0) return lead;
    if (starts.has(i)) return dxs[i]!;
    return at[i]! - at[i - 1]! - (pens[i]! - pens[i - 1]!);
  });
  return { dx: out, reached: glyphs };
}

/**
 * A `<text>`'s `dx` list, handed out to the runs of its children in order:
 * each value moves one glyph, counting through the text and every `<tspan>`.
 * Its `x` list past the first value, which places the text, is folded in,
 * measured over `pieces`, the text's runs, in `style`.
 */
export class TextShifts {
  private readonly dx: number[];
  private readonly raw: string | null;
  private at = 0;
  /** How many glyphs the text's `x` list was merged over with their tspans' own lists. */
  private merged = 0;

  constructor(
    private readonly text: Element, private readonly onWarn: (m: string) => void,
    pieces: readonly Piece[] = [], style: TextStyle = {}, opens: readonly boolean[] = [],
  ) {
    this.raw = text.getAttribute('dx');
    // The text's own size, which a `<use>` may set where its ancestors do not.
    const fontSize = style.fontSize === undefined ? undefined : resolveScreenLength(style.fontSize, 1);
    const dx = readList(text, 'dx', onWarn, fontSize);
    const x = readList(text, 'x', onWarn, fontSize);
    const collapsible = collapses(text);
    if (collapsible && dx.slice(1).some((v) => v !== 0)) {
      onWarn(`<text dx="${this.raw}"> is read only to its first value: its text has white space SVG collapses, which moves the glyphs the list names`);
    }
    this.dx = collapsible ? dx.slice(0, 1) : dx;
    const placedThrough = spreadByLayout(text) ? -1 : lastPlacedOnLine(pieces, opens, onWarn);
    // An anchored chunk a tspan's own list starts runs on past the tspan, so its list is read with the text's.
    const rtl = style.direction === 'rtl';
    const through = anchorsAtStart(anchorShare(style, rtl), rtl) ? placedThrough : Math.max(placedThrough, lastListed(pieces));
    if (x.length < 2 && through < 0) return;
    const folded = collapsible
      ? 'its text has white space SVG collapses, which moves the glyphs the list names'
      : foldTextPositions(x.length > 0 ? x : [0], this.dx, pieces, opens, through, style, onWarn);
    if (typeof folded === 'string') {
      if (x.length >= 2) onWarn(`<text x="${text.getAttribute('x')?.trim()}"> positions each glyph; only the first value is read: ${folded}`);
      else if (placedThrough >= 0) {
        onWarn(`<tspan x="${pieces[placedThrough]!.tspan!.getAttribute('x')?.trim()}"> places a glyph on the line before it; it is not read: ${folded}`);
      }
      // Otherwise only a tspan's own list asked for the fold, and reading that list alone says what it cannot read.
    } else {
      this.dx = folded.dx;
      this.merged = folded.reached;
    }
  }

  /** The values over the next `run`'s glyphs, empty when they move none. */
  take(run: StyledRun): Inherited {
    const n = Array.from(run.text).length;
    const out = this.dx.slice(this.at, this.at + n);
    const merged = this.at < this.merged;
    this.at += n;
    return { dx: out.some((v) => v !== 0) ? out : [], raw: this.raw, ...(merged ? { merged } : {}) };
  }

  /** Add a bare text run of the `<text>` to `lines`, spaced by its stretch of the list. */
  place(run: StyledRun, lines: StyledRun[][], style: TextStyle): number {
    const { dx } = this.take(run);
    if (dx.length === 0) {
      lines[lines.length - 1].push(run);
      return 0;
    }
    return placeRun({ el: this.text, tag: 'text', dx, x: [], raw: { dx: this.raw, x: null } }, run, lines, style, this.onWarn);
  }
}
