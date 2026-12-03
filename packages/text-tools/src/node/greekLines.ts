/** Where `kit:text`'s greek rung sets its lines: estimated from character counts at each run's size, never laid out. */
import { DEFAULT_TEXT_STYLE, paragraphDirection, type StyledRun, type TextDirection } from '@weasel-js/text';
import type { Rect } from '@weasel-js/geom';
import type { TextNodeData } from './textPainter';

/** A character's width, as a fraction of its font size. */
export const CHAR_WIDTH = 0.5;

/** A line as the greek rung sets it, before any shrink: its width and the largest font size on it, in world
 *  units, and the direction its paragraph reads in. */
export interface GreekLine { width: number; em: number; direction: TextDirection }

/** `d`'s lines, and the scale, at most 1, `fit: 'shrink'` sets them at. */
export interface GreekSet { lines: GreekLine[]; scale: number }

interface Cell { space: boolean; em: number }

/** Halvings the shrink search makes: the scale lands within 2^-16 of the largest that fits. */
const SHRINK_STEPS = 16;

/** A world font size, falling back to `base` for one in screen pixels, which never reaches the greek rung. */
const worldSize = (size: unknown, base: number): number => (typeof size === 'number' ? size : base);

/** `d`'s source lines as cells, one per character, each at its run's font size. */
function paragraphsOf(d: Pick<TextNodeData, 'text' | 'style' | 'runs'>): { cells: Cell[]; em: number; text: string }[] {
  const base = worldSize(d.style?.fontSize, DEFAULT_TEXT_STYLE.fontSize);
  const runs: readonly StyledRun[] = d.runs && d.runs.length > 0 ? d.runs : [{ text: d.text }];
  const out = [{ cells: [] as Cell[], em: base, text: '' }];
  for (const run of runs) {
    const em = worldSize(run.fontSize, base);
    for (const ch of run.text) {
      const p = out[out.length - 1]!;
      if (ch === '\n') out.push({ cells: [], em, text: '' });
      else { p.cells.push({ space: /\s/.test(ch), em }); p.text += ch; }
    }
  }
  return out;
}

interface Word { lead: number; width: number; em: number }

interface Paragraph { words: Word[]; em: number; direction: TextDirection }

/** `cells` as words, each with the width of the spaces before it. */
function wordsOf(cells: readonly Cell[]): Word[] {
  const out: Word[] = [];
  let lead = 0, word: Word | null = null;
  for (const c of cells) {
    const w = c.em * CHAR_WIDTH;
    if (c.space) { if (word) { out.push(word); word = null; lead = 0; } lead += w; continue; }
    word ??= { lead, width: 0, em: 0 };
    word.width += w;
    word.em = Math.max(word.em, c.em);
  }
  if (word) out.push(word);
  return out;
}

/** `paragraphs` broken at spaces into lines no wider than `maxWidth`; a word wider than that has a line to itself. */
function wrappedLines(paragraphs: readonly Paragraph[], maxWidth: number): GreekLine[] {
  const out: GreekLine[] = [];
  for (const p of paragraphs) {
    let line: GreekLine | null = null;
    for (const w of p.words) {
      if (line && line.width + w.lead + w.width > maxWidth) { out.push(line); line = null; }
      if (line) { line.width += w.lead + w.width; line.em = Math.max(line.em, w.em); }
      else line = { width: w.width, em: w.em, direction: p.direction };
    }
    out.push(line ?? { width: 0, em: p.em, direction: p.direction });
  }
  return out;
}

/** `d`'s lines set in `box`, wrapped at its width when the style wraps, and shrunk to fit it when `d.fit` is `'shrink'`. */
export function greekSetOf(d: TextNodeData, box: Rect): GreekSet {
  const align = d.style?.align ?? 'left';
  const logical = align === 'start' || align === 'end' || align === 'justify';
  const paragraphs = paragraphsOf(d).map((p): Paragraph => ({
    words: wordsOf(p.cells),
    em: p.em,
    direction: logical ? paragraphDirection(p.text, d.style?.direction) : 'ltr',
  }));
  const wrap = d.style?.wrap ?? DEFAULT_TEXT_STYLE.wrap;
  const linesAt = (k: number): GreekLine[] => wrappedLines(paragraphs, wrap ? box.width / k : Infinity);
  const full = linesAt(1);
  if (d.fit !== 'shrink') return { lines: full, scale: 1 };
  const lineHeight = d.style?.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight;
  const fits = (lines: readonly GreekLine[], k: number): boolean => {
    let height = 0, widest = 0;
    for (const l of lines) { height += l.em * lineHeight; widest = Math.max(widest, l.width); }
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
