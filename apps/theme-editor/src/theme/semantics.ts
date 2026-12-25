import { getOwn } from '@weasel-js/registry';
import { isByAxis, type AxisChoice, type ThemeDefinition, type Varying } from '@weasel-js/theme';
import { contrast, declaredSteps, refTarget, solidHex, type SemanticRule } from '@weasel-js/theme/engine';
import type { ModeView } from './draft';
import { leafAt, ownPinAt, pinApplies, ruleProblemOf, ruleSummary, stepOf } from './model';
import { stepsWhere } from './ramps';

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

/** Each ramp's steps wherever `where` holds (axis to value), so a rule there can name any of them ({@link stepsWhere}). */
export function rampStepsWhere(chain: ThemeDefinition, where: Readonly<Record<string, string>>): Ramps {
  return Object.fromEntries(Object.entries(chain.ramps ?? {}).map(([name, entry]) => [name, stepsWhere(entry, chain, where)]));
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
  /** Those of `offsetFrom` that end on a ramp of one step at some such selection, where only an offset of 0 lands. */
  readonly lone?: readonly string[];
}

export const NO_TARGETS: RuleTargets = { offsetFrom: [], surfaces: [], refs: [] };

/** Every value `v` holds in any branch. */
const leavesOf = <T>(v: Varying<T> | undefined): T[] =>
  v === undefined ? [] : isByAxis(v) ? Object.entries(v).flatMap(([k, x]) => (k === 'by' ? [] : leavesOf(x as Varying<T>))) : [v as T];

/** The token a reference names as derive follows it: `color.a` names `a`. */
const refName = (ref: string): string => refTarget(`{${ref}}`) ?? ref;

/**
 * The tokens `name`'s own entries in `chain` read directly, as derive follows them: its semantic rule's targets (a
 * reference, a literal that is an alias, an offset's origin, a contrast's surfaces, and the ramp steps a step or contrast
 * rule can land on, whose pins may read further), and what its pin or component refers to.
 */
