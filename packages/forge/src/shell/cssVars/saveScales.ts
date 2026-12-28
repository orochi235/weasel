import type { TokenScaleRule } from '@weasel-js/labkit';
import { isByAxis, type AxisDefs, type AxisChoice, type ThemeDefinition } from '@weasel-js/theme';
import { type Lookup, mergeChain, scale as generateScale, seedReference, stepsAt } from '@weasel-js/theme/engine';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import type { StoryGlobals } from '../../protocol/messages';

/** A scale as the panel left it: what a save writes into the definition. */
export interface ScaleEdit {
  readonly base: number;
  readonly rule: TokenScaleRule;
}

export type ScaleEditResult =
  | { readonly ok: true; readonly definition: ThemeDefinition }
  | { readonly ok: false; readonly message: string };

export type Holder = Record<string | number, unknown>;

export interface Slot {
  readonly holder: Holder;
  readonly key: string | number;
  /** Where the slot is, for a message: `scales.font-size.base`, `seeds.ui-base.compact`. */
  readonly where: string;
}

const RULE_KEYS = { factors: 'factors', ratio: 'ratio', step: 'step' } as const;

/**
 * The axis values a trial renders under, from the workshop's globals: a global named for an axis picks its value; an
 * axis no global names renders at its default. A global holding something the axis does not offer (`mode: 'auto'`)
 * leaves that axis out, because which value it resolved to is not known here.
 */
export function selectionFor(axes: AxisDefs, globals: StoryGlobals): AxisChoice {
  const out: Record<string, string> = {};
  for (const [axis, def] of Object.entries(axes)) {
    const value = getOwn(globals, axis);
    if (value === undefined) setOwn(out, axis, def.default);
    else if (typeof value === 'string' && Object.hasOwn(def.values, value)) setOwn(out, axis, value);
  }
  return out;
}

export class EditError extends Error {}

/** `holder`'s own entry at `key`, or undefined: a theme names its tokens and seeds, so `toString` is one of them. */
export const ownAt = (holder: Holder, key: string | number): unknown => (Object.hasOwn(holder, key) ? holder[key] : undefined);

/** `holder[key]` followed through its per-axis branches to the one `selection` reads. */
export function requireBranch(holder: Holder, key: string | number, where: string, selection: AxisChoice): Slot {
  let slot: Slot = { holder, key, where };
  for (let value = ownAt(holder, key); isByAxis(value); value = ownAt(slot.holder, slot.key)) {
    const axis = value.by;
    const picked = getOwn(selection, axis);
    if (picked === undefined || picked === 'by' || !Object.hasOwn(value, picked)) {
      throw new EditError(`${slot.where} differs by ${axis}, and which ${axis} this trial shows is not known`);
    }
    slot = { holder: value as unknown as Holder, key: picked, where: `${slot.where}.${picked}` };
  }
  return slot;
}

/** Follows a param through its per-axis branches and `{seeds.name}` references to the number that defines it. */
function requireSlot(root: ThemeDefinition, holder: Holder, key: string | number, where: string, selection: AxisChoice, depth = 0): Slot {
  if (depth > 16) throw new EditError(`${where} references itself`);
  const slot = requireBranch(holder, key, where, selection);
  const { holder: h, key: k, where: w } = slot;
  const value = ownAt(h, k);
  if (typeof value === 'number') return slot;
  if (typeof value === 'string') {
    const name = seedReference(value);
    if (name === undefined) throw new EditError(`${w} is "${value}", which is not a number or a seed`);
    const seeds = root.seeds as Holder | undefined;
    if (!seeds || !Object.hasOwn(seeds, name)) throw new EditError(`${w} names the seed "${name}", which this theme inherits rather than defines`);
    return requireSlot(root, seeds, name, `seeds.${name}`, selection, depth + 1);
  }
  throw new EditError(`${w} is not a number`);
}

