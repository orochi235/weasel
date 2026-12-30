import { keyLegendFromKey, keyLegendsFromMods, type LegendStyle, type ModifierKey, type Platform } from '@weasel-js/gestures';
import { getOwn } from '@weasel-js/registry';
import type { KeyLegend } from './Keycaps';

const MOD_BY_GLYPH: Readonly<Record<string, ModifierKey | undefined>> = {
  '⌘': 'mod', '⇧': 'shift', '⌥': 'alt', '⌃': 'ctrl',
};
const NAMED_BY_GLYPH: Readonly<Record<string, string | undefined>> = {
  '⎋': 'Escape', '↵': 'Enter', '⇥': 'Tab', '␣': 'Space', '⌫': 'Backspace', '⌦': 'Delete',
};

function tableLegend(label: string, platform: Platform, legend: LegendStyle, modifier?: boolean): KeyLegend | undefined {
  const mod = modifier === false ? undefined : getOwn(MOD_BY_GLYPH, label);
  if (mod) return keyLegendsFromMods([{ name: mod }], { platform, legend })[0]!;
  const named = getOwn(NAMED_BY_GLYPH, label);
  if (named) return keyLegendFromKey(named, { platform, legend });
  return undefined;
}

/** The keycap stories' legends: a macOS modifier or named-key glyph spelled and named for `platform` and `legend`,
 *  through `keyLegendsFromMods` and `keyLegendFromKey`; any other label as it is. */
export function relabel(label: string, platform: Platform, legend: LegendStyle): KeyLegend {
  return tableLegend(label, platform, legend) ?? { label };
}

/** {@link relabel} over every key of a sequence. */
export function relabelKeys(keys: readonly KeyLegend[] | undefined, platform: Platform, legend: LegendStyle): KeyLegend[] | undefined {
  return keys?.map((key) => {
    const next = tableLegend(key.label, platform, legend, key.modifier);
    if (!next) return key;
    return key.optional === undefined ? next : { ...next, optional: key.optional };
  });
}
