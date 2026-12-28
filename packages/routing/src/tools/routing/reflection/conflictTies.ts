import type { Contribution } from '../../../contributions/types';
import type { ParsedModifiers, PhaseAtom } from '../routeGrammar';
import type { ActiveMode } from '@weasel-js/modes';
import { ALWAYS, ruleCanHoldIn, rulesExclusive, type Rule } from '../../../eligibility';
import { phaseAtomsOf, type GestureName } from './registry';
import {
  conflictRowsOf, phasesTie, PLATFORMS, rowModifiers, sameOutcome, targetKey, typesMeet,
  type ConflictRow, type Platform, type RolesByAction,
} from './conflictKeys';
import { pressesOf, pressOn, UNNAMED_KEY, type Press } from './presses';
import { codesTyping, eventKeyName, foldKey, matchKey, specificity, type GestureSpec } from '@weasel-js/gestures';
import { compositeKey, identityKeyOf } from '@weasel-js/registry';
import type { heldModifierOf } from '../../../contributions/heldModifier';

/** Two or more bindings declare the same exact (phase, gesture, arg, target,
 *  modifiers) tuple, so slot order alone picks one. */
export interface Conflict {
  phase: 'initial' | 'engaged' | 'any';
  /** The first binding's phase as it was written, channels included (`[pen:engaged]`, `[*:engaged]`), which
   *  `phase` collapses. */
  phaseAtoms?: readonly PhaseAtom[];
  gesture: GestureName;
  arg: string | undefined;
  target: string | undefined;
  modifiers: ParsedModifiers;
  /** The ids of every entry that declared the same tuple. At least 2 by
   *  construction, in input order. */
  ownerIds: string[];
  /** Not a tie: the first owner, a hotkey-tier action, outranks the entry
   *  after it, the active tool or an ambient one, whose binding fires only
   *  when the action declines. */
  shadows?: true;
}

/**
 * The same detector, keeping the bindings in each conflict. Two conflicts can render alike (every
 * predicate target prints as one token), so `findScopedConflicts` dedupes on the bindings.
 */
