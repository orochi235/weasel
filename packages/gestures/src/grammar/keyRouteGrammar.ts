/**
 * Mini-grammar for the `arg` slot of `keyDown`, `keyUp`, and `keyHeld` routes.
 *
 *   keyRoute    = key ('?' optionalMod)*               -- a leading '?' is the '?' key
 *   optionalMod = 'mod' | 'shift' | 'alt' | 'ctrl' | 'meta'
 *
 * `?shift` means "shift may or may not be held; either fires this route."
 * Required modifiers still belong in the route's mod slot (`+shift`) — this
 * grammar only widens which events match, never narrows.
 */
import type { KeySpec, ModSpec } from '../ui/spec';
import { VALID_MOD_NAMES, type ModifierKey } from './modifierNames';
import { isKeyGesture } from './gestures';
import type { ParsedModifiers, ParsedRoute } from './routeGrammar';

/** An optional modifier in a key route — the same set as the canonical
 *  {@link ModifierKey}. */
export type OptionalMod = ModifierKey;
const OPTIONAL_SET = new Set<string>(VALID_MOD_NAMES);

/** A key route split into the key itself and the modifiers whose state does
 *  not affect the match. */
export interface ParsedKeyRoute {
  key: string;
  optionalMods: readonly OptionalMod[];
}

/** Parse the `arg` slot of a `keyDown`, `keyUp`, or `keyHeld` route. Throws on an empty
 *  key, the `*` wildcard (the asterisk key is `Asterisk`), an unrecognized
 *  optional modifier, or a repeated one. */
export function parseKeyRoute(input: string): ParsedKeyRoute {
  // A leading '?' is the question-mark key; the modifiers follow it.
  const key = input.startsWith('?') ? '?' : input.split('?')[0]!;
  const rest = input.slice(key.length);
  if (!key) throw new Error(`invalid key route (empty key): ${input}`);
  if (key === '*') throw new Error(`invalid key route ("*" is any key, which needs no key route; the asterisk key is "Asterisk"): ${input}`);
  if (rest !== '' && !rest.startsWith('?')) throw new Error(`invalid key route (expected "?" after the key): ${input}`);
  const mods = rest === '' ? [] : rest.slice(1).split('?');
  const seen = new Set<string>();
  for (const m of mods) {
    if (!OPTIONAL_SET.has(m)) throw new Error(`unknown optional modifier "${m}" in ${input}`);
    if (seen.has(m)) throw new Error(`duplicate optional modifier "${m}" in ${input}`);
    seen.add(m);
  }
  return { key, optionalMods: mods as OptionalMod[] };
}

/** Parse a key gesture's arg as its key route, refusing one that names a
 *  modifier the route's mod slot also names: `keyDown(z?shift) +shift`. */
export function keyArgRoute(arg: string, modifiers: ParsedModifiers): ParsedKeyRoute {
  const r = parseKeyRoute(arg);
  const twice = r.optionalMods.find((m) => modifiers[m] !== undefined);
  if (twice) throw new Error(`the key route and the mod slot both name ${twice}: ${arg}`);
  return r;
}

/** Render a parsed key route back to its canonical source form. Round-trips
 *  with `parseKeyRoute`. */
export function formatKeyRoute(r: ParsedKeyRoute): string {
  return r.optionalMods.length === 0 ? r.key : `${r.key}?${r.optionalMods.join('?')}`;
}

/** Key names whose `KeyboardEvent.key` is spelled otherwise, by lowercase name. `*` is the route grammar's
 *  omitted-arg wildcard, so a literal asterisk key is named. */
const KEY_NAMES: Readonly<Record<string, string>> = { space: ' ', esc: 'Escape', asterisk: '*' };

/** The `KeyboardEvent.key` a key name in a route or a shortcut stands for:
 *  `Space` is `' '`, `Esc` is `Escape`, and `Asterisk` is `'*'`, in any case. Other names pass through. */
export function eventKeyName(name: string): string {
  const lower = name.toLowerCase();
  return Object.hasOwn(KEY_NAMES, lower) ? KEY_NAMES[lower]! : name;
}

/** The name a route writes for the key `KeyboardEvent.key` reports as `key`: `Space` for `' '` and `Asterisk` for
 *  `'*'`, which the grammar would read as blank or as the wildcard; any other key as it is. */
export function keyRouteName(key: string): string {
  if (key === ' ') return 'Space';
  if (key === '*') return 'Asterisk';
  return key;
}

/** Build a runtime KeySpec from a parsed key route. Each optional modifier
 *  becomes `mods.<name>: 'optional'`. The matcher's `matchModifiers`
 *  honors `'optional'` uniformly across `mod`, `shift`, `alt`, `ctrl`,
 *  and `meta`. */
export function keyRouteToSpec(r: ParsedKeyRoute): KeySpec {
  const mods: ModSpec = {};
  for (const m of r.optionalMods) mods[m] = 'optional';
  const spec: KeySpec = { kind: 'key', key: eventKeyName(r.key) };
  if (Object.keys(mods).length > 0) spec.mods = mods;
  return spec;
}

/** A route's arg, undefined for the `'*'` wildcard `parseRoute` fills in for an
 *  omitted slot, and its modifiers; for a key gesture, the arg's key route is
 *  split, its key kept as the arg by the one name a route writes for it
 *  (`Esc` is `Escape`, `' '` is `Space`), and its optional modifiers folded
 *  into the route's own. A key route that does not parse is read as the key itself. */
export function foldKeyRoute(parsed: ParsedRoute): { arg: string | undefined; modifiers: ParsedModifiers } {
  const arg = parsed.arg === '*' ? undefined : parsed.arg;
  if (arg === undefined || !isKeyGesture(parsed.gesture)) return { arg, modifiers: parsed.modifiers };
  let keyRoute: ParsedKeyRoute;
  try { keyRoute = parseKeyRoute(arg); } catch { return { arg, modifiers: parsed.modifiers }; }
  const modifiers: ParsedModifiers = { ...parsed.modifiers };
  for (const m of keyRoute.optionalMods) modifiers[m] ??= 'optional';
  return { arg: keyRouteName(eventKeyName(keyRoute.key)), modifiers };
}
