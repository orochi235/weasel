import { getOwn } from '@weasel-js/registry';
import { derivableAxisChoices, isByAxis, type AxisChoice, type ResolvedTheme, type ThemeDefinition } from '@weasel-js/theme';
import {
  DEFAULT_CONSTRAINTS,
  alwaysDeclaredSteps,
  anchorSetsHueAndPeak,
  finalSolidHex,
  solidHex,
  toLch,
  type CategoricalRampDef,
  type Constraints,
  type DeriveResult,
  type LightnessRampDef,
  type RampDef,
} from '@weasel-js/theme/engine';
import { maxOf, minOf } from '@weasel-js/geom';
import { leafAt } from './model';

export interface StepView {
  readonly step: string;
  readonly token: string;
  /** The final color, pins applied. */
  readonly hex: string;
  /** OKLCH lightness of the step's final token as derive measures it (`finalSolidHex`); null where it has none: translucent,
   *  or not a solid color. */
  readonly L: number | null;
  readonly pinned: boolean;
  /** A pin standing alone: the ramp generated nothing here, so there is nothing to compare it with. */
  readonly authored: boolean;
  /** What the generator made, when a pin replaced it. */
  readonly generated: string | undefined;
}

export interface RampView {
  readonly name: string;
  readonly kind: RampDef['kind'];
  readonly steps: readonly StepView[];
  /** |ΔL| between neighbors, one fewer than the steps; null where either neighbor's lightness is unmeasured. */
  readonly dL: readonly (number | null)[];
  readonly generatedDL: readonly (number | null)[];
  /** Largest step in L over the smallest, Infinity when one gap collapses; null under two measurable gaps or when all collapse. */
  readonly spread: number | null;
  readonly generatedSpread: number | null;
  readonly anyPinned: boolean;
}

const lightnessOf = (solid: string | undefined): number | null => (solid === undefined ? null : toLch(solid).L);
const deltas = (Ls: readonly (number | null)[]) =>
  Ls.slice(1).map((L, i) => {
    const before = Ls[i];
    return L === null || before === null || before === undefined ? null : Math.abs(L - before);
  });

/** Largest gap over smallest. A collapsed gap (0) beside a real one is Infinity; all collapsed says nothing, so null. */
function spreadOf(ds: readonly (number | null)[]): number | null {
  const usable = ds.filter((d): d is number => d !== null);
  if (usable.length < 2) return null;
  const max = maxOf(usable);
  const min = minOf(usable);
  return max === 0 ? null : min === 0 ? Number.POSITIVE_INFINITY : max / min;
}

/**
 * A ramp or scale entry's steps wherever `where` holds (axis to value), in order: the steps it declares at every selection
 * that agrees with `where`. An axis `where` names that `chain` lacks narrows nothing; at a full selection these are the
 * steps `derive` gives there, in its order.
 */
export function stepsWhere(entry: unknown, chain: ThemeDefinition, where: Readonly<Record<string, string>>): string[] {
  const axes = Object.fromEntries(
    Object.entries(chain.axes ?? {}).map(([axis, def]) => {
      const value = getOwn(where, axis);
      const kept = value === undefined ? undefined : getOwn(def.values, value);
      return [axis, kept === undefined ? def : { default: value!, values: Object.fromEntries([[value!, kept]]) }];
    }),
  );
  return alwaysDeclaredSteps(entry, { ...chain, axes });
}

/** The ramp as `selection` shows it: its steps there, in that order, each a token the ramp (or a pin over it) produced. */
export function rampView(name: string, entry: RampDef, result: DeriveResult, resolved: ResolvedTheme, merged: ThemeDefinition, selection: AxisChoice): RampView {
  const final = resolved as Readonly<Record<string, string>>;
  // What the generator made under each pinned step, measured as derive would: through its own alpha and alias.
  const generatedL = new Map<string, number | null>();
  const steps = stepsWhere(entry, merged, selection).flatMap((step): StepView[] => {
    const token = `${name}-${step}`;
    const derived = getOwn(result.tokens, token);
    if (!derived) return [];
    const p = getOwn(result.provenance, token);
    // Another ramp, a scale, a semantic or a component made the token: the step is not this ramp's here.
    if (!(p?.layer === 'ramps' && p.entry === name) && p?.layer !== 'pins') return [];
    const hex = final[`--wzl-${token}`] ?? String(derived.value);
    const generated = p?.pinned && typeof p.generated?.value === 'string' ? p.generated.value : undefined;
    if (p?.pinned && p.generated) generatedL.set(token, lightnessOf(finalSolidHex({ ...result.tokens, ...Object.fromEntries([[token, p.generated]]) }, token)));
    return [{ step, token, hex, L: lightnessOf(finalSolidHex(result.tokens, token)), pinned: p?.pinned ?? false, authored: p?.layer === 'pins', generated }];
  });
  const dL = deltas(steps.map((s) => s.L));
  // Unpinned, the final color is the generated one; a pin standing alone has none.
  const generatedDL = deltas(steps.map((s) => (s.pinned ? (generatedL.get(s.token) ?? null) : s.authored ? null : s.L)));
  return {
    name,
    kind: entry.kind,
    steps,
    dL,
    generatedDL,
    spread: spreadOf(dL),
    generatedSpread: spreadOf(generatedDL),
    anyPinned: steps.some((s) => s.pinned),
  };
}

