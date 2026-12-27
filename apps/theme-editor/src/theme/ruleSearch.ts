import { getOwn } from '@weasel-js/registry';
import { derivableAxisChoices, isByAxis, type AxisChoice, type AxisDefs, type ThemeDefinition, type Varying } from '@weasel-js/theme';
import { derive, refTarget, ThemeReferenceError, type DeriveResult, type Lookup, type SemanticRule } from '@weasel-js/theme/engine';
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
  /** Every ramp the definition declares. */
  readonly ramps: readonly string[];
  /** The edited step or contrast rule moved to `ramp`, each step the ramp lacks replaced by the first it lands on there;
   *  undefined when it does not land. */
  onRamp(ramp: string): SemanticRule | undefined;
  /** Every name an offset may start from: the other semantics, and the ramp steps found wherever the rule applies. */
  readonly origins: readonly string[];
  /** Whether `name` ends on a ramp step at every such selection, whatever offset the rule holds. */
  takesOrigin(name: string): boolean;
  /** Whether derive knows a token `name` at every such selection. */
  knows(name: string): boolean;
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

/** `fn`, each answer kept by its argument. */
function kept<T>(fn: (key: string) => T): (key: string) => T {
  const answers = new Map<string, T>();
  return (key) => {
    if (!answers.has(key)) answers.set(key, fn(key));
    return answers.get(key)!;
  };
}

/** Derives the draft with a candidate written where the drawer edits. */
interface LeafJudge {
  readonly name: string;
  /** The selections the edited rule applies at. */
  readonly selections: readonly AxisChoice[];
  readonly withLeaf: (leaf: SemanticRule) => ThemeDefinition;
  /** Throws as `derive` does. */
  readonly deriveAt: (def: ThemeDefinition, sel: AxisChoice) => DeriveResult;
  /** Undefined where derive throws. */
  readonly at: (def: ThemeDefinition, sel: AxisChoice) => DeriveResult | undefined;
  /** Whether `leaf` lands at each of `sels`, of which there is at least one. */
  readonly landsAt: (leaf: SemanticRule, sels: readonly AxisChoice[]) => boolean;
  /** Whether `leaf` lands wherever the edited rule applies. */
  readonly fits: (leaf: SemanticRule) => boolean;
}

function leafJudge({ draft, lookup, chain, name, rule, where }: RuleSearchInput): LeafJudge {
  const selections = selectionsWhere(chain.axes ?? {}, where);
  const withLeaf = (leaf: SemanticRule) => setSemantic(draft, name, writeLeaf(rule, where, leaf));
  const deriveAt = (def: ThemeDefinition, sel: AxisChoice) => derive(def, sel, lookup);
  const at = (def: ThemeDefinition, sel: AxisChoice) => {
    try {
      return deriveAt(def, sel);
    } catch {
      return undefined;
    }
  };
  const landsAt = (leaf: SemanticRule, sels: readonly AxisChoice[]): boolean => {
    const def = withLeaf(leaf);
    return sels.length > 0 && sels.every((sel) => {
      const result = at(def, sel);
      return result !== undefined && landed(result, name);
    });
  };
  const judged = kept((leaf) => landsAt(JSON.parse(leaf) as SemanticRule, selections));
  return { name, selections, withLeaf, deriveAt, at, landsAt, fits: (leaf) => judged(JSON.stringify(leaf)) };
}

/** The offset an origin is judged at: it lands wherever the origin itself is, so no ramp end can stop it. */
const NO_OFFSET = { offset: 0, dir: 'away' } as const;

/**
 * The names among `origins` that end on a ramp step wherever the edited rule applies, judged together with one derive for all
 * of them at each selection. A value that is no color stands in for the edited rule, so an origin that reads it ends on
 * no ramp step.
 */
function landingOrigins({ selections, withLeaf, at }: LeafJudge, origins: readonly string[]): ReadonlySet<string> {
  const def = withLeaf({ value: 'none' });
  let left = selections.length > 0 ? origins : [];
  for (const sel of selections) {
    const tokens = at(def, sel)?.tokens ?? {};
    const probes = left.filter((from) => Object.hasOwn(tokens, from)).map((from, i) => ({ from, probe: `origin-probe-${i}` }));
    const rules = Object.fromEntries(probes.map(({ from, probe }) => [probe, { from, ...NO_OFFSET }]));
    const result = at({ ...def, semantics: { ...def.semantics, ...rules } }, sel);
    left = result === undefined ? [] : probes.filter(({ probe }) => landed(result, probe)).map(({ from }) => from);
  }
  return new Set(left);
}

