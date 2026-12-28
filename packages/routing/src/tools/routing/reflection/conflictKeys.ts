import { ingestTypesMeet, parseTargetSpec, type PhaseSpec, type TargetSpec } from '@weasel-js/gestures';
import { identityKeyOf } from '@weasel-js/registry';
import type { ParsedModifiers } from '../routeGrammar';
import { VALID_MOD_NAMES } from '../routeGrammar';
import type { Contribution } from '../../../contributions/types';
import { withBindingRoleMods, type ModifierRoles } from '../../../interactions/actions/modifierRoles';
import { buildRouteRegistry, PREDICATE_TARGET, type RegistryEntry } from './registry';
import { ruleCanHoldIn, rulesExclusive, type Rule } from '../../../eligibility';
import type { ActiveMode } from '@weasel-js/modes';
import { sameParams } from '../../../interactions/actions/bindingOpts';

/** The two ways `mod` resolves: to `meta` on a Mac, to `ctrl` elsewhere. */
export type Platform = 'mac' | 'other';
export const PLATFORMS: readonly Platform[] = ['mac', 'other'];

/** A route-registry row as the detectors compare it. */
export interface ConflictRow extends RegistryEntry {
  /** Its modifiers on each platform, where a modifier role moved to another key widens them there. */
  modifiersOn?: Readonly<Record<Platform, ParsedModifiers>>;
  /** Its spec on each platform, with those modifiers, which a key binding's presses are matched against. */
  specOn?: Readonly<Record<Platform, RegistryEntry['spec']>>;
}

/** The modifiers a press on `platform` is held to by `row`. */
export const rowModifiers = (row: ConflictRow, platform: Platform): ParsedModifiers => row.modifiersOn?.[platform] ?? row.modifiers;

/** The spec a press on `platform` is matched against for `row`. */
export const rowSpec = (row: ConflictRow, platform: Platform): RegistryEntry['spec'] => row.specOn?.[platform] ?? row.spec;

/** The modifier roles of each action that declares some, by id. */
export type RolesByAction = ReadonlyMap<string, ModifierRoles>;

/** `owner`'s rows, each letting a moved role's keys be held from the press on the platforms routing does. */
export function conflictRowsOf(owner: Contribution<unknown>, roles?: RolesByAction): ConflictRow[] {
  const rows: ConflictRow[] = buildRouteRegistry([owner]);
  if (!roles || !owner.bindings?.some((b) => roles.has(b.actionId))) return rows;
  const on = (platform: Platform): RegistryEntry[] => buildRouteRegistry([{
    ...owner,
    bindings: owner.bindings!.map((b) => {
      const own = roles.get(b.actionId);
      return own ? withBindingRoleMods(b, own, platform === 'mac') : b;
    }),
  }]);
  const mac = on('mac');
  const other = on('other');
  return rows.map((row, i) => ({
    ...row,
    modifiersOn: { mac: mac[i]!.modifiers, other: other[i]!.modifiers },
    specOn: { mac: mac[i]!.spec, other: other[i]!.spec },
  }));
}

/** `mods` with `mod` folded into the key it stands for on `platform`. As in
 *  `matchModifiers`, the other key keeps its own field, and where `mod` and
 *  that key's own field disagree the stronger wins. */
function resolveMod(mods: ParsedModifiers, platform: Platform): ParsedModifiers {
  if (mods.mod === undefined) return mods;
  const { mod, ...rest } = mods;
  const key = platform === 'mac' ? 'meta' : 'ctrl';
  return { ...rest, [key]: mod === 'required' || rest[key] === 'required' ? 'required' : 'optional' };
}

/** Whether every entry fires the same action of the same owner with equal
 *  params, so that which of them wins a tie changes nothing. */
export function sameOutcome(entries: readonly RegistryEntry[]): boolean {
  const first = entries[0];
  return entries.every((e) =>
    e.ownerId === first.ownerId && e.actionId === first.actionId && sameParams(e.params, first.params)
    && sameParams(e.invocation, first.invocation));
}

/** Each set of modifier keys, sorted, that `mods` accepts held on `platform`, with `mod` read as the key it resolves
 *  to there, so it meets a `ctrl` or `meta` spelled out beside it. */
export function modifierStates(mods: ParsedModifiers, platform: Platform): string[][] {
  const resolved = resolveMod(mods, platform);
  const optional = VALID_MOD_NAMES.filter((k) => resolved[k] === 'optional');
  const required = VALID_MOD_NAMES.filter((k) => resolved[k] === 'required');
  return Array.from({ length: 1 << optional.length }, (_, bits) =>
    [...required, ...optional.filter((_, i) => (bits & (1 << i)) !== 0)].sort());
}

/** Every arg value a binding of a gesture other than a key buckets under, lowercased. A MIME list is one arg, and
 *  `typesMeet` decides whether two meet. Key bindings take presses by keystroke instead (`pressesOf`). */
export function argKeysOf(entry: RegistryEntry): readonly string[] {
  if ('types' in entry.spec) return [''];
  const alts = entry.argAlternatives;
  return alts && alts.length > 0 ? [...new Set(alts.map((a) => a.toLowerCase()))] : [(entry.arg ?? '').toLowerCase()];
}

