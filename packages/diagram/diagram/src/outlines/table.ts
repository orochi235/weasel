/**
 * The outline table: every name an `Outline` string can resolve to. The
 * built-ins are seeded here; `registerOutline` adds to them or shadows one.
 */
import { BPMN_OUTLINES } from './bpmn';
import { FIGURE_OUTLINES } from './figures';
import { FLOWCHART_OUTLINES } from './flowchart';
import { NETWORK_OUTLINES } from './network';
import { MODELING_OUTLINES } from './modeling';
import { STATE_OUTLINES } from './states';
import { PARTICIPANT_OUTLINES } from './participants';
import { STORAGE_OUTLINES } from './storage';
import { createPart, createReflectable, isDev, type Reflection } from '@weasel-js/registry';
import { firstSight } from '../firstSight';
import type { OutlineDef } from './types';
import { transposeOutline } from './transpose';

export { outlineFromD } from './fromD';

const BUILTINS = {
  ...FLOWCHART_OUTLINES, ...FIGURE_OUTLINES, ...STORAGE_OUTLINES, ...NETWORK_OUTLINES, ...BPMN_OUTLINES, ...MODELING_OUTLINES,
  ...STATE_OUTLINES, ...PARTICIPANT_OUTLINES,
};

/** A name the kit itself registers. */
export type BuiltinOutline = keyof typeof BUILTINS;

const table = createReflectable<OutlineDef>({ name: 'outlines' });
for (const [name, def] of Object.entries(BUILTINS)) table.push(name, def as OutlineDef, { source: 'kit', fallback: true });
const unwarned = firstSight();

/** Every outline name and the definition it resolves to: the built-ins (source `'kit'`) and what
 *  {@link registerOutline} added, a later registration shadowing an earlier one. */
export const outlineRegistry: Reflection<OutlineDef> = table.reflection;

/** Call `fn` whenever a registration or its disposer changes what a name resolves to. Returns the unsubscriber,
 *  which ends this subscription alone when the same `fn` is subscribed more than once. */
export function onOutlinesChange(fn: () => void): () => void {
  return table.subscribe(fn);
}

/** What a generated turned name starts with; {@link registerOutline} keeps it out of the table. */
const TURNED = '~turned:';

/** Register `def` under `name`, shadowing any definition already there.
 *  Returns the disposer. Throws on a name starting with `~turned:`, which is
 *  reserved for the turned form of another outline. */
export function registerOutline(name: string, def: OutlineDef): () => void {
  if (name.startsWith(TURNED)) {
    throw new Error(`registerOutline: '${name}' starts with '${TURNED}', which is reserved for turned outlines`);
  }
  return table.push(name, def);
}

const turnedOf = createPart((def: OutlineDef) => transposeOutline(def));
/** Built-in definitions that are their own mirror image across the diagonal, so turning one changes nothing.
 *  Decided by the definition a name resolves to, never by the name: a registration may shadow any of them. */
const SELF_MIRRORED: ReadonlySet<OutlineDef> = new Set([FLOWCHART_OUTLINES.rect, FLOWCHART_OUTLINES.diamond, FLOWCHART_OUTLINES.ellipse]);

/** The name of `name`'s outline mirrored across its diagonal, as a branch symbol turned to run down a
 *  column wears it. It resolves through `name` each time, so a registration shadowing `name` turns too. */
export const turnedOutline = (name: string): string => TURNED + name;

/** The definition `name` resolves to. An unregistered name resolves to
 *  whatever `rect` does, a registration shadowing it included, with a development warning once per name; a turned
 *  name whose base is unregistered resolves to that same `rect`, unturned. */
export function resolveOutline(name: string): OutlineDef {
  let base = name;
  let turns = 0;
  for (; base.startsWith(TURNED); turns++) base = base.slice(TURNED.length);
  let def = table.get(base);
  if (def) {
    if (SELF_MIRRORED.has(def)) return def;
    for (; turns > 0; turns--) def = turnedOf(def);
    return def;
  }
  if (isDev() && unwarned(base)) {
    console.warn(`@weasel-js/diagram: no outline named '${base}' is registered; painting it as 'rect'`);
  }
  return table.get('rect') ?? FLOWCHART_OUTLINES.rect;
}