/** The axis the param at `holder[key]` first branches on, itself or through the seeds it names; undefined where one value serves every axis. */
function branchingAxis(root: ThemeDefinition, holder: Holder, key: string | number, depth = 0): string | undefined {
  const value = ownAt(holder, key);
  if (isByAxis(value)) return value.by;
  const seed = seedReference(value);
  return seed === undefined || depth > 16 ? undefined : branchingAxis(root, (root.seeds ?? {}) as Holder, seed, depth + 1);
}

/**
 * The axes the param at `holder[key]` branches on along the path `selection` reads, itself and through the seeds it
 * names: every axis value agreeing with `selection` on these reads the same number.
 */
function pathAxes(root: ThemeDefinition, holder: Holder, key: string | number, selection: AxisChoice, into = new Set<string>(), depth = 0): Set<string> {
  return axesRead(root, ownAt(holder, key), selection, into, depth, false);
}

function axesRead(root: ThemeDefinition, value: unknown, selection: AxisChoice, into: Set<string>, depth: number, items: boolean): Set<string> {
  while (isByAxis(value)) {
    into.add(value.by);
    const at = getOwn(selection, value.by);
    if (at === undefined || at === 'by') return into;
    value = getOwn(value as unknown as Holder, at);
  }
  if (items && Array.isArray(value)) {
    for (const item of value) axesRead(root, item, selection, into, depth, false);
  }
  const seed = seedReference(value);
  return seed === undefined || depth > 16 ? into : pathAxes(root, (root.seeds ?? {}) as Holder, seed, selection, into, depth + 1);
}

/** `old` where the axes in `axes` read other than `selection` does, and `value` where they all read as it does. */
function branchOver(old: unknown, axes: readonly string[], value: unknown, root: ThemeDefinition, selection: AxisChoice, where: string): unknown {
  const [axis, ...rest] = axes;
  if (axis === undefined) return value;
  const at = getOwn(selection, axis);
  if (at === undefined || at === 'by') throw new EditError(`${where} differs by ${axis}, and which ${axis} this trial shows is not known`);
  const others = Object.keys(getOwn(root.axes ?? {}, axis)?.values ?? {}).filter((v) => v !== at);
  return { by: axis, ...Object.fromEntries(others.map((v) => [v, old])), [at]: branchOver(old, rest, value, root, selection, `${where}.${at}`) };
}

/**
 * Where a param must be branched rather than written where it lives: past its own per-axis branches, on every axis in
 * `apart` (the other param's) or `covered` (its own, through seeds) that those branches leave out. That is wherever
 * it reads the same number at axis values that differ on an axis in `apart`, and, with `shared`, wherever it reads a
 * seed the scale reads elsewhere too, which written would change the scale on those other paths, or a factor list
 * holds an item that does not differ by every axis in `apart`. Null where it can be written where it lives.
 */
function unbranched(
  holder: Holder,
  key: string | number,
  where: string,
  selection: AxisChoice,
  apart: ReadonlySet<string>,
  covered: ReadonlySet<string>,
  shared: boolean,
): { slot: Slot; axes: string[] } | null {
  if (!shared && [...apart].every((axis) => covered.has(axis))) return null;
  const own = new Set<string>();
  let slot: Slot = { holder, key, where };
  for (let value = ownAt(holder, key); isByAxis(value); value = ownAt(slot.holder, slot.key)) {
    const axis = value.by;
    own.add(axis);
    const at = getOwn(selection, axis);
    if (at === undefined || at === 'by' || !Object.hasOwn(value, at)) {
      throw new EditError(`${slot.where} differs by ${axis}, and which ${axis} this trial shows is not known`);
    }
    slot = { holder: value as unknown as Holder, key: at, where: `${slot.where}.${at}` };
  }
  const axes = [...new Set([...apart, ...covered])].filter((axis) => !own.has(axis));
  return axes.length === 0 && !shared ? null : { slot, axes };
}

/** How many times `scale` names each seed. */
function seedRefs(scale: Holder): Map<string, number> {
  const refs = new Map<string, number>();
  const count = (value: unknown): void => {
    const name = seedReference(value);
    if (name !== undefined) refs.set(name, (refs.get(name) ?? 0) + 1);
    else if (Array.isArray(value)) value.forEach(count);
    else if (value !== null && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (key !== 'description' && key !== 'describe' && key !== 'by') count(child);
      }
    }
  };
  count(scale);
  return refs;
}

