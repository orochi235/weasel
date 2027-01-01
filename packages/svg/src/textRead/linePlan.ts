/**
 * Where the lines of a `<text>` open, and how far each glyph sits off its own: settled once, glyph by glyph, before
 * any run is measured or placed, so that measuring an `x` list and building the lines cannot disagree. A glyph is
 * placed by its own `<tspan>`'s lists where they reach it and otherwise by the text's, counted through every child.
 */
import type { StyledRun } from '@weasel-js/text';
import { readList } from './glyphShifts';
import { LAID_ATTR } from '../text/laidLines';
import { glyphCount } from './textWhitespace';
import { tailOf } from './nestedTspans';
import { type LineTracker, type ListedX, writtenByWeasel } from '../text/tspanLines';

/** One of a `<text>`'s runs, and the `<tspan>` it came from, or `null` for bare text. */
export interface Piece { readonly tspan: Element | null; readonly run: StyledRun }

/** A piece, cut so that no line opens inside it. */
export interface PlannedPiece extends Piece {
  /** How many line breaks come before it. */
  readonly lines: number;
  /** Whether it is the first text on a line after the first, one a layout wrapped onto included. */
  readonly opens: boolean;
  /** How far above its line each of its glyphs sits, in user units. */
  readonly rises: readonly number[];
}

interface Lists {
  readonly x: readonly number[];
  readonly dx: readonly number[];
  readonly y: readonly (number | undefined)[];
  readonly dy: readonly number[];
}

const NO_LISTS: Lists = { x: [], dx: [], y: [], dy: [] };
const quiet = (): void => {};

/** `el`'s position lists. What is wrong with an `x` or `dx` is said where they are read as spacing. */
const listsOf = (el: Element, onWarn: (m: string) => void, fontSize?: number): Lists => ({
  x: readList(el, 'x', quiet, fontSize), dx: readList(el, 'dx', quiet, fontSize),
  y: readList(el, 'y', onWarn, fontSize), dy: readList(el, 'dy', onWarn, fontSize),
});

/** The `<text>`'s own lists. Its first `y` places the text. Its first `dy` moves the first glyph, except in text weasel
 *  wrote, which puts the half leading there. */
function textLists(text: Element, onWarn: (m: string) => void, fontSize: number): Lists {
  const { y, dy, ...along } = listsOf(text, onWarn, fontSize);
  return { ...along, y: [undefined, ...y.slice(1)], dy: [writtenByWeasel(text) ? 0 : dy[0] ?? 0, ...dy.slice(1)] };
}

/** `pieces`, the runs of `text` in order, cut where a line opens inside one. `tracker` is left at the text's end;
 *  `fontSize` is what an `em` in the text's own lists is of. */
export function planLines(
  text: Element, pieces: readonly Piece[], tracker: LineTracker, onWarn: (m: string) => void, fontSize: number,
): PlannedPiece[] {
  const lists = textLists(text, onWarn, fontSize);
  const out: PlannedPiece[] = [];
  let at = 0;
  let afterText = false;
  /** Whether a line has opened that holds no text yet. */
  let opened = false;
  /** Where the current line's first glyph is drawn. */
  let start = lists.x[0] ?? 0;
  let boxStart = start;
  const laid = text.hasAttribute(LAID_ATTR);
  for (const { tspan, run } of pieces) {
    const glyphs = Array.from(run.text);
    if (glyphs.length === 0) {
      const lines = tspan && tracker.startsLine(tspan, afterText, at < lists.x.length ? { x: 'elsewhere' } : {}, false);
      if (lines !== null && afterText) opened = true;
      out.push({ tspan, run, lines: lines ?? 0, opens: false, rises: [] });
      continue;
    }
    const own = tspan ? listsOf(tspan, onWarn) : NO_LISTS;
    const drawnAt = (i: number): number | undefined => {
      const x = own.x[i] ?? lists.x[at + i];
      return x === undefined ? undefined : x + (own.dx[i] ?? lists.dx[at + i] ?? 0);
    };
    const listed = (i: number): ListedX | undefined => {
      const drawn = drawnAt(i);
      if (drawn === undefined) return undefined;
      return Math.abs(drawn - start) < 1e-6 ? 'start' : 'elsewhere';
    };
    const step = (i: number): number | null => (i === 0 && tspan
      ? tracker.startsLine(tspan, afterText, { y: lists.y[at], dy: lists.dy[at], x: listed(0), ownX: own.x.length > 0 })
      : tracker.stepsTo(
        i < own.y.length ? own.y[i] : lists.y[at + i], own.dy[i] ?? lists.dy[at + i] ?? 0, listed(i) === 'start', afterText,
      ));
    let from = 0;
    let lines = 0;
    let rises: number[] = [];
    const cut = (to: number): void => {
      const whole = from === 0 && to === glyphs.length;
      const part = whole ? run : { ...run, text: glyphs.slice(from, to).join('') };
      out.push({ tspan: tspan && from > 0 ? tailOf(tspan, from, part.text) : tspan, run: part, lines, opens: opened, rises });
    };
    for (let i = 0; i < glyphs.length; i++) {
      const down = step(i);
      if (down !== null) {
        if (i > 0) {
          cut(i);
          [from, rises, opened] = [i, [], false];
        }
        lines = down;
        if (afterText) opened = true;
      }
      const drawn = drawnAt(i);
      const absolute = own.x[i] ?? lists.x[at + i];
      if (opened && i === from && !laid && absolute !== undefined && Math.abs(absolute - boxStart) >= 1e-6) {
        onWarn(`<${tspan ? 'tspan' : 'text'}> opens a line at x=${absolute}; the line starts at the box edge instead`);
      }
      if (!afterText) boxStart = drawn ?? boxStart;
      if (down !== null || !afterText) start = drawn ?? start;
      tracker.land();
      rises.push(tracker.rise);
      afterText = true;
    }
    cut(glyphs.length);
    opened = false;
    at += glyphCount(run.text);
  }
  return out;
}
