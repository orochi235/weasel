/**
 * Route-string grammar v3:
 *
 *   route       = phaseSlot WS gesture WS argSlot? WS targetSlot? WS modSlot?
 *   phaseSlot   = '[' phaseList ']'
 *   phaseList   = phaseAtom (WS ',' WS phaseAtom)*
 *   phaseAtom   = (channel ':')? phaseValue            -- bare phaseValue ≡ '&:phaseValue'
 *   channel     = '&' | '*' | toolId                   -- '&' = the binding's own tool
 *   phaseValue  = 'initial' | 'engaged' | '*'
 *   argSlot     = '(' argValue ')'                     -- whitespace inside parens is significant;
 *                                                      -- the slot closes at the first ')' that a target, a sigil or the end follows
 *   targetSlot  = '=>' WS targetValue                  -- omitted slot defaults to '*' for hasTarget
 *   modSlot     = modAtom (WS modAtom)*
 *   modAtom     = sigil (modName | 'held')
 *   sigil       = '+' | '?'                            -- ! @ # $ % ^ & * reserved as id-prefix
 *   modName     = 'mod' | 'shift' | 'alt' | 'ctrl' | 'meta'
 *
 * `held` is a pressed button, read as a modifier is: `?held` a button may be
 * held, `+held` one must be, absent none may. Only `hover` takes it.
 *
 * The truly-loose form (any channel, any phase) is `[*:*]`.
 *
 * Examples:
 *   [initial] click => empty +shift            -- self idle
 *   [engaged] wheel                            -- self mid-gesture
 *   [rect:engaged] wheel                        -- when rect tool is mid-gesture
 *   [*:engaged] keyDown(Delete)                -- when any tool is mid-gesture
 *   [initial,engaged] contextMenu => empty     -- either self phase
 *   [*] click => empty                         -- self, any phase
 *   [*:*] drag(middle)                         -- a middle-button drag, any tool, any phase
 */
import { getGestureDescriptor, isKeyGesture, isKnownGestureName, type GestureName } from './gestures';
import { keyArgRoute } from './keyRouteGrammar';
import { MOD_NAME_SET, VALID_MOD_NAMES, type ModifierKey } from './modifierNames';
import type { RoutePhase } from '../ui/phase';

export { MOD_NAME_SET, VALID_MOD_NAMES, type ModifierKey };

/** Channel reference for a phase atom. `'&'` = the binding's own tool;
 *  `'*'` = any tool; otherwise a registered tool id. */
export type ChannelRef = '&' | '*' | string;

/** One element of a phase list: a (channel, phase) pair. The default
 *  channel (omitted in the shorthand) is `'&'`. `phase: '*'` means
 *  "any phase of the given channel". */
export interface PhaseAtom {
  channel: ChannelRef;
  phase: RoutePhase | '*';
}

/** Reserved id-prefix sigils. Tool ids, action ids, channel names, target
 *  kinds, and arg values may not start with any of these — keeps the
 *  parser unambiguous and reserves single-char prefixes for future grammar
 *  extensions. */
export const RESERVED_ID_PREFIXES: ReadonlySet<string> = new Set([
  '!', '@', '#', '$', '%', '^', '&', '*',
]);

/** Reserved bareword channel/id names. These are keywords in the phase
 *  slot — a tool may not register with one of these as its id (collides
 *  with the bare-phase shorthand). */
export const RESERVED_ID_NAMES: ReadonlySet<string> = new Set([
  'initial', 'engaged',
]);

/** v3 modifier requirement on a single modifier key. Absent from a
 *  `ParsedModifiers` map means "must not be held" (the strict default). */
export type ModRequirement = 'required' | 'optional';

/** Parsed-form modifiers — structured map; absent keys are implicitly
 *  forbidden. Empty object = "no modifiers held". */
export type ParsedModifiers = Partial<Record<ModifierKey, ModRequirement>>;

/** Reserved sigil characters. The parser rejects any of these with a
 *  "reserved for future use" error so introducing them later is
 *  non-breaking. `*` is NOT in this set — it's the universal wildcard. */
