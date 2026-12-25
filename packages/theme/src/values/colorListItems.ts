import type { ColorLiteral, ColorRef, ColorSource, Palette } from '@weasel-js/paint';
import { DEFAULT_CONSTRAINTS, generate, type Constraints } from '../engine/color/generate.ts';
import { resolveTheme, themeChain, type ResolvedTheme } from '../model/resolveTheme.ts';
import { weaselTheme, type Theme } from '../model/theme.ts';

/** The palette generator's `Constraints` a generated list can set: all but `count` and `anchors`, each a plain value. */
export type ColorGates = Partial<Omit<Constraints, 'count' | 'anchors'>>;

/** The categorical generator the swatch ramp uses, asked for `count` colors. */
export interface GeneratedColors {
  readonly generate: { readonly count: number; readonly gates?: ColorGates };
}

/** A ramp of the active theme, by name — `{ ramp: 'swatch' }` walks its steps in order. */
export interface RampColors {
  readonly ramp: string;
}

/** One color of a list: a CSS color string, or a `ColorSource` resolved when it is read. */
export type ColorListItem = string | ColorSource;

/** The forms a theme definition can hold: everything but a function. */
export type SerializableColorList = readonly (string | ColorLiteral | ColorRef)[] | GeneratedColors | RampColors;

/**
 * Several colors, read by index with `colorAt`, wrapping. Items, each a CSS
 * string or a `ColorSource`; the swatch ramp's generator; a ramp of the active
 * theme, which follows the mode; or a function of the index.
 */
export type ColorList = readonly ColorListItem[] | GeneratedColors | RampColors | ((i: number) => ColorListItem);

/** What a `ColorList` resolves against. `useTheme()`'s value is one. */
export interface ColorContext {
  readonly theme: Theme;
  readonly resolved: ResolvedTheme;
}

