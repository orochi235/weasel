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
 *                                                      -- the slot closes at the first unescaped ')' that a target, a sigil or the end follows
 *   targetSlot  = '=>' WS targetValue                  -- omitted slot defaults to '*' for hasTarget
 *   escape      = '\\' char                            -- the char is the value's own, not a delimiter
 *   modSlot     = modAtom (WS modAtom)*
 *   modAtom     = sigil (modName | 'held')
 *   sigil       = '+' | '?'                            -- ! @ # $ % ^ & * reserved as id-prefix
 *   modName     = 'mod' | 'shift' | 'alt' | 'ctrl' | 'meta'
 *
 * A backslash escapes a delimiter inside a value (`routeEscape.ts`): `\)` and
 * `\\` in an arg, also `\|` and `\"` in a drop, carry, or paste arg, whose
 * balanced double-quoted runs are opaque to `)` and `|`; whitespace, a sigil,
 * or `\\` in a target. Before any other character a backslash is itself, so
 * `keyDown(\)` is still the backslash key. `formatRoute` writes the escape only
 * where the raw text would not read back.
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
import { acceptsArgValue, argValuesText, getGestureDescriptor, isKeyGesture, isKnownGestureName, isMimeGesture, type GestureName } from './gestures';
import { keyArgRoute } from './keyRouteGrammar';
import { decodeArg, encodeMimeList, escapeArg, escapeMimeArg, escapeTarget, readArgSlot, readTarget, splitMimeList } from './routeEscape';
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

/** Why `id` cannot be a registered id, a tool's or an action's, or undefined when it can: it is empty, starts with a
 *  reserved sigil ({@link RESERVED_ID_PREFIXES}), or is a phase keyword ({@link RESERVED_ID_NAMES}). The text reads after
 *  the id: `"&self" starts with reserved sigil "&" …`. */
export function reservedIdProblem(id: string): string | undefined {
  if (id.length === 0) return 'may not be empty';
  if (RESERVED_ID_PREFIXES.has(id[0]!)) {
    return `starts with reserved sigil "${id[0]}" (reserved set: ${[...RESERVED_ID_PREFIXES].join(' ')})`;
  }
  if (RESERVED_ID_NAMES.has(id)) {
    return `collides with a reserved phase keyword (reserved: ${[...RESERVED_ID_NAMES].join(', ')})`;
  }
  return undefined;
}

/** Why `id` cannot name a channel in a route's phase slot, or undefined when it can. A channel is a tool's id, so this
 *  is the one rule for both: {@link reservedIdProblem}, and no phase-list delimiter (`,`, `[`, `]`) or edge whitespace,
 *  which an atom naming it could not be read back from. A `:` is fine, since an atom splits on its last one. */