function readsOf(chain: ThemeDefinition, name: string): string[] {
  const out: string[] = [];
  const stepsOf = (ramp: string) => declaredSteps(getOwn(chain.ramps ?? {}, ramp), chain).map((step) => `${ramp}-${step}`);
  for (const r of leavesOf(getOwn(chain.semantics ?? {}, name))) {
    // A rule derive cannot read produces nothing, so it reads nothing.
    if (ruleProblemOf(r) !== undefined) continue;
    if ('ref' in r) out.push(refName(r.ref));
    if ('value' in r && typeof r.value === 'string' && refTarget(r.value) !== null) out.push(refTarget(r.value)!);
    if ('from' in r) out.push(refName(r.from));
    if ('contrast' in r) out.push(...r.contrast.against.map(refName), ...stepsOf(r.ramp));
    else if ('step' in r) out.push(...leavesOf<string>(r.step).map((s) => `${r.ramp}-${s}`));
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

/** {@link rampStepsWhere} for a rule of `name`: each ramp's steps there, less those that read `name`, as a step pinned to
 *  it does, since a rule landing on one would close a cycle. A ramp left with no step stays, empty. */
export function rampStepsFor(chain: ThemeDefinition, name: string, where: Readonly<Record<string, string>>): Ramps {
  return Object.fromEntries(
    Object.entries(rampStepsWhere(chain, where)).map(([ramp, steps]) => [ramp, steps.filter((step) => !reaches(chain, `${ramp}-${step}`, name))]),
  );
}

/** The resolved color of `name` in `v`, only where this draft derived a token for it: the baked theme leaves out a token
 *  that failed, and the resolved one then falls through to what the parent theme gives, which derive never measures. */
function derivedColor(v: ModeView, name: string): string | undefined {
  return getOwn(v.result.tokens, name) === undefined ? undefined : (v.resolved as Readonly<Record<string, string>>)[`--wzl-${name}`];
}

/**
 * What a rule for `name` can point at, judged in `views`: the derivations at the selections where the rule applies. A
 * semantic that reads `name` is left out of every list, since naming it would make derive throw a cycle.
 */
export function ruleTargets(name: string, chain: ThemeDefinition, views: readonly ModeView[]): RuleTargets {
  const others = Object.keys(chain.semantics ?? {}).filter((n) => n !== name && !reaches(chain, n, name));
  const everywhere = (test: (v: ModeView, n: string) => boolean) => (views.length === 0 ? [] : others.filter((n) => views.every((v) => test(v, n))));
  const resolved = (v: ModeView, n: string) => derivedColor(v, n);
  const offsetFrom = everywhere((v, n) => stepOf(n, v.result) !== undefined);
  // The ramp a step token belongs to there, by the steps each ramp has at that selection.
  const rampLength = (v: ModeView, token: string) =>
    Object.entries(rampStepsWhere(chain, v.selection)).find(([ramp, steps]) => steps.some((step) => `${ramp}-${step}` === token))?.[1].length;
  const lone = offsetFrom.filter((n) => views.some((v) => (rampLength(v, stepOf(n, v.result)!) ?? 0) <= 1));
  return {
    offsetFrom,
    lone,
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

/** Whether `rule` lands on a ramp step, which makes it a color whatever type it states: a step, offset or contrast rule, or a
 *  reference to a step of one of `ramps`. */
function landsOnRamp(rule: SemanticRule, ramps: Ramps): boolean {
  if ('step' in rule || 'offset' in rule || 'contrast' in rule) return true;
  if (!('ref' in rule) || typeof rule.ref !== 'string') return false;
  const target = refName(rule.ref);
  return Object.entries(ramps).some(([ramp, steps]) => steps.some((step) => `${ramp}-${step}` === target));
}

/**
 * A new rule of `kind` on the first target it can use, carrying over the type, description and check of the one it
 * replaces. The type carried is the one `current` states, else the one it implies: color where it lands on a ramp step,
 * else `implied`, the type derive gave its token. Throws for a kind {@link ruleKindProblem} says cannot be written here.
 */
export function defaultRule(kind: RuleKind, current: SemanticRule, ramps: Ramps, targets: RuleTargets, implied?: string): SemanticRule {
  const problem = ruleKindProblem(kind, ramps, targets);
  if (problem !== undefined) throw new Error(`cannot start a ${kind} rule: ${problem}`);
  const known = current.type ?? (landsOnRamp(current, ramps) ? 'color' : implied);
  const common = {
    ...(known !== undefined ? { type: known } : {}),
    ...(current.description !== undefined ? { description: current.description } : {}),
    ...(current.check !== undefined ? { check: current.check } : {}),
  };
  // A rule landing on a ramp step makes a color, and refuses any other type.
  const { type, ...untyped } = common;
  const onRamp = { ...untyped, ...(type === 'color' ? { type } : {}) };
  const first = firstRamp(ramps);
  switch (kind) {
    case 'step':
      return { ...onRamp, ramp: first![0], step: first![1][0]! };
    case 'offset':
      // One step away is on the ramp whichever end the origin is at, unless the ramp has only that step.
      return { ...onRamp, from: targets.offsetFrom[0]!, offset: targets.lone?.includes(targets.offsetFrom[0]!) ? 0 : 1, dir: 'away' };
    case 'contrast':
      return { ...onRamp, ramp: first![0], contrast: { min: 4.5, against: [targets.surfaces[0]!] } };
    case 'ref':
      // On a ramp step it is a color, as the other kinds landing there are; on another semantic it keeps the type.
      return first ? { ...onRamp, ref: `${first[0]}-${first[1][0]}` } : { ...common, ref: targets.refs[0]! };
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
  /** The type derive gave the token, where any shown selection produced one. */
  readonly type: string | undefined;
  readonly pinned: boolean;
  /** A pin of this definition's own applies at a shown selection, which it can revert there; an inherited pin it cannot. */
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
  // derive reports a malformed rule, or a malformed check, and measures nothing for it.
  if (ruleProblemOf(picked) !== undefined) return [];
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
          const other = derivedColor(v, w.against);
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
      type: views.map((v) => getOwn(v.result.tokens, name)?.type).find((t) => t !== undefined),
      pinned: cells.some((c) => c.pin !== undefined),
      ownPin: views.some((v) => ownPinAt(draft, v.result, name, v.selection)),
      cells,
      worst,
    };
  });
}
