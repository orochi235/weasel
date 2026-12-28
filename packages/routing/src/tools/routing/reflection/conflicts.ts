import type { Contribution } from '../../../contributions/types';
import type { Action } from '../../../interactions/actions/action';
import { actionBindings } from '../../../interactions/actions/binding';
import { NO_OVERRIDES, overriddenBindings, type ResolvedBindingOverrides } from '../../../interactions/actions/bindingOverrides';
import { formatRoute } from '../routeGrammar';
import { activeModeOf, DEFAULT_MODES, type ActiveMode, type CapabilityTag } from '@weasel-js/modes';
import { ALWAYS, type Rule } from '../../../eligibility';
import { rulesCanHoldTogether } from './conflictKeys';
import { bindingKeyOf, bindingRuleFor, findConflictsKeyed, type Conflict, type HeldForm, type Keyed } from './conflictTies';
import type { RegistryEntry } from './registry';
import { codesTyping, eventKeyName, foldKey, type GestureSpec } from '@weasel-js/gestures';
import { shadowsOf } from './shadows';
import type { Press } from './presses';
import { routeArgShown } from './registry';
import { heldModifierFor, withHeldModifier } from '../../../contributions/heldModifier';
import { heldKeySpec, offhandKeyFor, TOOL_OFFHAND_ID } from '../../../interactions/actions/toolOffhand';
import type { HotkeyTrigger } from '../../../contributions/types';
import { ownsAffordance } from '../../../contributions/eligibility';

export type { Conflict } from './conflictTies';

/** Detect exact-tuple overlaps across a tool registration set.
 *
 *  Intentionally NOT flagged:
 *  - Broad vs. narrow targets (e.g. an untargeted `click` alongside
 *    `click` on `empty`) — the dispatcher's specificity ordering resolves
 *    those cleanly, and the broad one is usually the intended fallback.
 *  - Modifier requirements no one press satisfies at equal rank: Shift
 *    required against Alt required fire on different inputs, and Shift
 *    required outranks Shift optional. An optional modifier against a
 *    forbidden one is flagged, since both take the bare press.
 *  - Two `{ kindOf }` predicate targets, unless they are the same function.
 *    Predicates bucket by identity, so two separately written but
 *    equivalent ones go unflagged.
 *  - Two actions whose `eligible` rules can never hold together — each
 *    mode's own Escape exit, say. See {@link rulesExclusive}.
 *  - Two bindings whose `opts.views` keep them from being live and equally
 *    ranked in any one view.
 *  - `hover` bindings: every live one that matches a move runs, so no two
 *    of them compete.
 *  - Two bindings of one action with equal params that tie on one platform
 *    only: `mod` against `ctrl`, which are one key off a Mac and two on it.
 *    The same pair tying on both platforms is a plain duplicate and is flagged.
 *
 *  A binding whose action declines via `enabled()` so a lower-priority one
 *  takes the gesture is flagged all the same, since seeing that intent would
 *  mean evaluating the action, unless it says so with `opts.yields`. A pair
 *  whose earlier binding yields is not a conflict; one whose later binding
 *  yields still is, as the earlier one decides alone.
 *
 *  Two bindings on the same tool can share a tuple, so a conflict may name
 *  one tool twice.
 *
 *  Feeding this a whole tool *registry* over-reports, because registry tools
 *  take turns in the active slot and can't collide with each other — see
 *  `findScopedConflicts`.
 */
export function findConflicts(entries: readonly Contribution<unknown>[]): Conflict[] {
  const reported = new Reported();
  reported.add(findConflictsKeyed(entries, { modes: KIT_MODES }));
  return reported.conflicts();
}

/** Conflicts found so far, by their bindings' ids. One found again, or naming bindings another names with more
 *  beside them (a pair tying in one view, among three in another), is reported once with the rest. */
