import type { Contribution } from '../../../contributions/types';
import type { ParsedModifiers, PhaseAtom } from '../routeGrammar';
import type { ActiveMode } from '@weasel-js/modes';
import { specificity } from '@weasel-js/gestures';
import { ALWAYS, type Rule } from '../../../eligibility';
import { buildRouteRegistry, phaseAtomsOf, type RegistryEntry, type GestureName } from './registry';
import { argKeysOf, chordArgsOf, modifierTieKeys, phasesTie, PLATFORMS, rulesCanHoldTogether, modifiersOf, sameOutcome, shiftArgsOf, targetKey, typesMeet, viewsTie, type Platform } from './conflictKeys';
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
  const { rules, actionRules, bindingRule, modes, reorderable, held: heldForms, together, reaches } = opts;
  const rows: RegistryEntry[] = [];
  const rowRules = new Map<RegistryEntry, Rule>();
  // A binding's id is the same in every pass `findScopedConflicts` makes over its owner.
  const rowIds = new Map<RegistryEntry, string>();
  const rowOwners = new Map<RegistryEntry, Contribution<unknown>>();
  const rowHeld = new Map<RegistryEntry, HeldModifier>();
  for (const owner of entries) {
    const form = heldForms?.get(owner);
    const held = form?.modifier ?? undefined;
    buildRouteRegistry([form?.as ?? owner]).forEach((row, i) => {
      if (reaches && !reaches(owner, row)) return;
      rows.push(row);
      rowOwners.set(row, owner);
      if (held) rowHeld.set(row, held);
      rowRules.set(row, bindingRuleFor(rules?.get(owner), actionRules?.get(row.actionId), bindingRule?.(row)));
      rowIds.set(row, bindingKeyOf(owner, i));
    });
  }
  const groups = new Map<string, { platform: Platform; arg: string; members: RegistryEntry[] }>();
  for (const entry of rows) {
    if (entry.gesture === 'hover') continue;
    // One bucket per arg the binding answers to, not one per display token:
    // `key: ['h','H']` and `key: 'H'` really do collide. Modifiers bucket the same
    // way, one per state the spec accepts, so an optional Shift meets a forbidden one. MIME filters share
    // one arg, since one drop or paste can carry an item for each.
    // The matcher ranks by specificity before declaration order, so only equal ranks tie. Phases are
    // compared pair by pair (`phasesTie`), since whether two meet depends on whose channel each reads.
    // A code's typed character meets a key spec only in the states with Shift as it needs (`shiftArgsOf`).
    const args: { arg: string; chord: boolean; shift?: boolean }[] = [
      ...argKeysOf(entry).map((arg) => ({ arg, chord: false })),
      ...chordArgsOf(entry).map((arg) => ({ arg, chord: true })),
      ...shiftArgsOf(entry).map(({ arg, shift }) => ({ arg, chord: false, shift })),
    ];
    for (const { arg, chord, shift } of args) {
      for (const platform of PLATFORMS) {
        const rank = specificity(entry.spec, platform === 'mac').join();
        for (const state of modifierTieKeys(entry, platform, chord)) {
          if (!holds(state, rowHeld.get(entry))) continue;
          if (shift !== undefined && modifiersOf(state).includes('shift') !== shift) continue;
          const key = compositeKey([platform, entry.gesture, arg, targetKey(entry), state, rank]);
          const bucket = groups.get(key);
          if (bucket) { if (!bucket.members.includes(entry)) bucket.members.push(entry); }
          else groups.set(key, { platform, arg, members: [entry] });
        }
      }
    }
  }
  const ruleOf = (entry: RegistryEntry): Rule => rowRules.get(entry)!;
  const ownersLive = (e: RegistryEntry, f: RegistryEntry): boolean => {
    const a = rowOwners.get(e)!;
    const b = rowOwners.get(f)!;
    return a === b || together === undefined || together(a, b);
  };
  // A binding of a gated action outranks every ungated one of its tier while its rule holds (`preferContextual`).
  const gated = (e: RegistryEntry): boolean => actionRules?.has(e.actionId) === true;
  const tie = (e: RegistryEntry, f: RegistryEntry): boolean => viewsTie(e.views, f.views) && phasesTie(e, f) && typesMeet(e, f)
    && gated(e) === gated(f) && rulesCanHoldTogether(ruleOf(e), ruleOf(f), modes) && ownersLive(e, f);
  // Members are in declaration order, and a pair led by a binding that yields is ordered on purpose, unless the
  // dispatcher can walk the two owners either way round: then only a pair that both yield is.
  const swappable = (e: RegistryEntry, f: RegistryEntry): boolean => {
    const a = rowOwners.get(e)!;
    const b = rowOwners.get(f)!;
    return a !== b && reorderable?.has(a) === true && reorderable.has(b);
  };
  const excused = (e: RegistryEntry, f: RegistryEntry): boolean => e.yields === true && (f.yields === true || !swappable(e, f));
  const conflicts: Conflicts = new Map();
  for (const { platform, arg, members } of groups.values()) {
    const ties = (i: number, j: number): boolean =>
      i !== j && !excused(members[Math.min(i, j)]!, members[Math.max(i, j)]!) && tie(members[i]!, members[j]!);
    for (const component of tieCliques(members.length, ties)) {
      addConflict(conflicts, foldPlatformCopies(component.map((i) => members[i]!), platform), platform, arg, (e) => rowIds.get(e)!);
    }
  }
  return [...conflicts]
    // Bindings that fire one thing and tie on one platform only are how an
    // action binds a key that `mod` covers there and not on the other.
    .filter(([, c]) => c.platforms.size === PLATFORMS.length || !sameOutcome(c.bucket))
    .map(([, { ids, conflict }]) => ({ ids, conflict }));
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