/** Whether the param at `holder[key]` reads, along the path `selection` reads, a seed `scale` names more than once. */
function readsShared(root: ThemeDefinition, holder: Holder, key: string | number, selection: AxisChoice, refs: ReadonlyMap<string, number>, depth = 0): boolean {
  let value = ownAt(holder, key);
  while (isByAxis(value)) {
    const at = getOwn(selection, value.by);
    if (at === undefined || at === 'by' || !Object.hasOwn(value, at)) return false;
    value = (value as unknown as Holder)[at];
  }
  const seed = seedReference(value);
  if (seed === undefined || depth > 16) return false;
  return (refs.get(seed) ?? 0) > 1 || readsShared(root, (root.seeds ?? {}) as Holder, seed, selection, refs, depth + 1);
}

/** The factor list `scale` reads at `selection`, past its per-axis branches; undefined where it has none there. */
function listAt(scale: Holder, selection: AxisChoice): unknown[] | undefined {
  let list = ownAt(scale, 'factors');
  while (isByAxis(list)) {
    const at = getOwn(selection, list.by);
    if (at === undefined || at === 'by' || !Object.hasOwn(list, at)) return undefined;
    list = (list as unknown as Holder)[at];
  }
  return Array.isArray(list) ? list : undefined;
}

/** The axes the rule of `scale` branches on along the path `selection` reads, a factor list's items' seeds included. */
function ruleAxes(root: ThemeDefinition, scale: Holder, selection: AxisChoice): Set<string> {
  const kind = kindOf(scale);
  if (kind === null) return new Set();
  return axesRead(root, ownAt(scale, RULE_KEYS[kind]), selection, new Set(), 0, true);
}

/** The factor list the selection reads, through any per-axis branches. */
function requireFactors(holder: Holder, where: string, selection: AxisChoice): { list: Holder; where: string } {
  const slot = requireBranch(holder, 'factors', `${where}.factors`, selection);
  const value = ownAt(slot.holder, slot.key);
  if (!Array.isArray(value)) throw new EditError(`${slot.where} is not a list`);
  return { list: value as unknown as Holder, where: slot.where };
}

const kindOf = (scale: Holder): TokenScaleRule['kind'] | null =>
  scale.factors !== undefined ? 'factors' : scale.ratio !== undefined ? 'ratio' : scale.step !== undefined ? 'step' : null;

const plainLiteral = (value: unknown): boolean =>
  typeof value === 'number' || (Array.isArray(value) && value.every((v) => typeof v === 'number'));

/**
 * The base and rule `definition` gives the scale `name` at `selection`, through its branches and seeds; undefined where
 * it does not say, as with an axis value that is not known.
 */
export function scaleAt(definition: ThemeDefinition, name: string, selection: AxisChoice): ScaleEdit | undefined {
  const scale = getOwn(definition.scales, name) as Holder | undefined;
  const kind = scale && kindOf(scale);
  if (!scale || !kind) return undefined;
  const where = `scales.${name}`;
  const numberAt = (holder: Holder, key: string | number, at: string): number => {
    const slot = requireSlot(definition, holder, key, at, selection);
    return ownAt(slot.holder, slot.key) as number;
  };
  try {
    const base = numberAt(scale, 'base', `${where}.base`);
    if (kind === 'ratio') return { base, rule: { kind, ratio: numberAt(scale, 'ratio', `${where}.ratio`) } };
    if (kind === 'step') return { base, rule: { kind, step: numberAt(scale, 'step', `${where}.step`) } };
    const { list, where: at } = requireFactors(scale, where, selection);
    return { base, rule: { kind, factors: Array.from(list as unknown as unknown[], (_, i) => numberAt(list, i, `${at}.${i}`)) } };
  } catch (e) {
    if (e instanceof EditError) return undefined;
    throw e;
  }
}