class Reported {
  private list: { ids: ReadonlySet<string>; conflict: Conflict }[] = [];
  /** Every tie found, folded or not, with the presses it is on. */
  private ties: { ids: ReadonlySet<string>; presses: ReadonlySet<string> }[] = [];

  add(keyed: readonly Keyed[]): void {
    const within = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => [...a].every((id) => b.has(id));
    for (const { ids: found, conflict, presses } of keyed) {
      const ids = new Set(found);
      this.ties.push({ ids, presses });
      if (this.list.some((r) => within(ids, r.ids))) continue;
      const at = this.list.findIndex((r) => within(r.ids, ids));
      if (at === -1) { this.list.push({ ids, conflict }); continue; }
      this.list = this.list.flatMap((r, i) => (i === at ? [{ ids, conflict }] : within(r.ids, ids) ? [] : [r]));
    }
  }

  /** Whether bindings `a` and `b` were found tying on every one of `presses` (`pressOn`). */
  tiedOnAll(a: string, b: string, presses: readonly string[]): boolean {
    const on = this.ties.filter(({ ids }) => ids.has(a) && ids.has(b));
    return on.length > 0 && presses.every((p) => on.some((t) => t.presses.has(p)));
  }

  conflicts(): Conflict[] {
    return this.list.map((r) => r.conflict);
  }
}

/** The tool scopes as the dispatcher sees them. */
export interface ToolScopes {
  /** Tools eligible for the active slot, keyed by id or as a flat list. */
  registry: readonly Contribution<unknown>[] | Readonly<Record<string, Contribution<unknown>>>;
  /** Always-on entries. Every one of these is live at once. */
  ambient?: readonly Contribution<unknown>[];
  /** Registered actions. Their `defaultBinding`s assemble at ambient scope
   *  (hotkey scope when `Action.scope` says so), alongside the tools above. */
  actions?: readonly Action[];
  /** Every mode the canvas can be in (`activeModeOf` builds one from a
   *  definition). Two gated actions conflict only when some mode lets both
   *  rules hold, and two entries with `eligibility.capabilities` only when some
   *  mode allows both. Default: the kit's `DEFAULT_MODES`, with every entry's
   *  capabilities allowed, as the dispatcher reads a canvas with no modes. */
  modes?: readonly ActiveMode[];
  /** Binding overrides in force, applied to the entries' bindings. Actions are
   *  read as given: an `ActionsRegistry`'s `list()` has applied them already. */
  overrides?: ResolvedBindingOverrides;
  /** Whether the dispatcher has a rule context (`getRuleCtx`). Without one it evaluates no `eligible` rule, bars no
   *  capability, and ranks a gated binding level with an ungated one, so registration order decides between them.
   *  Default: true, as `<SceneCanvas>` mounts one. */
  ruleContext?: boolean;
}

const KIT_MODES: readonly ActiveMode[] = DEFAULT_MODES.map(activeModeOf);

/** Whether two ambient entries can both be live for one input. One that is live only through `claimed` takes only
 *  input that hit its own affordances, and a hit has one owner, so two such entries meet only on an owner both claim. */
function claimsMeet(a: Contribution<unknown>, b: Contribution<unknown>): boolean {
  const claimOnly = (e: Contribution<unknown>) => (e.eligibility?.always ? undefined : e.eligibility?.claimed);
  const ca = claimOnly(a);
  const cb = claimOnly(b);
  if (!ca || !cb) return true;
  return [a.id, ...(ca === true ? [] : ca)].some((owner) => ownsAffordance(b.id, cb, owner));
}

/** Gesture kinds whose input never carries an affordance hit (`affordanceOwnerOf`), so never reaches an entry live
 *  only through `claimed`. */
const HITS_NO_AFFORDANCE: ReadonlySet<GestureSpec['kind']> = new Set(['key', 'keyHeld', 'multiTouch', 'multiTouchTap', 'drop', 'paste']);

