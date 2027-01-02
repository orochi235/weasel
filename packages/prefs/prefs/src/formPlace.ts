// Where a form bound to one scope of one layer reads each leaf of a store,
// where an edit there goes, and what a reset there takes away. Pure.

import { createPart, setOwn } from '@weasel-js/registry';
import { type PrefGroup, prefHoldsValue, type PrefLeaf, prefLeaves, PREF_ELSE, type PrefSelection } from '@weasel-js/prefs-schema';
import { declaredSelectorsOf } from '@weasel-js/prefs-schema/internal';
import type { LayerRead } from './layerQueries';
import { lockerOf, type PrefLayerInfo } from './layers';
import { admittedSelectors, prefReadSelectors, prefSelectorGroups, prefSelectors } from './splitCheck';
import type { PrefsStore } from './store';

/** What a form is bound to: `option` of `selector`, or its shared value, in `layer`. */
export interface FormChoice {
  selector?: string;
  option?: string;
  layer?: string;
  /** Whether the only layer of a store with one is named as any of several is, for its rows to say what it takes no write to. */
  namesOnly?: boolean;
}

/** Where a form reads, writes, and resets one leaf. */
export interface LeafPlace {
  leaf: PrefLeaf;
  /** The leaf's selectors outside and inside the form's; absent where the form's splits it not at all. */
  split?: { outer: readonly string[]; inner: readonly string[] };
  read: LayerRead;
  /** The shared value of each outer selector: one left out would be written at its current option, for that option alone. */
  edit: LayerRead;
  /** The option whole, whatever inner selector splits it, or one the leaf no longer declares. Absent where the form does not reset the leaf: below the shared
   *  value, for one its selector does not split. */
  reset?: LayerRead & { cascade?: readonly string[] };
}

/** Where a form reads each leaf of a store. */
export interface FormPlaces {
  leaves: ReadonlyMap<string, PrefLeaf>;
  selector: string | undefined;
  /** The option the form is on, `PREF_ELSE` for the shared value, and the one it reads: the shared value where the
   *  selector has no such option. */
  asked: string;
  option: string;
  layers: readonly PrefLayerInfo[];
  layered: boolean;
  /** The layer the form is on, in a store of several or where the choice `namesOnly`. */
  layer: PrefLayerInfo | undefined;
  placeOf(path: string, leaf: PrefLeaf): LeafPlace;
}

const selectorsOf = createPart((schema: PrefGroup) => {
  const leaves = new Map([...prefLeaves(schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
  return { leaves, options: prefReadSelectors(leaves), groups: prefSelectorGroups(leaves), admitted: admittedSelectors(schema), chosen: [...prefSelectors(leaves).keys()] };
});

/** The leaves of `schema` that hold a value, by their paths. */
export const schemaLeaves = (schema: PrefGroup): { leaves: ReadonlyMap<string, PrefLeaf> } => selectorsOf(schema);

/** The paths of the leaves of `schema` that some leaf is split by. */
export const chosenSelectors = (schema: PrefGroup): readonly string[] => selectorsOf(schema).chosen;

/** Whether `selector` is a leaf of `schema`, which is always set to an option; one the schema admits may be set to none. */
export const isLeafSelector = (schema: PrefGroup, selector: string): boolean => selectorsOf(schema).options.has(selector);

/** `PREF_ELSE` for each of `selectors`, after `option` for `selector`. */
function selectionOf(selector: string, option: string, selectors: readonly string[]): PrefSelection {
  const at: Record<string, string> = {};
  setOwn(at, selector, option);
  for (const by of selectors) setOwn(at, by, PREF_ELSE);
  return at;
}

/** Where a form on `choice` reads, writes, and resets the leaves of `store`. A layer left out, or one the store lacks, is the
 *  one a plain write goes to, else the nearest; and none in a store with one, unless `choice` says `namesOnly`. */
export function formPlaces(store: Pick<PrefsStore<PrefGroup>, 'schema' | 'layers' | 'writes'>, choice: FormChoice): FormPlaces {
  const { leaves, options, groups, admitted } = selectorsOf(store.schema);
  const { selector, option: asked = PREF_ELSE } = choice;
  const layers = store.layers();
  const named = (name: string | undefined): PrefLayerInfo | undefined => layers.find((layer) => layer.name === name);
  const layered = layers.length > 1;
  const layer = layered || choice.namesOnly ? named(choice.layer) ?? named(store.writes) ?? layers[0] : undefined;
  const isOption = selector === undefined || admitted.has(selector) || !!options.get(selector)?.includes(asked) || !!groups.get(selector)?.includes(asked);
  const option = isOption ? asked : PREF_ELSE;

  /** Whether another layer locks the leaf, so that its value is read past the form's layer. */
  const isLockedOut = (path: string, leaf: PrefLeaf): boolean => {
    const locker = layer ? lockerOf(layers, path, leaf, (index) => layers[index]!.locks) : -1;
    return locker >= 0 && layers[locker] !== layer;
  };
  return {
    leaves, selector, asked, option, layers, layered, layer,
    placeOf: (path, leaf) => {
      const own = layer ? { layer: layer.name } : {};
      const from = isLockedOut(path, leaf) ? {} : own;
      const declared = (declaredSelectorsOf(leaf) ?? []).filter((by) => options.has(by) || admitted.has(by));
      const index = selector === undefined ? -1 : declared.indexOf(selector);
      if (index < 0) return { leaf, read: from, edit: own, reset: selector === undefined || asked === PREF_ELSE ? own : undefined };
      const [outer, inner] = [declared.slice(0, index), declared.slice(index + 1)];
      // A value stored before the leaf's scopes changed is still split by a selector it has dropped.
      const dropped = [...options.keys(), ...admitted].filter((by) => !declared.includes(by) && by !== path);
      return {
        leaf, split: { outer, inner },
        read: { at: selectionOf(selector!, option, []), ...from },
        edit: { at: selectionOf(selector!, option, outer), ...own },
        reset: { at: selectionOf(selector!, option, [...outer, ...inner, ...dropped]), cascade: [...inner, ...dropped], ...own },
      };
    },
  };
}