export function channelIdProblem(id: string): string | undefined {
  const reserved = reservedIdProblem(id);
  if (reserved !== undefined) return reserved;
  const delimiter = /[,[\]]/.exec(id)?.[0];
  if (delimiter !== undefined) return `holds "${delimiter}", which a route's phase slot cannot`;
  if (id.trim() !== id) return "has leading or trailing whitespace, which a route's phase slot cannot";
  return undefined;
}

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
   *  Escapes are resolved, except in a drop, carry, or paste arg: that is
   *  one string holding its `|` list, written as `encodeMimeList` writes it,
   *  so `decodeMimeList` splits it.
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
  // 1) Extract bracketed phaseSlot from the head. Only leading whitespace goes here: a target may end in an escaped
  // space, which only the escape-aware readers below can tell from the route's own trailing whitespace.
  const trimmed = input.trimStart();
  if (!trimmed.startsWith('[')) {
    throw new Error(`invalid route (phase brackets required): ${input}`);
  }
  const closeIdx = trimmed.indexOf(']');
  if (closeIdx < 0) throw new Error(`invalid route (unclosed phase bracket): ${input}`);
  const phaseListRaw = trimmed.slice(1, closeIdx).trim();
  const phases = parsePhaseList(phaseListRaw, input);
  let rest = trimmed.slice(closeIdx + 1).trimStart();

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
    const mime = isMimeGesture(gestureName);
    const slot = readArgSlot(rest, mime);
    if (!slot) throw new Error(`invalid route (unbalanced arg parens): ${input}`);
    if (!desc.arg) throw new Error(`invalid route (${gestureName} has no arg): ${input}`);
    if (slot.text === '') throw new Error(`invalid route (empty arg; omit the parens): ${input}`);
    const argRaw = argValue(slot.text, slot.literal, mime);   // no trim — whitespace significant
    if (argRaw !== '*' && !acceptsArgValue(desc.arg, argRaw)) {
      throw new Error(`invalid route ("${argRaw}" is not ${argValuesText(desc.arg)}): ${input}`);
    }
    arg = argRaw;
    rest = rest.slice(slot.end + 1).trimStart();
  } else if (desc.arg) {
    arg = desc.arg.default ?? '*';
  }

  // 4) Optional targetSlot: `=> <target>`. Elided "=> *" defaults to '*' for hasTarget gestures.
  let target: string | undefined;
  if (rest.startsWith('=>')) {
    if (!desc.hasTarget) throw new Error(`invalid route (${gestureName} has no target): ${input}`);
    rest = rest.slice(2).trimStart();
    const tgt = readTarget(rest);
    if (tgt.end === 0) throw new Error(`invalid route (missing target after "=>"): ${input}`);
    target = tgt.value;
    // An escaped sigil (`\!`) is the target's own character, not the reserved prefix.
    if (target !== '*' && RESERVED_ID_PREFIXES.has(rest[0]!)) {
      throw new Error(`invalid route (target "${target}" starts with reserved sigil "${target[0]}"): ${input}`);
    }
    rest = rest.slice(tgt.end).trimStart();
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

/** An arg slot's value from its source text. A drop, carry, or paste arg is held as its MIME list rewritten in the
 *  canonical escaped form ({@link encodeMimeList}), so two spellings of one list parse alike. */
function argValue(text: string, literal: boolean, mime: boolean): string {
  if (mime) return encodeMimeList(splitMimeList(text, !literal));
  return literal ? text : decodeArg(text);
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
  // A route names exactly the channels a tool can register (`defineTool` asks the same question).
  const problem = channel === '&' || channel === '*' ? undefined : channelIdProblem(channel);
  if (problem !== undefined) throw new Error(`invalid route (channel "${channel}" ${problem}): ${input}`);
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

  // Target slot — elide "*" (wildcard default for hasTarget gestures).
  let tail = '';
  if (desc.hasTarget && r.target !== undefined && r.target !== '*') {
    tail += ` => ${targetSource(r.target, modsSource(r))}`;
  }
  tail += modsSource(r);

  // Arg slot — elide the value an omitted slot would parse back to. A
  // descriptor with no declared default takes '*', same as the target slot.
  let argStr = '';
  if (desc.arg && r.arg !== undefined && r.arg !== (desc.arg.default ?? '*')) {
    argStr = `(${argSource(r.arg, isMimeGesture(r.gesture), tail)})`;
  }

  return `${phaseStr} ${r.gesture}${argStr}${tail}`;
}

/** The modSlot a route writes: modifiers in canonical order, then `held`. */
function modsSource(r: ParsedRoute): string {
  let out = '';
  for (const name of MOD_ORDER) {
    const req = r.modifiers[name];
    if (req === 'required') out += ` +${name}`;
    else if (req === 'optional') out += ` ?${name}`;
  }
  if (r.held === 'required') out += ` +${HELD}`;
  else if (r.held === 'optional') out += ` ?${HELD}`;
  return out;
}

/** A target as a route writes it before `after`: raw where that reads back, escaped where it would not. A target
 *  ending the route reads back with whitespace after it too, since that whitespace is the route's own: a final
 *  backslash, which a following space would make an escape, is escaped. */
function targetSource(target: string, after: string): string {
  const back = readTarget(target + (after === '' ? ' ' : after));
  return back.end === target.length && back.value === target ? target : escapeTarget(target);
}

/** An arg as a route writes it before `after`: raw where that reads back, escaped where it would not. */
function argSource(arg: string, mime: boolean, after: string): string {
  const slot = readArgSlot(`(${arg})${after}`, mime);
  if (slot && slot.end === arg.length + 1 && argValue(slot.text, slot.literal, mime) === arg) return arg;
  return mime ? escapeMimeArg(arg) : escapeArg(arg);
}
