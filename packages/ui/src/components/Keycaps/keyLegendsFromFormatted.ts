import type { KeyLegend } from './Keycaps';
import { MODIFIER_LABELS } from '@weasel-js/gestures';
import { graphemeEnds } from '@weasel-js/text';

/** The parts of a legend joined by `+`, as the platforms that spell their modifiers out write one. A `+` opening a
 *  part or ending the legend is the plus key (`Ctrl++`), as is one a combining mark makes another character. */
function spelledParts(legend: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let at = 0;
  for (const end of graphemeEnds(legend)) {
    if (at > start && end < legend.length && legend.slice(at, end) === '+') {
      parts.push(legend.slice(start, at));
      start = end;
    }
    at = end;
  }
  return [...parts, legend.slice(start)];
}

/**
 * A shortcut already written out, as `formatShortcut` writes one (`⇧⌘Z`,
 * `Ctrl+Shift+Z`, `Space`), as `KeySequence` keys: each modifier a key of its
 * own, then the key. For a shortcut held as data, use `keyLegendsFromShortcut`.
 */
export function keyLegendsFromFormatted(legend: string): readonly KeyLegend[] {
  const spelled = spelledParts(legend);
  if (spelled.length > 1) return spelled.map((label) => ({ label }));
  const keys: KeyLegend[] = [];
  const glyphs = [...legend];
  let at = 0;
  while (at < glyphs.length - 1 && MODIFIER_LABELS.has(glyphs[at]!)) keys.push({ label: glyphs[at++]! });
  const key = glyphs.slice(at).join('');
  return key === '' ? keys : [...keys, { label: key }];
}
