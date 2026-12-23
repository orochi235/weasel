import { CHORD_MODIFIERS, chordCodesFor, codeLetter, parseTargetSpec, usLayoutCharsOf, type PhaseSpec, type TargetSpec } from '@weasel-js/gestures';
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
}

/** The modifiers a press on `platform` is held to by `row`. */
export const rowModifiers = (row: ConflictRow, platform: Platform): ParsedModifiers => row.modifiersOn?.[platform] ?? row.modifiers;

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
  return rows.map((row, i) => ({ ...row, modifiersOn: { mac: mac[i]!.modifiers, other: other[i]!.modifiers } }));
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
    e.ownerId === first.ownerId && e.actionId === first.actionId && sameParams(e.params, first.params));
}

/** One key per way an entry can win a press: each modifier state its spec
 *  accepts, with how many modifiers it requires. Two specs tie only where
 *  they share a state and that count, since the matcher ranks a required
 *  modifier above an optional one. `mod` is read as the key it resolves to on
 *  `platform`, so it meets a `ctrl` or `meta` spelled out beside it. */
export function modifierTieKeys(entry: ConflictRow, platform: Platform, chordsOnly = false): string[] {
  const mods = resolveMod(rowModifiers(entry, platform), platform);
  const optional = VALID_MOD_NAMES.filter((k) => mods[k] === 'optional');
  const required = VALID_MOD_NAMES.filter((k) => mods[k] === 'required');
  const keys: string[] = [];
  for (let bits = 0; bits < 1 << optional.length; bits++) {
    const held = [...required, ...optional.filter((_, i) => (bits & (1 << i)) !== 0)].sort();
    if (chordsOnly && !held.some((m) => (CHORD_MODIFIERS as readonly string[]).includes(m))) continue;
    keys.push(`${held.join('+')}:${required.length}`);
  }
  return keys;
}

/** Whether two bindings' `views` let them tie in some view. A binding is live
 *  only in the views it names, and there it outranks one that names none
 *  (`preferViewScoped`), so a scoped and an unscoped binding never tie; two
 *  scoped ones tie where their views overlap. */
export function viewsTie(
  a: readonly (string | null)[] | undefined,
  b: readonly (string | null)[] | undefined,
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.some((v) => b.includes(v));
}

/** Every arg value an entry buckets under, lowercased — `matchKey` is
 *  case-insensitive, so `'h'` and `'H'` are one arg — and each physical key
 *  `code` a key spec names, which fires it whatever key that press types, with the letter or digit that key bears,
 *  which a press of it types on a Latin layout and so meets a spec naming that key. */
export function argKeysOf(entry: RegistryEntry): readonly string[] {
  // Any two MIME filters meet: an ingest fires on any one item passing, so one drop of an item for each passes both.
  if ('types' in entry.spec) return [''];
  const alts = entry.argAlternatives;
  const args = alts && alts.length > 0 ? [...new Set(alts.map((a) => a.toLowerCase()))] : [(entry.arg ?? '').toLowerCase()];
  const code = 'code' in entry.spec ? entry.spec.code : undefined;
  if (code === undefined) return args;
  const codes = [code].flat();
  const typed = codes.flatMap((c) => codeLetter(c)?.toLowerCase() ?? []).filter((k) => !args.includes(k));
  return [...new Set([...args, ...typed])].concat(codes.map((c) => `code:${c}`));
}

/** An arg an entry takes only with Shift down, or only with it up. */
export interface ShiftArg {
  arg: string;
  shift: boolean;
}

/** The characters a US layout types on each digit or punctuation key `code` an entry names, each in the modifier
 *  states with Shift as it has it (`BracketRight` types `]` bare and `}` with Shift), so a spec naming the code meets
 *  one naming the character it types. */
export function shiftArgsOf(entry: RegistryEntry): readonly ShiftArg[] {
  const code = 'code' in entry.spec ? entry.spec.code : undefined;
  if (code === undefined) return [];
  const own = argKeysOf(entry);
  return [code].flat().flatMap((c): ShiftArg[] => {
    const chars = usLayoutCharsOf(c);
    return chars ? [{ arg: chars[0], shift: false }, { arg: chars[1], shift: true }] : [];
  }).filter((a) => !own.includes(a.arg));
}

/** The modifiers a `modifierTieKeys` state has down. */
export function modifiersOf(state: string): readonly string[] {
  return state.slice(0, state.lastIndexOf(':')).split('+');
}

/** The `code` args a key spec meets only as a chord: the physical keys bearing its letters or
 *  digits, which match it when a chord types no Latin character (Ctrl+я is Ctrl+Z). Read with
 *  `modifierTieKeys(…, true)`. */
export function chordArgsOf(entry: RegistryEntry): readonly string[] {
  if (entry.spec.kind !== 'key' && entry.spec.kind !== 'keyHeld') return [];
  const own = argKeysOf(entry);
  return [...new Set([entry.spec.key].flat().flatMap(chordCodesFor).map((c) => `code:${c}`))].filter((a) => !own.includes(a));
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

/** Whether one input can hit both bindings' targets. An untargeted binding matches every target; a predicate only
 *  meets itself. A body class and a body kind read one body (`matchTarget`), so they meet where that body can be
 *  both. An affordance meets only itself: whether a body lies under a layer's handle is known only at dispatch, and
 *  where one does, the affordance's binding outranks the body's (`specificity`), so the two never tie. */
export function targetsMeet(a: RegistryEntry, b: RegistryEntry): boolean {
  const ta = targetKey(a);
  const tb = targetKey(b);
  if (ta === '' || tb === '' || ta === tb) return true;
  if (a.target === PREDICATE_TARGET || b.target === PREDICATE_TARGET) return false;
  const fa = parseTargetSpec(ta as TargetSpec);
  const fb = parseTargetSpec(tb as TargetSpec);
  if (fa === null || fb === null) return false;
  if (fa.form === 'affordance' || fb.form === 'affordance') return false;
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
