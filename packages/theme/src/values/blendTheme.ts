import { mixRgbaWeighted, parseColor, rgbaToHex } from '@weasel-js/paint';
import { maxOf, minOf, trimNumber } from '@weasel-js/geom';
import { getOwn, setOwn } from '@weasel-js/registry';
import { fullAxisChoice, valuesOf, type AxisChoice, type AxisDefs } from '../model/axes.ts';
import { readCssNumber } from './cssNumber.ts';
import { readCurrentColor, writeCurrentColor } from './currentColor.ts';
import { resolveOwnTokens, themeAxes, withBuiltInTokens, type ResolvedTheme } from '../model/resolveTheme.ts';
import { weaselTheme, type Theme } from '../model/theme.ts';
import { tokenGroupOf } from '../model/tokenGroup.ts';

/** A weight for each value of each axis a blend is made along. A value left out weighs nothing; an infinite weight takes the whole axis, shared equally with any other infinite one. */
export type AxisWeights = Readonly<Record<string, Readonly<Record<string, number>>>>;

interface Weighted {
  readonly css: string;
  readonly weight: number;
}

const heaviest = (members: readonly Weighted[]): string => members.reduce((most, m) => (m.weight > most.weight ? m : most)).css;

function blendNumbers(members: readonly Weighted[]): string | undefined {
  const reads: { value: number; unit: string; weight: number }[] = [];
  for (const { css, weight } of members) {
    const read = readCssNumber(css);
    if (!read) return undefined;
    reads.push({ ...read, weight });
  }
  // A bare 0 is a length (or any dimension) as much as a number, so it takes the others' unit.
  const unit = reads.find((r) => r.unit !== '')?.unit ?? '';
  if (reads.some((r) => r.unit !== unit && !(r.unit === '' && r.value === 0))) return undefined;
  const total = reads.reduce((t, r) => t + r.weight, 0);
  // Shares, not raw weights: a weighted sum of two lengths near the double range's end overflows.
  const mean = reads.reduce((sum, r) => sum + r.value * (r.weight / total), 0);
  const values = reads.map((r) => r.value);
  return `${trimNumber(Math.min(maxOf(values), Math.max(minOf(values), mean)), 4)}${unit}`;
}

function blendColors(members: readonly Weighted[]): string | undefined {
  try {
    return rgbaToHex(mixRgbaWeighted(members.map(({ css, weight }) => ({ color: parseColor(css), weight }))));
  } catch {
    return undefined;
  }
}

/** Members that are all `currentColor` at an alpha of one kind, as it at their mean alpha. */
function blendCurrentColors(members: readonly Weighted[]): string | undefined {
  const total = members.reduce((t, m) => t + m.weight, 0);
  let alpha = 0;
  let replaces: boolean | undefined;
  for (const { css, weight } of members) {
    const read = readCurrentColor(css);
    if (!read || read.replaces !== (replaces ?? read.replaces)) return undefined;
    replaces = read.replaces;
    alpha += read.alpha * (weight / total);
  }
  return replaces === undefined ? undefined : writeCurrentColor({ alpha: Number(trimNumber(alpha, 4)), replaces });
}

/** A stacking rank, which a fraction would leave invalid as a `z-index`. */
const isRank = (name: string): boolean => tokenGroupOf(name.slice('--wzl-'.length)) === 'z';

function blend(name: string, members: readonly Weighted[]): string {
  if (members.every((m) => m.css === members[0]!.css)) return members[0]!.css;
  if (isRank(name)) return heaviest(members);
  return blendNumbers(members) ?? blendColors(members) ?? blendCurrentColors(members) ?? heaviest(members);
}

/**
 * The values of `axis` that `shares` gives weight to, scaled so the heaviest is 1. An infinite share takes the whole
 * axis, split equally with any other, as a split pref's infinite weight does (prefs' `blend.ts`).
 */
