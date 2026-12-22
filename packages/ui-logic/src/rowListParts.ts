/**
 * The parts of a row list between its rows: the bar each cut draws and the head over each group, measured as
 * `CutBar.module.css` lays them out. A part is sized in two halves: its extent along the list's axis (`main`) and its
 * extent across it (`cross`), so one routine serves a column of rows and a line of them.
 */
import type { Rect } from '@weasel-js/geom';
import { endsHyphenated, hangs, wrapLines } from '@weasel-js/text/line-break';
import type { CutGroup } from './cuts';
import {
  collapseLabelWhitespace, envFontWeight, envNumber, envPx, type FontSpec, type MeasureEnv,
} from './measure';

/** A cut bar's grip, as `CutBar` draws its `DragGrip`: this tall along a column, half as wide. */
export const CUT_GRIP_SIZE = 10;
/** A busy cut bar's spinner's side. */
export const CUT_SPINNER_SIZE = 10;
/** A cut bar's least extent along the list: `.cut`'s `min-height`, and `min-width` standing upright. */
export const CUT_MIN_EXTENT = 9;

/** A cut bar's and a group head's sizes in px, read from the list's theme. */
export interface CutPartMetrics {
  /** Before the bar's grip, along its line: `.cut`'s `--wzl-space-1`. */
  readonly padStart: number;
  /** After the bar's last line: `--wzl-space-4`. */
  readonly padEnd: number;
  /** Between the bar's grip, line, label, and spinner: `--wzl-space-2`. */
  readonly gap: number;
  /** The line's thickness: `--wzl-cut-thickness`. */
  readonly thickness: number;
  /** The label's font: `--wzl-font-size-xs` set solid, in `--wzl-cut-weight` or the list's own. */
  readonly labelFont: FontSpec;
  /** A head's inset above its content: `.head`'s `--wzl-space-2`. */
  readonly headPadTop: number;
  /** A head's inset either side of its content: `--wzl-space-4`. */
  readonly headPadX: number;
  /** A head's text font: `--wzl-font-size-xs`. */
  readonly headFont: FontSpec;
  /** A line of a head's text: its font size times `--wzl-leading-snug`. */
  readonly headLineHeight: number;
}

/** The tokens a list's cut bars and group heads are sized by, beside the list's own `font`. */
export function cutPartMetrics(env: MeasureEnv, font: FontSpec): CutPartMetrics {
  const xs = envPx(env, '--wzl-font-size-xs');
  return {
    padStart: envPx(env, '--wzl-space-1'),
    padEnd: envPx(env, '--wzl-space-4'),
    gap: envPx(env, '--wzl-space-2'),
    thickness: envPx(env, '--wzl-cut-thickness', 1),
    labelFont: { ...font, size: xs, weight: envFontWeight(env, '--wzl-cut-weight', font.weight ?? 400) },
    headPadTop: envPx(env, '--wzl-space-2'),
    headPadX: envPx(env, '--wzl-space-4'),
    headFont: { ...font, size: xs },
    headLineHeight: xs * envNumber(env, '--wzl-leading-snug', 1.2),
  };
}

/** What a cut bar shows, as measuring reads it. */
export interface CutBarFace {
  /** The bar draws a grip: its cuts can be edited. */
  readonly grip: boolean;
  readonly label?: string | undefined;
  readonly busy: boolean;
}

/** Where a cut's bar and its parts sit, relative to the list's top left. */
export interface CutBarBox {
  /** The cut's name, as `cuts` gives it. */
  readonly cut: string;
  /** Its slot in `cuts`. */
  readonly slot: number;
  /** The gap it sits in: the index of the row below it. */
  readonly gap: number;
  readonly rect: Rect;
  readonly grip?: Rect;
  /** The line: one piece, or two either side of the label and spinner. */
  readonly lines: readonly Rect[];
  readonly label?: Rect;
  readonly labelText?: string;
  readonly spinner?: Rect;
}

/** A group's head as measuring reads it: text, which wraps as `.head` wraps it, or the size of content measuring cannot
 *  read, such as a React node. */
export type RowListHeadFace = string | { readonly width: number; readonly height: number };

/** Where a group's head sits, relative to the list's top left. */
export interface GroupHeadBox {
  readonly group: CutGroup;
  readonly rect: Rect;
  /** Inside the head's padding. */
  readonly content: Rect;
  /** A text head's lines, as they wrap in `content`. */
  readonly lines?: readonly string[];
}

/** Wrap at Unicode line-break opportunities, leaving oversized words intact. */
export function wrapWords(message: string, font: FontSpec, width: number, env: MeasureEnv): string[] {
  const chars = [...message];
  const cps = chars.map((char) => char.codePointAt(0)!);
  const textOf = (start: number, end: number) => chars.slice(start, end).join('').replaceAll('\u00ad', '');
  const widthOf = (start: number, end: number) => env.text(textOf(start, end), font).width;
  const hyphenOf = (start: number, at: number) => env.text(textOf(start, at) + '-', font).width - widthOf(start, at);
  return wrapLines(cps, width, widthOf, hyphenOf).map(({ start, end, wrapped }) => {
    let inkEnd = end;
    while (inkEnd > start && hangs(cps[inkEnd - 1]!)) inkEnd--;
    return textOf(start, inkEnd) + (endsHyphenated(cps, end, wrapped) ? '-' : '');
  });
}

