import { getOwn } from '@weasel-js/registry';
import { isByAxis, type AxisChoice, type ThemeDefinition, type Varying } from '@weasel-js/theme';
import { alwaysDeclaredSteps, contrast, refTarget, solidHex, type SemanticRule } from '@weasel-js/theme/engine';
import type { ModeView } from './draft';
import { leafAt, pinApplies, ruleSummary, stepOf } from './model';

export type RuleKind = 'step' | 'offset' | 'contrast' | 'ref' | 'literal';

export const RULE_KINDS: readonly { readonly value: RuleKind; readonly label: string }[] = [
  { value: 'step', label: 'Step' },
  { value: 'offset', label: 'Offset' },
  { value: 'contrast', label: 'Contrast' },
  { value: 'ref', label: 'Reference' },
  { value: 'literal', label: 'Literal' },
];

export function ruleKind(rule: SemanticRule): RuleKind {
  if ('ref' in rule) return 'ref';
  if ('contrast' in rule) return 'contrast';
  if ('offset' in rule) return 'offset';
  if ('step' in rule) return 'step';
  return 'literal';
}

type Ramps = Readonly<Record<string, readonly string[]>>;

/**
 * Each ramp's steps wherever `where` holds (axis to value): the steps it declares at every selection that agrees with
 * `where`, so a rule there can name any of them. An axis `where` names that `chain` lacks narrows nothing.
 */
export function rampStepsWhere(chain: ThemeDefinition, where: Readonly<Record<string, string>>): Ramps {
  const axes = Object.fromEntries(
    Object.entries(chain.axes ?? {}).map(([axis, def]) => {
      const value = getOwn(where, axis);
      const kept = value === undefined ? undefined : getOwn(def.values, value);
      return [axis, kept === undefined ? def : { default: value!, values: Object.fromEntries([[value!, kept]]) }];
    }),
  );
  const scope = { ...chain, axes };
  return Object.fromEntries(Object.entries(chain.ramps ?? {}).map(([name, entry]) => [name, alwaysDeclaredSteps(entry, scope)]));
}

/** The first ramp with a step to take, and its steps. */
const firstRamp = (ramps: Ramps) => Object.entries(ramps).find(([, steps]) => steps.length > 0);

/** The other semantics each rule kind can point at where the edited rule applies, in definition order. */
export interface RuleTargets {
  /** Those that end on a ramp step at every such selection, which an offset needs to count from. */
  readonly offsetFrom: readonly string[];
  /** Those that are a solid color at every such selection, which a contrast rule can measure against. */
  readonly surfaces: readonly string[];
  /** Those with a token at every such selection, which a reference can name. */
  readonly refs: readonly string[];
}

export const NO_TARGETS: RuleTargets = { offsetFrom: [], surfaces: [], refs: [] };

/** Every value `v` holds in any branch. */
const leavesOf = <T>(v: Varying<T> | undefined): T[] =>
  v === undefined ? [] : isByAxis(v) ? Object.entries(v).flatMap(([k, x]) => (k === 'by' ? [] : leavesOf(x as Varying<T>))) : [v as T];

/** The tokens `name`'s own entries in `chain` read directly: its semantic rule's targets, and what its pin or component refers to. */
function readsOf(chain: ThemeDefinition, name: string): string[] {
  const out: string[] = [];
  for (const r of leavesOf(getOwn(chain.semantics ?? {}, name))) {
    if ('ref' in r) out.push(r.ref);
    if ('from' in r) out.push(r.from);
    if ('contrast' in r) out.push(...r.contrast.against);
  }
  for (const v of [...leavesOf<unknown>(getOwn(chain.pins ?? {}, name)), ...leavesOf<unknown>(getOwn(chain.components ?? {}, name))]) {
    const value = v !== null && typeof v === 'object' && 'value' in v ? (v as { value: unknown }).value : v;
    const target = typeof value === 'string' ? refTarget(value) : null;
    if (target !== null) out.push(target);
  }
  return out;
}

