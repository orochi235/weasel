import { getOwn } from '@weasel-js/registry';
import type { ModifierState } from '../vocabulary';
import type { CapabilityTag } from '@weasel-js/modes';
import type { RuleCtx } from './ruleCtx';
import { DEFAULT_DEVICE_PROFILE } from './deviceProfile';

/**
 * A selector is a conjunction of key/value tests. Multiple keys at the same
 * level AND together. Each key maps to a selector primitive in the evaluator.
 */
export interface Selector {
  selection?: { is?: number; atLeast?: number; empty?: boolean };
  /** One mode, every mode but one (`not`), or any of a list (`in`). Each object form takes one key: to require a
   *  list and exclude one of it, AND two selectors in an `all`. */
  mode?: string | { not: string; in?: never } | { in: readonly string[]; not?: never };
  /** One tag, every tag of an array, any tag of a list (`in`), or not a tag (`not`). Each object form takes one key,
   *  as `mode`'s do. */
  capability?:
    | CapabilityTag
    | readonly CapabilityTag[]
    | { in: readonly CapabilityTag[]; not?: never }
    | { not: CapabilityTag; in?: never };
  gesturing?: boolean;
  actionIs?: string;
  modifierHeld?: keyof ModifierState;
  focused?: boolean;
  hovering?: boolean;
  hoveringSelected?: boolean;
  zoomAtLeast?: number;
  /** Matches `ctx.editingAnchors` — true while a path is in anchor-edit
   *  mode. Absent flag is treated as `false`. */
  editingAnchors?: boolean;
  /** Matches `ctx.selectionResizable`. Absent flag is treated as `true`
   *  (resizable), so `{ resizable: true }` passes for legacy ctx builders
   *  that don't compute it. */
  resizable?: boolean;
  /** Matches `ctx.device.coarsePointer` — the primary pointer is imprecise
   *  (touch, most styluses). Absent device is treated as `false`. */
  coarsePointer?: boolean;
  /** Matches `ctx.device.canHover` — the primary pointer can hover. Absent
   *  device is treated as `true`. */
  canHover?: boolean;
}

/** The rule forms that are not a selector, by the one key each is written with. */
export interface RuleOperators {
  all: readonly Rule[];
  any: readonly Rule[];
  not: Rule;
  when: (ctx: RuleCtx) => boolean;
}

/**
 * Composable visibility/eligibility rule. Trees of `all`/`any`/`not` nodes
 * over `Selector` leaves. `when` is the escape hatch — its closure is
 * opaque to introspection and should be avoided when a declarative form
 * exists. Empty `all` is true; empty `any` is false.
 *
 * A node is one form. To require a selector and an operator together, put
 * both in an `all`: `{ all: [{ mode: 'normal' }, { any: [...] }] }`.
 */
export type Rule =
  | (Selector & { [P in keyof RuleOperators]?: never })
  | {
      [K in keyof RuleOperators]: Pick<RuleOperators, K> & {
        [P in Exclude<keyof RuleOperators, K> | keyof Selector]?: never;
      };
    }[keyof RuleOperators];

/** Constant rules. Kept here so they have a single source. */
export const ALWAYS: Rule = { all: [] };
/** A rule that never passes. `any` of nothing is false. */
export const NEVER: Rule = { any: [] };

export function isAllRule(r: Rule): r is { all: readonly Rule[] } {
  return r?.all !== undefined;
}
export function isAnyRule(r: Rule): r is { any: readonly Rule[] } {
  return r?.any !== undefined;
}
export function isNotRule(r: Rule): r is { not: Rule } {
  return r?.not !== undefined;
}
export function isWhenRule(r: Rule): r is { when: (ctx: RuleCtx) => boolean } {
  return r?.when !== undefined;
}
export function isSelector(r: Rule): r is Selector {
  return !isAllRule(r) && !isAnyRule(r) && !isNotRule(r) && !isWhenRule(r);
}

function checkSelection(s: NonNullable<Selector['selection']>, ctx: RuleCtx): boolean {
  if (s.empty !== undefined && (ctx.selection.length === 0) !== s.empty) return false;
  if (s.is !== undefined && ctx.selection.length !== s.is) return false;
  if (s.atLeast !== undefined && ctx.selection.length < s.atLeast) return false;
  return true;
}

/** A `mode` selector as one test: the mode is one of `oneOf` (any mode when absent) and none of `noneOf`. */
export interface ModeTerms {
  readonly oneOf?: readonly string[];
  readonly noneOf: readonly string[];
}

/** A `capability` selector as one test: every tag of `all`, one of `anyOf` (no such test when absent), none of
 *  `none`. */
export interface CapabilityTerms {
  readonly all: readonly CapabilityTag[];
  readonly anyOf?: readonly CapabilityTag[];
  readonly none: readonly CapabilityTag[];
}

