/** Where `kit:text`'s greek rung sets its lines: estimated from character counts at each run's size, never laid out. */
import { DEFAULT_TEXT_STYLE, paragraphDirection, runFontSize, type StyledRun, type TextDirection } from '@weasel-js/text';
import type { Rect } from '@weasel-js/geom';
import type { TextNodeData } from './textPainter';

/** A character's width, as a fraction of its font size. */
export const CHAR_WIDTH = 0.5;

/** A line as the greek rung sets it, before any shrink: the width of its words, the spaces a paragraph opens with
 *  before them, the largest font size on it, and the size its height is set from, in world units, and the direction
 *  its paragraph reads in. */
export interface GreekLine { indent: number; width: number; em: number; strut: number; direction: TextDirection }

/** `d`'s lines, and the scale, at most 1, `fit: 'shrink'` sets them at. */
export interface GreekSet { lines: GreekLine[]; scale: number }

interface Cell { space: boolean; em: number; strut: number }

/** Halvings the shrink search makes: the scale lands within 2^-16 of the largest that fits. */
const SHRINK_STEPS = 16;

/** `d`'s runs: its own, or its text as one. */
export const greekRunsOf = (d: Partial<Pick<TextNodeData, 'text' | 'runs'>>): readonly StyledRun[] =>
  (d.runs && d.runs.length > 0 ? d.runs : [{ text: d.text ?? '' }]);

/** `d`'s own size, and the size each of `greekRunsOf`'s runs is set at; `Infinity` for one in screen pixels. */
export function greekSizesOf(d: Pick<TextNodeData, 'style' | 'runs'>): { base: number; runs: number[] } {
  const own = d.style?.fontSize ?? DEFAULT_TEXT_STYLE.fontSize;
  const base = typeof own === 'number' ? own : Infinity;
  const { fontFamily, fontWeight, fontStyle, script } = d.style ?? {};
  const inherited = {
    fontSize: base,
    fontFamily: fontFamily ?? DEFAULT_TEXT_STYLE.fontFamily,
    fontWeight: fontWeight ?? DEFAULT_TEXT_STYLE.fontWeight,
    fontStyle: fontStyle ?? DEFAULT_TEXT_STYLE.fontStyle,
    script,
  };
  return { base, runs: greekRunsOf(d).map((run) => (typeof run.fontSize === 'object' ? Infinity : runFontSize(run, inherited))) };
}

/** `d`'s source lines as cells, one per character, each at its run's font size. A run sized in
 *  screen pixels, which never reaches the greek rung, reads as the node's size. */
function paragraphsOf(d: Pick<TextNodeData, 'text' | 'style' | 'runs'>): { cells: Cell[]; strut: number; text: string }[] {
  const sizes = greekSizesOf(d);
  const base = sizes.base === Infinity ? DEFAULT_TEXT_STYLE.fontSize : sizes.base;
  const out = [{ cells: [] as Cell[], strut: base, text: '' }];
  greekRunsOf(d).forEach((run, i) => {
    const size = sizes.runs[i]!;
    const em = size === Infinity ? base : size;
    // A relatively sized run holds its line open at the node's size, as layout does.
    const strut = run.fontSize === undefined ? Math.max(em, base) : em;
    for (const ch of run.text) {
      const p = out[out.length - 1]!;
      if (ch === '\n') out.push({ cells: [], strut, text: '' });
      else { p.cells.push({ space: /\s/.test(ch), em, strut }); p.text += ch; }
    }
  });
  return out;
}

interface Word { lead: number; width: number; em: number; strut: number }

interface Paragraph { words: Word[]; strut: number; direction: TextDirection }

/** `cells` as words, each with the width of the spaces before it. */
function wordsOf(cells: readonly Cell[]): Word[] {
  const out: Word[] = [];
  let lead = 0, word: Word | null = null;
  for (const c of cells) {
    const w = c.em * CHAR_WIDTH;
    if (c.space) { if (word) { out.push(word); word = null; lead = 0; } lead += w; continue; }
    word ??= { lead, width: 0, em: 0, strut: 0 };
    word.width += w;
    word.em = Math.max(word.em, c.em);
    word.strut = Math.max(word.strut, c.strut);
  }
  if (word) out.push(word);
  return out;
}

/** `paragraphs` broken at spaces into lines no wider than `maxWidth`; a word wider than that has a line to itself.
 *  The spaces a wrap breaks at hang off the line before, so only a paragraph's first line is indented. */
function wrappedLines(paragraphs: readonly Paragraph[], maxWidth: number): GreekLine[] {
  const out: GreekLine[] = [];
  for (const p of paragraphs) {
    const blank = (): GreekLine => ({ indent: 0, width: 0, em: p.strut, strut: p.strut, direction: p.direction });
    const opened = (indent: number): GreekLine => ({ indent, width: 0, em: 0, strut: 0, direction: p.direction });
    let line: GreekLine | null = null;
    for (const w of p.words) {
      const before: number = line ? line.indent + line.width : 0;
      if (before + w.lead > 0 && before + w.lead + w.width > maxWidth) { out.push(line ?? blank()); line = opened(0); }
      else if (line) line.width += w.lead;
      else line = opened(w.lead);
      line.width += w.width;
      line.em = Math.max(line.em, w.em);
      line.strut = Math.max(line.strut, w.strut);
    }
    out.push(line ?? blank());
  }
  return out;
}

/** `d`'s lines set in `box`, wrapped at its width when the style wraps, and shrunk to fit it when `d.fit` is `'shrink'`. */
export function greekSetOf(d: TextNodeData, box: Rect): GreekSet {
  const paragraphs = paragraphsOf(d).map((p): Paragraph => ({
    words: wordsOf(p.cells),
    strut: p.strut,
    direction: paragraphDirection(p.text, d.style?.direction),
  }));
  const wrap = d.style?.wrap ?? DEFAULT_TEXT_STYLE.wrap;
  const linesAt = (k: number): GreekLine[] => wrappedLines(paragraphs, wrap ? box.width / k : Infinity);
  const full = linesAt(1);
  if (d.fit !== 'shrink') return { lines: full, scale: 1 };
  const lineHeight = d.style?.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight;
  const fits = (lines: readonly GreekLine[], k: number): boolean => {
    let height = 0, widest = 0;
    for (const l of lines) { height += l.strut * lineHeight; widest = Math.max(widest, l.indent + l.width); }
    return height * k <= box.height && widest * k <= box.width;
  };
  if (fits(full, 1)) return { lines: full, scale: 1 };
  // Wrapping at a smaller size fits more on a line, so the scale is searched rather than solved.
  let lo = 0, hi = 1, best: GreekLine[] = linesAt(Number.MIN_VALUE);
  for (let i = 0; i < SHRINK_STEPS; i++) {
    const k = (lo + hi) / 2;
    const lines = linesAt(k);
    if (fits(lines, k)) { lo = k; best = lines; } else hi = k;
  }
  return { lines: best, scale: lo };
}