/** Whether `from` reads `target`, directly or through what it reads: a rule naming it would close a cycle. */
function reaches(chain: ThemeDefinition, from: string, target: string): boolean {
  const seen = new Set<string>();
  const stack = [from];
  while (stack.length > 0) {
    const n = stack.pop()!;
    if (n === target) return true;
    if (seen.has(n)) continue;
    seen.add(n);
    stack.push(...readsOf(chain, n));
  }
  return false;
}

/**
 * What a rule for `name` can point at, judged in `views`: the derivations at the selections where the rule applies. A
 * semantic that reads `name` is left out of every list, since naming it would make derive throw a cycle.
 */
export function ruleTargets(name: string, chain: ThemeDefinition, views: readonly ModeView[]): RuleTargets {
  const others = Object.keys(chain.semantics ?? {}).filter((n) => n !== name && !reaches(chain, n, name));
  const everywhere = (test: (v: ModeView, n: string) => boolean) => (views.length === 0 ? [] : others.filter((n) => views.every((v) => test(v, n))));
  const resolved = (v: ModeView, n: string) => (v.resolved as Readonly<Record<string, string>>)[`--wzl-${n}`];
  return {
    offsetFrom: everywhere((v, n) => stepOf(n, v.result) !== undefined),
    surfaces: everywhere((v, n) => {
      const hex = resolved(v, n);
      return hex !== undefined && solidHex(hex) !== undefined;
    }),
    refs: everywhere((v, n) => getOwn(v.result.tokens, n) !== undefined),
  };
}

/** Why a rule of `kind` cannot be written here, or undefined when it can. */
export function ruleKindProblem(kind: RuleKind, ramps: Ramps, targets: RuleTargets): string | undefined {
  const noRamp = firstRamp(ramps) === undefined ? 'No ramp has a step to take here' : undefined;
  if (kind === 'step') return noRamp;
  if (kind === 'contrast') return noRamp ?? (targets.surfaces.length === 0 ? 'No other semantic is a solid color here to measure against' : undefined);
  if (kind === 'offset') return targets.offsetFrom.length === 0 ? 'No other semantic ends on a ramp step here' : undefined;
  if (kind === 'ref') return noRamp !== undefined && targets.refs.length === 0 ? 'There is no ramp step or other semantic to refer to here' : undefined;
  return undefined;
}

/** The rule kinds a picker offers, each that cannot be written here disabled with the reason. */
export function ruleKindOptions(ramps: Ramps, targets: RuleTargets) {
  return RULE_KINDS.map((k) => {
    const problem = ruleKindProblem(k.value, ramps, targets);
    return problem === undefined ? k : { ...k, disabled: true, disabledReason: problem };
  });
}

/**
 * A new rule of `kind` on the first target it can use, carrying over the type, description and check of the one it
 * replaces. Throws for a kind {@link ruleKindProblem} says cannot be written here.
 */
export function defaultRule(kind: RuleKind, current: SemanticRule, ramps: Ramps, targets: RuleTargets): SemanticRule {
  const problem = ruleKindProblem(kind, ramps, targets);
  if (problem !== undefined) throw new Error(`cannot start a ${kind} rule: ${problem}`);
  const common = {
    ...(current.type !== undefined ? { type: current.type } : {}),
    ...(current.description !== undefined ? { description: current.description } : {}),
    ...(current.check !== undefined ? { check: current.check } : {}),
  };
  const first = firstRamp(ramps);
  switch (kind) {
    case 'step':
      return { ...common, ramp: first![0], step: first![1][0]! };
    case 'offset':
      return { ...common, from: targets.offsetFrom[0]!, offset: 1, dir: 'away' };
    case 'contrast':
      return { ...common, ramp: first![0], contrast: { min: 4.5, against: [targets.surfaces[0]!] } };
    case 'ref':
      return { ...common, ref: first ? `${first[0]}-${first[1][0]}` : targets.refs[0]! };
    case 'literal':
      return { ...common, value: '' };
  }
}

export interface ContrastCheck {
  readonly against: string;
  readonly min: number;
  /** null when either side is not a solid hex color. */
  readonly ratio: number | null;
}