/** An entry as the dispatcher reads it while a hotkey holds it. */
export interface HeldForm {
  /** The modifier key the hold keeps down, if it is one. */
  modifier: HeldModifier | null;
  /** The entry with its bindings as they read while held. */
  as: Contribution<unknown>;
}

/** Whether a `modifierTieKeys` state has `modifier` down, or there is none to need. */
function holds(state: string, modifier: HeldModifier | undefined): boolean {
  return modifier === undefined || modifiersOf(state).includes(modifier);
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
  /** A rule one binding is live under, beside its owner's and its action's. */
  bindingRule?: (row: RegistryEntry) => Rule | undefined;
  /** Held entries, each read in its held form, and with only a press holding its modifier key down, if it has one,
   *  reaching its bindings. */
  held?: ReadonlyMap<Contribution<unknown>, HeldForm>;
  /** Whether any input can reach `row` of `owner` in this pass; absent, every row is reachable. */
  reaches?: (owner: Contribution<unknown>, row: RegistryEntry) => boolean;
  /** Whether two entries of the pass can be live for one input; absent, any two can. */
  together?: (a: Contribution<unknown>, b: Contribution<unknown>) => boolean;
  /** Entries the dispatcher walks in no fixed order among themselves (held tools, newest hold first), so a
   *  binding of one that yields excuses a tie with another only when that one yields too. */
  reorderable?: ReadonlySet<Contribution<unknown>>;
}

/** A conflict and the ids of the bindings in it, the same in every pass `findScopedConflicts` makes. */
export type Keyed = { ids: readonly string[]; conflict: Conflict };

type Conflicts = Map<string, { conflict: Conflict; ids: string[]; bucket: RegistryEntry[]; platforms: Set<Platform> }>;

/** Record `bucket`, bindings that tie on `platform` pressing `arg` (an `argKeysOf` key), in `conflicts`. */
function addConflict(
  conflicts: Conflicts, bucket: RegistryEntry[], platform: Platform, arg: string, idOf: (e: RegistryEntry) => string,
): void {
  if (bucket.length < 2) return;
  const first = bucket[0]!;
  // Two bindings that tie in one modifier state usually tie in several, and on
  // both platforms: one conflict per set of bindings. A pair meeting on
  // several args (a key and a code, two keys of a list) is one conflict too.
  const ids = bucket.map(idOf);
  const key = compositeKey(ids);
  const found = conflicts.get(key);
  if (found) { found.platforms.add(platform); return; }
  conflicts.set(key, {
    conflict: {
      phase: first.phase,
      phaseAtoms: phaseAtomsOf(first),
      gesture: first.gesture,
      arg: first.argAlternatives?.find((a) => a.toLowerCase() === arg) ?? first.arg,
      target: first.target,
      modifiers: first.modifiers,
      ownerIds: bucket.map((e) => e.ownerId),
    },
    ids,
    bucket,
    platforms: new Set([platform]),
  });
}

/** Whether `mod` in an entry's spec makes it a different press on each platform. */
function platformBound(e: RegistryEntry): boolean {
  return modifierTieKeys(e, 'mac').join() !== modifierTieKeys(e, 'other').join();
}

/** Whether two entries of one bucket share a modifier state and rank on `platform`. */
function tieOn(e: RegistryEntry, f: RegistryEntry, platform: Platform): boolean {
  const mac = platform === 'mac';
  if (specificity(e.spec, mac).join() !== specificity(f.spec, mac).join()) return false;
  const theirs = modifierTieKeys(f, platform);
  return modifierTieKeys(e, platform).some((k) => theirs.includes(k));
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
function foldPlatformCopies(bucket: RegistryEntry[], platform: Platform): RegistryEntry[] {
  const elsewhere: Platform = platform === 'mac' ? 'other' : 'mac';
  const out: RegistryEntry[] = [];
  for (const e of bucket) {
    // Copies that tie on both platforms are a plain duplicate, not a platform's copy.
    const i = out.findIndex((k) => sameOutcome([k, e]) && platformBound(k) !== platformBound(e) && !tieOn(k, e, elsewhere));
    if (i === -1) out.push(e);
    else if (platformBound(out[i]!)) out[i] = e;
  }
  return out;
}
