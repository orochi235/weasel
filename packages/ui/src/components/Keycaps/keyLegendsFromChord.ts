import type { KeyLegend } from './Keycaps';
import {
  detectPlatform, keyLegendFromKey, keyLegendsFromMods, modifierOfKey, VALID_MOD_NAMES, type KeyLegendOptions, type ModifierKey,
} from '@weasel-js/gestures';

/** The modifier a part names, by its logical name (`Ctrl`, `Mod`) or its `KeyboardEvent.key` (`Control`), in any case. */
const modifierNamed = (part: string): ModifierKey | undefined =>
  modifierOfKey(part) ?? VALID_MOD_NAMES.find((name) => name === part.toLowerCase());

const trimFormatting = (part: string) => part.replace(/^[ \t\n]+|[ \t\n]+$/g, '');
const isSpaceKey = (part: string) => /^ +$/.test(part);

/** A chord's parts, each trimmed. A `+` opening a part is the plus key itself (`Mod++`), and a part of nothing but
 *  spaces is the space key, as `KeyboardEvent.key` names it (`' '`, `Ctrl+ `). */
function chordParts(chord: string): string[] {
  const parts: string[] = [];
  let part = '';
  let offset = 0;
  for (const c of chord) {
    offset += c.length;
    if (c === '+' && (trimFormatting(part) || (isSpaceKey(part) && trimFormatting(chord.slice(offset))))) {
      parts.push(part);
      part = '';
    } else part += c;
  }
  parts.push(part);
  return parts.map((p) => trimFormatting(p) || (isSpaceKey(p) ? ' ' : '')).filter(Boolean);
}

/**
 * A shortcut written for any platform, as prose names one (`Mod+Shift+Z`, `Ctrl+Z`, `Alt`, `Escape`), as
 * `KeySequence` keys in the reader's own legend: `Mod` is `⌘` on macOS and `Ctrl` elsewhere. `Mod`, `Shift`, `Alt`,
 * `Ctrl` (or `Control`), and `Meta` are the modifiers, drawn in that order; every other part is a key, named as
 * `KeyboardEvent.key` names it (`' '` for the space bar), drawn after them as written.
 */
export function keyLegendsFromChord(chord: string, opts: KeyLegendOptions = {}): readonly KeyLegend[] {
  if (!trimFormatting(chord) && chord !== ' ') return [];
  const platform = opts.platform ?? detectPlatform();
  const legendOpts = { ...opts, platform };
  const written = new Map<ModifierKey, string>();
  const keys: KeyLegend[] = [];
  for (const part of chordParts(chord)) {
    const mod = modifierNamed(part);
    if (!mod) keys.push(keyLegendFromKey(part, legendOpts));
    else if (!written.has(mod)) written.set(mod, part);
  }
  // `Mod` is the platform's Meta or Ctrl, so naming both holds one key.
  const modAlias: ModifierKey = platform === 'macos' ? 'meta' : 'ctrl';
  const mods = VALID_MOD_NAMES.filter((name) => written.has(name) && !(name === modAlias && written.has('mod')));
  // A modifier written as its key takes a label given for that key.
  const legendOf = (name: ModifierKey) => {
    const part = written.get(name)!;
    return modifierOfKey(part) ? keyLegendFromKey(part, legendOpts) : keyLegendsFromMods([{ name }], legendOpts)[0]!;
  };
  return [...mods.map(legendOf), ...keys];
}
