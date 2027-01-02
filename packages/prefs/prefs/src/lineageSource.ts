// The parents of every selector a store reads by: an enum's from the schema,
// an admitted one's from the store's `lineage` option.

import {
  type PrefChainOf, type PrefEnum, type PrefLeaf, type PrefLineage, type PrefLiveParents, type PrefParentOf,
} from '@weasel-js/prefs-schema';
import { prefChainOf, prefEnumParents } from '@weasel-js/prefs-schema/internal';
import { createWarnOnce } from '@weasel-js/registry';
import { isPrefSelector } from './splitCheck';

/**
 * How a store over `leaves` that admits the selectors in `admitted` finds the options one follows. `chainOf` is
 * `undefined` where no selector has parents. It keeps up to 256 chains per selector until
 * `subscribe` hears its parents change: `changed` is called after that, and what `subscribe` returns ends it, reporting
 * any end the app gave that throws. A `subscribe` of the app's that throws ends those before it. A `lineage`
 * entry for anything but an admitted selector is ignored, with a warning.
 */
export function lineageSource(
  leaves: ReadonlyMap<string, PrefLeaf>, admitted: ReadonlySet<string>, lineage: PrefLineage = {},
): { chainOf: PrefChainOf | undefined; revisionOf(selector: string): number; subscribe(changed: () => void): () => void } {
  const warn = (text: string): void => console.warn(`[prefs] ${text}`);
  const parents = new Map<string, PrefParentOf>();
  const live: [selector: string, given: PrefLiveParents][] = [];
  for (const [path, leaf] of leaves) {
    const parentOf = isPrefSelector(leaf) ? prefEnumParents(leaf as PrefEnum) : undefined;
    if (parentOf) parents.set(path, parentOf);
  }
  for (const [selector, given] of Object.entries(lineage)) {
    if (!admitted.has(selector)) {
      warn(leaves.get(selector)?.kind === 'enum'
        ? `the store's lineage names "${selector}", an enum, whose options name their parents in the schema; ignoring it`
        : `the store's lineage names "${selector}", which is no selector the schema admits; ignoring it`);
    } else if (typeof given === 'function') parents.set(selector, given);
    else {
      parents.set(selector, (option) => given.parentOf(option));
      live.push([selector, given]);
    }
  }
  if (parents.size === 0) return { chainOf: undefined, revisionOf: () => 0, subscribe: () => () => {} };

  const warnWalk = createWarnOnce();
  const walk = prefChainOf((selector) => parents.get(selector), (message) => warnWalk(`[prefs] ${message}`));
  const chains = new Map([...parents.keys()].map((selector) => [selector, new Map<string, readonly string[]>()]));
  const revisions = new Map<string, number>();
  return {
    revisionOf: (selector) => revisions.get(selector) ?? 0,
    chainOf: (selector, option) => {
      const known = chains.get(selector);
      if (!known) return walk(selector, option);
      let chain = known.get(option);
      if (!chain) {
        chain = walk(selector, option);
        if (known.size === 256) known.delete(known.keys().next().value!);
        known.set(option, chain);
      }
      return chain;
    },
    subscribe: (changed) => {
      const stops: [selector: string, stop: () => void][] = [];
      const stopAll = (): void => {
        for (const [selector, stop] of stops) {
          try {
            stop();
          } catch (error) {
            console.error(`[prefs] ending the subscription to the parents of "${selector}" threw`, error);
          }
        }
      };
      try {
        for (const [selector, given] of live) {
          stops.push([selector, given.subscribe(() => {
            chains.get(selector)!.clear();
            revisions.set(selector, (revisions.get(selector) ?? 0) + 1);
            changed();
          })]);
        }
      } catch (error) {
        stopAll();
        throw error;
      }
      return stopAll;
    },
  };
}
