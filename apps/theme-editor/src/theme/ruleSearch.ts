import { getOwn } from '@weasel-js/registry';
import { derivableAxisChoices, isByAxis, type AxisChoice, type AxisDefs, type ThemeDefinition, type Varying } from '@weasel-js/theme';
import { derive, refTarget, type DeriveResult, type Lookup, type SemanticRule } from '@weasel-js/theme/engine';
import { setSemantic } from './model';
import { RULE_KINDS, rampStepsWhere, ruleOutput, type RuleKind } from './semantics';

/** Axis values a rule applies under, axis to value. */
export type Where = Readonly<Record<string, string>>;

/** The selections derive settles at where `where` holds: those a rule written there applies at. */
export function selectionsWhere(axes: AxisDefs, where: Where): AxisChoice[] {
  return derivableAxisChoices(axes).filter((sel) => Object.entries(where).every(([axis, value]) => getOwn(sel, axis) === value));
}

/** `rule` with `leaf` written where the drawer edits it: the whole rule when it is flat, else the branch `where` names. */
export function writeLeaf(rule: Varying<SemanticRule>, where: Where, leaf: SemanticRule): Varying<SemanticRule> {
  const branch = isByAxis(rule) ? getOwn(where, rule.by) : undefined;
  return branch === undefined ? leaf : ({ ...(rule as object), ...Object.fromEntries([[branch, leaf]]) } as Varying<SemanticRule>);
}

/** Whether derive raised a fault on the rule of `name` itself; a `check`'s faults are its own and leave the rule standing. */
const ruleFault = (result: DeriveResult, name: string): boolean => {
  const base = `semantics.${name}`;
  return result.issues.some(
    (i) =>
      (i.kind === 'invalid' || i.kind === 'missing-axis-value') &&
      (i.path === base || i.path === `${base}.step` || i.path === `${base}.value` || i.path.startsWith(`${base}.value.`)),
  );
};

/** Whether the rule of `name` landed in `result`: it produced a token, pin or no pin, with no fault of its own, and what that
 *  token points at has a token there. An unmet contrast still lands. */
function landed(result: DeriveResult, name: string): boolean {
  const out = ruleOutput(result, name);
  if (out === undefined || ruleFault(result, name)) return false;
  const target = refTarget(out.value);
  return target === null || getOwn(result.tokens, target) !== undefined;
}

/** What the drawer can start a rule on, found by deriving the draft with each candidate in place. */
export interface RuleSearch {
  /** The rule `kind` starts on: the first candidate that lands at every selection the edited rule applies at, carrying the
   *  type, description and check of the rule it replaces; undefined when none lands. A literal always starts, empty. */
  start(kind: RuleKind): SemanticRule | undefined;
  /** The steps of `ramp` the edited rule, as a step rule, lands on at every such selection, in the ramp's order. */
  steps(ramp: string): readonly string[];
}

export interface RuleSearchInput {
  readonly draft: ThemeDefinition;
  readonly lookup: Lookup;
  /** The draft with what it extends, which the axes, ramps and other semantics are read from. */
  readonly chain: ThemeDefinition;
  readonly name: string;
  /** The whole rule the drawer edits, which a candidate is written into. */
  readonly rule: Varying<SemanticRule>;
  readonly where: Where;
}

const NO_FIT: Readonly<Record<RuleKind, string>> = {
  step: 'No ramp step derives here without an error',
  offset: 'No offset from another semantic lands on a ramp step here',
  contrast: 'No ramp derives a contrast against another semantic here',
  ref: 'No ramp step or other semantic can be referred to here',
  literal: '',
};

/**
 * Whether each rule kind can be written for `name` at `where`, judged by derive itself: a candidate fits when the draft with
 * it written in, as the drawer writes it, derives at every selection where the edited rule applies and the rule lands there
 * ({@link landed}). Each kind stops at its first fit, and every answer is kept.
 */
