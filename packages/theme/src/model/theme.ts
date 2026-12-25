import { deepEqual, getOwn, hasOwnKey, isPlainObject, setOwn } from '@weasel-js/registry';
import {
  axisNameProblem, axisNamesProblem, axisValueProblem, enumerateAxisChoices, isByAxis, mergeAxes, pick, schemeAxesProblem, valuesOf,
  type AxisChoice, type AxisDefs, type Varying,
} from './axes.ts';
import { tokenAt } from './chainTokens.ts';
import type { SerializableColorList } from '../values/colorListItems.ts';
import type { PinObject, PinValue, ThemeDefinition } from './definition.ts';
import { isAlpha, isSafeTokenName, unsafeTokenName, type RawToken, type TokenValue } from './dtcg/types.ts';
import { BAKED_THEMES } from '../generated/themes.ts';
import { themeAxes, themeChain } from './resolveTheme.ts';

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

/** A pin or component leaf as a token, its omitted type, description and scope taken from `prior`. */
function leafToRaw(v: PinValue, prior?: RawToken): RawToken {
  const obj: PinObject = isPinObject(v) ? v : { value: v as TokenValue };
  if (obj.alpha !== undefined && !isAlpha(obj.alpha)) throw new Error(`alpha ${String(obj.alpha)} is not a number from 0 to 1`);
  const raw = { type: obj.type ?? prior?.type ?? 'unknown', value: obj.value, alpha: obj.alpha, description: obj.description ?? prior?.description };
  const scope = obj.scope ?? prior?.scope;
  return scope === undefined ? raw : { ...raw, scope };
}

/** A component as tokens, each leaf as written: the engine gives a component nothing to inherit metadata from. */
function toRaw(v: Varying<PinValue>): Varying<RawToken> {
  if (!isByAxis(v)) return leafToRaw(v);
  const out: Record<string, unknown> = { by: v.by };
  for (const [k, x] of Object.entries(v)) if (k !== 'by') setOwn(out, k, toRaw(x as Varying<PinValue>));
  return out as Varying<RawToken>;
}

/** What the theme built so far, the extends chain under its components, offers a token at each selection. */
interface Below {
  readonly axes: AxisDefs;
  readonly selections: readonly AxisChoice[];
  readonly component: Varying<RawToken> | undefined;
  /** The token a pin replaces at a full selection: the component where it has one, else the chain's. */
  readonly prior: (sel: AxisChoice) => RawToken | undefined;
}

const sameMeta = (a: RawToken, b: RawToken): boolean =>
  a.type === b.type && a.description === b.description && deepEqual(a.scope, b.scope);

/**
 * A pin's leaf over what it replaces at every selection `fixed` admits. One token where those selections agree
 * on the metadata it inherits, else split by the next axis `fixed` leaves open until they do.
 */
function pinLeaf(v: PinValue, fixed: AxisChoice, below: Below): Varying<RawToken> {
  const sels = below.selections.filter((sel) => Object.entries(fixed).every(([a, x]) => getOwn(sel, a) === x));
  const leaves = sels.map((sel) => leafToRaw(v, below.prior(sel)));
  if (leaves.length === 0 || leaves.every((l) => sameMeta(l, leaves[0]!))) return leaves[0] ?? leafToRaw(v);
  const axis = Object.keys(below.axes).find((a) => !Object.hasOwn(fixed, a))!;
  const out: Record<string, unknown> = { by: axis };
  for (const value of Object.keys(valuesOf(getOwn(below.axes, axis)))) setOwn(out, value, pinLeaf(v, { ...fixed, [axis]: value }, below));
  return out as Varying<RawToken>;
}

/**
 * A pin laid over what it replaces as the engine lays it (`applyPins`): a selection the pin's `by` leaves out
 * keeps the component, at every depth, and a leaf takes its omitted metadata from the token it replaces.
 */
function pinOver(v: Varying<PinValue>, fixed: AxisChoice, below: Below): Varying<RawToken> | undefined {
  if (!isByAxis(v)) return pinLeaf(v, fixed, below);
  const def = getOwn(below.axes, v.by);
  // No selection names an axis the theme does not declare, so the pin replaces nothing anywhere.
  if (!def) return below.component ?? toRaw(v);
  const out: Record<string, unknown> = { by: v.by };
  const values = new Set([...Object.keys(valuesOf(def)), ...Object.keys(v).filter((k) => k !== 'by')]);
  for (const value of values) {
    const branch = Object.hasOwn(v, value) ? pinOver(v[value] as Varying<PinValue>, { ...fixed, [v.by]: value }, below) : below.component;
    if (branch !== undefined) setOwn(out, value, branch);
  }
  return out as Varying<RawToken>;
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
  const components = input.components ?? {};
  const pins = input.pins ?? {};
  const chain = base ? themeChain(base) : [];
  const selections = enumerateAxisChoices(all);
  for (const name of new Set([...Object.keys(components), ...Object.keys(pins)])) {
    if (!isSafeTokenName(name)) throw new Error(`Theme "${input.name}": ${unsafeTokenName(name)}`);
    const component = hasOwnKey(components, name) ? toRaw(components[name]!) : undefined;
    if (!hasOwnKey(pins, name)) {
      setOwn(tokens, name, component!);
      continue;
    }
    const prior = (sel: AxisChoice): RawToken | undefined => {
      const own = component && pick(component, sel);
      return own?.ok ? own.value : tokenAt(chain, name, sel);
    };
    const token = pinOver(pins[name]!, {}, { axes: all, selections, component, prior });
    if (token !== undefined) setOwn(tokens, name, token);
  }
  return {
    name: input.name,
    extends: base,
    axes: input.axes ?? {},
    tokens,
    ...(input.tints !== undefined ? { tints: input.tints } : {}),
  };
}
