import { getOwn } from '@weasel-js/registry';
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
  const modAlias = platform === 'macos' ? 'meta' : 'ctrl';
  const written = new Map<ModifierKey, { name: ModifierKey; label?: string }>();
  const keys: KeyLegend[] = [];
  for (const part of chordParts(chord)) {
    const eventMod = modifierOfKey(part);
    const mod = modifierNamed(part);
    if (!mod) {
      keys.push(keyLegendFromKey(part, legendOpts));
      continue;
    }
    const physical = mod === 'mod' ? modAlias : mod;
    const previous = written.get(physical);
    const name = mod === 'mod' ? mod : previous?.name ?? mod;
    const eventName = eventMod === 'ctrl' ? 'Control' : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    const label = previous?.label ?? (eventMod ? getOwn(opts.labels, part) ?? getOwn(opts.labels, eventName) : undefined)
      ?? getOwn(opts.labels, mod);
    written.set(physical, { name, label });
  }
  const mods = [...written.values()].sort((a, b) => VALID_MOD_NAMES.indexOf(a.name) - VALID_MOD_NAMES.indexOf(b.name));
  const legends = mods.map(({ name, label }) =>
    keyLegendsFromMods([{ name }], { ...legendOpts, labels: label === undefined ? undefined : { [name]: label } })[0]!,
  );
  return [...legends, ...keys];
}
