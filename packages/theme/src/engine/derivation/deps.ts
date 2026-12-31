import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { enumerateAxisChoices, isByAxis, pick, type AxisChoice, type Varying } from '../../model/axes.ts';
import { refTarget } from '../../model/dtcg/resolve.ts';
import { seedReference } from './seedReference.ts';
import type { PinValue, SemanticRule, ThemeDefinition } from '../../model/definition.ts';
import { foldChain, stepKey, type Lookup } from '../settling/merge.ts';
import { pinAt } from '../settling/pinValues.ts';
import { ruleProblem } from '../settling/ruleShape.ts';
import { withoutUnsafeNames } from '../settling/safeNames.ts';
import { alwaysDeclaredSteps, declaredSteps as stepsOf, type StepScope } from '../settling/steps.ts';

/** The axes one token's value can change with. */
export interface AxisDependency {
  /** Axes this token's own entry varies on. */
  readonly own: readonly string[];
  /** `own` plus everything reachable through references and rule inputs. */
  readonly all: readonly string[];
}

interface Node {
  readonly axes: Set<string>;
  readonly seeds: Set<string>;
  readonly edges: Set<string>;
}

/** The head of a `var(--wzl-name …)` reference, any fallback after it left in place. */
export const VAR_REF = /(?<![\w-])var\(\s*--wzl-([\w-]+)/gi;

/** An entry's own text, which `derive` never settles. Only an entry's own keys are text: deeper, a key is a name. */
const ENTRY_TEXT = new Set(['description', 'describe']);

const node = (): Node => ({ axes: new Set(), seeds: new Set(), edges: new Set() });

/**
 * Collect `by` axes, seed references, and `{token}` and `var(--wzl-token)` references anywhere in a value. `entry` is
 * set while `v` is an entry or one of its by-axis branches, where `description` and `describe` are its text; under a
 * `by` every key but `by` is an axis value, and inside an entry's records (a ramp's `anchor`) every key is a step.
 */
function scan(v: unknown, into: Node, entry = true): void {
  if (typeof v === 'string') {
    const s = v.trim();
    const seed = seedReference(s);
    if (seed !== undefined) into.seeds.add(seed);
    else {
      const ref = refTarget(s);
      if (ref !== null) into.edges.add(ref);
      for (const m of s.matchAll(VAR_REF)) into.edges.add(m[1]);
    }
    return;
  }
  if (Array.isArray(v)) {
    for (const x of v) scan(x, into, false);
    return;
  }
  if (typeof v === 'object' && v !== null) {
    if (isByAxis(v)) {
      into.axes.add(v.by);
      for (const [k, x] of Object.entries(v)) if (k !== 'by') scan(x, into, entry);
      return;
    }
    for (const [k, x] of Object.entries(v)) if (!(entry && ENTRY_TEXT.has(k))) scan(x, into, false);
  }
}

/** Whether `value`, a string or a list, reads a token or a seed: a `{token}` alias, or `var(--wzl-token)` anywhere in it. */
export function readsToken(value: unknown): boolean {
  const found = node();
  scan(value, found);
  return found.edges.size > 0 || found.seeds.size > 0;
}

/** The axes that decide which steps a ramp entry declares: `by`s wrapping the entry, and anything in its `steps`. */
function scanSteps(entry: unknown, into: Node): void {
  if (isByAxis(entry)) {
    into.axes.add(entry.by);
    for (const [k, x] of Object.entries(entry)) if (k !== 'by') scanSteps(x, into);
  } else if (typeof entry === 'object' && entry !== null) {
    scan((entry as { steps?: unknown }).steps, into);
  }
}

/** Node key for a ramp's step list. `derive` rejects a token name containing a dot, so it never collides with one. */
const stepsKey = (ramp: string) => `ramps.${ramp}`;

/** Whether a pin replaces what it pins at `sel`: `derive` lets the rule underneath show through wherever `pinAt` gives nothing. */
function pinApplies(pin: unknown, sel: AxisChoice, seedDefs: Readonly<Record<string, unknown>>): boolean {
  const seeds: Record<string, number | string> = {};
  for (const [k, v] of Object.entries(seedDefs)) {
    const s = pick(v, sel);
    if (s.ok) setOwn(seeds, k, s.value as number | string);
  }
  return pinAt(pin as Varying<PinValue>, { sel, seeds, declaredSeeds: new Set(Object.keys(seedDefs)), issues: [] }) !== undefined;
}

/** The non-`by` values under a possibly nested `by` object. */
function leaves(v: unknown): unknown[] {
  return isByAxis(v) ? Object.entries(v).filter(([k]) => k !== 'by').flatMap(([, x]) => leaves(x)) : [v];
}

/** Each node's axes with everything its edges reach. */
function closure(nodes: ReadonlyMap<string, Node>, ownSets: ReadonlyMap<string, Set<string>>): Map<string, Set<string>> {
  // `all[n] = own[n] ∪ ⋃ all[edge]`, iterated to a fixpoint instead of walked recursively —
  // a per-path `visiting` guard would memoize the empty answer for whichever cycle node it
  // revisits first. This converges because every step only adds axes, which are finite.
  const all = new Map<string, Set<string>>();
  for (const [name, own] of ownSets) all.set(name, new Set(own));
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, n] of nodes) {
      const out = all.get(name)!;
      for (const e of n.edges) {
        const from = all.get(e);
        if (!from) continue;
        for (const a of from) if (!out.has(a)) { out.add(a); changed = true; }
      }
    }
  }
  return all;
}