/** The trigger an entry is held on: `eligibility.offhand`, or for a tool handed to `useTools` without going through
 *  `defineTool`, its authored `def.hotkey`. */
function offhandOf(e: Contribution<unknown>): HotkeyTrigger | undefined {
  return e.eligibility?.offhand ?? (e as { def?: { hotkey?: HotkeyTrigger } }).def?.hotkey;
}

/** Whether some input reaches `row` of `owner`, read in a pass as a tool (`asTool`: live too as the active or a held
 *  tool) or as an ambient entry. Live only through `claimed`, it takes only input that hit its own affordances. */
function reachable(owner: Contribution<unknown>, row: RegistryEntry, asTool: boolean): boolean {
  const el = owner.eligibility;
  if (!el?.claimed || el.always) return true;
  if (asTool && (el.focus === true || offhandOf(owner) !== undefined)) return true;
  return !HITS_NO_AFFORDANCE.has(row.spec.kind);
}

/** Whether `press` reaches a keymap's binding: the router takes a plain Escape keystroke before the keymap's own pass,
 *  to cancel a gesture in flight or close the keymap (`routeThroughKeymap`). */
function keymapReaches(row: RegistryEntry, press: Press): boolean {
  return row.spec.kind !== 'key' || press.arg !== 'Escape' || press.mods.length > 0;
}

/** The rule a `tool.offhand` binding is live under: dispatch skips it while the mode allows not all the capabilities
 *  its params name (`offhandAllowed`), the tags of the tool it holds. */
function offhandRule(row: RegistryEntry): Rule | undefined {
  if (row.actionId !== TOOL_OFFHAND_ID || typeof row.params !== 'object' || row.params === null) return undefined;
  const tags = (row.params as { capabilities?: unknown }).capabilities;
  return Array.isArray(tags) && tags.length > 0 ? { all: tags.map((capability: CapabilityTag) => ({ capability })) } : undefined;
}

function eligibleRule(action: Action): Rule | undefined {
  const eligible = action.eligible;
  if (eligible === undefined) return undefined;
  return typeof eligible === 'function' ? eligible.rule : eligible;
}

/** What the check reads of `action`, and nothing else: equal for two actions it would treat alike. The registry hands
 *  out a fresh wrapper for every action on each change, so a caller deduping its reports keys them on this. */
export function conflictInputsOf(action: Action): readonly unknown[] {
  const gate = action.eligible === undefined ? undefined : eligibleRule(action) ?? 'gated';
  return [action.id, action.scope, actionBindings(action), action.modifierRoles, gate];
}

