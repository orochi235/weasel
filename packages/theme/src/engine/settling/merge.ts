import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { type AxisChoice, type AxisDefs, enumerateAxisChoices, fullAxisChoice, isByAxis, mergeAxes, pick } from '../../model/axes.ts';
import type { ThemeDefinition } from '../../model/definition.ts';
import { alwaysDeclaredSteps, declaredSteps, stepsAt, type StepScope } from './steps.ts';

/** Finds a definition by name, for resolving `extends`. */
export type Lookup = (name: string) => ThemeDefinition | undefined;

const LAYERS = ['seeds', 'ramps', 'scales', 'semantics', 'components', 'pins'] as const;

/** What an entry gives, read at `sel` when there is one, otherwise at every selection (`always`) or at some (`any`). */
interface Reading {
  /** A ramp or scale entry's step names. */
  steps(entry: unknown): string[];
  /** Whether a semantic or component entry has a branch. */
  picks(entry: unknown): boolean;
}

interface StepReader {
  readonly always: Reading;
  readonly any: Reading;
}

function stepReader(scope: StepScope, sel: AxisChoice | undefined): StepReader {
  if (sel === undefined) {
    const selections = enumerateAxisChoices(scope.axes ?? {});
    return {
      always: { steps: (e) => alwaysDeclaredSteps(e, scope), picks: (e) => selections.every((s) => pick(e, s).ok) },
      any: { steps: (e) => declaredSteps(e, scope), picks: (e) => selections.some((s) => pick(e, s).ok) },
    };
  }
  const at: Reading = { steps: (e) => stepsAt(e, sel, scope) ?? [], picks: (e) => pick(e, sel).ok };
  return { always: at, any: at };
}

/**
 * Tokens `def` produces itself (its ramp and scale steps, semantics, and components), which it derives rather than
 * inherits pinned. A semantic or component counts where it has a branch, as a step counts where it is declared.
 */
function ownTokens(def: ThemeDefinition, read: Reading): Set<string> {
  const names = new Set<string>();
  for (const layer of [def.semantics, def.components]) {
    for (const [name, entry] of Object.entries(layer ?? {})) if (read.picks(entry)) names.add(name);
  }
  for (const layer of [def.ramps, def.scales]) {
    for (const [name, entry] of Object.entries(layer ?? {})) for (const step of read.steps(entry)) names.add(`${name}-${step}`);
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

/** `def`'s semantics and components, each with the branches it leaves out taken from the parent's entry of the same name and layer. */
function fillRuleLayers(def: ThemeDefinition, parent: ThemeDefinition, axes: AxisDefs): ThemeDefinition {
  const out: Record<string, unknown> = { ...def };
  for (const layer of ['semantics', 'components'] as const) {
    if (def[layer] === undefined) continue;
    const above: Record<string, unknown> = parent[layer] ?? {};
    out[layer] = Object.fromEntries(Object.entries(def[layer]).map(([n, v]) => [n, fillFromParent(v, getOwn(above, n), axes)]));
  }
  return out as unknown as ThemeDefinition;
}

/** Whether, at `sel`, the parent produces a name from its pins, its steps, or `layer`. */
function suppliedAt(parent: ThemeDefinition, read: Reading, sel: AxisChoice): (layer: 'semantics' | 'components', name: string) => boolean {
  const steps = new Set([...layerSteps(parent.ramps, read), ...layerSteps(parent.scales, read)].map(([n]) => n));
  return (layer, name) => {
    const pin = getOwn(parent.pins ?? {}, name);
    if (pin !== undefined && pick(pin, sel).ok) return true;
    const rules: Readonly<Record<string, unknown>> = parent[layer] ?? {};
    const rule = getOwn(rules, name);
    return (rule !== undefined && pick(rule, sel).ok) || steps.has(name);
  };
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
function layerSteps(entries: Readonly<Record<string, unknown>> | undefined, read: Reading): [string, string][] {
  return Object.entries(entries ?? {}).flatMap(([name, entry]) => read.steps(entry).map((step): [string, string] => [`${name}-${step}`, stepKey(name, step)]));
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
  // Entries are widened to the whole chain's axes, so they are read at every selection it has, a descendant's added values included.
  const chainAxes = all ?? axes;
  def = fillRuleLayers(def, parent, chainAxes);
  const out: Record<string, unknown> = { ...def };
  for (const layer of LAYERS) out[layer] = { ...(parent[layer] ?? {}), ...(def[layer] ?? {}) };
  const read = stepReader({ axes: chainAxes, seeds: out.seeds as ThemeDefinition['seeds'] }, sel);
  const shadowed = ownTokens(def, read.always);
  const partly = new Set([...partlyAbove, ...[...ownTokens(def, read.any)].filter((n) => !shadowed.has(n))]);
  const supplied = sel === undefined ? undefined : suppliedAt(parent, read.always, sel);
  for (const layer of ['semantics', 'components'] as const) {
    const mine = def[layer] ?? {};
    const other = layer === 'semantics' ? 'components' : 'semantics';
    out[layer] = Object.fromEntries(
      Object.entries(out[layer] as object).filter(([n]) => {
        if (!Object.hasOwn(mine, n)) return !shadowed.has(n);
        // With no branch here, the child's entry gives way to an inherited producer of the name in another layer.
        return supplied === undefined || shadowed.has(n) || !supplied(other, n);
      }),
    );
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
  const own = Object.entries(def.pins ?? {}).map(([name, v]) => [name, fillFromParent(v, parentPin(name), all ?? axes)]);
  out.pins = { ...Object.fromEntries(inherited), ...Object.fromEntries(own) };
  out.axes = axes;
  out.tints = def.tints ?? parent.tints;
  if (out.tints === undefined) delete out.tints;
  return { def: out as unknown as ThemeDefinition, replaced, partly };
}
