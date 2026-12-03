/** Where `kit:text`'s greek rung sets its lines: estimated from character counts at each run's size, never laid out. */
import { DEFAULT_TEXT_STYLE, type StyledRun } from '@weasel-js/text';
import type { Rect } from '@weasel-js/geom';
import type { TextNodeData } from './textPainter';

/** A character's width, as a fraction of its font size. */
export const CHAR_WIDTH = 0.5;

/** A line as the greek rung sets it, before any shrink: its width and the largest font size on it, in world units. */
export interface GreekLine { width: number; em: number }

/** `d`'s lines, and the scale, at most 1, `fit: 'shrink'` sets them at. */
export interface GreekSet { lines: GreekLine[]; scale: number }

interface Cell { space: boolean; em: number }

/** A world font size, falling back to `base` for one in screen pixels, which never reaches the greek rung. */
const worldSize = (size: unknown, base: number): number => (typeof size === 'number' ? size : base);

/** `d`'s source lines as cells, one per character, each at its run's font size. */
function paragraphsOf(d: Pick<TextNodeData, 'text' | 'style' | 'runs'>): { cells: Cell[]; em: number }[] {
  const base = worldSize(d.style?.fontSize, DEFAULT_TEXT_STYLE.fontSize);
  const runs: readonly StyledRun[] = d.runs && d.runs.length > 0 ? d.runs : [{ text: d.text }];
  const out = [{ cells: [] as Cell[], em: base }];
  for (const run of runs) {
    const em = worldSize(run.fontSize, base);
    for (const ch of run.text) {
      if (ch === '\n') out.push({ cells: [], em });
      else out[out.length - 1]!.cells.push({ space: /\s/.test(ch), em });
    }
  }
  return out;
}

/** `cells` as one line: its width without leading and trailing spaces, and its largest size. */
function lineOf(cells: readonly Cell[], fallbackEm: number): GreekLine {
  let a = 0, b = cells.length;
  while (a < b && cells[a]!.space) a++;
  while (b > a && cells[b - 1]!.space) b--;
  let width = 0, em = 0;
  for (const c of cells) em = Math.max(em, c.em);
  for (let i = a; i < b; i++) width += cells[i]!.em * CHAR_WIDTH;
  return { width, em: em > 0 ? em : fallbackEm };
}

/** `d`'s lines set in `box`, shrunk to fit it when `d.fit` is `'shrink'`. */
export function greekSetOf(d: TextNodeData, box: Rect): GreekSet {
  const lines = paragraphsOf(d).map((p) => lineOf(p.cells, p.em));
  if (d.fit !== 'shrink') return { lines, scale: 1 };
  const lineHeight = d.style?.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight;
  let height = 0, widest = 0;
  for (const l of lines) { height += l.em * lineHeight; widest = Math.max(widest, l.width); }
  let k = height > 0 ? Math.min(1, box.height / height) : 1;
  if (!(d.style?.wrap ?? DEFAULT_TEXT_STYLE.wrap) && widest > 0) k = Math.min(k, box.width / widest);
  return { lines, scale: Math.max(0, k) };
}
