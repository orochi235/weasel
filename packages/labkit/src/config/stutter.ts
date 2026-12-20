import type { PrefGroup } from '@weasel-js/prefs';
import { isDev } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import type { ResolvedConfig } from './types';

/**
 * Whether a row's label only repeats the heading above it: the same word, or
 * one word grown from the other by an ending, as "Pump" under "Pumping". A
 * word that only starts with the other, as "Article" under "Art", is a word of
 * its own. Such a row is a heading with a control, written as a heading over a row.
 */
export function stutters(heading: string, label: string): boolean {
  const h = heading.trim().toLowerCase();
  const l = label.trim().toLowerCase();
  if (h === '' || l === '') return false;
  if (h === l) return true;
  if (/\s/.test(h) || /\s/.test(l)) return false;
  const [short, long] = h.length < l.length ? [h, l] : [l, h];
  return short.length >= 3 && grownFrom(short, long);
}

/** The endings that grow a word into another form of itself. */
const ENDINGS = new Set(['s', 'es', 'ed', 'er', 'ers', 'ing', 'ings']);

/** Whether `long` is `short` with an ending: its last consonant doubled ("snapping") or its last `e` dropped
 *  ("scaling") on the way. */
function grownFrom(short: string, long: string): boolean {
  const stems = short.endsWith('e') ? [short, short.slice(0, -1)] : [short];
  return stems.some((stem) => {
    if (!long.startsWith(stem)) return false;
    const rest = long.slice(stem.length);
    return ENDINGS.has(rest) || (rest[0] === stem.at(-1) && ENDINGS.has(rest.slice(1)));
  });
}

// Keyed by the tree, which a schema shares with each copy of it asked for a trial.
const warned = createPart((_group: PrefGroup) => new Set<string>());

/** Warn of an authoring fault in `resolved` once per `key`, whichever surface meets it first. */
export function warnOnce(resolved: ResolvedConfig, key: string, message: string): void {
  if (!isDev()) return;
  const seen = warned(resolved.group);
  if (seen.has(key)) return;
  seen.add(key);
  console.warn(`[labkit] ${message}`);
}

/** Warn of the row at `path`, named `label`, repeating `heading`. `lifted` says the surface draws it in the
 *  heading instead, which only one with room for a control there does. */
export function warnOfStutter(
  resolved: ResolvedConfig,
  heading: string,
  path: string,
  label: string,
  lifted: boolean,
): void {
  warnOnce(
    resolved,
    `${heading}|${path}`,
    lifted
      ? `"${label}" (${path}) repeats its heading "${heading}". It is drawn in the heading instead; mark it .heading() to say so, or give it a label of its own.`
      : `"${label}" (${path}) repeats its heading "${heading}". Give it a label of its own.`,
  );
}
