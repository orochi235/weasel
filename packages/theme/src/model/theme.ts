import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { axisNameProblem, axisNamesProblem, axisValueProblem, isByAxis, mergeAxes, schemeAxesProblem, type AxisDefs, type Varying } from './axes.ts';
import type { SerializableColorList } from '../values/colorListItems.ts';
import type { PinObject, PinValue, ThemeDefinition } from './definition.ts';
import { isAlpha, isSafeTokenName, unsafeTokenName, type RawToken, type TokenValue } from './dtcg/types.ts';
import { BAKED_THEMES } from '../generated/themes.ts';
import { themeAxes } from './resolveTheme.ts';

/**
 * A theme ready to resolve: its axes and its tokens, each plain or varying by
 * axis, references intact. A `by` that leaves a value out contributes nothing
 * for that selection, so the theme it extends supplies it.
 */
export interface Theme {
  readonly name: string;
  readonly extends: Theme | null;
  readonly axes: AxisDefs;
  readonly tokens: Readonly<Record<string, Varying<RawToken>>>;
  /** Ramp name → step names in order, for the ramps this theme declares itself. */
  readonly ramps?: Readonly<Record<string, readonly string[]>>;
  /** The colors a `tint` index picks from. Absent: the nearest theme it extends that has one. */
  readonly tints?: SerializableColorList;
}

/** What `defineTheme` accepts: a definition whose `extends` is a `Theme`, holding pins and components only. */
export type ThemeInput = Omit<ThemeDefinition, 'extends'> & { readonly extends?: Theme | null };

const isPinObject = (v: PinValue): v is PinObject =>
  isPlainObject(v) && 'value' in v;

function toRaw(v: Varying<PinValue>): Varying<RawToken> {
  if (isByAxis(v)) {
    const out: Record<string, unknown> = { by: v.by };
    for (const [k, x] of Object.entries(v)) if (k !== 'by') setOwn(out, k, toRaw(x as Varying<PinValue>));
    return out as Varying<RawToken>;
  }
  const obj: PinObject = isPinObject(v) ? v : { value: v as TokenValue };
  if (obj.alpha !== undefined && !isAlpha(obj.alpha)) throw new Error(`alpha ${String(obj.alpha)} is not a number from 0 to 1`);
  const raw = { type: obj.type ?? 'unknown', value: obj.value, alpha: obj.alpha, description: obj.description };
  return obj.scope === undefined ? raw : { ...raw, scope: obj.scope };
}

/** The built-in theme, from the baked output of themes/weasel.json. */
export const weaselTheme: Theme = {
  name: 'weasel',
  extends: null,
  axes: BAKED_THEMES.weasel.axes,
  tokens: BAKED_THEMES.weasel.tokens,
  ramps: BAKED_THEMES.weasel.ramps,
  tints: BAKED_THEMES.weasel.tints,
};

/**
 * Build a theme from pins. Unless `extends` says otherwise the result layers
 * onto `weaselTheme`, so a theme only names what it changes. A definition with
 * seeds, ramps, scales or semantics needs deriving first.
 */
export function defineTheme(input: ThemeInput): Theme {
  if (typeof input.extends === 'string') {
    throw new Error(
      `Theme "${input.name}" extends "${input.extends}" by name; defineTheme needs the Theme itself (e.g. weaselTheme), not a definition's name.`,
    );
  }
  const rules = (['seeds', 'ramps', 'scales', 'semantics'] as const).filter((k) => Object.keys(input[k] ?? {}).length > 0);
  if (rules.length > 0) {
    throw new Error(
      `Theme "${input.name}" has ${rules.join(', ')}, which need deriving. Bake it with \`bake\` from @weasel-js/theme/engine.`,
    );
  }
  const base = input.extends === undefined ? weaselTheme : input.extends;
  const all = mergeAxes(base ? themeAxes(base) : {}, input.axes ?? {});
  for (const [axis, def] of Object.entries(input.axes ?? {})) {
    const problem = axisNameProblem(axis);
    if (problem) throw new Error(`Theme "${input.name}": ${problem}`);
    for (const [value, entry] of Object.entries(def.values ?? {})) {
      const bad = axisValueProblem(value, entry);
      if (bad) throw new Error(`Theme "${input.name}": axis "${axis}": ${bad}`);
    }
    if (!Object.hasOwn(getOwn(all, axis)?.values ?? {}, def.default)) {
      throw new Error(`Theme "${input.name}": axis "${axis}" defaults to "${def.default}", which is not one of its values`);
    }
  }
  const problem = axisNamesProblem(all) ?? schemeAxesProblem(all);
  if (problem) throw new Error(`Theme "${input.name}": ${problem}`);
  const tokens: Record<string, Varying<RawToken>> = {};
  for (const [name, v] of Object.entries({ ...input.components, ...input.pins })) {
    if (!isSafeTokenName(name)) throw new Error(`Theme "${input.name}": ${unsafeTokenName(name)}`);
    setOwn(tokens, name, toRaw(v));
  }
  return {
    name: input.name,
    extends: base,
    axes: input.axes ?? {},
    tokens,
    ...(input.tints !== undefined ? { tints: input.tints } : {}),
  };
}