export function findConflictsKeyed(entries: readonly Contribution<unknown>[], opts: TieOptions): Keyed[] {
  const { rules, actionRules, bindingRule, modes, reorderable, held: heldForms, together, reaches, pressReaches, roles } = opts;
  const rows: ConflictRow[] = [];
  const rowRules = new Map<ConflictRow, Rule>();
  // A binding's id is the same in every pass `findScopedConflicts` makes over its owner.
  const rowIds = new Map<ConflictRow, string>();
  const rowOwners = new Map<ConflictRow, Contribution<unknown>>();
  const rowHeld = new Map<ConflictRow, HeldModifier>();
  for (const owner of entries) {
    const form = heldForms?.get(owner);
    const held = form?.modifier ?? undefined;
    conflictRowsOf(form?.as ?? owner, roles).forEach((row, i) => {
      if (reaches && !reaches(owner, row)) return;
      rows.push(row);
      rowOwners.set(row, owner);
      if (held) rowHeld.set(row, held);
      rowRules.set(row, bindingRuleFor(rules?.get(owner), actionRules?.get(row.actionId), bindingRule?.(row)));
      rowIds.set(row, bindingKeyOf(owner, i));
    });
  }
  const groups = new Map<string, { platform: Platform; arg: string; press: string; members: ConflictRow[] }>();
  for (const entry of rows) {
    if (entry.gesture === 'hover') continue;
    // One bucket per press the binding takes (`pressesOf`), whatever spelling its spec gives it, and per rank, since
    // the matcher ranks by specificity before declaration order. Phases are compared pair by pair (`phasesTie`),
    // since whether two meet depends on whose channel each reads. MIME filters share one arg (`typesMeet`).
    for (const platform of PLATFORMS) {
      const rank = specificity(entry.spec, platform === 'mac').join();
      const held = rowHeld.get(entry);
      for (const press of pressesOf(entry, platform)) {
        if (held !== undefined && !press.mods.includes(held)) continue;
        if (pressReaches && !pressReaches(entry, press)) continue;
        const key = compositeKey([platform, entry.gesture, press.id, targetKey(entry), rank]);
        const bucket = groups.get(key);
        if (bucket) { if (!bucket.members.includes(entry)) bucket.members.push(entry); }
        else groups.set(key, { platform, arg: press.arg, press: pressOn(platform, press), members: [entry] });
      }
    }
  }
  const ruleOf = (entry: ConflictRow): Rule => rowRules.get(entry)!;
  const ownersLive = (e: ConflictRow, f: ConflictRow): boolean => {
    const a = rowOwners.get(e)!;
    const b = rowOwners.get(f)!;
    return a === b || together === undefined || together(a, b);
  };
  // A binding of a gated action outranks every ungated one of its tier while its rule holds (`preferContextual`).
  const gated = (e: ConflictRow): boolean => actionRules?.has(e.actionId) === true;
  // The view and the mode are compared as one context for the whole set (`contextsOf`), not pair by pair.
  const tie = (e: ConflictRow, f: ConflictRow): boolean => phasesTie(e, f) && typesMeet(e, f)
    && gated(e) === gated(f) && !rulesExclusive(ruleOf(e), ruleOf(f)) && ownersLive(e, f);
  // Members are in declaration order, and a pair led by a binding that yields is ordered on purpose, unless the
  // dispatcher can walk the two owners either way round: then only a pair that both yield is.
  const swappable = (e: ConflictRow, f: ConflictRow): boolean => {
    const a = rowOwners.get(e)!;
    const b = rowOwners.get(f)!;
    return a !== b && reorderable?.has(a) === true && reorderable.has(b);
  };
  const excused = (e: ConflictRow, f: ConflictRow): boolean => e.yields === true && (f.yields === true || !swappable(e, f));
  const conflicts: Conflicts = new Map();
  for (const { platform, arg, press, members } of groups.values()) {
    if (members.length < 2) continue;
    const ties = (i: number, j: number): boolean =>
      i !== j && !excused(members[Math.min(i, j)]!, members[Math.max(i, j)]!) && tie(members[i]!, members[j]!);
    for (const context of contextsOf(members, ruleOf, modes)) {
      for (const component of tieCliques(context.length, (i, j) => ties(context[i]!, context[j]!))) {
        const bucket = foldPlatformCopies(component.map((i) => members[context[i]!]!), platform);
        addConflict(conflicts, bucket, { platform, arg, press }, (e) => rowIds.get(e)!);
      }
    }
  }
  return [...conflicts]
    // Bindings that fire one thing and tie on one platform only are how an
    // action binds a key that `mod` covers there and not on the other.
    .filter(([, c]) => c.platforms.size === PLATFORMS.length || !sameOutcome(c.bucket))
    .map(([, { ids, conflict, presses }]) => ({ ids, conflict, presses }));
}

/**
 * The sets of `members`, by index, that one input can find live together: those naming one view, or the unscoped ones
 * (a binding naming the routed view outranks one naming none, `preferViewScoped`), each narrowed to those whose rules
 * can hold in one mode. Ties need not share a context with a third binding, so each set is compared on its own.
 */
function contextsOf(members: readonly ConflictRow[], ruleOf: (e: ConflictRow) => Rule, modes: readonly ActiveMode[]): number[][] {
  const byView = new Map<string | null | undefined, number[]>();
  members.forEach((e, i) => {
    for (const view of e.views ?? [undefined]) {
      const set = byView.get(view);
      if (set) set.push(i); else byView.set(view, [i]);
    }
  });
  const out = new Map<string, number[]>();
  for (const inView of byView.values()) {
    if (inView.length < 2) continue;
    for (const mode of modes) {
      const live = inView.filter((i) => ruleCanHoldIn(ruleOf(members[i]!), mode));
      if (live.length > 1) out.set(live.join(), live);
    }
  }
  return [...out.values()];
}

/** The rule a binding is live under: its owner's, the `eligible` rule of the action it fires, as dispatch filters
 *  and ranks each binding by the action its `actionId` names, and any of its own. Always, with none. */
export function bindingRuleFor(ownerRule: Rule | undefined, actionRule: Rule | undefined, own?: Rule): Rule {
  const base = ownerRule === undefined || ownerRule === actionRule
    ? actionRule ?? ownerRule
    : actionRule === undefined ? ownerRule : { all: [ownerRule, actionRule] };
  if (own === undefined) return base ?? ALWAYS;
  return base === undefined ? own : { all: [base, own] };
}

