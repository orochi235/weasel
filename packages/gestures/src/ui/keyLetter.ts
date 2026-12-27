import { isOneChar } from '@weasel-js/registry';
import { isApplePlatform } from './platform';

/** The letter or digit the physical key `code` bears (`KeyZ` is `'Z'`, `Digit1` is `'1'`), or undefined for any
 *  other key. */
export function codeLetter(code: string): string | undefined {
  const m = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(code);
  return m ? m[1] ?? m[2] : undefined;
}

/**
 * The one spelling every letter case of `key` shares, so two keys are the same key where these are equal: a character by
 * Unicode simple case folding (Greek `Σ`, `σ`, and `ς` are one key, `ß` and `ẞ` another, and Turkish `ı` is not `i`),
 * a named key (`Enter`) lowercased.
 */
export function foldKey(key: string): string {
  const lower = key.toLowerCase();
  if (!isOneChar(key) || /^[\x20-\x7e]$/.test(key)) return lower;
  // Through the uppercase and back reaches the folding, and more (`ı` to `i`), so the regex engine's folding confirms it.
  const round = lower.toUpperCase().toLowerCase();
  if (round === lower || !isOneChar(round)) return lower;
  return new RegExp(`^\\u{${key.codePointAt(0)!.toString(16)}}$`, 'iu').test(round) ? round : lower;
}

/** A keystroke as a shortcut reads it. */
export interface ChordSource {
  key: string;
  code?: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}

/** The modifiers any one of which makes a keystroke a chord, as {@link chordKey} reads it. */
export const CHORD_MODIFIERS = ['alt', 'ctrl', 'meta'] as const;

/**
 * The key a shortcut reads `e` as: what it typed, or, for a chord (Alt, Ctrl or Cmd held) that typed no Latin letter
 * or digit, what the layer of the keyboard it was typed on makes of it:
 *
 * - With Option on an Apple platform, the letter or digit the key bears, with Shift or without: Option composed the
 *   character, so Option+Z (Ω) reads as `Z` and a German layout's Option+L (`@`) as `L`.
 * - Otherwise, a letter key typing a non-ASCII character or a dead key reads as its letter, so Ctrl+я on a Russian
 *   layout is `Z`, and one typing punctuation as what it typed, as Dvorak's Ctrl+' does. A digit-row key reads as its
 *   digit unshifted, so AZERTY's Ctrl+& is `1`, and as what it typed shifted, so Ctrl+Shift+3 is `#`, or `£` on a UK
 *   layout.
 *
 * A key pressed alone, AltGr's character with its Ctrl and Alt taken off, and AZERTY's A on the Q key are what they
 * typed.
 */
export function chordKey(e: ChordSource, apple: boolean = isApplePlatform()): string {
  if (!CHORD_MODIFIERS.some((m) => e[`${m}Key`])) return e.key;
  const dead = e.key === 'Dead';
  // A named key (`Enter`) is no character, and a Latin letter or digit is the key itself.
  if ((!dead && !isOneChar(e.key)) || /^[a-z0-9]$/i.test(e.key)) return e.key;
  const borne = codeLetter(e.code ?? '');
  if (borne === undefined || (apple && e.altKey)) return borne ?? e.key;
  if (/[0-9]/.test(borne)) return e.shiftKey ? e.key : borne;
  return !dead && /[\x20-\x7e]/.test(e.key) ? e.key : borne;
}
