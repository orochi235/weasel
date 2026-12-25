import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { type AxisChoice, type AxisDefs, fullAxisChoice, isByAxis, mergeAxes } from '../model/axes.ts';
import type { ThemeDefinition } from '../model/definition.ts';
import { alwaysDeclaredSteps, declaredSteps, stepsAt, type StepScope } from './steps.ts';

/** Finds a definition by name, for resolving `extends`. */
export type Lookup = (name: string) => ThemeDefinition | undefined;

const LAYERS = ['seeds', 'ramps', 'scales', 'semantics', 'components', 'pins'] as const;

/** Step names an entry gives: at `sel` when there is one, otherwise at every selection (`always`) or at some (`any`). */
interface StepReader {
  always(entry: unknown): string[];
  any(entry: unknown): string[];
}

function stepReader(scope: StepScope, sel: AxisChoice | undefined): StepReader {
  if (sel === undefined) return { always: (e) => alwaysDeclaredSteps(e, scope), any: (e) => declaredSteps(e, scope) };
  const at = (e: unknown) => stepsAt(e, sel, scope) ?? [];
  return { always: at, any: at };
}

/** Tokens `def` produces itself (its ramp and scale steps, semantics, and components), which it derives rather than inherits pinned. */
function ownTokens(def: ThemeDefinition, read: (entry: unknown) => string[]): Set<string> {
  const names = new Set<string>([...Object.keys(def.semantics ?? {}), ...Object.keys(def.components ?? {})]);
  for (const layer of [def.ramps, def.scales]) {
    for (const [name, entry] of Object.entries(layer ?? {})) for (const step of read(entry)) names.add(`${name}-${step}`);
  }
  return names;
}

/** The `type` every leaf of a pin gives, or undefined when a leaf gives none or two leaves differ. */
function typeOfPin(v: unknown): string | undefined {
  if (!isByAxis(v)) return isPlainObject(v) && 'value' in v && typeof v.type === 'string' ? v.type : undefined;
  const types = new Set(Object.entries(v).filter(([k]) => k !== 'by').map(([, x]) => typeOfPin(x)));
  return types.size === 1 ? [...types][0] : undefined;
}

/**
 * A pin leaf that omits its type, given the type of the parent's pin it replaces, as a pin over a component takes the
 * component's (`pinToken`); split by the parent's axis where its branches differ.
 */
function typedFromParent(child: unknown, parent: unknown, axes: AxisDefs): unknown {
  if (parent === undefined || (isPlainObject(child) && 'value' in child && child.type !== undefined)) return child;
  const type = typeOfPin(parent);
  if (type !== undefined) return { ...(isPlainObject(child) && 'value' in child ? child : { value: child }), type };
  const values = isByAxis(parent) ? Object.keys(getOwn(axes, parent.by)?.values ?? {}) : [];
  if (!isByAxis(parent) || values.length === 0) return child;
  const out: Record<string, unknown> = { by: parent.by };
  for (const v of values) setOwn(out, v, typedFromParent(child, getOwn(parent, v), axes));
  return out;
}

/**
 * A child's pin with the axis values a `by` leaves out taken from the parent's pin of the same name, and each leaf
 * that omits its type given the parent's.
 */
function fillFromParent(child: unknown, parent: unknown, axes: AxisDefs): unknown {
  if (parent === undefined) return child;
  if (!isByAxis(child)) return typedFromParent(child, parent, axes);
  const values = Object.keys(getOwn(axes, child.by)?.values ?? {});
  const out: Record<string, unknown> = { ...child };
  for (const v of values) {
    const inherited = isByAxis(parent) && parent.by === child.by ? getOwn(parent, v) : parent;
    if (Object.hasOwn(out, v)) setOwn(out, v, fillFromParent(out[v], inherited, axes));
    else if (inherited !== undefined) setOwn(out, v, inherited);
  }
  return out;
}

/**
 * `v` with every `by` on an axis `own` declares given a branch for each value only `all` has, copied from the branch
 * for `own`'s default: no block of the theme that wrote `v` matches a value a descendant added, so the runtime reads
 * that theme at its default there.
 */
function widen(v: unknown, own: AxisDefs, all: AxisDefs): unknown {
  if (Array.isArray(v)) return v.map((x) => widen(x, own, all));
  if (!isPlainObject(v)) return v;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) setOwn(out, k, k === 'by' ? x : widen(x, own, all));
  const axis = isByAxis(v) ? getOwn(own, v.by) : undefined;
  if (!isPlainObject(axis) || !isPlainObject(axis.values) || typeof axis.default !== 'string' || !Object.hasOwn(out, axis.default)) return out;
  const values: unknown = getOwn(all, v.by as string)?.values;
  for (const value of isPlainObject(values) ? Object.keys(values) : []) {
    if (!Object.hasOwn(axis.values, value) && !Object.hasOwn(out, value)) setOwn(out, value, out[axis.default]);
  }
  return out;
}

/** `def`'s own entries, each widened from `own` (its axes with everything it extends) to `all`. */
function widenLayers(def: ThemeDefinition, own: AxisDefs, all: AxisDefs | undefined): ThemeDefinition {
  if (all === undefined) return def;
  const out: Record<string, unknown> = { ...def };
  for (const layer of LAYERS) if (def[layer] !== undefined) out[layer] = widen(def[layer], own, all);
  return out as unknown as ThemeDefinition;
}

