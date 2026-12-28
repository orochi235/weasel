import { refitScale, type TokenScale, type TokenScaleRule } from '@weasel-js/labkit';
import { THEME_SOURCES, TOKEN_MANIFEST } from '@weasel-js/theme';
import { scale as generateScale } from '@weasel-js/theme/engine';
import { getOwn, setOwn } from '@weasel-js/registry';
import { overrideValue } from './overrides';
import { scaleAt, type ScaleEdit } from './saveScales';
import { DEFAULT_THEME, TOKEN_PREFIX, type TrialTheme } from './trialTheme';

const MANIFEST = new Map(TOKEN_MANIFEST.map((token) => [token.name, token]));

interface ScaleSource {
  readonly name: string;
  readonly group: string;
  readonly steps: readonly string[];
  readonly tokens: readonly string[];
  /** The definition's rule, or its kind alone when a parameter is a reference or varies by axis. */
  readonly rule: TokenScaleRule | TokenScaleRule['kind'];
}

const literal = (v: unknown): v is number => typeof v === 'number';

/** The weasel theme's scales, as the panel can regenerate them. */
const SCALE_SOURCES: readonly ScaleSource[] = Object.entries(THEME_SOURCES[DEFAULT_THEME]?.scales ?? {}).flatMap(([name, def]) => {
  if (!Array.isArray(def.steps)) return [];
  const steps = def.steps as readonly string[];
  const tokens = steps.map((step) => `${TOKEN_PREFIX}${name}-${step}`);
  const group = MANIFEST.get(tokens[0] ?? '')?.group;
  if (!group) return [];
  const factors = Array.isArray(def.factors) && def.factors.every(literal) ? (def.factors as number[]) : null;
  const rule: ScaleSource['rule'] =
    def.factors !== undefined
      ? factors
        ? { kind: 'factors', factors }
        : 'factors'
      : def.ratio !== undefined
        ? literal(def.ratio)
          ? { kind: 'ratio', ratio: def.ratio }
          : 'ratio'
        : literal(def.step)
          ? { kind: 'step', step: def.step }
          : 'step';
  return [{ name, group, steps, tokens, rule }];
});

/**
 * Each of the tokens of `group`'s scale and the value `next` gives it, or `undefined` when the theme has no such scale
 * or `next` does not fit it.
 */
export function scaleValuesFor(group: string, next: TokenScale): [string, string][] | undefined {
  const source = SCALE_SOURCES.find((sc) => sc.group === group);
  return source && fits(source, next) ? scaleValues(source, next) : undefined;
}

/** Whether `edit` can generate `source`'s steps: an edit persisted before the theme's steps changed may not. */
function fits(source: ScaleSource, edit: TokenScale | undefined): edit is TokenScale {
  return edit !== undefined && (edit.rule.kind !== 'factors' || edit.rule.factors.length === source.steps.length);
}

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

/** Each of a scale's tokens and the value `next` gives it. */
function scaleValues(source: ScaleSource, next: TokenScale): [string, string][] {
  const { rule } = next;
  const values = generateScale(source.steps, {
    base: next.base,
    ...(rule.kind === 'factors' ? { factors: rule.factors } : rule.kind === 'ratio' ? { ratio: rule.ratio } : { step: rule.step }),
  });
  return source.steps.flatMap((step, i) => {
    const value = getOwn(values, step);
    const name = source.tokens[i];
    return value !== undefined && name !== undefined ? [[name, value]] : [];
  });
}

/** The px `scale` gives each of `source`'s steps. */
const generatedAmounts = (source: ScaleSource, scale: TokenScale): number[] => scaleValues(source, scale).map(([, value]) => inPx(value));

/** A scale as its theme's definition gives it, or read back from what its steps show where the definition does not say. */
function standingScale(source: ScaleSource, amounts: readonly number[], theme: TrialTheme | undefined): TokenScale {
  const given = theme?.definition && scaleAt(theme.definition, source.name, theme.selection);
  const scale = given && { tokens: source.tokens, ...given };
  if (fits(source, scale)) return scale;
  const read = readBack(source, amounts);
  if (theme?.definition) return read;
  // Another theme's steps need not follow this rule: where they do not, the rule is fitted to them.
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
  theme?: TrialTheme,
): Record<string, TokenScale> {
  const out: Record<string, TokenScale> = {};
  for (const source of SCALE_SOURCES) {
    const amounts = source.tokens.map((name) => stepAmount(name, values.get(name) ?? ''));
    if (amounts.some(Number.isNaN)) continue;
    const own = source.tokens.some((name) => overrideValue(overrides, name) !== undefined) ? getOwn(edited, source.group) : undefined;
    setOwn(out, source.group, fits(source, own) ? own : standingScale(source, amounts, theme));
  }
  return out;
}

/** The tokens of `group`'s scale; none when the theme has no such scale. */
export const scaleTokens = (group: string): readonly string[] => SCALE_SOURCES.find((source) => source.group === group)?.tokens ?? [];

/** `edited` without the edit of a group none of whose steps is overridden any more, which no step shows. */
export function liveScales(
  edited: Readonly<Record<string, TokenScale>>,
  overrides: Readonly<Record<string, string>>,
): Readonly<Record<string, TokenScale>> {
  const idle = SCALE_SOURCES.filter(
    (source) => getOwn(edited, source.group) !== undefined && source.tokens.every((name) => overrideValue(overrides, name) === undefined),
  );
  if (idle.length === 0) return edited;
  const groups = new Set(idle.map((source) => source.group));
  return Object.fromEntries(Object.entries(edited).filter(([group]) => !groups.has(group)));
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
 * and one whose steps no longer match the theme's.
 */
export function editedScales(edited: Readonly<Record<string, TokenScale>>, overrides: Readonly<Record<string, string>>): EditedScale[] {
  return SCALE_SOURCES.flatMap((source): EditedScale[] => {
    const edit = getOwn(edited, source.group);
    if (edit === undefined) return [];
    const { name, group } = source;
    const asEdit = { base: edit.base, rule: edit.rule };
    if (!fits(source, edit)) return [{ name, group, tokens: [], edit: asEdit, refused: 'its steps no longer match the theme’s' }];
    const tokens = scaleValues(source, edit)
      .filter(([token, value]) => overrideValue(overrides, token) === value)
      .map(([token]) => token);
    const refused = !source.tokens.every((token) => overrideValue(overrides, token) !== undefined)
      ? 'a step of it was reset or emptied, which the scale would then change'
      : tokens.length === 0
        ? 'every step of it was edited by hand since'
        : null;
    return [{ name, group, tokens, edit: asEdit, refused }];
  });
}

/** The edited scales a save can write as far as the trial's overrides go: {@link editedScales} less those refused. */
export function unsavedScales(edited: Readonly<Record<string, TokenScale>>, overrides: Readonly<Record<string, string>>): UnsavedScale[] {
  return editedScales(edited, overrides).flatMap(({ refused, ...scale }) => (refused === null ? [scale] : []));
}