/**
 * `step`, of the step rule `base`, moved to `ramp`: each leaf stays where the rule lands on it there, and any other becomes
 * the first step it does land on. Undefined when a leaf has none. A leaf no selection reaches is left as written.
 */
function stepOn(judge: LeafJudge, chain: ThemeDefinition, base: SemanticRule, step: Varying<string>, ramp: string, where: Where): Varying<string> | undefined {
  if (isByAxis(step)) {
    const by = step.by;
    const leaves = Object.entries(step)
      .filter(([k]) => k !== 'by')
      .map(([value, leaf]) => {
        const reached = (getOwn(where, by) ?? value) === value;
        const there = { ...where, ...Object.fromEntries([[by, value]]) };
        return [value, reached ? stepOn(judge, chain, base, leaf as Varying<string>, ramp, there) : leaf] as const;
      });
    return leaves.some(([, leaf]) => leaf === undefined) ? undefined : (Object.fromEntries([['by', by], ...leaves]) as Varying<string>);
  }
  const sels = selectionsWhere(chain.axes ?? {}, where);
  if (sels.length === 0) return step;
  const steps = getOwn(rampStepsWhere(chain, where), ramp) ?? [];
  const lands = (s: string) => judge.landsAt({ ...base, ramp, step: s } as SemanticRule, sels);
  return steps.includes(step) && lands(step) ? step : steps.find(lands);
}

/** Whether derive knows `token` wherever the edited rule applies: it refuses a contrast rule against a name it does not know
 *  before it reads anything else of the rule. */
function knowsToken({ selections, withLeaf, deriveAt }: LeafJudge, token: string): boolean {
  const def = withLeaf({ ramp: '', contrast: { min: 1, against: [token] } });
  return selections.every((sel) => {
    try {
      deriveAt(def, sel);
    } catch (e) {
      return !(e instanceof ThemeReferenceError && e.kind === 'dangling' && e.target === token);
    }
    return true;
  });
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
  const judge = leafJudge({ draft, lookup, chain, name, rule, where });
  const { selections, at, fits } = judge;
  const ramps = rampStepsWhere(chain, where);
  const others = Object.keys(chain.semantics ?? {}).filter((n) => n !== name);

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
  const origins = [...new Set([...others, ...stepTokens])];
  let landing: ReadonlySet<string> | undefined;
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
    ramps: Object.keys(chain.ramps ?? {}),
    onRamp: kept((ramp) => {
      if ('contrast' in current) {
        const moved = { ...current, ramp };
        return fits(moved) ? moved : undefined;
      }
      if (!('step' in current)) return undefined;
      const step = stepOn(judge, chain, current, current.step, ramp, where);
      return step === undefined ? undefined : { ...current, ramp, step };
    }),
    origins,
    takesOrigin: (from) => (landing ??= landingOrigins(judge, origins)).has(from),
    knows: kept((token) => knowsToken(judge, token)),
  };
}

/** `names` as options, each `fits` refuses disabled with `reason`, and `held`, the rule's own value, always there to show. */
const nameOptions = (names: readonly string[], held: string, fits: (name: string) => boolean, reason: string) =>
  (names.includes(held) ? names : [...names, held]).map((n) => (n === held || fits(n) ? { value: n, label: n } : { value: n, label: n, disabled: true, disabledReason: reason }));

/** The ramps a step or contrast rule on `held` can move to. */
export const rampOptions = (search: RuleSearch, held: string) =>
  nameOptions(search.ramps, held, (ramp) => search.onRamp(ramp) !== undefined, 'The rule lands on no step of this ramp here');

/** The names an offset rule from `held` can start from. */
export const originOptions = (search: RuleSearch, held: string) =>
  nameOptions(search.origins, held, search.takesOrigin, 'No offset from this lands on a ramp step here');

/** The rule kinds a picker offers, each with no rule to start on disabled with the reason. */
export function ruleKindOptions(search: RuleSearch) {
  return RULE_KINDS.map((k) => (search.start(k.value) !== undefined ? k : { ...k, disabled: true, disabledReason: NO_FIT[k.value] }));
}