function sharesIn(axes: AxisDefs, axis: string, shares: Readonly<Record<string, number>>): (readonly [string, number])[] {
  const values = valuesOf(getOwn(axes, axis));
  const positive = Object.entries(shares).filter(([value, share]) => share > 0 && Object.hasOwn(values, value));
  if (positive.length === 0) return [];
  const infinite = positive.filter(([, share]) => share === Infinity);
  const given = infinite.length > 0 ? infinite.map(([value]) => [value, 1] as const) : positive;
  // Scaled per axis, so shares near the double range's ends neither overflow their sum nor underflow their product.
  const most = maxOf<readonly [string, number]>(given, ([, share]) => share);
  return given.map(([value, share]) => [value, share / most] as const);
}

/**
 * The full selection `blendTheme(theme, weights, selection)` leans furthest toward: each weighted axis at its
 * heaviest value, the first on a tie. What a value that cannot blend, such as `color-scheme`, follows.
 */
export function heaviestAxisChoice(theme: Theme, weights: AxisWeights, selection: AxisChoice = {}): AxisChoice {
  const axes = themeAxes(theme);
  const out: Record<string, string> = { ...fullAxisChoice(axes, selection) };
  for (const [axis, shares] of Object.entries(weights)) {
    const given = sharesIn(axes, axis, shares);
    if (given.length > 0) setOwn(out, axis, given.reduce((most, g) => (g[1] > most[1] ? g : most))[0]);
  }
  return out;
}

/**
 * `theme` partway between values of its axes: resolved at every selection
 * `weights` gives a share to, and each token folded from what it resolved to
 * there. A color mixes in OKLCH, premultiplied by alpha as `color-mix()` mixes. Values that are all `currentColor`
 * at an alpha mix that alpha and go on following the local text color. A number with one unit throughout (a bare 0
 * taking the others') mixes linearly; a `z-` token, a stacking rank, and any other value are the heaviest selection's, the first on a tie.
 * It is the resolved values that mix, never the rules behind them, so a token
 * that is an alias in one mode and a literal in the other blends like any
 * other. An axis `weights` leaves out stays at `selection`.
 */
export function blendTheme(theme: Theme, weights: AxisWeights, selection: AxisChoice = {}): ResolvedTheme {
  return withBuiltInTokens(theme, blendOwnTokens(theme, weights, selection), () =>
    blendOwnTokens(weaselTheme, weights, fullAxisChoice(themeAxes(theme), selection)));
}

/**
 * {@link blendTheme} of the tokens `theme` itself resolves, none of the built-in tokens it leaves out: what
 * `applyTheme` declares.
 *
 * @internal
 */
export function blendOwnTokens(theme: Theme, weights: AxisWeights, selection: AxisChoice = {}): Readonly<Record<string, string>> {
  const axes = themeAxes(theme);
  let at: { selection: AxisChoice; weight: number }[] = [{ selection: fullAxisChoice(axes, selection), weight: 1 }];
  for (const [axis, shares] of Object.entries(weights)) {
    const given = sharesIn(axes, axis, shares);
    if (given.length === 0) continue;
    const total = given.reduce((t, [, share]) => t + share, 0);
    at = at.flatMap((one) => given.map(([value, share]) => ({ selection: { ...one.selection, [axis]: value }, weight: one.weight * (share / total) })));
  }
  const resolved = at.map((one) => ({ tokens: resolveOwnTokens(theme, one.selection), weight: one.weight }));
  if (resolved.length === 1) return resolved[0]!.tokens;

  const out: Record<string, string> = {};
  const names = new Set(resolved.flatMap((one) => Object.keys(one.tokens)));
  for (const name of names) {
    const members = resolved.flatMap((one) => {
      const css = getOwn(one.tokens, name);
      return css === undefined ? [] : [{ css, weight: one.weight }];
    });
    setOwn(out, name, blend(name, members));
  }
  return out;
}