/** A definition with its `extends` chain folded in. */
export interface MergedChain {
  readonly def: ThemeDefinition;
  /** Per layer, the {@link stepKey}s of inherited ramp or scale steps a descendant's differently named entry replaces, which derive leaves unproduced. */
  readonly replaced: { readonly ramps: ReadonlySet<string>; readonly scales: ReadonlySet<string> };
  /** Inherited names a descendant's step produces at some selections but not all; with no selection, their inherited entries are kept. */
  readonly partly: ReadonlySet<string>;
}

const STEP_LAYERS = ['ramps', 'scales'] as const;

/** How {@link MergedChain.replaced} names one entry's step: two entries can give the same token name. */
export const stepKey = (entry: string, step: string): string => JSON.stringify([entry, step]);

/** Each step an entry of `layer` gives, as `read` gives them: its token name and its {@link stepKey}. */
function layerSteps(entries: Readonly<Record<string, unknown>> | undefined, read: (entry: unknown) => string[]): [string, string][] {
  return Object.entries(entries ?? {}).flatMap(([name, entry]) => read(entry).map((step): [string, string] => [`${name}-${step}`, stepKey(name, step)]));
}

/** The definition with its whole `extends` chain folded in, child entries winning. */
export function mergeChain(def: ThemeDefinition, lookup?: Lookup): ThemeDefinition {
  return foldChain(def, lookup).def;
}

/**
 * {@link mergeChain}, with the inherited steps a child replaces from another layer; a child's entry wins in any layer.
 * Given a selection, a child's step declared at only some selections replaces what it inherits there alone; without
 * one, only a step declared at every selection replaces it.
 */
export function foldChain(def: ThemeDefinition, lookup?: Lookup, selection?: AxisChoice): MergedChain {
  const axes = fold(def, lookup, new Set(), undefined, undefined).def.axes ?? {};
  return fold(def, lookup, new Set(), selection === undefined ? undefined : fullAxisChoice(axes, selection), axes);
}

/** `all` is the whole chain's axes, which every entry is widened to; undefined leaves entries as written. */
function fold(def: ThemeDefinition, lookup: Lookup | undefined, seen: ReadonlySet<string>, sel: AxisChoice | undefined, all: AxisDefs | undefined): MergedChain {
  if (seen.has(def.name)) throw new Error(`extends cycle at theme "${def.name}"`);
  if (!def.extends) return { def: widenLayers(def, def.axes ?? {}, all), replaced: { ramps: new Set(), scales: new Set() }, partly: new Set() };
  const parentDef = lookup?.(def.extends);
  if (!parentDef) throw new Error(`Theme "${def.name}" extends "${def.extends}", which is not defined`);
  const { def: parent, replaced: above, partly: partlyAbove } = fold(parentDef, lookup, new Set([...seen, def.name]), sel, all);
  const axes = mergeAxes(parent.axes ?? {}, def.axes ?? {});
  def = widenLayers(def, axes, all);
  const out: Record<string, unknown> = { ...def };
  for (const layer of LAYERS) out[layer] = { ...(parent[layer] ?? {}), ...(def[layer] ?? {}) };
  const read = stepReader({ axes, seeds: out.seeds as ThemeDefinition['seeds'] }, sel);
  const shadowed = ownTokens(def, read.always);
  const partly = new Set([...partlyAbove, ...[...ownTokens(def, read.any)].filter((n) => !shadowed.has(n))]);
  for (const layer of ['semantics', 'components'] as const) {
    const mine = def[layer] ?? {};
    out[layer] = Object.fromEntries(Object.entries(out[layer] as object).filter(([n]) => Object.hasOwn(mine, n) || !shadowed.has(n)));
  }
  const replaced = { ramps: new Set<string>(), scales: new Set<string>() };
  for (const layer of STEP_LAYERS) {
    const mine = def[layer] ?? {};
    for (const k of above[layer]) if (!Object.hasOwn(mine, (JSON.parse(k) as [string, string])[0])) replaced[layer].add(k);
    const inherited = Object.fromEntries(Object.entries(parent[layer] ?? {}).filter(([n]) => !Object.hasOwn(mine, n)));
    for (const [n, k] of layerSteps(inherited, read.any)) if (shadowed.has(n)) replaced[layer].add(k);
  }
  const inherited = Object.entries(parent.pins ?? {}).filter(([name]) => !shadowed.has(name));
  const parentPins: Record<string, unknown> = parent.pins ?? {};
  const parentPin = (name: string) => (shadowed.has(name) ? undefined : getOwn(parentPins, name));
  const own = Object.entries(def.pins ?? {}).map(([name, v]) => [name, fillFromParent(v, parentPin(name), axes)]);
  out.pins = { ...Object.fromEntries(inherited), ...Object.fromEntries(own) };
  out.axes = axes;
  out.tints = def.tints ?? parent.tints;
  if (out.tints === undefined) delete out.tints;
  return { def: out as unknown as ThemeDefinition, replaced, partly };
}
