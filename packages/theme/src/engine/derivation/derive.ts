import { getOwn, hasOwnKey, setOwn } from '@weasel-js/registry';
import { fullAxisChoice, isByAxis, pick, type AxisChoice, type Varying } from '../../model/axes.ts';
import type { PinValue, ThemeDefinition } from '../../model/definition.ts';
import { axisIssues } from '../settling/axisIssues.ts';
import { isRecord, rampColors, scaleValues, settle, type SettleContext } from '../settling/entries.ts';
import { foldChain, stepKey, type Lookup } from '../settling/merge.ts';
import { pinAt, pinToken } from '../settling/pinValues.ts';
import { checkReferences, inferTypes } from './references.ts';
import { withoutUnsafeNames } from '../settling/safeNames.ts';
import { checkSemantics, deriveSemantics, type Position } from './semantics.ts';
import { declaredSteps, stepsProblem } from '../settling/steps.ts';
import { createTokenSink, type TokenSink } from './tokenSink.ts';
import type { DeriveResult, Issue } from '../types.ts';

/** The ramp and scale fields that take `by` and `{seeds.name}`. Descriptions are text and are never settled. */
const PARAMS = ['kind', 'steps', 'lightness', 'curve', 'hue', 'chroma', 'anchor', 'gates', 'anchors', 'base', 'step', 'ratio', 'factors'] as const;

type SettledEntry =
  | { readonly ok: true; readonly r: Record<string, unknown>; readonly steps: string[] }
  | { readonly ok: false; readonly steps?: string[] };

/** A ramp or scale entry at this selection, every parameter settled and its step names checked. */
function settleEntry(entry: unknown, path: string, ctx: SettleContext): SettledEntry {
  const { issues } = ctx;
  let raw = entry;
  if (isByAxis(raw)) {
    const picked = pick(raw, ctx.sel);
    if (!picked.ok) {
      issues.push({ kind: 'missing-axis-value', path, axis: picked.axis, value: picked.value });
      return { ok: false };
    }
    raw = picked.value;
  }
  if (!isRecord(raw)) {
    issues.push({ kind: 'invalid', path, message: 'expected an object' });
    return { ok: false };
  }
  const r: Record<string, unknown> = { ...raw };
  let settled = true;
  let stepsSettled = true;
  for (const key of PARAMS) {
    if (!hasOwnKey(raw, key)) continue;
    const s = settle(raw[key], `${path}.${key}`, ctx);
    r[key] = s.value;
    settled = s.ok && settled;
    if (key === 'steps') stepsSettled = s.ok;
  }
  const steps = Array.isArray(r.steps) && r.steps.every((x) => typeof x === 'string') ? (r.steps as string[]) : undefined;
  // A step list that settled is checked whatever else failed, so each problem shows on its own.
  const problem = stepsSettled ? stepsProblem(r.steps) : undefined;
  if (problem !== undefined) {
    issues.push({ kind: 'invalid', path: `${path}.steps`, message: problem });
    return { ok: false, steps };
  }
  return settled && steps ? { ok: true, r, steps } : { ok: false, steps };
}

function describe(r: Record<string, unknown>, step: string): string | undefined {
  const d = isRecord(r.describe) ? getOwn(r.describe, step) : undefined;
  return typeof d === 'string' ? d : undefined;
}

/** The definition's seeds at this selection; a seed with no value here is reported and left out. */
function seedsAt(seedDefs: ThemeDefinition['seeds'], sel: AxisChoice, issues: Issue[]): Record<string, number | string> {
  const seeds: Record<string, number | string> = {};
  for (const [k, v] of Object.entries(seedDefs ?? {})) {
    const picked = pick(v, sel);
    if (picked.ok) setOwn(seeds, k, picked.value);
    else issues.push({ kind: 'missing-axis-value', path: `seeds.${k}`, axis: picked.axis, value: picked.value });
  }
  return seeds;
}

/** Each ramp's step names, where they settled, and the ramp step behind each token a ramp put. */
interface PutRamps {
  readonly rampSteps: Record<string, readonly string[]>;
  readonly stepAt: Map<string, Position>;
}

/** Put every ramp's colors. */
function putRamps(ramps: ThemeDefinition['ramps'], ctx: SettleContext, sink: TokenSink, replaced: ReadonlySet<string>): PutRamps {
  const rampSteps: Record<string, readonly string[]> = {};
  const stepAt = new Map<string, Position>();
  for (const [name, entry] of Object.entries(ramps ?? {})) {
    const path = `ramps.${name}`;
    const e = settleEntry(entry, path, ctx);
    if (e.steps) setOwn(rampSteps, name, e.steps);
    const colors = e.ok ? rampColors(name, e.r, e.steps, ctx) : undefined;
    if (!e.ok || !colors) {
      sink.failEntry(name, entry, e.steps, ctx.seeds);
      continue;
    }
    e.steps.forEach((step, index) => {
      if (replaced.has(stepKey(name, step))) return;
      const token = `${name}-${step}`;
      const put = sink.put(token, { type: 'color', value: getOwn(colors, step)!, alpha: undefined, description: describe(e.r, step) }, 'ramps', name, String(e.r.kind));
      if (put) stepAt.set(token, { ramp: name, index });
    });
  }
  return { rampSteps, stepAt };
}