/** The value a `by` gives at `sel`, or nothing where it has none. */
const pickedOr = (v: unknown, sel: AxisChoice): unknown => {
  const p = pick(v, sel);
  return p.ok ? p.value : undefined;
};

/** The rules under a possibly `by`-varying semantic that `derive` can read; it reports the rest. */
const readableRules = (rule: unknown): SemanticRule[] =>
  leaves(rule).filter((l): l is SemanticRule => isPlainObject(l) && ruleProblem(l) === undefined);

/**
 * Sets a name's node as derive's first producer wins: once an entry produces a name at every selection, later
 * entries of that name produce it at none; until then, each one joins in.
 */
function producer(nodes: Map<string, Node>): (name: string, n: Node, always: boolean) => void {
  const settled = new Set<string>();
  return (name, n, always) => {
    if (settled.has(name)) return;
    const earlier = nodes.get(name);
    if (earlier === undefined) nodes.set(name, n);
    else {
      const both = node();
      for (const k of ['axes', 'seeds', 'edges'] as const) for (const x of [...earlier[k], ...n[k]]) both[k].add(x);
      nodes.set(name, both);
    }
    if (always) settled.add(name);
  };
}

/**
 * Every token of the definition that `derive` gives, `extends` chain included, mapped to the axes it depends on, in
 * axis declaration order.
 */