/** The entries of `scopes` as the dispatcher reads them, by the pass each is compared in, with their rules. */
function scopeGroups(scopes: ToolScopes) {
  const actions = scopes.actions ?? [];
  const overrides = scopes.overrides;
  const ruled = scopes.ruleContext !== false;
  // A binding of an action with modifier roles lets a moved role's keys be held from the press, as routing reads it.
  // `findConflictsKeyed` reads them per platform (`conflictRowsOf`), as `mod` resolves to a different key on each.
  const roles = new Map(actions.filter((a) => a.modifierRoles).map((a) => [a.id, a.modifierRoles!]));
  // An entry in both registry and ambient stays one object, so the passes below can tell it is one entry.
  const bound = new Map<Contribution<unknown>, Contribution<unknown>>();
  const asBound = (e: Contribution<unknown>): Contribution<unknown> => {
    if (!e.bindings || !overrides?.size) return e;
    const known = bound.get(e);
    if (known) return known;
    const out = { ...e, bindings: overriddenBindings(e.bindings, e.id, overrides) };
    bound.set(e, out);
    return out;
  };
  const declaredRegistry = Array.isArray(scopes.registry)
    ? (scopes.registry as readonly Contribution<unknown>[])
    : Object.values(scopes.registry as Readonly<Record<string, Contribution<unknown>>>);
  const registry = declaredRegistry.map(asBound);
  const declaredAmbient = (scopes.ambient ?? []).map(asBound);
  const held = heldForms([...declaredRegistry, ...(scopes.ambient ?? [])], asBound, overrides ?? NO_OVERRIDES);
  const rules = new Map<Contribution<unknown>, Rule>();
  const actionRules = new Map<string, Rule>();
  const gatedActions: Contribution<unknown>[] = [];
  const ungated: Contribution<unknown>[] = [];
  const gatedHotkey: Contribution<unknown>[] = [];
  const hotkeyActions: Contribution<unknown>[] = [];
  for (const a of actions) {
    // Its `defaultBinding`s in the shape the route registry reads, so a tool-vs-action collision buckets with the rest.
    const entry: Contribution<unknown> = { id: a.id, eligibility: {}, bindings: actionBindings(a) };
    const rule = ruled ? eligibleRule(a) : undefined;
    if (rule) rules.set(entry, rule);
    const hotkey = a.scope === 'hotkey';
    const gated = ruled && a.eligible !== undefined;
    if (gated) actionRules.set(a.id, rule ?? ALWAYS);
    (hotkey ? (gated ? gatedHotkey : hotkeyActions) : (gated ? gatedActions : ungated)).push(entry);
  }
  // With no modes given there is no mode system, and with no rule context nothing reads one: every entry is let in.
  if (scopes.modes && ruled) {
    for (const e of [...registry, ...declaredAmbient]) {
      const tags = e.eligibility?.capabilities;
      if (tags?.length) rules.set(e, { all: tags.map((capability) => ({ capability })) });
    }
  }
  // A keymap is live only while it is the one open, so it can collide with nothing but itself.
  const isKeymap = (e: Contribution<unknown>): boolean => e.eligibility?.keymap !== undefined;
  const keymaps = declaredAmbient.filter(isKeymap);
  const ambient = [...declaredAmbient.filter((e) => !isKeymap(e)), ...ungated];
  return {
    registry, ambient, keymaps, held, gatedActions, gatedHotkey, hotkeyActions, rules, actionRules, roles,
    modes: ruled ? scopes.modes ?? KIT_MODES : KIT_MODES, capabilities: ruled && scopes.modes !== undefined,
  };
}

/**
 * Every entry a hotkey can hold, registry and ambient alike (`liveScope` reads `engagedIds` for both), but one whose
 * offhand binding an override unbinds. Each is keyed by its form in the other passes, so its bindings keep their ids,
 * and read as dispatch reads it while held: overrides, then the held modifier (`scopeBindings`). Moved modifier roles
 * (`withRoles` in walk.ts) come after, in `conflictRowsOf`, and see that modifier already admitted.
 */
function heldForms(
  entries: readonly Contribution<unknown>[],
  asBound: (e: Contribution<unknown>) => Contribution<unknown>,
  overrides: ResolvedBindingOverrides,
): Map<Contribution<unknown>, HeldForm> {
  const out = new Map<Contribution<unknown>, HeldForm>();
  for (const e of new Set(entries)) {
    const trigger = offhandOf(e);
    const offhandId = `${TOOL_OFFHAND_ID}.${e.id}`;
    if (trigger === undefined || (overrides.has(offhandId) && !overrides.get(offhandId))) continue;
    const spec = overrides.get(offhandId) ?? heldKeySpec(offhandKeyFor(trigger));
    const singleKey = singleHoldKey(spec);
    const modifier = heldModifierFor(e.id, trigger, overrides);
    const bindings = overriddenBindings(e.bindings ?? [], e.id, overrides);
    out.set(asBound(e), { modifier, singleKey, as: { ...e, bindings: modifier ? bindings.map((b) => withHeldModifier(b, modifier)) : bindings } });
  }
  return out;
}

