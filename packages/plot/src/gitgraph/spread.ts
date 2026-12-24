/** Spacing a row of places, a graph's commits along its run or its lanes across it, so what is drawn at them fits. */

/** How far what is drawn at place `slot` reaches before its center, and after it. */
export interface Reach {
  slot: number;
  before: number;
  after: number;
}

/** How far before its first place and after its last a row spaced `step` must stand off for every reach to fit. */
function standoff(count: number, step: number, reaches: readonly Reach[]): { lead: number; trail: number } {
  let lead = 0;
  let trail = 0;
  for (const r of reaches) {
    lead = Math.max(lead, r.before - (r.slot + 0.5) * step);
    trail = Math.max(trail, r.after - (count - r.slot - 0.5) * step);
  }
  return { lead, trail };
}

/** `count` places `want` apart in `size`, each half a step in from its share's edges, standing `lead` off the start so
 *  every one of `reaches` fits. Where that is more than `size`, the ends take at most a quarter of it each and the step
 *  shrinks until the rest fits, so the places always lie inside, in order. */
export function spread(count: number, want: number, size: number, reaches: readonly Reach[]): { lead: number; step: number } {
  const full = standoff(count, want, reaches);
  if (full.lead + count * want + full.trail <= size) return { lead: full.lead, step: want };
  const capped = (step: number) => {
    const { lead, trail } = standoff(count, step, reaches);
    return { lead: Math.min(lead, size / 4), trail: Math.min(trail, size / 4) };
  };
  // Half the size always fits, so the search closes on a step that does.
  let step = Math.min(want, size / 2 / count);
  let over = Math.min(want, size / count);
  const fits = (s: number) => { const { lead, trail } = capped(s); return lead + count * s + trail <= size; };
  if (fits(over)) return { lead: capped(over).lead, step: over };
  for (let i = 0; i < 24; i++) {
    const mid = (step + over) / 2;
    if (fits(mid)) step = mid; else over = mid;
  }
  return { lead: capped(step).lead, step };
}

/** The least step that keeps texts `widths` wide, each centered on its slot, `gap` apart; `widths` in slot order. */
export function stepToClear(widths: readonly { slot: number; width: number }[], gap: number): number {
  let step = 0;
  for (let i = 1; i < widths.length; i++) {
    const [a, b] = [widths[i - 1]!, widths[i]!];
    step = Math.max(step, ((a.width + b.width) / 2 + gap) / (b.slot - a.slot));
  }
  return step;
}