/** What object keys a selector value carries, by value: an explicit `undefined` is no key. */
function objectKeys(v: object): { in?: readonly unknown[]; not?: unknown } {
  const { in: oneOf, not } = v as { in?: unknown; not?: unknown };
  return {
    ...(oneOf !== undefined ? { in: Array.isArray(oneOf) ? oneOf : [] } : {}),
    ...(not !== undefined ? { not } : {}),
  };
}

/** The one reading of a `mode` selector that the evaluator and the prover both take. An object holding both keys
 *  (untyped, from JSON or JS) ANDs them, as a selector's keys AND; one holding neither matches no mode. */
export function modeTerms(m: NonNullable<Selector['mode']>): ModeTerms {
  if (typeof m === 'string') return { oneOf: [m], noneOf: [] };
  const k = objectKeys(m);
  if (k.in === undefined && k.not === undefined) return { oneOf: [], noneOf: [] };
  return {
    ...(k.in !== undefined ? { oneOf: k.in as readonly string[] } : {}),
    noneOf: k.not !== undefined ? [k.not as string] : [],
  };
}

/** The one reading of a `capability` selector that the evaluator and the prover both take, as {@link modeTerms}. */
export function capabilityTerms(c: NonNullable<Selector['capability']>): CapabilityTerms {
  if (typeof c === 'string') return { all: [c], none: [] };
  if (Array.isArray(c)) return { all: c as readonly CapabilityTag[], none: [] };
  const k = objectKeys(c);
  if (k.in === undefined && k.not === undefined) return { all: [], anyOf: [], none: [] };
  return {
    all: [],
    ...(k.in !== undefined ? { anyOf: k.in as readonly CapabilityTag[] } : {}),
    none: k.not !== undefined ? [k.not as CapabilityTag] : [],
  };
}

export function checkMode(m: NonNullable<Selector['mode']>, ctx: Pick<RuleCtx, 'mode'>): boolean {
  const { oneOf, noneOf } = modeTerms(m);
  return (oneOf === undefined || oneOf.includes(ctx.mode)) && !noneOf.includes(ctx.mode);
}

export function checkCapability(c: NonNullable<Selector['capability']>, ctx: Pick<RuleCtx, 'allowedCapabilities'>): boolean {
  const { all, anyOf, none } = capabilityTerms(c);
  const has = (tag: CapabilityTag) => ctx.allowedCapabilities.has(tag);
  return all.every(has) && (anyOf === undefined || anyOf.some(has)) && !none.some(has);
}

function evaluateSelector(s: Selector, ctx: RuleCtx): boolean {
  if (s.selection !== undefined && !checkSelection(s.selection, ctx)) return false;
  if (s.mode !== undefined && !checkMode(s.mode, ctx)) return false;
  if (s.capability !== undefined && !checkCapability(s.capability, ctx)) return false;
  if (s.gesturing !== undefined && (ctx.action.kind !== null) !== s.gesturing) return false;
  if (s.actionIs !== undefined && ctx.action.kind !== s.actionIs) return false;
  if (s.modifierHeld !== undefined && !ctx.modifiers[s.modifierHeld]) return false;
  if (s.focused !== undefined && ctx.focused !== s.focused) return false;
  if (s.hovering !== undefined && (ctx.hover !== null) !== s.hovering) return false;
  if (s.hoveringSelected !== undefined) {
    const isHovSel = ctx.hover !== null && ctx.selection.includes(ctx.hover);
    if (isHovSel !== s.hoveringSelected) return false;
  }
  if (s.editingAnchors !== undefined && (ctx.editingAnchors ?? false) !== s.editingAnchors) return false;
  if (s.zoomAtLeast !== undefined) {
    // A host that reports no zoom, or no number for it, has no threshold to clear.
    if (ctx.zoom === undefined || !(ctx.zoom >= s.zoomAtLeast)) return false;
  }
  if (s.resizable !== undefined) {
    // Absent flag === resizable (back-compat for ctx builders that don't
    // compute it). Only an explicit `false` opts a selection out.
    const resizable = ctx.selectionResizable ?? true;
    if (resizable !== s.resizable) return false;
  }
  if (s.coarsePointer !== undefined) {
    const device = ctx.device ?? DEFAULT_DEVICE_PROFILE;
    if (device.coarsePointer !== s.coarsePointer) return false;
  }
  if (s.canHover !== undefined) {
    const device = ctx.device ?? DEFAULT_DEVICE_PROFILE;
    if (device.canHover !== s.canHover) return false;
  }
  return true;
}

/** Deepest nesting `describeRule` will walk before giving up: a backstop that
 *  makes termination unconditional. */
const MAX_RULE_DEPTH = 10;

const SELECTOR_KEYS = {
  selection: true, mode: true, capability: true, gesturing: true, actionIs: true,
  modifierHeld: true, focused: true, hovering: true, hoveringSelected: true, zoomAtLeast: true,
  editingAnchors: true, resizable: true, coarsePointer: true, canHover: true,
} satisfies Record<keyof Selector, true>;

