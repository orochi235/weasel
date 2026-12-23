import { clamp } from '@weasel-js/geom';

/** Other spellings a legend may take when it overflows its key, keyed by the
 *  legend, in order of preference. A spelling with a `\n` prints on two lines. */
export type KeySpellings = Readonly<Record<string, readonly string[]>>;

/** The default {@link KeySpellings}: shorter words first, then the two-line
 *  forms real keycaps print. */
export const KEY_SPELLINGS: KeySpellings = {
  Control: ['Ctrl'], Option: ['Opt'], Delete: ['Del'], Backspace: ['Bksp', 'Back\nspace'], Return: ['Ret'],
  Super: ['Sup'], PrtSc: ['Prt\nSc'], ScrLk: ['Scr\nLk'], PgUp: ['Pg\nUp'], PgDn: ['Pg\nDn'], Insert: ['Ins'],
};

/** How far a {@link KeyBank}'s legends may shrink before they are left to overflow. */
export const KEY_MIN_SCALE = 0.6;

/** One spelling of a legend, measured: how many lines it prints on and the
 *  largest scale at which it fits its key. */
export interface LegendFit {
  label: string;
  lines: number;
  scale: number;
  /** Its widest line at full size. */
  width: number;
}

/** The legend itself, then its alternates from `spellings`. */
export function spellingsOf(label: string, spellings: KeySpellings): string[] {
  return [label, ...(Object.hasOwn(spellings, label) ? spellings[label]! : [])];
}

/** The scale a legend prints at: never past full size, never below `minScale`. */
export function clampScale(scale: number, minScale: number): number {
  return clamp(scale, minScale, 1);
}

/**
 * Picks the spelling a key prints: the first that fits at full size, else —
 * when `wrap` allows — a two-line one that fits at or above `minScale`, else
 * the one that fits at the largest type. Between those, one that fits at
 * `minScale` beats one that does not, and of two within 1% of each other the
 * earlier is kept; where none has any room, the narrowest. With `wrap` off a two-line spelling is chosen only when the
 * legend itself is one.
 */
export function pickSpelling<T extends LegendFit>(
  forms: readonly T[],
  { wrap, minScale }: { wrap: boolean; minScale: number },
): T {
  const allowed = wrap ? forms : forms.filter((f, i) => i === 0 || f.lines === 1);
  const fits = (f: T) => f.scale >= minScale;
  const better = (a: T, b: T) => {
    if (fits(a) !== fits(b)) return fits(b);
    return a.scale === 0 && b.scale === 0 ? b.width < a.width : b.scale > a.scale + 0.01;
  };
  const largest = (list: readonly T[]) => list.reduce((a, b) => (better(a, b) ? b : a));
  const whole = allowed.find((f) => f.scale >= 1);
  if (whole) return whole;
  const broken = wrap ? allowed.filter((f) => f.lines > 1 && f.scale >= minScale) : [];
  return broken.length ? largest(broken) : largest(allowed);
}
