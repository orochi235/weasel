import {
  batchToolOptions, createToolOptionValues, prefsToolOptionValues, type ToolOptionPrefsStore, type ToolOptionValues,
} from '@weasel-js/routing';
import { createEmitter, getOwn } from '@weasel-js/registry';
import { DRAW_TOOL_OPTION_KEYS, drawPrefs } from './prefs';

/** Tool option values by owner, each sparse as the store keeps it. */
export type ToolOptionsByOwner = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

/** Draw's values over a prefs store, and the layer a replay holds over them. */
interface HeldValues {
  values: ToolOptionValues;
  hold(over: ToolOptionsByOwner): () => void;
}

const held = new WeakMap<object, HeldValues>();

/** `base`, read and written through a layer while one is held: an owner the layer names reads and writes the layer,
 *  and every other owner `base`. */
function layered(base: ToolOptionValues): HeldValues {
  let layer: { owners: ReadonlySet<string>; values: ToolOptionValues; off: () => void } | null = null;
  const told = createEmitter();
  base.subscribe(() => told.emit());
  const at = (owner: string) => (layer?.owners.has(owner) ? layer.values : base);
  const values: ToolOptionValues = {
    get: (owner) => at(owner).get(owner),
    set: (owner, key, value) => at(owner).set(owner, key, value),
    batch: (write) => batchToolOptions(layer?.values ?? base, write),
    backingFor: (owner) => ({ current: at(owner), base }),
    subscribe: told.subscribe,
  };
  const hold = (over: ToolOptionsByOwner): (() => void) => {
    layer?.off();
    const mine = createToolOptionValues();
    const owners = new Set<string>();
    for (const [owner, keys] of DRAW_TOOL_OPTION_KEYS) {
      const recorded = getOwn(over, owner);
      if (recorded === undefined) continue;
      owners.add(owner);
      for (const key of keys) {
        const value = getOwn(recorded, key);
        if (value !== undefined) mine.set(owner, key, value);
      }
    }
    const current = { owners, values: mine, off: mine.subscribe(() => told.emit()) };
    layer = current;
    told.emit();
    return () => {
      if (layer !== current) return;
      current.off();
      layer = null;
      told.emit();
    };
  };
  return { values, hold };
}

function heldFor(prefs: ReturnType<typeof drawPrefs>): HeldValues {
  let entry = held.get(prefs);
  if (!entry) {
    entry = layered(prefsToolOptionValues(prefs as ToolOptionPrefsStore, 'tools'));
    held.set(prefs, entry);
  }
  return entry;
}

/** Draw's tool option values: each a pref under `tools.<owner>`, so they persist. The same one for each prefs store. */
export function drawToolOptionValues(prefs = drawPrefs()): ToolOptionValues {
  return heldFor(prefs).values;
}

/** Every owner's values as draw reads them now, a held layer's included. */
export function drawToolOptionsNow(prefs = drawPrefs()): ToolOptionsByOwner {
  const values = drawToolOptionValues(prefs);
  return Object.fromEntries([...DRAW_TOOL_OPTION_KEYS.keys()].map((owner) => [owner, values.get(owner)]));
}

/**
 * Read and write `over`'s owners in memory instead of the prefs until the returned release runs, so a replay plays
 * under the options it was recorded with and the user's own stay as they were. Owners and keys this build lacks are
 * left out; holding again replaces the layer.
 */
export function holdDrawToolOptions(over: ToolOptionsByOwner, prefs = drawPrefs()): () => void {
  return heldFor(prefs).hold(over);
}