/** What a `ColorSource` resolves against under a theme. `useTints()`'s value is one. */
export interface ColorSourceContext extends ColorContext {
  /** The list `{ ref: 'tint' }` indexes. Absent: the theme's own. */
  readonly tints?: ColorList;
  /** Names answered before the theme's. */
  readonly palette?: Palette;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The name the tint list answers to: `{ ref: 'tint', index: 2 }` is the third tint, wrapping. */
export const TINT_REF = 'tint';

/** Whether `index` can follow `ref`: a whole number, from the end when negative for the tint list, which wraps. */
const isRefIndex = (ref: string, index: unknown): boolean => Number.isInteger(index) && ((index as number) >= 0 || ref === TINT_REF);

function isSerializableItem(item: unknown): boolean {
  if (typeof item === 'string') return true;
  if (!isRecord(item)) return false;
  if ('ref' in item) return typeof item.ref === 'string' && (item.index === undefined || isRefIndex(item.ref, item.index));
  return typeof item.space === 'string' && Array.isArray(item.coords) && item.coords.every((c) => typeof c === 'number')
    && (item.alpha === undefined || typeof item.alpha === 'number');
}

/** Whether `raw` is a `SerializableColorList`: items that are CSS strings, refs, or literals; a ramp by name; or a generator's count. */
export function isSerializableColorList(raw: unknown): raw is SerializableColorList {
  if (Array.isArray(raw)) return raw.every(isSerializableItem);
  if (!isRecord(raw)) return false;
  if ('ramp' in raw) return typeof raw.ramp === 'string';
  return isRecord(raw.generate) && Number.isInteger(raw.generate.count) && (raw.generate.count as number) > 0
    && gatesProblem(raw.generate.gates) === undefined;
}

/** Why `gates` cannot reach the generator, or `undefined` when every key is a gate holding a value of its type. */
function gatesProblem(gates: unknown): string | undefined {
  if (gates === undefined) return undefined;
  if (!isRecord(gates)) return 'gates must be a record';
  for (const [k, v] of Object.entries(gates)) {
    if (k === 'count' || k === 'anchors' || !Object.hasOwn(DEFAULT_CONSTRAINTS, k)) return `"${k}" is not a gate`;
    if (typeof v !== typeof DEFAULT_CONSTRAINTS[k as keyof Constraints]) return `gate "${k}" must be a plain ${typeof DEFAULT_CONSTRAINTS[k as keyof Constraints]}`;
  }
  return undefined;
}

function requireIndex(i: number): number {
  if (!Number.isFinite(i)) throw new Error(`colorAt: index ${i} is not a finite number`);
  return i;
}

const wrap = (i: number, n: number) => ((Math.trunc(requireIndex(i)) % n) + n) % n;

const GENERATED_KEPT = 16;
const generated = new Map<string, readonly string[]>();

function generatedColors({ generate: g }: GeneratedColors): readonly string[] {
  const key = JSON.stringify([g.count, g.gates ?? {}]);
  let colors = generated.get(key);
  if (colors) generated.delete(key);
  else {
    const problem = gatesProblem(g.gates);
    if (problem) throw new Error(`colorAt: ${problem}`);
    const palette = generate({ ...DEFAULT_CONSTRAINTS, ...g.gates, count: g.count, anchors: [] });
    colors = palette.swatches.map((s) => s.hex.toLowerCase());
    if (generated.size >= GENERATED_KEPT) generated.delete(generated.keys().next().value!);
  }
  generated.set(key, colors);
  return colors;
}

/** How many palettes `colorAt` keeps generated, for a test to check the bound. */
export const generatedPaletteCount = (): number => generated.size;

/** `rampSteps`, answering `undefined` for a ramp the chain lacks. */
export function findRampSteps(theme: Theme, ramp: string): readonly string[] | undefined {
  for (const t of themeChain(theme).reverse()) {
    if (t.ramps && Object.hasOwn(t.ramps, ramp)) return t.ramps[ramp];
  }
  return undefined;
}

/** A ramp's step names, from the nearest theme in the chain that declares it. */
export function rampSteps(theme: Theme, ramp: string): readonly string[] {
  const steps = findRampSteps(theme, ramp);
  if (!steps) throw new Error(`Theme "${theme.name}" has no ramp "${ramp}"`);
  return steps;
}

/** The tint list a theme declares, from the nearest theme in its chain that has one. */
export function themeTints(theme: Theme): ColorList {
  for (const t of themeChain(theme).reverse()) if (t.tints) return t.tints;
  return { ramp: 'swatch' };
}

let fallback: ColorContext | undefined;
export const defaultContext = () => (fallback ??= { theme: weaselTheme, resolved: resolveTheme(weaselTheme) });

const pickStep = (list: RampColors, i: number, theme: Theme): string => {
  const steps = rampSteps(theme, list.ramp);
  if (steps.length === 0) throw new Error(`colorAt: ramp "${list.ramp}" has no steps`);
  return steps[wrap(i, steps.length)];
};

/** The custom property behind the `i`th step of a ramp list, wrapping. */
export const rampProperty = (list: RampColors, i: number, theme: Theme): string =>
  `--wzl-${list.ramp}-${pickStep(list, i, theme)}`;

export const isRamp = (list: ColorList): list is RampColors => typeof list !== 'function' && 'ramp' in list;

/** The `i`th item of a list that is not a ramp, wrapping, as it was written. */
export function colorItemAt(list: Exclude<ColorList, RampColors>, i: number): ColorListItem {
  if (typeof list === 'function') return list(requireIndex(i));
  const colors = 'generate' in list ? generatedColors(list) : list;
  if (colors.length === 0) throw new Error('colorAt: empty color list');
  return colors[wrap(i, colors.length)];
}

/** How many distinct colors `list` holds before it wraps; `undefined` for a function, which never does. */
export function colorCount(list: ColorList, ctx: ColorContext = defaultContext()): number | undefined {
  if (typeof list === 'function') return undefined;
  if ('ramp' in list) return rampSteps(ctx.theme, list.ramp).length;
  return 'generate' in list ? generatedColors(list).length : list.length;
}
