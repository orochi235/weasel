// What one layer of a store itself holds for a leaf, as it is split there: what
// `scope` answers only for a layer together with those behind it.

import { isPrefScope, PREF_ELSE } from '@weasel-js/prefs-schema';
import { PREF_NO_MEMBER } from '@weasel-js/prefs-schema/internal';
import { ownMemberOf, withMember } from './scopeReset';
import type { LayerSnapshots } from './layeredSource';
import type { LayerQueries } from './layerQueries';
import type { LayerCache, StoreLayer } from './layers';
import type { SnapshotSource } from './snapshot';
import type { LeafEdits } from './storeResets';
import { ownHeldOf, type OwnHeld, pinnedOf } from './ownWrites';

/** What the layers of a store are asked over. */
export interface HeldSource {
  source: SnapshotSource;
  caches: readonly LayerCache[];
  layersNow: () => readonly StoreLayer[];
  from: LayerQueries['from'];
  /** The layers' snapshots, in a store of several. */
  several: LayerSnapshots | undefined;
  /** The edits the store makes of the layer at `index`, made in `cache` instead. */
  editsOf(cache: LayerCache, index: number): LeafEdits;
}

/** On the store itself, so that one an app wraps, by a spread or a proxy, still answers. */
const HELD = Symbol('held in layers');

/** Lets a form over `store` ask what each layer itself holds. */
export const answerHeldIn = (store: object, over: HeldSource): void => void Object.assign(store, { [HELD]: over });

/** What a form over `store` was let ask over: nothing of an object that only passes calls on to one. */
export const sourceOf = (store: object): HeldSource | undefined => (store as { [HELD]?: HeldSource })[HELD];

const heldIn = (store: object, path: string, layer: string): OwnHeld | undefined => {
  const over = sourceOf(store);
  const cache = over?.caches[over.layersNow().findIndex(({ name }) => name === layer)];
  return cache && ownHeldOf(over!.source, over!.source.leaves.get(path)!, cache.get(path));
};

/** `held` as it reads with a value written at its shared one, however deep: a split that holds none then keeps its option,
 *  where it reads as nothing alone, and a value that does not fit does not. */
const besideValue = (held: unknown, kept: (held: unknown) => unknown): unknown =>
  isPrefScope(held)
    ? Object.entries(held.$in).reduce((out, [option, member]) => withMember(out, option, kept(member)),
      withMember({ $by: held.$by, $in: {} }, PREF_ELSE, besideValue(ownMemberOf(held, held.$by, PREF_ELSE), kept)))
    : PREF_NO_MEMBER;

/** How the layer called `layer` splits the leaf at `path` of a store of several, once a form's edit has written its shared
 *  value: over what the layer holds, or over what a leaf auto from there on is pinned at first. */
export function splitInLayer(store: object, path: string, layer: string): unknown {
  const own = heldIn(store, path, layer);
  if (!own) return undefined;
  const { source, from } = sourceOf(store)!;
  const now = from(layer);
  return besideValue(now.auto.has(path) ? pinnedOf(source, source.leaves.get(path)!, now.held.get(path)) : own.stored, own.layer.kept);
}

/** Whether the layer called `layer` itself marks the leaf at `path` auto. */
export const marksAuto = (store: object, path: string, layer: string): boolean => heldIn(store, path, layer)?.is === 'auto';
