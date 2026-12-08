import type { KeyLegend } from './Keycaps';
import { detectPlatform, keyLegendFromKey, keyLegendsFromMods, VALID_MOD_NAMES, type KeyLegendOptions, type ModifierKey } from '@weasel-js/gestures';

const isModifier = (part: string): part is ModifierKey => (VALID_MOD_NAMES as readonly string[]).includes(part);

/** A chord's parts, each trimmed. A `+` opening a part is the plus key itself (`Mod++`), and a part of nothing but
 *  spaces is the space key, as `KeyboardEvent.key` names it (`' '`, `Ctrl+ `). */
function chordParts(chord: string): string[] {
  const parts: string[] = [];
  let part = '';
  for (const c of chord) {
    if (c === '+' && part.trim()) {
      parts.push(part);
      part = '';
    } else part += c;
  }
  parts.push(part);
  return parts.map((p) => p.trim() || (p.includes(' ') ? ' ' : '')).filter(Boolean);
}

/**
 * A shortcut written for any platform, as prose names one (`Mod+Shift+Z`, `Ctrl+Z`, `Alt`, `Escape`), as
 * `KeySequence` keys in the reader's own legend: `Mod` is `⌘` on macOS and `Ctrl` elsewhere. `Mod`, `Shift`, `Alt`,
 * `Ctrl`, and `Meta` are the modifiers, drawn in that order; every other part is a key, named as
 * `KeyboardEvent.key` names it (`' '` for the space bar), drawn after them as written.
 */
export function keyLegendsFromChord(chord: string, opts: KeyLegendOptions = {}): readonly KeyLegend[] {
  if (!chord.trim() && chord !== ' ') return [];
  const parts = chordParts(chord);
  const named = new Set(parts.map((part) => part.toLowerCase()));
  const platform = opts.platform ?? detectPlatform();
  // `Mod` is the platform's Meta or Ctrl, so naming both holds one key.
  const modAlias: ModifierKey = platform === 'macos' ? 'meta' : 'ctrl';
  const mods = VALID_MOD_NAMES.filter((name) => named.has(name) && !(name === modAlias && named.has('mod'))).map((name) => ({ name }));
  const keys = parts.filter((part) => !isModifier(part.toLowerCase())).map((key) => keyLegendFromKey(key, { ...opts, platform }));
  return [...keyLegendsFromMods(mods, { ...opts, platform }), ...keys];
}