/** A lightness ramp field the editor's sliders set: one level of nesting at most, which is all a lightness ramp has. */
export type RampParam = 'curve' | 'hue' | 'lightness.0' | 'lightness.1' | 'chroma.peak' | 'chroma.lightBias' | 'chroma.darkBias';
type ParamHead = 'curve' | 'hue' | 'lightness' | 'chroma';
type ParamTail = '0' | '1' | 'peak' | 'lightBias' | 'darkBias';

const paramPath = (key: RampParam) => key.split('.') as [ParamHead, ParamTail?];

export function readParam(entry: LightnessRampDef, key: RampParam): unknown {
  const [head, tail] = paramPath(key);
  const top = (entry as unknown as Record<ParamHead, unknown>)[head];
  if (tail === undefined || isByAxis(top)) return top;
  return top && typeof top === 'object' ? (top as Partial<Record<ParamTail, unknown>>)[tail] : undefined;
}

export function writeParam(entry: LightnessRampDef, key: RampParam, value: number): LightnessRampDef {
  const [head, tail] = paramPath(key);
  const top = (entry as unknown as Record<ParamHead, unknown>)[head];
  if (isByAxis(top)) throw new Error(`${head} varies by ${top.by}; write each branch instead`);
  if (tail === undefined) return { ...entry, [head]: value };
  if (Array.isArray(top) || head === 'lightness') {
    // derive takes `lightness` only as a pair; an absent or malformed one starts from the zeros its sliders show.
    const next = Array.isArray(top) ? [...top] : [0, 0];
    next[Number(tail)] = value;
    return { ...entry, [head]: next } as LightnessRampDef;
  }
  // derive requires `peak` whenever `chroma` exists, and reads an absent `chroma` as peak 0.
  const base = top === undefined && head === 'chroma' ? { peak: 0 } : (top as object | undefined);
  return { ...entry, [head]: { ...base, [tail]: value } } as LightnessRampDef;
}

const SEED_REF = /^\{seeds\.([\w-]+)\}$/;

/** `v` as derive settles it at `selection`: each `by` picked, each `{seeds.name}` read; undefined where a `by` has no branch. */
function settledAt(v: unknown, selection: AxisChoice, seeds: ThemeDefinition['seeds']): unknown {
  if (isByAxis(v)) {
    const leaf = leafAt(v, selection);
    return leaf === undefined ? undefined : settledAt(leaf, selection, seeds);
  }
  if (typeof v === 'string') {
    const m = SEED_REF.exec(v.trim());
    return m ? leafAt(getOwn(seeds ?? {}, m[1]!), selection) : v;
  }
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, settledAt(x, selection, seeds)]));
  }
  return v;
}

/** Whether a lightness ramp's anchors leave its `hue` and `peak` unused at every selection of `merged`, the definition with
 *  what it extends. Where any selection's anchors are none or neutral, the two still take effect there. */
export function anchorSetsHueAndPeakEverywhere(entry: LightnessRampDef, merged: ThemeDefinition): boolean {
  if (entry.anchor === undefined) return false;
  return derivableAxisChoices(merged.axes ?? {}).every((selection) => {
    const anchor = settledAt(entry.anchor, selection, merged.seeds);
    return typeof anchor === 'object' && anchor !== null && anchorSetsHueAndPeak(anchor as Record<string, unknown>);
  });
}

/**
 * The constraints derive hands the generator for this categorical ramp at `selection`: the steps it has there, the anchors
 * cut to that many as categoricalRamp cuts them, and the surface as solidHex reads it. `gates` are the plain ones.
 */
export function gateConstraintsAt(entry: CategoricalRampDef, merged: ThemeDefinition, selection: AxisChoice, gates: Readonly<Record<string, unknown>>): Constraints {
  const count = stepsWhere(entry, merged, selection).length;
  const surface = typeof gates.surface === 'string' ? (solidHex(gates.surface) ?? gates.surface) : undefined;
  return {
    ...DEFAULT_CONSTRAINTS,
    ...gates,
    ...(surface !== undefined ? { surface } : {}),
    count,
    anchors: (entry.anchors ?? []).slice(0, count),
  } as Constraints;
}