/** Swaps `scale`'s rule key for another in place, in the same position, since record order is emission order. */
function swapRule(scale: Holder, from: string | null, to: string, value: unknown): void {
  const entries = Object.entries(scale);
  for (const [k] of entries) delete scale[k];
  for (const [k, v] of entries) setOwn(scale, k === from ? to : k, k === from ? value : v);
  if (from === null) setOwn(scale, to, value);
}

/** The values `edit` generates for the steps `scale` has at `selection`; undefined where those are not known. */
function generated(root: ThemeDefinition, scale: Holder, edit: ScaleEdit, selection: AxisChoice): Record<string, string> | undefined {
  const steps = stepsAt(scale, selection, root);
  if (steps === undefined) return undefined;
  const { rule } = edit;
  if (rule.kind === 'factors' && rule.factors.length !== steps.length) return undefined;
  const by = rule.kind === 'factors' ? { factors: rule.factors } : rule.kind === 'ratio' ? { ratio: rule.ratio } : { step: rule.step };
  return generateScale(steps, { base: edit.base, ...by });
}

/**
 * `definition` with each edited scale written back. A number the scale reads through a reference or a per-axis branch
 * is written where it lives — `{seeds.ui-base}` changes the seed, and only the branch for `selection` — so every other
 * axis value keeps its own. Where the base differs by an axis the edited rule does not branch on, the rule is branched
 * on it, keeping the old one at every other value. The base and rule are also isolated where the steps differ; a param that
 * is a reference to a seed is branched rather than the shared seed written. A rule the definition already gives the same steps with at the edited base is not written.
 * Changing a scale's rule kind replaces the rule for every axis value. It is refused when the old rule was anything
 * but a plain literal, since that would flatten it, and when the base or steps differ by axis, since a kind cannot branch.
 * `lookup` finds what `definition` extends: a scale or a seed it inherits is read, and a write to one refused.
 */