export function axisDependencies(definition: ThemeDefinition, lookup?: Lookup): Record<string, AxisDependency> {
  const { def: merged, replaced, partly } = foldChain(definition, lookup);
  const def = withoutUnsafeNames(merged);
  const nodes = new Map<string, Node>();
  const scope: StepScope = { axes: def.axes ?? {}, seeds: def.seeds };
  const declaredSteps = (entry: unknown) => stepsOf(entry, scope);
  /** Each seed a node names, read where it is named: its axes, and the references it holds, which `derive` follows. */
  const readSeeds = (into: Node): void => {
    for (const seed of into.seeds) {
      const s = node();
      scan(getOwn(def.seeds ?? {}, seed), s);
      for (const a of s.axes) into.axes.add(a);
      for (const e of s.edges) into.edges.add(e);
    }
  };
  const scanEntry = (v: unknown, into: Node): void => {
    scan(v, into);
    readSeeds(into);
  };
  const produce = producer(nodes);
  // A descendant's step, semantic or component that replaces an inherited name at only some selections produces it at those, wherever it sits in the order.
  const settles = (token: string, always: boolean) => always && !partly.has(token);

  /** Step token → the ramps that declare it. */
  const stepRamps = new Map<string, Set<string>>();
  for (const [name, ramp] of Object.entries(def.ramps ?? {})) {
    const shape = node();
    scanSteps(ramp, shape);
    readSeeds(shape);
    nodes.set(stepsKey(name), shape);
    const n = node();
    scanEntry(ramp, n);
    const always = new Set(alwaysDeclaredSteps(ramp, scope));
    for (const step of declaredSteps(ramp)) {
      if (!replaced.ramps.has(stepKey(name, step))) produce(`${name}-${step}`, n, settles(`${name}-${step}`, always.has(step)));
      stepRamps.set(`${name}-${step}`, (stepRamps.get(`${name}-${step}`) ?? new Set()).add(name));
    }
  }
  for (const [name, s] of Object.entries(def.scales ?? {})) {
    const n = node();
    scanEntry(s, n);
    const always = new Set(alwaysDeclaredSteps(s, scope));
    for (const step of declaredSteps(s)) if (!replaced.scales.has(stepKey(name, step))) produce(`${name}-${step}`, n, settles(`${name}-${step}`, always.has(step)));
  }

  /** Every ramp a token could sit on: its own, or the ones its semantic rule, an alias it holds, its pin, or its component lead to. */
  const rampsOf = (name: string, seen = new Set<string>()): Set<string> => {
    const out = new Set<string>(stepRamps.get(name));
    if (seen.has(name)) return out;
    seen.add(name);
    const add = (from: string) => {
      for (const r of rampsOf(from, seen)) out.add(r);
    };
    const rule = getOwn(def.semantics, name);
    for (const l of rule === undefined ? [] : readableRules(rule)) {
      if ('ramp' in l) out.add(l.ramp);
      else if ('from' in l) add(l.from);
      else if ('ref' in l) add(l.ref);
      else if ('value' in l) {
        // A literal that is an alias sits where its target does.
        const n = node();
        scanEntry(l.value, n);
        for (const e of n.edges) add(e);
      }
    }
    for (const v of [getOwn(def.pins ?? {}, name), getOwn(def.components ?? {}, name)]) {
      if (v === undefined) continue;
      const n = node();
      scanEntry(v, n);
      for (const e of n.edges) add(e);
    }
    return out;
  };
  const selections = enumerateAxisChoices(def.axes ?? {});
  for (const [name, rule] of Object.entries(def.semantics ?? {})) {
    const n = node();
    scanEntry(rule, n);
    for (const leaf of readableRules(rule)) {
      if ('ref' in leaf) n.edges.add(leaf.ref);
      if ('from' in leaf) {
        n.edges.add(leaf.from);
        for (const r of rampsOf(leaf.from)) {
          n.edges.add(stepsKey(r));
          // darker and lighter read which end of the ramp is darker, and every direction can land on any step.
          for (const s of declaredSteps(getOwn(def.ramps ?? {}, r))) n.edges.add(`${r}-${s}`);
        }
      }
      if ('step' in leaf) {
        n.edges.add(stepsKey(leaf.ramp));
        for (const s of leaves(leaf.step)) n.edges.add(`${leaf.ramp}-${String(s)}`);
      }
      if ('contrast' in leaf) {
        n.edges.add(stepsKey(leaf.ramp));
        for (const a of leaf.contrast.against) n.edges.add(a);
        for (const s of declaredSteps(getOwn(def.ramps ?? {}, leaf.ramp))) n.edges.add(`${leaf.ramp}-${s}`);
      }
    }
    produce(name, n, settles(name, selections.every((sel) => readableRules(pickedOr(rule, sel)).length > 0)));
  }
  for (const [name, v] of Object.entries(def.components ?? {})) {
    const n = node();
    scanEntry(v, n);
    produce(name, n, settles(name, selections.every((sel) => pick(v, sel).ok)));
  }
  for (const [name, v] of Object.entries(def.pins ?? {})) {
    const n = node();
    scanEntry(v, n);
    // Where the pin has no value, or a descendant's step replaces an inherited pin, what is under it shows through.
    const under = nodes.get(name);
    if (under && (partly.has(name) || !selections.every((sel) => pinApplies(v, sel, def.seeds ?? {})))) {
      for (const k of ['axes', 'seeds', 'edges'] as const) for (const x of under[k]) n[k].add(x);
    }
    nodes.set(name, n);
  }

  const order = Object.keys(def.axes ?? {});
  const sorted = (s: Set<string>) => order.filter((a) => s.has(a));
  const ownSets = new Map<string, Set<string>>();
  for (const [name, n] of nodes) ownSets.set(name, new Set(n.axes));

  const all = closure(nodes, ownSets);

  const result: Record<string, AxisDependency> = {};
  for (const name of nodes.keys()) if (!name.includes('.')) setOwn(result, name, { own: sorted(ownSets.get(name)!), all: sorted(all.get(name)!) });
  return result;
}