function putScales(scales: ThemeDefinition['scales'], ctx: SettleContext, sink: TokenSink, replaced: ReadonlySet<string>): void {
  for (const [name, entry] of Object.entries(scales ?? {})) {
    const path = `scales.${name}`;
    const e = settleEntry(entry, path, ctx);
    const out = e.ok ? scaleValues(name, e.r, e.steps, ctx.issues) : undefined;
    if (!e.ok || !out) {
      sink.failEntry(name, entry, e.steps, ctx.seeds);
      continue;
    }
    for (const st of e.steps) {
      if (!replaced.has(stepKey(name, st))) sink.put(`${name}-${st}`, { type: 'dimension', value: getOwn(out.values, st)!, alpha: undefined, description: describe(e.r, st) }, 'scales', name, out.rule);
    }
  }
}

/** Every `<entry>-<step>` token a ramp or scale of `def` declares at some selection. */
function stepTokens(def: ThemeDefinition): Set<string> {
  const names = new Set<string>();
  for (const layer of [def.ramps, def.scales]) {
    for (const [name, entry] of Object.entries(layer ?? {})) for (const step of declaredSteps(entry, def)) names.add(`${name}-${step}`);
  }
  return names;
}

/** Write each pin over what the rules produced, keeping the rule's token as `generated`. */
function applyPins(pins: Readonly<Record<string, Varying<PinValue>>>, def: ThemeDefinition, ctx: SettleContext, sink: TokenSink): void {
  const { tokens, provenance } = sink;
  let steps: Set<string> | undefined;
  for (const [name, v] of Object.entries(pins)) {
    const prior = hasOwnKey(tokens, name) ? tokens[name] : undefined;
    // A by-axis pin that leaves this selection out overrides nothing here, and over a ramp or scale step that exists only
    // at other selections it is that step's pin there: here, where neither the step nor the pin has a value, it is no fault.
    if (!pick(v, ctx.sel).ok && (prior || (steps ??= stepTokens(def)).has(name))) continue;
    const token = pinToken(v, `pins.${name}`, prior, ctx);
    if (!token) {
      if (!prior) sink.failed.add(name);
      continue;
    }
    setOwn(tokens, name, token);
    setOwn(provenance, name, prior
      ? { ...getOwn(provenance, name)!, pinned: true, generated: prior }
      : { layer: 'pins', entry: name, rule: 'value', pinned: false });
  }
}

/** Derive every token of `definition` for one selection. Unmet rules are reported in `issues`; cycles and dangling references throw. */
export function derive(definition: ThemeDefinition, selection: AxisChoice = {}, lookup?: Lookup): DeriveResult {
  const issues: Issue[] = [];
  const { def: merged, replaced } = foldChain(definition, lookup, selection);
  const def = withoutUnsafeNames(merged, issues);
  issues.push(...axisIssues(def.axes ?? {}));
  const sel = fullAxisChoice(def.axes ?? {}, selection);
  const seeds = seedsAt(def.seeds, sel, issues);
  const ctx: SettleContext = { sel, seeds, declaredSeeds: new Set(Object.keys(def.seeds ?? {})), issues };
  const sink = createTokenSink(issues);
  const { tokens, failed } = sink;

  const { rampSteps, stepAt } = putRamps(def.ramps, ctx, sink, replaced.ramps);
  putScales(def.scales, ctx, sink, replaced.scales);

  const pins = def.pins ?? {};
  const semantics = def.semantics ?? {};
  const components = def.components ?? {};
  const pinned = (name: string) => (def.pins && hasOwnKey(def.pins, name) ? pinAt(def.pins[name], ctx) : undefined);
  const component = (name: string) => (hasOwnKey(components, name) ? pinAt(components[name], ctx) : undefined);
  const known = (name: string) =>
    hasOwnKey(tokens, name) || failed.has(name) || hasOwnKey(semantics, name) || hasOwnKey(components, name) || hasOwnKey(pins, name);
  const derived = deriveSemantics(semantics, { ...ctx, tokens, ramps: rampSteps, steps: stepAt, pinned, component, known });
  for (const name of Object.keys(semantics)) {
    const d = derived.get(name);
    if (d) sink.put(name, d.token, 'semantics', name, d.rule);
    else failed.add(name);
  }

  for (const [name, v] of Object.entries(components)) {
    const token = pinToken(v, `components.${name}`, undefined, ctx);
    if (token) sink.put(name, token, 'components', name, 'value');
    else failed.add(name);
  }

  applyPins(pins, def, ctx, sink);

  checkReferences(tokens, failed);
  checkSemantics(semantics, sel, tokens, known, issues);
  inferTypes(tokens, sink.provenance, failed, issues);
  return { tokens, provenance: sink.provenance, issues };
}