function selectorValue(s: Selector, key: keyof Selector): unknown {
  // Selector contracts admit prototype getters as well as own properties.
  const value: unknown = Reflect.get(s, key);
  if (value === undefined) return undefined;
  if (key === 'selection') {
    const { is, atLeast, empty } = value as NonNullable<Selector['selection']>;
    return {
      ...(is !== undefined ? { is } : {}),
      ...(atLeast !== undefined ? { atLeast } : {}),
      ...(empty !== undefined ? { empty } : {}),
    };
  }
  if ((key === 'mode' || key === 'capability') && typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return objectKeys(value);
  }
  return value;
}

/** The tests evaluation sees, projected onto own keys for diagnostics and proofs. */
export function selectorTests(s: Selector): Selector {
  const keys = Object.keys(SELECTOR_KEYS) as (keyof Selector)[];
  const ordered = new Set([...Object.keys(s).filter((key) => getOwn(SELECTOR_KEYS, key)), ...keys]);
  const entries = Array.from(ordered, (key) => [key, selectorValue(s, key as keyof Selector)] as const);
  return Object.fromEntries(entries.filter(([, value]) => value !== undefined));
}

/** Render a selector's value side. Capability arrays AND, so they join with `+`; an `in` list matches any one of
 *  its values, so it joins with `|`. */
function describeValue(value: unknown, depth: number, joiner = '+'): string {
  if (depth > MAX_RULE_DEPTH) return '…';
  if (value === null || typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return value.map((v) => describeValue(v, depth + 1)).join(joiner);
  const entries = Object.entries(value);
  if (entries.length === 1 && entries[0]?.[0] === 'not') return `not(${describeValue(entries[0][1], depth + 1)})`;
  if (entries.length === 1 && entries[0]?.[0] === 'in') return `in(${describeValue(entries[0][1], depth + 1, '|')})`;
  return entries.map(([key, test]) => `${key}=${describeValue(test, depth + 1)}`).join(',');
}

function describeSelector(s: Selector, depth: number): string {
  const entries = Object.entries(selectorTests(s));
  return entries.length === 0 ? '*' : entries.map(([key, value]) => `${key}:${describeValue(value, depth + 1)}`).join(' & ');
}

function describeAt(rule: Rule, depth: number): string {
  if (depth > MAX_RULE_DEPTH) return '…';
  if (isAllRule(rule)) return `all(${rule.all.map((r) => describeAt(r, depth + 1)).join(', ')})`;
  if (isAnyRule(rule)) return `any(${rule.any.map((r) => describeAt(r, depth + 1)).join(', ')})`;
  if (isNotRule(rule)) return `not(${describeAt(rule.not, depth + 1)})`;
  // `when`'s predicate is a closure, so the function's name is all a reader gets.
  if (isWhenRule(rule)) return `when(${rule.when.name || 'ƒ'})`;
  return describeSelector(rule, depth);
}

/**
 * Render a {@link Rule} as a short human-readable string, for inspectors and
 * diagnostics that need to say WHICH rule decided something.
 *
 * ```
 * { capability: 'scene.edit' }               → capability:scene.edit
 * { all: [{ mode: 'normal' }, { focused: true }] } → all(mode:normal, focused:true)
 * { not: { selection: { empty: true } } }    → not(selection:empty=true)
 * { when: function hasPath() { … } }         → when(hasPath)
 * ```
 *
 * Never throws and always terminates.
 */
export function describeRule(rule: Rule): string {
  try {
    return describeAt(rule, 0);
  } catch {
    return '…';
  }
}

/** Evaluate a rule against a context. Pure, and cheap enough to run per
 *  frame for every piece of chrome. */
export function evaluate(rule: Rule, ctx: RuleCtx): boolean {
  if (isAllRule(rule)) return rule.all.every((r) => evaluate(r, ctx));
  if (isAnyRule(rule)) return rule.any.some((r) => evaluate(r, ctx));
  if (isNotRule(rule)) return !evaluate(rule.not, ctx);
  if (isWhenRule(rule)) return rule.when(ctx);
  return evaluateSelector(rule, ctx);
}

/**
 * Composable eligibility predicate with a fluent surface. `cond(ctx)`
 * evaluates its `Rule` tree, carried at `.rule`; the fluent methods return new
 * Conditions wrapping new trees.
 *
 * **Chain semantics: strict left-to-right, no precedence.** `a.and(b).or(c)` is
 * `(a && b) || c`; `a.or(b).and(c)` is `(a || b) && c`. For grouped
 * disjunction, name the subexpression or use the top-level `or(...)`.
 */
export interface Condition {
  (ctx: RuleCtx): boolean;
  readonly rule: Rule;
  /** `this && other` */
  and(other: Condition | Rule): Condition;
  /** `this || other` */
  or(other: Condition | Rule): Condition;
  /** `this && !other` */
  andNot(other: Condition | Rule): Condition;
  /** `this || !other` */
  orNot(other: Condition | Rule): Condition;
}