export interface SemanticCell {
  readonly mode: string | undefined;
  readonly hex: string;
  readonly step: string | undefined;
  /** What the rule alone produced; undefined under a pin with no rule beneath it. */
  readonly produced: string | undefined;
  readonly pin: string | undefined;
  readonly checks: readonly ContrastCheck[];
}

export interface SemanticRowView {
  readonly name: string;
  readonly summary: string;
  readonly pinned: boolean;
  /** A pin this definition holds, which it can revert; an inherited pin it cannot. */
  readonly ownPin: boolean;
  readonly cells: readonly SemanticCell[];
  /**
   * The measured check closest to failing (smallest `ratio - min`; null when none was measured), passing only when every
   * check was measured and cleared its minimum. Null when the rule asks for no contrast.
   */
  readonly worst: { readonly ratio: number | null; readonly min: number | null; readonly pass: boolean; readonly unmeasured: number } | null;
}

const text = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));

/** The contrast checks `rule` asks for at `selection`: a contrast rule's surfaces and its `check`'s. */
function wantedAt(rule: Varying<SemanticRule>, selection: AxisChoice): { readonly against: string; readonly min: number }[] {
  const picked = leafAt(rule, selection);
  return [
    ...(picked && 'contrast' in picked ? picked.contrast.against.map((against) => ({ against, min: picked.contrast.min })) : []),
    ...(picked?.check ? picked.check.against.map((against) => ({ against, min: picked.check!.contrast })) : []),
  ];
}

export function semanticRows(draft: ThemeDefinition, merged: ThemeDefinition, views: readonly ModeView[]): SemanticRowView[] {
  return Object.entries(merged.semantics ?? {}).map(([name, rule]) => {
    // A mode whose rule produced no token still asked for its checks: each counts, unmeasured.
    const unproduced = views
      .filter((v) => !getOwn(v.result.tokens, name))
      .flatMap((v): ContrastCheck[] => wantedAt(rule, v.selection).map((w) => ({ ...w, ratio: null })));
    const cells = views
      .flatMap((v): SemanticCell[] => {
        const token = getOwn(v.result.tokens, name);
        if (!token) return [];
        const final = v.resolved as Readonly<Record<string, string>>;
        const p = getOwn(v.result.provenance, name)!;
        // A pin over no rule value is layer `pins` with `pinned` false; it is still the pin.
        const pinned = pinApplies(v.result, name);
        const hex = final[`--wzl-${name}`] ?? text(token.value);
        const solid = solidHex(hex);
        const checks = wantedAt(rule, v.selection).map((w) => {
          const other = final[`--wzl-${w.against}`];
          const otherSolid = other === undefined ? undefined : solidHex(other);
          return { ...w, ratio: solid !== undefined && otherSolid !== undefined ? contrast(solid, otherSolid) : null };
        });
        return [{
          mode: v.mode,
          hex,
          step: stepOf(name, v.result),
          produced: pinned ? (p.generated === undefined ? undefined : text(p.generated.value)) : text(token.value),
          pin: pinned ? text(token.value) : undefined,
          checks,
        }];
      });
    const all = [...cells.flatMap((c) => c.checks), ...unproduced];
    const measured = all.filter((c): c is ContrastCheck & { ratio: number } => c.ratio !== null);
    const unmeasured = all.length - measured.length;
    const closest = measured.reduce<(typeof measured)[number] | null>((w, c) => (w === null || c.ratio - c.min < w.ratio - w.min ? c : w), null);
    const worst =
      all.length === 0
        ? null
        : {
            ratio: closest?.ratio ?? null,
            min: closest?.min ?? null,
            pass: unmeasured === 0 && measured.every((c) => c.ratio >= c.min),
            unmeasured,
          };
    return {
      name,
      summary: ruleSummary(rule),
      pinned: cells.some((c) => c.pin !== undefined),
      ownPin: Object.hasOwn(draft.pins ?? {}, name),
      cells,
      worst,
    };
  });
}
