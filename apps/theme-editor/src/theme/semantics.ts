import { getOwn } from '@weasel-js/registry';
import type { AxisChoice, ThemeDefinition, Varying } from '@weasel-js/theme';
import { alwaysDeclaredSteps, contrast, solidHex, type SemanticRule } from '@weasel-js/theme/engine';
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

/** Why a rule of `kind` cannot be written here, or undefined when it can. `semantics` must not include the rule's own token. */
export function ruleKindProblem(kind: RuleKind, ramps: Ramps, semantics: readonly string[]): string | undefined {
  const noRamp = firstRamp(ramps) === undefined ? 'No ramp has a step to take here' : undefined;
  const noOther = semantics.length === 0 ? 'There is no other semantic to measure against' : undefined;
  if (kind === 'step') return noRamp;
  if (kind === 'contrast') return noRamp ?? noOther;
  if (kind === 'offset') return noOther;
  return undefined;
}

/** The rule kinds a picker offers, each that cannot be written here disabled with the reason. */
export function ruleKindOptions(ramps: Ramps, semantics: readonly string[]) {
  return RULE_KINDS.map((k) => {
    const problem = ruleKindProblem(k.value, ramps, semantics);
    return problem === undefined ? k : { ...k, disabled: true, disabledReason: problem };
  });
}

/**
 * A new rule of `kind`, carrying over the type, description and check of the one it replaces. `semantics` must not
 * include the rule's own token. Throws for a kind {@link ruleKindProblem} says cannot be written here.
 */
export function defaultRule(kind: RuleKind, current: SemanticRule, ramps: Ramps, semantics: readonly string[]): SemanticRule {
  const problem = ruleKindProblem(kind, ramps, semantics);
  if (problem !== undefined) throw new Error(`cannot start a ${kind} rule: ${problem}`);
  const common = {
    ...(current.type !== undefined ? { type: current.type } : {}),
    ...(current.description !== undefined ? { description: current.description } : {}),
    ...(current.check !== undefined ? { check: current.check } : {}),
  };
  const [ramp, steps] = firstRamp(ramps) ?? ['gray', []];
  const surface = semantics[0]!;
  switch (kind) {
    case 'step':
      return { ...common, ramp, step: steps[0] ?? '' };
    case 'offset':
      return { ...common, from: surface, offset: 1, dir: 'away' };
    case 'contrast':
      return { ...common, ramp, contrast: { min: 4.5, against: [surface] } };
    case 'ref':
      return { ...common, ref: `${ramp}-${steps[0] ?? ''}` };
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
