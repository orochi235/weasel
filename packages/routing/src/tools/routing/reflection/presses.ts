import { chordCodesFor, codesTyping, eventKeyName, foldKey, keysTypedBy, matchSpec, type GestureSpec, type InputEvent, type KeyHeldSpec, type KeySpec } from '@weasel-js/gestures';
import { createPart } from '@weasel-js/registry';
import { argKeysOf, modifierStates, rowModifiers, rowSpec, type ConflictRow, type Platform } from './conflictKeys';

/** One input a binding takes on a platform, whatever its rank. Two bindings meet on a press where their `id`s are
 *  equal. */
export interface Press {
  id: string;
  /** What it presses: a key a keystroke reports, or another gesture's arg (an `argKeysOf` key). */
  arg: string;
  /** The modifier keys held. */
  mods: readonly string[];
}

/** A press named with its platform, so a set of them can hold both platforms' presses. */
export const pressOn = (platform: Platform, press: Press): string => `${platform}\u0002${press.id}`;

/** A character no binding names, standing for what a press of a physical key types on a layout weasel has no data
 *  for: it matches a spec naming the key's `code`, and, as a chord typing no Latin character, one naming the letter or
 *  digit the key bears (`chordKey`). */
export const UNNAMED_KEY = '\uE000';

const MODIFIERS = ['alt', 'ctrl', 'meta', 'shift'] as const;
const MOD_STATES: readonly (readonly string[])[] = Array.from({ length: 16 }, (_, bits) => MODIFIERS.filter((_, i) => (bits & (1 << i)) !== 0));

/** Every press `entry` takes on `platform`. A key binding's are the keystrokes `matchSpec` matches it on, each named by
 *  the key it reports, its `code`, and the modifiers held; another gesture's are its args in each modifier state its
 *  spec accepts. Each reads the spec and modifiers it has on `platform` (`rowSpec`, `rowModifiers`), which a moved
 *  modifier role widens. */
export function pressesOf(entry: ConflictRow, platform: Platform): readonly Press[] {
  const spec = rowSpec(entry, platform);
  if (spec.kind === 'key' || spec.kind === 'keyHeld') return keystrokesOf(spec, platform);
  const states = modifierStates(rowModifiers(entry, platform), platform);
  return argKeysOf(entry).flatMap((arg) => states.map((mods) => ({ id: `${arg}\u0001\u0001${mods.join('+')}`, arg, mods })));
}

/** Each key spec's presses, filled per platform as each is first asked for. */
const knownPressesOf = createPart((_spec: KeySpec | KeyHeldSpec): { mac?: readonly Press[]; other?: readonly Press[] } => ({}));

function keystrokesOf(spec: KeySpec | KeyHeldSpec, platform: Platform): readonly Press[] {
  const known = knownPressesOf(spec);
  return platform === 'mac' ? (known.mac ??= matchedKeystrokes(spec, platform)) : (known.other ??= matchedKeystrokes(spec, platform));
}

/** The keystrokes, of every one a key spec could meet another on, that `matchSpec` matches it on. Phases are left to
 *  `phasesTie`, which compares them pair by pair. */
function matchedKeystrokes(spec: KeySpec | KeyHeldSpec, platform: Platform): Press[] {
  const { phase: _phase, ...bare } = spec;
  const out: Press[] = [];
  const seen = new Set<string>();
  for (const { key, code, shift } of candidatesOf(spec)) {
    for (const mods of MOD_STATES) {
      if (shift !== undefined && mods.includes('shift') !== shift) continue;
      const flags = { altKey: mods.includes('alt'), ctrlKey: mods.includes('ctrl'), metaKey: mods.includes('meta'), shiftKey: mods.includes('shift') };
      const event = { kind: spec.kind, key, ...(code ? { code } : {}), ...(spec.kind === 'keyHeld' ? { phase: 'down' } : {}), ...flags } as InputEvent;
      if (!matchSpec(event, bare as GestureSpec, platform === 'mac')) continue;
      const id = `${foldKey(key)}\u0001${code}\u0001${mods.join('+')}`;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ id, arg: key, mods });
    }
  }
  return out;
}

interface Keystroke {
  key: string;
  /** Its physical key; empty for one no spec names. */
  code: string;
  /** The Shift state the layout types `key` on `code` in, if it takes one. */
  shift?: boolean;
}

/** Every keystroke a key spec could share with another: each key it names, pressed on a key no spec names and on each
 *  key a known layout types it on (`codesTyping`); and each physical key it names, or bears a key it names (the chord
 *  form, `chordCodesFor`), typing each key a known layout puts there (`keysTypedBy`) or one weasel has no data for. */
function candidatesOf(spec: KeySpec | KeyHeldSpec): Keystroke[] {
  const keys = [spec.key].flat().filter((k) => k.length > 0);
  const out: Keystroke[] = [];
  for (const name of keys) {
    const key = eventKeyName(name);
    out.push({ key, code: '' });
    for (const { code, shift } of codesTyping(key)) out.push({ key, code, ...(shift === undefined ? {} : { shift }) });
  }
  for (const code of new Set([...[spec.code ?? []].flat(), ...keys.flatMap(chordCodesFor)])) {
    out.push({ key: UNNAMED_KEY, code });
    for (const { key, shift } of keysTypedBy(code)) out.push({ key, code, ...(shift === undefined ? {} : { shift }) });
  }
  return out;
}