export function applyScaleEdits(
  definition: ThemeDefinition,
  edits: Readonly<Record<string, ScaleEdit>>,
  selection: AxisChoice,
  lookup?: Lookup,
): ScaleEditResult {
  const root = structuredClone(definition) as ThemeDefinition & { scales?: Record<string, Holder> };
  const merged = lookup && mergeChain(definition, lookup);
  // The scales as they are being written, with the seeds and axes they read, inherited ones included.
  const read: ThemeDefinition = merged ? { ...root, seeds: merged.seeds, axes: merged.axes } : root;
  const writes = new Map<Holder, Map<string | number, number>>();
  const write = (slot: Slot, value: number) => {
    let byKey = writes.get(slot.holder);
    if (!byKey) writes.set(slot.holder, (byKey = new Map()));
    const pending = byKey.get(slot.key);
    if (pending !== undefined && pending !== value) throw new EditError(`${slot.where} would need to be both ${pending} and ${value}`);
    byKey.set(slot.key, value);
  };

  try {
    for (const [name, edit] of Object.entries(edits)) {
      const scales = root.scales;
      const scale = getOwn(scales, name);
      if (!scales || !scale) {
        const inherited = getOwn(merged?.scales, name) !== undefined;
        throw new EditError(inherited ? `this theme inherits the scale "${name}" rather than defines it` : `the theme defines no scale "${name}"`);
      }
      const where = `scales.${name}`;
      const before = scaleAt(read, name, selection);
      const stepAxes = axesRead(read, scale.steps, selection, new Set(), 0, true);
      const baseAxes = pathAxes(read, scale, 'base', selection);
      const baseScope = new Set([...baseAxes, ...stepAxes]);
      const rulesAxes = ruleAxes(read, scale, selection);
      const ruleScope = new Set([...rulesAxes, ...stepAxes]);
      const refs = seedRefs(scale);
      const splitBase = unbranched(scale, 'base', `${where}.base`, selection, ruleScope, baseAxes, readsShared(read, scale, 'base', selection, refs));
      if (splitBase) {
        const { slot, axes } = splitBase;
        requireSlot(root, scale, 'base', `${where}.base`, selection);
        setOwn(slot.holder, String(slot.key), branchOver(ownAt(slot.holder, slot.key), axes, edit.base, read, selection, slot.where));
      } else {
        write(requireSlot(root, scale, 'base', `${where}.base`, selection), edit.base);
      }

      const had = kindOf(scale);
      if (edit.rule.kind === 'factors') {
        const steps = stepsAt(scale, selection, read);
        if (steps === undefined || steps.length !== edit.rule.factors.length) {
          throw new EditError(`${where} needs one factor per step at this selection`);
        }
      }
      // At the edited base the definition's own rule already shows what the trial showed: it is kept, its values
      // still claimed so that another edit changing a seed it reads is refused.
      const now = before && generated(read, scale, { base: edit.base, rule: before.rule }, selection);
      const same = before !== undefined && now !== undefined && deepEqual(now, generated(read, scale, edit, selection));
      const rule = same ? before.rule : edit.rule;
      if (had !== rule.kind) {
        const from = had ? RULE_KEYS[had] : null;
        const stepAxis = stepAxes.values().next().value;
        if (stepAxis !== undefined) {
          throw new EditError(`${where} has steps for each ${stepAxis}, and becoming a ${rule.kind} scale would change it for every ${stepAxis}`);
        }
        const axis = branchingAxis(read, scale, 'base');
        if (axis !== undefined) {
          throw new EditError(`${where} has a base for each ${axis}, and becoming a ${rule.kind} scale would change it for every ${axis}`);
        }
        if (from && !plainLiteral(scale[from])) {
          throw new EditError(`${where} would lose its ${from} to become a ${rule.kind} scale, and its ${from} is not a plain number`);
        }
        const value = rule.kind === 'factors' ? [...rule.factors] : rule.kind === 'ratio' ? rule.ratio : rule.step;
        swapRule(scale, from, RULE_KEYS[rule.kind], value);
        continue;
      }
      const key = RULE_KEYS[rule.kind];
      const value = rule.kind === 'factors' ? [...rule.factors] : rule.kind === 'ratio' ? rule.ratio : rule.step;
      const list = rule.kind === 'factors' ? listAt(scale, selection) : undefined;
      // Each factor is written where it lives only if it, with the list's own branches, already differs by every axis
      // the base or another factor does: one that does not would change the scale where those differ.
      const listAxes = list ? pathAxes(read, scale, 'factors', selection) : undefined;
      const sharedRule = list
        ? list.some((_, i) => {
            const own = pathAxes(read, list as unknown as Holder, i, selection, new Set(listAxes));
            return readsShared(read, list as unknown as Holder, i, selection, refs) || [...baseScope, ...rulesAxes].some((axis) => !own.has(axis));
          })
        : readsShared(read, scale, key, selection, refs);
      const split = same ? null : unbranched(scale, key, `${where}.${key}`, selection, baseScope, rulesAxes, sharedRule);
      if (split) {
        const { slot, axes } = split;
        if (rule.kind === 'factors') {
          const old = ownAt(slot.holder, slot.key);
          if (!Array.isArray(old)) throw new EditError(`${slot.where} is not a list`);
          if (old.length !== rule.factors.length) throw new EditError(`${slot.where} has ${old.length} factors, and the edit ${rule.factors.length}`);
        }
        setOwn(slot.holder, String(slot.key), branchOver(ownAt(slot.holder, slot.key), axes, value, read, selection, slot.where));
      } else if (rule.kind === 'factors') {
        const { list, where: at } = requireFactors(scale, where, selection);
        if ((list as unknown as unknown[]).length !== rule.factors.length) {
          throw new EditError(`${at} has ${(list as unknown as unknown[]).length} factors, and the edit ${rule.factors.length}`);
        }
        rule.factors.forEach((factor, i) => write(requireSlot(root, list, i, `${at}.${i}`, selection), factor));
      } else {
        write(requireSlot(root, scale, key, `${where}.${key}`, selection), rule.kind === 'ratio' ? rule.ratio : rule.step);
      }
    }
  } catch (e) {
    if (e instanceof EditError) return { ok: false, message: `Cannot save: ${e.message}.` };
    throw e;
  }

  for (const [holder, byKey] of writes) for (const [key, value] of byKey) setOwn(holder, String(key), value);
  return { ok: true, definition: root };
}