const phaseOf = (e: RegistryEntry): PhaseSpec | undefined => ('phase' in e.spec ? e.spec.phase : undefined);

/** What one phase atom asks of the engagement state: nothing, whether any channel is engaged, or whether one is. */
type PhaseNeed = null | { any: boolean } | { channel: string; engaged: boolean };

function phaseNeedsOf(spec: PhaseSpec, owner: string): PhaseNeed[] {
  const atoms = typeof spec === 'string' ? [{ channel: '&', phase: spec }] : spec;
  if (atoms.length === 0) return [null];
  return atoms.map((atom): PhaseNeed => {
    if (atom.phase === '*') return null;
    if (atom.channel === '*') return { any: atom.phase === 'engaged' };
    return { channel: atom.channel === '&' ? owner : atom.channel, engaged: atom.phase === 'engaged' };
  });
}

/** Whether one engagement state meets both needs. Channels are unbounded, so "some channel engaged" can always be
 *  met by one neither need names. */
function needsMeet(p: PhaseNeed, q: PhaseNeed): boolean {
  if (p === null || q === null) return true;
  if ('any' in p && 'any' in q) return p.any === q.any;
  if ('any' in p || 'any' in q) {
    const any = ('any' in p ? p : q) as { any: boolean };
    const one = ('any' in p ? q : p) as { engaged: boolean };
    return any.any || !one.engaged;
  }
  const a = p as { channel: string; engaged: boolean };
  const b = q as { channel: string; engaged: boolean };
  return a.channel !== b.channel || a.engaged === b.engaged;
}

/** Whether two bindings' phases both hold in some engagement state: each
 *  owner engaged or idle on its own, and any channel either one names, or
 *  none of them, engaged as well. A phase holds when any of its atoms does, and
 *  each atom reads one channel, so two phases meet when some pair of their atoms does. */
export function phasesTie(e: RegistryEntry, f: RegistryEntry): boolean {
  const a = phaseOf(e);
  const b = phaseOf(f);
  if (a === undefined || b === undefined) return true;
  const bNeeds = phaseNeedsOf(b, f.ownerId);
  return phaseNeedsOf(a, e.ownerId).some((p) => bNeeds.some((q) => needsMeet(p, q)));
}

/** Whether one input can pass both bindings' MIME filters. A drop or a paste fires on any one of its items passing,
 *  so one bringing an item for each passes any two; a carry brings one item, which has to pass both. */
export function typesMeet(a: RegistryEntry, b: RegistryEntry): boolean {
  if (a.spec.kind !== 'carry' || b.spec.kind !== 'carry') return true;
  return ingestTypesMeet(a.spec.types, b.spec.types);
}

/** Bucket key for an entry's target slot. Predicate targets all render as
 *  the same grammar token, so they're keyed by the predicate function's identity:
 *  two different functions are two different targets, and one function in two
 *  `{ kindOf }` wrappers is one. */
export function targetKey(entry: RegistryEntry): string {
  if (entry.target !== PREDICATE_TARGET) return entry.target ?? '';
  const spec = entry.spec as { target?: unknown };
  const pred = spec.target;
  if (typeof pred !== 'object' || pred === null) return PREDICATE_TARGET;
  const kindOf = (pred as { kindOf?: unknown }).kindOf;
  return `${PREDICATE_TARGET}${identityKeyOf(typeof kindOf === 'function' ? kindOf : pred)}`;
}

/** Whether one input can hit both bindings' targets, as a hotkey shadow reads them. An untargeted binding matches
 *  every target; a predicate only meets itself. A body class and a body kind read one body (`matchTarget`), so they
 *  meet where that body can be both. An affordance meets every body form and kind, since the affordance and the body
 *  under it are classified apart (`underPointer`), and a tier outranks the affordance's specificity. Ties need no such
 *  test: an affordance outranks a body (`specificity`), and ties bucket by target. */
export function targetsMeet(a: RegistryEntry, b: RegistryEntry): boolean {
  const ta = targetKey(a);
  const tb = targetKey(b);
  if (ta === '' || tb === '' || ta === tb) return true;
  if (a.target === PREDICATE_TARGET || b.target === PREDICATE_TARGET) return false;
  const fa = parseTargetSpec(ta as TargetSpec);
  const fb = parseTargetSpec(tb as TargetSpec);
  if (fa === null || fb === null) return false;
  if (fa.form === 'affordance' && fb.form === 'affordance') return false;
  if (fa.form === 'affordance' || fb.form === 'affordance') return true;
  if (fa.form === 'kind' && fb.form === 'kind') return fa.kind === fb.kind;
  if (fa.form === 'body' && fb.form === 'body') return false;
  const kind = (fa.form === 'kind' ? fa : fb) as { requireSelected: boolean };
  const body = (fa.form === 'body' ? fa : fb) as { body: string };
  return body.body === 'selected-body' || (body.body === 'unselected-body' && !kind.requireSelected);
}

/** Whether two rules can hold at once: never when `rulesExclusive`
 *  proves it, and given the modes, only when one of them lets both hold. */
export function rulesCanHoldTogether(a: Rule, b: Rule, modes: readonly ActiveMode[]): boolean {
  if (rulesExclusive(a, b)) return false;
  return modes.some((m) => ruleCanHoldIn(a, m) && ruleCanHoldIn(b, m));
}
