import { refitScale, type TokenScale, type TokenScaleRule } from '@weasel-js/labkit';
import { THEME_SOURCES, TOKEN_MANIFEST, tokenGroupOf } from '@weasel-js/theme';
import { type ScaleDef, scale as generateScale, stepsAt } from '@weasel-js/theme/engine';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { overrideValue } from './overrides';
import { scaleAt, type ScaleEdit } from './saveScales';
import { DEFAULT_THEME, type ShownTheme, TOKEN_PREFIX } from './trialTheme';

const MANIFEST = new Map(TOKEN_MANIFEST.map((token) => [token.name, token]));

export interface ScaleSource {
  readonly name: string;
  readonly group: string;
  /** The tokens of its steps, in the order its rule gives them. */
  readonly tokens: readonly string[];
  /** The definition's rule, or its kind alone when a parameter is a reference or varies by axis. */
  readonly rule: TokenScaleRule | TokenScaleRule['kind'];
}

const literal = (v: unknown): v is number => typeof v === 'number';

/**
 * The scales `theme` has at the axis values it is shown at, as the panel can regenerate them, or weasel's for a theme
 * with no definition. A scale whose steps differ by an axis that is not known is left out.
 */
export function scaleSources(theme?: ShownTheme): ScaleSource[] {
  const definition = theme?.chain?.merged ?? THEME_SOURCES[DEFAULT_THEME];
  const selection = theme?.selection ?? {};
  const byGroup = new Map<string, ScaleSource>();
  for (const [name, def] of Object.entries(definition?.scales ?? {})) {
    const steps = stepsAt(def, selection, definition ?? {});
    const group = tokenGroupOf(`${name}-`);
    if (!steps?.length || byGroup.has(group)) continue;
    byGroup.set(group, { name, group, tokens: steps.map((step) => `${TOKEN_PREFIX}${name}-${step}`), rule: ruleOf(def) });
  }
  return [...byGroup.values()];
}

function ruleOf(def: ScaleDef): ScaleSource['rule'] {
  if (def.factors !== undefined) {
    return Array.isArray(def.factors) && def.factors.every(literal) ? { kind: 'factors', factors: def.factors as number[] } : 'factors';
  }
  if (def.ratio !== undefined) return literal(def.ratio) ? { kind: 'ratio', ratio: def.ratio } : 'ratio';
  return literal(def.step) ? { kind: 'step', step: def.step } : 'step';
}

const sourceOf = (group: string, theme: ShownTheme | undefined): ScaleSource | undefined => scaleSources(theme).find((source) => source.group === group);

/**
 * Each of the tokens of `group`'s scale in `theme` and the value `next` gives it, or `undefined` when the theme has no
 * such scale or `next` has not one factor for each.
 */
export function scaleValuesFor(group: string, next: TokenScale, theme?: ShownTheme): [string, string][] | undefined {
  const source = sourceOf(group, theme);
  return source && scaleValues(source.tokens, next);
}

/** Whether `edit` was made of `source`'s steps: one made before the theme changed may name others, or another order. */
const fits = (source: ScaleSource, edit: TokenScale | undefined): edit is TokenScale =>
  edit !== undefined && deepEqual(edit.tokens, source.tokens) && scaleValues(source.tokens, edit) !== undefined;

/** A CSS number, and `px` where it has that unit. */
const PX = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)(px)?$/i;

/** `value` in px, which the theme's scales are in, and which a zero, however written, needs no unit for; otherwise NaN. */
function inPx(value: string): number {
  const [, number, unit] = PX.exec(value.trim()) ?? [];
  const amount = Number(number ?? NaN);
  return amount === 0 ? 0 : unit === undefined ? NaN : amount;
}

/** What a step showing `value` counts as: its px, the theme's own for an amount in another unit, or NaN for no amount. */
function stepAmount(name: string, value: string): number {
  if (Number.isNaN(Number.parseFloat(value))) return NaN;
  const px = inPx(value);
  return Number.isNaN(px) ? inPx(MANIFEST.get(name)?.defaultValue ?? '') : px;
}

/** Each of `tokens` and the value `next` gives it, or undefined when it has not one factor for each. */
function scaleValues(tokens: readonly string[], { base, rule }: TokenScale): [string, string][] | undefined {
  if (rule.kind === 'factors' && rule.factors.length !== tokens.length) return undefined;
  const by = rule.kind === 'factors' ? { factors: rule.factors } : rule.kind === 'ratio' ? { ratio: rule.ratio } : { step: rule.step };
  return Object.entries(generateScale(tokens, { base, ...by }));
}

/** The px `scale` gives each of `source`'s steps. */
const generatedAmounts = (source: ScaleSource, scale: TokenScale): number[] =>
  (scaleValues(source.tokens, scale) ?? []).map(([, value]) => inPx(value));

