import { getOwn } from '@weasel-js/registry';
import { COMPOSITOR_PROPERTIES, type ElementBinding, type ElementStyle } from '../../elementTarget';
import type { TargetState } from '../../target';
import { keptSamples, sampleTimes, type Motion } from './motion';

/** At most this many keyframes a run: a long one is sampled more coarsely. */
const MOST_KEYFRAMES = 600;

/** A motion and the CSS it shows at each of its sample times: what a run hands the browser. */
export interface Planned {
  readonly motion: Motion;
  /** The motion's length as the browser plays it: at least 1 ms. */
  readonly ms: number;
  readonly times: readonly number[];
  /** The CSS at each of `times`, through the target's `style`. */
  readonly css: readonly ElementStyle[];
}

/** `motion` on `s` sampled at `binding`'s rate, every sample through its `style`. */
export function plan(binding: ElementBinding, s: TargetState, motion: Motion): Planned {
  const ms = Math.max(motion.ms, 1);
  const times = sampleTimes(ms, binding.sampleRate, MOST_KEYFRAMES);
  return { motion, ms, times, css: times.map((t) => binding.style(s.axes.from(motion.at(t)))) };
}

/** Why `p` cannot run on the compositor: the first property any of its samples names that it does
 *  not animate. Null where none does. */
export function cssRefusal(p: Planned): string | null {
  for (const css of p.css) {
    for (const key of Object.keys(css)) {
      if (!COMPOSITOR_PROPERTIES.has(key)) return `its style sets \`${key}\`, which the compositor does not animate`;
    }
  }
  return null;
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

/** The keyframes of `p`: the samples a browser's blend of the ones kept would not reproduce. */
export function keyframesOf(p: Planned): Record<string, string | number>[] {
  return keptFrames(p.times, p.css).map((k) => ({ ...p.css[k]!, offset: p.times[k]! / p.ms }));
}

/**
 * The indexes of `css` (one sample at each of `times`) to keep. A browser blends two keyframes
 * property by property, each number in a value along a straight line when the text around the
 * numbers matches, so a sample is dropped only where its neighbors name the same properties with
 * the same text around their numbers, and its numbers sit within the tolerance of that line. One
 * that cannot be told, a `matrix()` among them, which a browser decomposes rather than blends
 * number by number, is kept.
 */
export function keptFrames(times: readonly number[], css: readonly ElementStyle[]): number[] {
  const keys = [...new Set(css.flatMap((c) => Object.keys(c)))].sort();
  const parsed = css.map((c) => keys.map((key) => {
    const v = getOwn(c, key);
    if (v === undefined) return { text: '\u0000', nums: [] as number[] };
    const s = String(v);
    return { text: s.replace(NUMBER, '#'), nums: (s.match(NUMBER) ?? []).map(Number) };
  }));
  // Samples blend number by number only with samples of the same shape.
  const shape = parsed.map((row, i) => (row.some((p) => /matrix/i.test(p.text)) ? `\u0001${i}` : row.map((p) => p.text).join('\u0000')));
  const widths = keys.map((_, k) => Math.max(0, ...parsed.map((row) => row[k]!.nums.length)));
  const rows = parsed.map((row) => row.flatMap((p, k) => Array.from({ length: widths[k]! }, (_, n) => p.nums[n] ?? Number.NaN)));
  return keptSamples(times, rows, (i, k, j) => shape[i] !== shape[k] || shape[k] !== shape[j]);
}
