/**
 * Vertical glyph moves read as baseline shift. A `dy`, or a `y` that opens no
 * new line, moves a glyph and every glyph after it off the line; the runs
 * carry that as `baselineShift`, one run per stretch of glyphs at one height,
 * until a new line or another move puts the pen somewhere else (`linePlan.ts`
 * says where).
 */
import { resolveRunFace, resolveTextStyle, scriptMetricsFor, type StyledRun, type TextStyle } from '@weasel-js/text';
import { replaceFrom } from '../text/appendAll';

/** The rise a run already has, in ems: its own, or its script's. */
function ownShift(run: StyledRun, style: TextStyle): number {
  if (run.baselineShift != null) return run.baselineShift;
  if (!run.script) return 0;
  const face = resolveRunFace(run, resolveTextStyle(style));
  return scriptMetricsFor(face.fontFamily, face.fontWeight, face.fontStyle)[run.script].shift;
}

/**
 * Raise the runs at the end of `line` that hold the last `rises.length`
 * glyphs, glyph `i` by `rises[i]` user units on top of any rise it had, as a
 * `baselineShift` in ems of `fontSize`, the text's.
 */
export function raiseRuns(line: StyledRun[], rises: readonly number[], fontSize: number, style: TextStyle): void {
  if (!(fontSize > 0) || rises.every((r) => Math.abs(r) < 1e-9)) return;
  let start = line.length;
  let n = rises.length;
  while (n > 0 && start > 0) n -= Array.from(line[--start].text).length;
  const out: StyledRun[] = [];
  // Where the first run reached holds glyphs before the ones raised, they keep their rise.
  let g = Math.min(n, 0);
  for (const run of line.slice(start)) {
    if (run.text === '') {
      out.push(run);
      continue;
    }
    let last: number | undefined;
    for (const glyph of Array.from(run.text)) {
      const at = g++;
      const em = at < 0 ? 0 : Math.round(((rises[at] ?? 0) / fontSize) * 1e6) / 1e6;
      if (em === last) out[out.length - 1].text += glyph;
      else out.push(em === 0 ? { ...run, text: glyph } : { ...run, text: glyph, baselineShift: ownShift(run, style) + em });
      last = em;
    }
  }
  replaceFrom(line, start, out);
}
