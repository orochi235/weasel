import type { KeyLegend } from './Keycaps';
import { MODIFIER_LABELS } from '@weasel-js/gestures';
import { graphemeEnds } from '@weasel-js/text';

/** The parts of a legend joined by `+`, as the platforms that spell their modifiers out write one. A `+` opening a
 *  part or ending the legend is the plus key (`Ctrl++`), as is one a combining mark makes another character. */
function spelledParts(legend: string): [string, ...string[]] {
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
  const key = legend.slice(start);
  const [first, ...rest] = parts;
  return first === undefined ? [key] : [first, ...rest, key];
}

/**
 * A shortcut already written out, as `formatShortcut` writes one (`⇧⌘Z`,
 * `Ctrl+Shift+Z`, `Space`), as `KeySequence` keys: each modifier a key of its
 * own, then the key. For a shortcut held as data, use `keyLegendsFromShortcut`.
 */
export function keyLegendsFromFormatted(legend: string): readonly KeyLegend[] {
  if (!legend) return [];
  const keys: KeyLegend[] = [];
  let rest = legend;
  while (true) {
    const join = rest.indexOf('+');
    if (join < 2 || join === rest.length - 1) break;
    const label = rest.slice(0, join);
    if (!MODIFIER_LABELS.has(label)) break;
    keys.push({ label });
    rest = rest.slice(join + 1);
  }

  const [first, ...tail] = spelledParts(rest);
  let start = 0;
  for (const end of graphemeEnds(first)) {
    const label = first.slice(start, end);
    if (end === first.length || !MODIFIER_LABELS.has(label)) break;
    keys.push({ label });
    start = end;
  }
  return [...keys, { label: first.slice(start) }, ...tail.map((label) => ({ label }))];
}