export const RESERVED_SIGILS: ReadonlySet<string> = new Set(['!', '@', '#', '$', '%', '^', '&']);

/** Active (parseable) sigils today: `+` required, `?` optional. */
export const ACTIVE_SIGILS: ReadonlySet<string> = new Set(['+', '?']);

/** v3 parsed-route shape. */
export interface ParsedRoute {
  /** One or more phase atoms (channel + phase). Empty array is invalid.
   *  Bare-phase shorthand in the source string desugars to channel `'&'`,
   *  so `[engaged]` parses to `[{ channel: '&', phase: 'engaged' }]`. */
  phases: readonly PhaseAtom[];
  gesture: GestureName;
  /** Resolved arg. For arg-bearing gestures, the descriptor's default
   *  fills in when the slot is omitted (e.g. `wheel` → `arg: '*'`).
   *  Undefined for gestures whose descriptor has no `arg`. */
  arg: string | undefined;
  /** For hasTarget gestures: target string with `'*'` as the wildcard
   *  sentinel. Defaults to `'*'` when the slot is omitted. Undefined for
   *  hasTarget=false gestures. */
  target: string | undefined;
  /** Structured modifier requirements; empty map = "no modifiers held". */
  modifiers: ParsedModifiers;
  /** Whether a pressed button may or must be held. Absent, none may. Only on
   *  `hover`. */
  held?: ModRequirement;
}

/** Parse a route string into its slots, filling in the shorthand defaults the
 *  grammar defines (bare phases mean channel `&`; an omitted arg or target
 *  slot takes the gesture descriptor's default). Throws with the offending
 *  input on anything the grammar does not accept, including sigils reserved
 *  for later versions. */