/** A declared hold that has only one physical key. Programmatic holds have no trigger here. */
function singleHoldKey(spec: GestureSpec): string | undefined {
  if (spec.kind !== 'keyHeld') return undefined;
  const keys = new Set([spec.key].flat().map((key) => foldKey(eventKeyName(key))));
  if (keys.size !== 1) return undefined;
  const key = keys.values().next().value!;
  const codes = new Set(codesTyping(key).map(({ code }) => code));
  for (const code of [spec.code ?? []].flat()) codes.add(code);
  return codes.size === 1 ? codes.values().next().value : undefined;
}

/**
 * Detect the same-tuple overlaps that are *reachable* — the ones where the
 * dispatcher really does fall back on declaration order.
 *
 * Scopes are walked in strict priority (hotkey > active > ambient), so a
 * cross-scope tie isn't a tie, and two registry tools sharing a tuple can
 * never both be in the active slot. What this reports:
 *  - a single tool colliding with **itself**;
 *  - two **ambient** tools, which are all live at once and ordered only by
 *    registration, but for two live only through `claimed`, which meet only on
 *    a hit both claim;
 *  - two **hotkey-capable** tools, which can stack in either order, so a binding
 *    of one that yields excuses the pair only when the other's yields too;
 *  - a **hotkey-tier action** over a registry tool or an ambient entry, flagged
 *    `shadows`: the lower binding fires only when the action declines.
 *
 * Registered actions join the ambient and hotkey groups. Dispatch reads each
 * binding by the action its `actionId` names, whoever declares it: a binding
 * firing an action gated by an `eligible` rule is live only under that rule,
 * and outranks every ungated binding of its tier while it holds, so it is
 * compared only with other gated bindings of that tier. Two bindings whose
 * rules can never hold together, in any of `scopes.modes`, don't collide.
 */
export function findScopedConflicts(scopes: ToolScopes): Conflict[] {
  const { registry, ambient, keymaps, held, gatedActions, gatedHotkey, hotkeyActions, rules, actionRules, roles, modes, capabilities } = scopeGroups(scopes);

  // A pass that finds bindings another pass reported, with more beside them, reports them once with the rest.
  const reported = new Reported();
  const add = (keyed: readonly Keyed[]): void => reported.add(keyed);

  // Self-collisions: every entry, actions included. The group passes below
  // need more than one member, so a lone action is checked by nothing else.
  // With no mode system or no rule context, the dispatcher lets every offhand binding in.
  const bindingRule = capabilities ? offhandRule : undefined;
  const tools = new Set(registry);
  const keymapSet = new Set(keymaps);
  for (const tool of [...registry, ...ambient, ...keymaps, ...gatedActions, ...hotkeyActions, ...gatedHotkey]) {
    add(findConflictsKeyed([tool], {
      rules, actionRules, roles, bindingRule, modes, reaches: (o, row) => reachable(o, row, tools.has(o)),
      ...(keymapSet.has(tool) ? { pressReaches: keymapReaches } : {}),
    }));
  }
  // Ambient tools and ambient actions are all live together. A binding firing a gated action, an action's own or an
  // entry's, ties only with another such binding (`actionRules`).
  const ambientTier = [...ambient, ...gatedActions];
  if (ambientTier.length > 1) {
    add(findConflictsKeyed(ambientTier, { rules, actionRules, roles, bindingRule, modes, together: claimsMeet, reaches: (o, row) => reachable(o, row, false) }));
  }
  // Held entries can stack on each other, walked newest hold first, so neither of two comes first for certain; hotkey
  // actions follow them.
  const hotkey = [...held.keys(), ...hotkeyActions, ...gatedHotkey];
  const heldTogether = (a: Contribution<unknown>, b: Contribution<unknown>): boolean => {
    const key = held.get(a)?.singleKey;
    return key === undefined || key !== held.get(b)?.singleKey;
  };
  if (hotkey.length > 1) add(findConflictsKeyed(hotkey, {
    rules, actionRules, roles, bindingRule, modes, reorderable: new Set(held.keys()), held, together: heldTogether,
  }));
  // A hotkey-tier action outranks whichever tool holds the active slot and every ambient entry. A pair of bindings
  // already reported as a tie on every press they share, a held tool's, is not reported again.
  const tied = (a: string, b: string, shared: readonly string[]): boolean => reported.tiedOnAll(a, b, shared);
  const ruleOf = (e: Contribution<unknown>): Rule => rules.get(e) ?? ALWAYS;
  const shadows: Conflict[] = [];
  for (const action of [...hotkeyActions, ...gatedHotkey]) {
    // An entry in registry and ambient both takes one tier per input, so it is shadowed once.
    for (const lower of new Set([...registry, ...ambient, ...gatedActions])) {
      if (!rulesCanHoldTogether(ruleOf(action), ruleOf(lower), modes)) continue;
      const apart = (a: RegistryEntry, b: RegistryEntry): boolean => !rulesCanHoldTogether(
        bindingRuleFor(ruleOf(action), actionRules.get(a.actionId), bindingRule?.(a)),
        bindingRuleFor(ruleOf(lower), actionRules.get(b.actionId), bindingRule?.(b)), modes);
      const unreached = (b: RegistryEntry): boolean => !reachable(lower, b, tools.has(lower));
      shadows.push(...shadowsOf(action, lower, (i, j, a, b, shared) =>
        unreached(b) || tied(bindingKeyOf(action, i), bindingKeyOf(lower, j), shared) || apart(a, b), roles));
    }
  }

  return [...reported.conflicts(), ...shadows];
}

