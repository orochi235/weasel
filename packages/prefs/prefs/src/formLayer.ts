// The rows of a form bound to one layer of a store: whether the layer holds
// each leaf, what lies behind it, and what hides or locks it. Pure.

import { deepEqual } from '@weasel-js/registry';
import type { PrefGroup, PrefSelection } from '@weasel-js/prefs-schema';
import { type FormLeaf, formLeaves, suppliedHere } from './formLeaf';
import { type FormPlaces, formPlaces } from './formPlace';
import type { PrefsScopeOptions } from './formScope';
import type { PrefBlock } from './layers';
import type { PrefsStore } from './store';

/** What one layer has to do with one leaf's value, in a form bound to that layer. */
export interface PrefLayerRow {
  /** Whether this layer holds a value here, or marks the leaf auto: with a scope, at the form's option. */
  own: boolean;
  /** The label of the layer that supplies the value, this one where it does at an option the form's follows. Absent where
   *  the schema does, or the row is `own`; but a row the scope says is held by a selector may be `own` for a value hidden
   *  there, so its supplier is always named, this layer included. */
  from?: { layer: string; label: string };
  /** What the form reads after a reset, and the label of the layer that supplies it, absent for the schema. Absent where a
   *  reset would change nothing, or is not offered. */
  afterReset?: { value: unknown; from?: PrefLayerRow['from'] };
  /** A nearer layer whose value is in force in place of the one shown, and that value. */
  over?: { layer: string; label: string; value: unknown };
  /** Why the layer takes no write to the leaf, as `PrefsStore.blocked` says; `label` names the layer that locks it, and `nearer`
   *  says that one is nearer than the form's. */
  held?: PrefBlock & { label?: string; nearer?: true };
}

/** What a form bound to one layer is told of it. */
export interface PrefsFormLayer {
  name: string;
  label: string;
  /** A row for every leaf, those the layer may not hold included. */
  rows: ReadonlyMap<string, PrefLayerRow>;
  /** The option in force for each selector that is a leaf of the schema, read through all the layers, where the form's `values`
   *  has the selector as its layer does. Conditions are judged and split rows drawn by this one. */
  selection: PrefSelection;
}

/** The layer rows of what a form reads; none for a store with one layer. */
export function layerRowsOf(store: PrefsStore<PrefGroup>, places: FormPlaces, leaves: ReadonlyMap<string, FormLeaf>): ReadonlyMap<string, PrefLayerRow> {
  const { layers, layer, asked } = places;
  const rows = new Map<string, PrefLayerRow>();
  if (!layer) return rows;
  const layerOf = (name: string | undefined): PrefLayerRow['from'] => {
    const found = layers.find((each) => each.name === name);
    return found && { layer: found.name, label: found.label };
  };
  const nearer = layers.slice(0, layers.indexOf(layer));

  const overOf = (path: string, { place, value }: FormLeaf): PrefLayerRow['over'] => {
    const read = { at: place.read.at };
    const inForce = store.get(path as never, read) as unknown;
    if (deepEqual(inForce, value)) return undefined;
    const from = store.origin(path as never, read).layer;
    // A nearer one that only pins an auto leaf leaves the value to a layer behind it.
    const by = nearer.find(({ name }) => name === from) ?? nearer.find(({ name }) => store.isSet(path as never, { layer: name }));
    return by && { layer: by.name, label: by.label, value: inForce };
  };

  for (const [path, leaf] of leaves) {
    const { place, origin, isAtReset, afterReset: then } = leaf;
    const own = (suppliedHere(store, places, path, origin) && (!place.split || leaf.from === asked)) || !isAtReset;
    const from = own && leaf.held?.why !== 'selector' ? undefined : layerOf(origin.layer);
    const over = overOf(path, leaf);
    const block = store.blocked(path as never, { layer: layer.name });
    const thenFrom = layerOf(then?.origin.layer);
    rows.set(path, {
      own,
      ...(from === undefined ? {} : { from }),
      ...(then ? { afterReset: { value: then.value, ...(thenFrom === undefined ? {} : { from: thenFrom }) } } : {}),
      ...(over ? { over } : {}),
      ...(block ? { held: block.why === 'locked' ? { ...block, label: layerOf(block.by)?.label, ...(nearer.some(({ name }) => name === block.by) ? { nearer: true as const } : {}) } : block } : {}),
    });
  }
  return rows;
}

/** The rows of a form over `store` bound to the layer called `layer`, by default the one a plain write goes to, and with
 *  `scope` to that option of its selector. None for a store with one layer. */
export function prefLayerRows<S extends PrefGroup>(
  store: PrefsStore<S>, layer?: string, scope?: Pick<PrefsScopeOptions, 'selector' | 'option'>,
): ReadonlyMap<string, PrefLayerRow> {
  const over = store as unknown as PrefsStore<PrefGroup>;
  const places = formPlaces(over, { ...scope, layer });
  return layerRowsOf(over, places, formLeaves(over, places));
}