export function parseRoute(input: string): ParsedRoute {
  // 1) Extract bracketed phaseSlot from the head.
  const trimmed = input.trim();
  if (!trimmed.startsWith('[')) {
    throw new Error(`invalid route (phase brackets required): ${input}`);
  }
  const closeIdx = trimmed.indexOf(']');
  if (closeIdx < 0) throw new Error(`invalid route (unclosed phase bracket): ${input}`);
  const phaseListRaw = trimmed.slice(1, closeIdx).trim();
  const phases = parsePhaseList(phaseListRaw, input);
  let rest = trimmed.slice(closeIdx + 1).trim();

  // 2) Pull off the gesture name (alphanumeric).
  const gestureMatch = /^([A-Za-z]+)/.exec(rest);
  if (!gestureMatch) throw new Error(`invalid route (no gesture name): ${input}`);
  const gestureName = gestureMatch[1]!;
  if (!isKnownGestureName(gestureName)) {
    throw new Error(`invalid route (unknown gesture "${gestureName}"): ${input}`);
  }
  rest = rest.slice(gestureMatch[0].length).trimStart();
  const desc = getGestureDescriptor(gestureName);

  // 3) Optional argSlot: `(...)`. Whitespace inside parens is significant.
  let arg: string | undefined;
  if (rest.startsWith('(')) {
    const closeArg = argClose(rest);
    if (closeArg < 0) throw new Error(`invalid route (unbalanced arg parens): ${input}`);
    const argRaw = rest.slice(1, closeArg);   // no trim — whitespace significant
    if (!desc.arg) throw new Error(`invalid route (${gestureName} has no arg): ${input}`);
    if (argRaw === '') throw new Error(`invalid route (empty arg; omit the parens): ${input}`);
    if (argRaw !== '*' && desc.arg.values !== 'free' && !desc.arg.values.includes(argRaw)) {
      throw new Error(`invalid route ("${argRaw}" not in ${desc.arg.values.join('|')}): ${input}`);
    }
    arg = argRaw;
    rest = rest.slice(closeArg + 1).trimStart();
  } else if (desc.arg) {
    arg = desc.arg.default ?? '*';
  }

  // 4) Optional targetSlot: `=> <target>`. Elided "=> *" defaults to '*' for hasTarget gestures.
  let target: string | undefined;
  if (rest.startsWith('=>')) {
    if (!desc.hasTarget) throw new Error(`invalid route (${gestureName} has no target): ${input}`);
    rest = rest.slice(2).trimStart();
    const tgtMatch = /^([^\s+?!@#$%^&]+)/.exec(rest);
    if (!tgtMatch) throw new Error(`invalid route (missing target after "=>"): ${input}`);
    target = tgtMatch[1]!;
    if (target !== '*' && RESERVED_ID_PREFIXES.has(target[0]!)) {
      throw new Error(`invalid route (target "${target}" starts with reserved sigil "${target[0]}"): ${input}`);
    }
    rest = rest.slice(tgtMatch[0].length).trimStart();
  } else if (desc.hasTarget) {
    target = '*';
  }

  // 5) modSlot — zero or more sigil-prefixed atoms.
  const modifiers: ParsedModifiers = {};
  let held: ModRequirement | undefined;
  while (rest.length > 0) {
    const ch = rest[0]!;
    if (RESERVED_SIGILS.has(ch)) {
      throw new Error(`invalid route ("${ch}" is reserved for future use): ${input}`);
    }
    if (!ACTIVE_SIGILS.has(ch)) {
      throw new Error(`invalid route (unexpected "${ch}" at "${rest}"): ${input}`);
    }
    const sigil = ch;
    rest = rest.slice(1);
    const nameMatch = /^([a-z]+)/.exec(rest);
    if (!nameMatch) throw new Error(`invalid route (sigil "${sigil}" without modifier name): ${input}`);
    const name = nameMatch[1]!;
    if (name === HELD) {
      if (gestureName !== 'hover') throw new Error(`invalid route (${gestureName} takes no "${HELD}"): ${input}`);
      if (held !== undefined) throw new Error(`invalid route (duplicate "${HELD}"): ${input}`);
      held = sigil === '+' ? 'required' : 'optional';
      rest = rest.slice(nameMatch[0].length).trimStart();
      continue;
    }
    if (!MOD_NAME_SET.has(name)) {
      throw new Error(`invalid route (unknown modifier "${name}"): ${input}`);
    }
    if (modifiers[name as ModifierKey] !== undefined) {
      throw new Error(`invalid route (duplicate modifier "${name}"): ${input}`);
    }
    modifiers[name as ModifierKey] = sigil === '+' ? 'required' : 'optional';
    rest = rest.slice(nameMatch[0].length).trimStart();
  }
  if (arg !== undefined && arg !== '*' && isKeyGesture(gestureName)) {
    try { keyArgRoute(arg, modifiers); } catch (e) { throw new Error(`invalid route (${(e as Error).message}): ${input}`); }
  }

  return { phases, gesture: gestureName, arg, target, modifiers, ...(held ? { held } : {}) };
}

/** The index of the `)` closing the arg slot that opens `rest`: the first one
 *  the route could go on from, its next word a target, a modifier, or the end,
 *  so a `)` inside the slot is the arg's own: `carry(A (B) C)` is the type
 *  `A (B) C`. An empty slot is never valid, so a `)` straight after the `(`
 *  closes it only when no later one could: `keyDown()?shift)` is the `)` key,
 *  optional Shift. */
function argClose(rest: string): number {
  let first = -1;
  for (let i = rest.indexOf(')'); i >= 0; i = rest.indexOf(')', i + 1)) {
    if (!/^\s*(?:[+?=]|$)/.test(rest.slice(i + 1))) continue;
    if (i > 1) return i;
    first = i;
  }
  return first;
}

/** The modSlot atom for a pressed button. */
const HELD = 'held';

function parsePhaseList(raw: string, input: string): readonly PhaseAtom[] {
  if (raw === '') throw new Error(`invalid route (empty phase list): ${input}`);
  const tokens = raw.split(',').map((p) => p.trim());
  if (tokens.includes('')) throw new Error(`invalid route (empty phase atom): ${input}`);
  return tokens.map((t) => parsePhaseAtom(t, input));
}

const VALID_PHASES: ReadonlySet<string> = new Set(['initial', 'engaged', '*']);

function parsePhaseAtom(raw: string, input: string): PhaseAtom {
  // Split on the last channel/phase separator: a phase holds no ':', and a tool id may (`stencil:box`).
  // `parts.length === 1` is the bare-phase shorthand (channel defaults to '&').
  const at = raw.lastIndexOf(':');
  // A tool id has no edge whitespace (`defineTool` refuses it), so space around the colon is the route's own.
  const parts = at === -1 ? [raw] : [raw.slice(0, at).trimEnd(), raw.slice(at + 1).trimStart()];
  if (parts.length === 1) {
    const phase = parts[0]!;
    if (!VALID_PHASES.has(phase)) {
      throw new Error(`invalid route (unknown phase "${phase}" in "${raw}"): ${input}`);
    }
    return { channel: '&', phase: phase as PhaseAtom['phase'] };
  }
  // parts.length === 2 — explicit channel:phase form.
  const channel = parts[0]!;
  const phase = parts[1]!;
  if (channel === '') {
    throw new Error(`invalid route (empty channel before ":" in "${raw}"; write "${phase}" for the binding's own tool): ${input}`);
  }
  if (!VALID_PHASES.has(phase)) {
    throw new Error(`invalid route (unknown phase "${phase}" in "${raw}"): ${input}`);
  }
  if (channel !== '&' && channel !== '*') {
    if (RESERVED_ID_NAMES.has(channel)) {
      throw new Error(`invalid route (channel "${channel}" is a reserved phase keyword): ${input}`);
    }
    if (RESERVED_ID_PREFIXES.has(channel[0]!)) {
      throw new Error(`invalid route (channel "${channel}" starts with reserved sigil "${channel[0]}"): ${input}`);
    }
  }
  return { channel, phase: phase as PhaseAtom['phase'] };
}

/** Render a single phase atom in canonical shorthand form. `&` channel
 *  is elided ("`engaged`", "`*`"); other channels use the explicit
 *  `channel:phase` form ("`rect:engaged`", "`*:*`"). */
export function formatPhaseAtom(a: PhaseAtom): string {
  if (a.channel === '&') return a.phase;
  return `${a.channel}:${a.phase}`;
}

const MOD_ORDER: readonly ModifierKey[] = ['mod', 'shift', 'alt', 'ctrl', 'meta'];

/** Render a parsed route back to a canonical route string: shorthand where
 *  the grammar has it, defaulted slots elided, modifiers in canonical order.
 *  `parseRoute(formatRoute(r))` yields `r` again. */
export function formatRoute(r: ParsedRoute): string {
  const desc = getGestureDescriptor(r.gesture);

  // Phase slot — comma-separated atoms in source order; canonical
  // shorthand per atom (`&:engaged` → `engaged`, etc.).
  const phaseStr = `[${r.phases.map(formatPhaseAtom).join(',')}]`;

  let out = `${phaseStr} ${r.gesture}`;

  // Arg slot — elide the value an omitted slot would parse back to. A
  // descriptor with no declared default takes '*', same as the target slot.
  if (desc.arg && r.arg !== undefined && r.arg !== (desc.arg.default ?? '*')) {
    out += `(${r.arg})`;
  }

  // Target slot — elide "*" (wildcard default for hasTarget gestures).
  if (desc.hasTarget && r.target !== undefined && r.target !== '*') {
    out += ` => ${r.target}`;
  }

  // Mod atoms in canonical order, space-separated.
  for (const name of MOD_ORDER) {
    const req = r.modifiers[name];
    if (req === 'required') out += ` +${name}`;
    else if (req === 'optional') out += ` ?${name}`;
  }
  if (r.held === 'required') out += ` +${HELD}`;
  else if (r.held === 'optional') out += ` ?${HELD}`;

  return out;
}