/** A scale as its theme's definitions give it, or read back from what its steps show where they do not say. */
function standingScale(source: ScaleSource, amounts: readonly number[], theme: ShownTheme | undefined): TokenScale {
  const given = theme?.chain && scaleAt(theme.chain.merged, source.name, theme.selection);
  const scale = given && { tokens: source.tokens, ...given };
  if (fits(source, scale)) return scale;
  const read = readBack(source, amounts);
  // The steps need not follow the source's rule: where they do not, the rule is fitted to them.
  const follows = generatedAmounts(source, read).every((amount, i) => amount === amounts[i]);
  return follows ? read : refitScale(read, read.rule.kind, amounts);
}

/** `source`'s rule, with its base read back from the amounts its steps show. */
function readBack(source: ScaleSource, amounts: readonly number[]): TokenScale {
  const seed: TokenScale = { tokens: source.tokens, base: amounts[0] ?? 0, rule: { kind: 'step', step: 0 } };
  if (typeof source.rule === 'string') return refitScale(seed, source.rule, amounts);
  const { rule } = source;
  if (rule.kind !== 'factors') return { ...seed, rule };
  // The step nearest ×1 carries the least rounding back into the base.
  let at = 0;
  rule.factors.forEach((f, i) => {
    if (Math.abs(f - 1) < Math.abs((rule.factors[at] ?? 1) - 1)) at = i;
  });
  const base = (amounts[at] ?? 0) / (rule.factors[at] ?? 1);
  return { ...seed, base: Math.round(base * 100) / 100, rule };
}

/**
 * The scale each group shows, given the values its tokens show: its edit while any of its steps is overridden,
 * otherwise the one `theme` defines, whatever its steps are pinned or overridden to. A scale with a step that shows no number is left out.
 */
export function scalesFor(
  values: ReadonlyMap<string, string>,
  overrides: Readonly<Record<string, string>>,
  edited: Readonly<Record<string, TokenScale>>,
  theme?: ShownTheme,
): Record<string, TokenScale> {
  const out: Record<string, TokenScale> = {};
  for (const source of scaleSources(theme)) {
    const amounts = source.tokens.map((name) => stepAmount(name, values.get(name) ?? ''));
    if (amounts.some(Number.isNaN)) continue;
    const own = source.tokens.some((name) => overrideValue(overrides, name) !== undefined) ? getOwn(edited, source.group) : undefined;
    setOwn(out, source.group, fits(source, own) ? own : standingScale(source, amounts, theme));
  }
  return out;
}

/** `edited` without the edit of a group none of whose steps is overridden any more, which no step shows. */
export function liveScales(
  edited: Readonly<Record<string, TokenScale>>,
  overrides: Readonly<Record<string, string>>,
): Readonly<Record<string, TokenScale>> {
  const live = Object.entries(edited).filter(([, { tokens }]) => tokens.some((name) => overrideValue(overrides, name) !== undefined));
  return live.length === Object.keys(edited).length ? edited : Object.fromEntries(live);
}

/** An edited scale, and the steps of it that still hold what its edit generated. */
export interface UnsavedScale {
  /** The scale's name in the definition. */
  readonly name: string;
  /** The panel's group for it, which its edit is kept under. */
  readonly group: string;
  /** The steps the edit writes. A step edited by hand after the scale is saved as a token edit of its own. */
  readonly tokens: readonly string[];
  readonly edit: ScaleEdit;
}

/** An edited scale, and why it cannot be saved as one, or null where it can as far as the trial's overrides go. */
export interface EditedScale extends UnsavedScale {
  readonly refused: string | null;
}

/**
 * Each edited scale, with the steps that still hold what its edit generated, which are never hand edits. A step edited
 * by hand after its scale is left to be pinned over the scale. A scale with a step reset to the theme's value, or
 * emptied, is refused, since the step would then show the edit's value where the trial showed the theme's; so is one
 * no step of which holds what it generated, whose base and seeds would change tokens the trial never showed changed,
 * and one whose steps are not those `theme` has now, in name and order.
 */
export function editedScales(
  edited: Readonly<Record<string, TokenScale>>,
  overrides: Readonly<Record<string, string>>,
  theme?: ShownTheme,
): EditedScale[] {
  return Object.entries(edited).map(([group, edit]): EditedScale => {
    const source = sourceOf(group, theme);
    const tokens = (scaleValues(edit.tokens, edit) ?? [])
      .filter(([token, value]) => overrideValue(overrides, token) === value)
      .map(([token]) => token);
    const refused =
      !source || !fits(source, edit)
        ? 'its steps no longer match the theme’s'
        : !source.tokens.every((token) => overrideValue(overrides, token) !== undefined)
          ? 'a step of it was reset or emptied, which the scale would then change'
          : tokens.length === 0
            ? 'every step of it was edited by hand since'
            : null;
    return { name: source?.name ?? group, group, tokens, edit: { base: edit.base, rule: edit.rule }, refused };
  });
}

/** The edited scales a save can write as far as the trial's overrides go: {@link editedScales} less those refused. */
export function unsavedScales(
  edited: Readonly<Record<string, TokenScale>>,
  overrides: Readonly<Record<string, string>>,
  theme?: ShownTheme,
): UnsavedScale[] {
  return editedScales(edited, overrides, theme).flatMap(({ refused, ...scale }) => (refused === null ? [scale] : []));
}
