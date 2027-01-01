import type { StyledRun } from '@weasel-js/text';

/** A positioned glyph starts a run and its spacing is carried by the preceding glyph. */
export function positionCuts(
  glyphs: number, x: readonly (number | undefined)[], dx: readonly number[],
): ReadonlySet<number> {
  const cuts = new Set<number>();
  for (let i = 1; i < glyphs; i++) {
    if (x[i] === undefined && !(dx[i] ?? 0)) continue;
    if (i > 1) cuts.add(i - 1);
    cuts.add(i);
  }
  return cuts;
}

/** Measure the same run boundaries the positioning fold will emit. */
export function cutPositionRuns(runs: readonly StyledRun[], cutAt: (i: number) => boolean): StyledRun[] {
  const cut: StyledRun[] = [];
  let at = 0;
  for (const run of runs) {
    let current: StyledRun | undefined;
    for (const glyph of run.text) {
      if (!current || cutAt(at)) {
        current = { ...run, text: glyph };
        cut.push(current);
      } else current.text += glyph;
      at++;
    }
  }
  return cut;
}