/**
 * A conflict's route in the grammar the binding was written in: its own phase atoms when it carries them, else its
 * single phase as a bare `'&'`-channel atom and `'any'` as `*:*`, and a key by the name the grammar reads back.
 * `modifiers: false` leaves the modifiers out, for a reader that shows them apart.
 */
export function conflictRoute(conflict: Conflict, { modifiers = true }: { modifiers?: boolean } = {}): string {
  return formatRoute({
    phases: conflict.phaseAtoms ?? [conflict.phase === 'any'
      ? { channel: '*', phase: '*' }
      : { channel: '&', phase: conflict.phase }],
    gesture: conflict.gesture,
    arg: routeArgShown(conflict.gesture, conflict.arg),
    target: conflict.target,
    modifiers: modifiers ? conflict.modifiers : {},
  });
}

/** Render a conflict as one line of text: its {@link conflictRoute} and who declared it. */
export function formatConflict(conflict: Conflict): string {
  return `${conflictRoute(conflict)} — declared by ${conflict.ownerIds.join(', ')}`;
}

/**
 * Detect reachable route conflicts in an assembled tool set and report each one.
 *
 * Call it once wherever a tool set is assembled, behind an `isDev()` guard.
 *
 * **Warn, never throw.** A conflict between a consumer's tool and a kit tool
 * is sometimes deliberate, since the loser can still take the gesture when
 * the winner declines through `enabled()`. A binding ordered that way on
 * purpose says so with `opts.yields`, and is not reported.
 *
 * @returns The conflicts found, so callers can dedupe repeat reports.
 */
export function reportRouteConflicts(
  scopes: ToolScopes,
  warn: (message: string) => void = (m) => console.warn(m),
): Conflict[] {
  const conflicts = findScopedConflicts(scopes);
  for (const c of conflicts) {
    if (c.shadows) {
      warn(
        `[weasel] route conflict: a hotkey-tier action outranks a lower tier's binding on the same tuple, so that `
        + `binding fires only when the action declines.\n  ${formatConflict(c)}`,
      );
      continue;
    }
    warn(
      `[weasel] route conflict: two bindings declare the same (phase, gesture, arg, target, modifiers) tuple `
      + `in the same scope, so declaration order alone decides which one fires.\n  ${formatConflict(c)}`,
    );
  }
  return conflicts;
}