/** The id a conflict keys `owner`'s `i`th route-registry row by, the same in every pass. */
export function bindingKeyOf(owner: Contribution<unknown>, i: number): string {
  return `${identityKeyOf(owner)}.${i}`;
}

/** A modifier key an entry can be held on. */
export type HeldModifier = NonNullable<ReturnType<typeof heldModifierOf>>;

/** A declared hold that has only one physical key. Programmatic holds have no trigger here. */
export function singleHoldKey(spec: GestureSpec): string | undefined {
  if (spec.kind !== 'keyHeld') return undefined;
  const keys = new Set([spec.key].flat().map((key) => foldKey(eventKeyName(key))));
  if (keys.size !== 1) return undefined;
  const key = keys.values().next().value!;
  const codes = new Set(codesTyping(key).map(({ code }) => code));
  for (const code of [spec.code ?? []].flat()) codes.add(code);
  return codes.size === 1 ? codes.values().next().value : undefined;
}

/** An entry as the dispatcher reads it while a hotkey holds it. */
export interface HeldForm {
  /** The modifier key the hold keeps down, if it is one. */
  modifier: HeldModifier | null;
  /** Physical key for a trigger that can only be held one way. */
  singleKey: string | undefined;
  /** The entry with its bindings as they read while held. */
  as: Contribution<unknown>;
}

/** What decides whether two bindings of a pass can be live together. */
export interface TieOptions {
  /** Every mode the canvas can be in. */
  modes: readonly ActiveMode[];
  /** Each entry's eligibility rule; absent, it is always eligible. */
  rules?: ReadonlyMap<Contribution<unknown>, Rule>;
  /** The `eligible` rule of each gated action, by id. A binding firing one is live only under it as well, and ties
   *  only with other such bindings. */
  actionRules?: ReadonlyMap<string, Rule>;
  /** The modifier roles of each action declaring some, by id: a binding of one takes a moved role's keys on the
   *  platforms routing does (`conflictRowsOf`). */
  roles?: RolesByAction;
  /** A rule one binding is live under, beside its owner's and its action's. */
  bindingRule?: (row: ConflictRow) => Rule | undefined;
  /** Held entries, each read in its held form, and with only a press holding its modifier key down, if it has one,
   *  reaching its bindings. */
  held?: ReadonlyMap<Contribution<unknown>, HeldForm>;
  /** Whether any input can reach `row` of `owner` in this pass; absent, every row is reachable. */
  reaches?: (owner: Contribution<unknown>, row: ConflictRow) => boolean;
  /** Whether `press` can reach `row` in this pass; absent, every press its spec matches does. */
  pressReaches?: (row: ConflictRow, press: Press) => boolean;
  /** Whether two entries of the pass can be live for one input; absent, any two can. */
  together?: (a: Contribution<unknown>, b: Contribution<unknown>) => boolean;
  /** Entries the dispatcher walks in no fixed order among themselves (held tools, newest hold first), so a
   *  binding of one that yields excuses a tie with another only when that one yields too. */
  reorderable?: ReadonlySet<Contribution<unknown>>;
}

/** A conflict, the ids of the bindings in it, the same in every pass `findScopedConflicts` makes, and every press
 *  they tie on (`pressOn`). */
export type Keyed = { ids: readonly string[]; conflict: Conflict; presses: ReadonlySet<string> };

type Conflicts = Map<string, { conflict: Conflict; ids: string[]; bucket: ConflictRow[]; platforms: Set<Platform>; presses: Set<string> }>;

/** Where a bucket's bindings tie: the platform, the press (`pressOn`), and what it presses (a `Press`'s `arg`). */
interface TiedOn { platform: Platform; arg: string; press: string }