export function ruleSearch({ draft, lookup, chain, name, rule, where }: RuleSearchInput): RuleSearch {
  const picked = isByAxis(rule) ? getOwn(rule as unknown as Record<string, unknown>, getOwn(where, rule.by) ?? '') : rule;
  const current = (picked !== null && typeof picked === 'object' && !isByAxis(picked) ? picked : {}) as SemanticRule;
  const selections = selectionsWhere(chain.axes ?? {}, where);
  const ramps = rampStepsWhere(chain, where);
  const others = Object.keys(chain.semantics ?? {}).filter((n) => n !== name);

  const at = (def: ThemeDefinition, sel: AxisChoice): DeriveResult | undefined => {
    try {
      return derive(def, sel, lookup);
    } catch {
      return undefined;
    }
  };
  const judged = new Map<string, boolean>();
  const fits = (leaf: SemanticRule): boolean => {
    const key = JSON.stringify(leaf);
    let ok = judged.get(key);
    if (ok === undefined) {
      const def = setSemantic(draft, name, writeLeaf(rule, where, leaf));
      ok = selections.length > 0 && selections.every((sel) => {
        const result = at(def, sel);
        return result !== undefined && landed(result, name);
      });
      judged.set(key, ok);
    }
    return ok;
  };

  // The type the rule's own token has where it applies, when every selection that typed it agrees on one: a branch takes
  // its own, never another mode's.
  let implied: { readonly type: string | undefined } | undefined;
  const impliedType = () => {
    if (implied === undefined) {
      const types = new Set<string>();
      for (const sel of selections) {
        const result = at(draft, sel);
        const type = result === undefined ? undefined : ruleOutput(result, name)?.type;
        if (type !== undefined && type !== 'unknown') types.add(type);
      }
      implied = { type: types.size === 1 ? [...types][0] : undefined };
    }
    return implied.type;
  };
  const stepTokens = Object.entries(ramps).flatMap(([ramp, steps]) => steps.map((step) => `${ramp}-${step}`));
  const landsOnRamp = 'step' in current || 'offset' in current || 'contrast' in current || ('ref' in current && stepTokens.includes(refTarget(`{${current.ref}}`) ?? current.ref));
  let carried: { readonly common: Partial<SemanticRule>; readonly onRamp: Partial<SemanticRule> } | undefined;
  // The type carried is the one the rule states, else the one it implies: color where it lands on a ramp step, else the
  // type derive gave its token. A rule landing on a ramp step makes a color, and refuses any other type.
  const carry = () => {
    if (carried === undefined) {
      const known = current.type ?? (landsOnRamp ? 'color' : impliedType());
      const untyped = {
        ...(current.description !== undefined ? { description: current.description } : {}),
        ...(current.check !== undefined ? { check: current.check } : {}),
      };
      carried = {
        common: { ...(known !== undefined ? { type: known } : {}), ...untyped },
        onRamp: { ...untyped, ...(known === 'color' ? { type: known } : {}) },
      };
    }
    return carried;
  };

  function* candidates(kind: RuleKind): Generator<SemanticRule> {
    const { common, onRamp } = carry();
    if (kind === 'literal') yield { ...common, value: '' } as SemanticRule;
    if (kind === 'step') for (const [ramp, steps] of Object.entries(ramps)) for (const step of steps) yield { ...onRamp, ramp, step } as SemanticRule;
    // One step away is on the ramp whichever end the origin is at, unless that lands on a step reading this one or runs off.
    if (kind === 'offset') for (const from of others) for (const offset of [1, 0]) yield { ...onRamp, from, offset, dir: 'away' } as SemanticRule;
    // A contrast rule names no step, so a ramp with no step name shared across these selections still serves.
    if (kind === 'contrast') for (const ramp of Object.keys(chain.ramps ?? {})) for (const against of others) yield { ...onRamp, ramp, contrast: { min: 4.5, against: [against] } } as SemanticRule;
    if (kind === 'ref') {
      for (const ref of stepTokens) yield { ...onRamp, ref } as SemanticRule;
      for (const ref of others) yield { ...common, ref } as SemanticRule;
    }
  }
  const found = new Map<RuleKind, SemanticRule | undefined>();
  const stepLists = new Map<string, readonly string[]>();
  return {
    start(kind) {
      if (!found.has(kind)) {
        let first: SemanticRule | undefined;
        for (const c of candidates(kind)) {
          if (kind === 'literal' || fits(c)) {
            first = c;
            break;
          }
        }
        found.set(kind, first);
      }
      return found.get(kind);
    },
    steps(ramp) {
      let list = stepLists.get(ramp);
      if (list === undefined) {
        const base = 'step' in current ? current : (carry().onRamp as SemanticRule);
        list = (getOwn(ramps, ramp) ?? []).filter((step) => fits({ ...base, ramp, step } as SemanticRule));
        stepLists.set(ramp, list);
      }
      return list;
    },
  };
}

/** The rule kinds a picker offers, each with no rule to start on disabled with the reason. */
export function ruleKindOptions(search: RuleSearch) {
  return RULE_KINDS.map((k) => (search.start(k.value) !== undefined ? k : { ...k, disabled: true, disabledReason: NO_FIT[k.value] }));
}
