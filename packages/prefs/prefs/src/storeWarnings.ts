// What a store warns of as it opens, and once it is closed.

import { LOCKS_RECORD, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { checkPrefConditions } from './conditionCheck';
import { lackingLeaves } from './lackingLeaves';
import { checkPrefScopes } from './splitCheck';

/** Warns of what is wrong with `schema`, whose leaves holding a value are `leaves`. */
export function warnOfSchema(schema: PrefGroup, leaves: ReadonlyMap<string, PrefLeaf>): void {
  for (const { field, at, problem } of checkPrefConditions(schema)) {
    console.warn(`[prefs] ${field} of ${at === '' ? 'the schema' : `"${at}"`}: ${problem}`);
  }
  for (const [path, leaf] of leaves) {
    if ((leaf.kind === 'list' || leaf.kind === 'map') && !(leaf as { item?: unknown }).item) console.warn(`[prefs] "${path}" is a ${leaf.kind} with no \`item\`; its entries are stored as given`);
  }
  for (const { at, kind, lacks } of lackingLeaves(schema)) console.warn(`[prefs] "${at}" is a leaf of kind "${kind}" with no \`${lacks}\`; its value is kept as stored and it is not drawn`);
  for (const { code, at, problem } of checkPrefScopes(schema)) {
    const of = code === 'parent' || code === 'group' || code === 'reserved' ? 'options' : 'scopes';
    console.warn(`[prefs] ${at === '' ? 'the schema' : `${of} of "${at}"`}: ${problem}`);
  }
}

/** Warns of a write to a store `isClosed` says is closed, the first time only. */
export function closedWarning(isClosed: () => boolean): (path: string | undefined) => void {
  let warned = false;
  return (path) => {
    if (!isClosed() || warned) return;
    warned = true;
    console.warn(`[prefs] write to a closed store${path === undefined ? '' : ` at "${path}"`}; it will not persist`);
  };
}

/** Warn once per layer about lock records that it cannot enforce. */
export function ignoredLocksWarning(): (layer: { name: string; canLock: boolean }, records: { has(path: string): boolean }) => void {
  const warned = new Set<string>();
  return ({ name, canLock }, records) => {
    if (canLock || warned.has(name) || !records.has(LOCKS_RECORD)) return;
    warned.add(name);
    console.warn(`[prefs] the layer "${name}" holds locks and was not opened with \`canLock\`; ignoring them`);
  };
}