/** Record `bucket`, bindings that tie on `on`, in `conflicts`. */
function addConflict(conflicts: Conflicts, bucket: ConflictRow[], on: TiedOn, idOf: (e: ConflictRow) => string): void {
  const { platform, arg, press } = on;
  if (bucket.length < 2) return;
  const first = bucket[0]!;
  // Two bindings that tie in one modifier state usually tie in several, and on
  // both platforms: one conflict per set of bindings. A pair meeting on
  // several args (a key and a code, two keys of a list) is one conflict too.
  const ids = bucket.map(idOf);
  const key = compositeKey(ids);
  const found = conflicts.get(key);
  if (found) { found.platforms.add(platform); found.presses.add(press); return; }
  conflicts.set(key, {
    conflict: {
      phase: first.phase,
      phaseAtoms: phaseAtomsOf(first),
      gesture: first.gesture,
      arg: argShown(first, arg),
      target: first.target,
      modifiers: rowModifiers(first, platform),
      ownerIds: bucket.map((e) => e.ownerId),
    },
    ids,
    bucket,
    platforms: new Set([platform]),
    presses: new Set([press]),
  });
}

/** How a conflict names the press `first` shares: by the spelling `first` gives it, where one names it, else as the
 *  keystroke reports it, so a binding tying through its `code` names the key that press types. */
function argShown(first: ConflictRow, arg: string): string | undefined {
  const spellings = first.argAlternatives ?? (first.arg === undefined ? [] : [first.arg]);
  if (first.spec.kind !== 'key' && first.spec.kind !== 'keyHeld') return spellings.find((a) => a.toLowerCase() === arg) ?? first.arg;
  if (arg === UNNAMED_KEY) return first.arg;
  return spellings.find((a) => matchKey(arg, a)) ?? arg;
}

const pressIds = (e: ConflictRow, platform: Platform): string[] => pressesOf(e, platform).map((p) => p.id);

/** Whether `mod` in an entry's spec makes it a different press on each platform. */
function platformBound(e: ConflictRow): boolean {
  return pressIds(e, 'mac').join() !== pressIds(e, 'other').join();
}

/** Whether two entries of one bucket share a press and rank on `platform`. */
function tieOn(e: ConflictRow, f: ConflictRow, platform: Platform): boolean {
  const mac = platform === 'mac';
  if (specificity(e.spec, mac).join() !== specificity(f.spec, mac).join()) return false;
  const theirs = new Set(pressIds(f, platform));
  return pressIds(e, platform).some((id) => theirs.has(id));
}

/** The largest sets of indices `0..n-1` that all tie with each other, each in order and the sets ordered by their
 *  members; a lone index is left out. Ties need not be transitive (a view each shares with a third), so a set is
 *  never joined through a member. */
function tieCliques(n: number, ties: (i: number, j: number) => boolean): number[][] {
  const out: number[][] = [];
  const grow = (clique: number[], candidates: number[], excluded: number[]): void => {
    if (candidates.length === 0) {
      if (excluded.length === 0 && clique.length > 1) out.push(clique);
      return;
    }
    // Bron–Kerbosch with a pivot, so a bucket of many bindings that all tie is one pass, not every subset of them.
    const pivot = candidates[0]!;
    let rest = [...candidates];
    let done = [...excluded];
    for (const v of candidates) {
      if (v !== pivot && ties(pivot, v)) continue;
      grow([...clique, v].sort((a, b) => a - b), rest.filter((u) => ties(v, u)), done.filter((u) => ties(v, u)));
      rest = rest.filter((u) => u !== v);
      done = [...done, v];
    }
  };
  grow([], Array.from({ length: n }, (_, i) => i), []);
  return out.sort((a, b) => {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
    return a.length - b.length;
  });
}

/**
 * A bucket with each `mod`-against-`ctrl` pair of one binding's copies — the
 * tie a lone action is excused for — folded to the copy that means the same
 * press on every platform. Off a Mac, `viewport.zoom`'s Cmd/Ctrl+wheel and
 * ctrl+wheel bindings would otherwise both be named beside a binding they
 * collide with, and the conflict would read as a second one per platform.
 */
function foldPlatformCopies(bucket: ConflictRow[], platform: Platform): ConflictRow[] {
  const elsewhere: Platform = platform === 'mac' ? 'other' : 'mac';
  const out: ConflictRow[] = [];
  for (const e of bucket) {
    // Copies that tie on both platforms are a plain duplicate, not a platform's copy.
    const i = out.findIndex((k) => sameOutcome([k, e]) && platformBound(k) !== platformBound(e) && !tieOn(k, e, elsewhere));
    if (i === -1) out.push(e);
    else if (platformBound(out[i]!)) out[i] = e;
  }
  return out;
}