type Axis = 'x' | 'y';

/** The pieces of a bar along its own run, in order: their extent along it and across it. */
function barPieces(face: CutBarFace, m: CutPartMetrics, axis: Axis, env: MeasureEnv) {
  const label = face.label ? collapseLabelWhitespace(face.label) : '';
  const text = label ? env.text(label, axis === 'x' ? { ...m.labelFont, vertical: true } : m.labelFont).width : 0;
  const xs = m.labelFont.size;
  // A column's grip is turned a quarter by a transform, which leaves its layout box upright: 10 tall, 5 wide.
  const grip = axis === 'y' ? { along: CUT_GRIP_SIZE / 2, across: CUT_GRIP_SIZE } : { along: CUT_GRIP_SIZE, across: CUT_GRIP_SIZE / 2 };
  const pieces: { kind: 'grip' | 'line' | 'label' | 'spinner'; along: number; across: number }[] = [];
  if (face.grip) pieces.push({ kind: 'grip', ...grip });
  pieces.push({ kind: 'line', along: 0, across: m.thickness });
  // The label is set solid; standing upright, it runs down the bar.
  if (face.label) pieces.push({ kind: 'label', along: text, across: xs });
  if (face.busy) pieces.push({ kind: 'spinner', along: CUT_SPINNER_SIZE, across: CUT_SPINNER_SIZE });
  if (face.label || face.busy) pieces.push({ kind: 'line', along: 0, across: m.thickness });
  return { pieces, label };
}

/** A cut bar's least extent along its own run, which is across the list, and its thickness, which is along it. */
export function cutBarSize(face: CutBarFace, m: CutPartMetrics, axis: Axis, env: MeasureEnv): { run: number; thickness: number } {
  const { pieces } = barPieces(face, m, axis, env);
  const run = m.padStart + m.padEnd + pieces.reduce((s, p) => s + p.along, 0) + (pieces.length - 1) * m.gap;
  return { run, thickness: Math.max(CUT_MIN_EXTENT, ...pieces.map((p) => p.across)) };
}

/** A cut bar's parts in `rect`: the lines share what the fixed parts leave, every part centered across the bar. */
export function placeCutBar(
  face: CutBarFace, m: CutPartMetrics, axis: Axis, env: MeasureEnv, rect: Rect,
): Omit<CutBarBox, 'cut' | 'slot' | 'gap' | 'rect'> {
  const { pieces, label } = barPieces(face, m, axis, env);
  const runLength = axis === 'y' ? rect.width : rect.height;
  const across = axis === 'y' ? rect.height : rect.width;
  const fixed = pieces.reduce((s, p) => s + p.along, 0) + (pieces.length - 1) * m.gap;
  const lineCount = pieces.filter((p) => p.kind === 'line').length;
  const line = Math.max(0, (runLength - m.padStart - m.padEnd - fixed) / lineCount);
  let at = m.padStart;
  const out: { grip?: Rect; lines: Rect[]; label?: Rect; spinner?: Rect } = { lines: [] };
  for (const p of pieces) {
    const along = p.kind === 'line' ? line : p.along;
    const off = (across - p.across) / 2;
    const r = axis === 'y'
      ? { x: rect.x + at, y: rect.y + off, width: along, height: p.across }
      : { x: rect.x + off, y: rect.y + at, width: p.across, height: along };
    if (p.kind === 'line') out.lines.push(r);
    else out[p.kind] = r;
    at += along + m.gap;
  }
  return { ...out, ...(label ? { labelText: label } : {}) };
}

/** A head's content: its text's lines when it is text, wrapped at `wrapAt` (Infinity for none), and its size. */
export function headContent(
  face: RowListHeadFace, m: CutPartMetrics, env: MeasureEnv, wrapAt: number,
): { width: number; height: number; lines?: string[] } {
  return listContent(face, m.headFont, m.headLineHeight, env, wrapAt);
}

export function listContent(
  face: RowListHeadFace, font: FontSpec, lineHeight: number, env: MeasureEnv, wrapAt: number,
): { width: number; height: number; lines?: string[] } {
  if (typeof face !== 'string') return { width: face.width, height: face.height };
  const text = collapseLabelWhitespace(face);
  if (!text) return { width: 0, height: 0, lines: [] };
  const lines = wrapAt === Infinity ? [text] : wrapWords(text, font, wrapAt, env);
  const width = Math.max(0, ...lines.map((l) => env.text(l, font).width));
  return { width, height: lines.length * lineHeight, lines };
}
