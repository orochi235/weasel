// The parents of a selector's options, and the chain of them a scope is read up.

import { prefLeafLacks } from './lacks';
import { isRecord } from './needs';
import type { PrefEnum } from './schema';
import { PREF_ELSE } from './scope';

/** The parent of an option of a selector, whose value the option reads while it holds none of its own.
 *  `undefined` for an option that has none, which reads the shared value next. */
export type PrefParentOf = (option: string) => string | undefined;

/** Parents that change while a store is open. `subscribe` calls `changed` after each change, and returns what ends that. */
export interface PrefLiveParents {
  parentOf: PrefParentOf;
  subscribe: (changed: () => void) => () => void;
}

/** The parents of each admitted selector's options, by the selector's path. An `enum` selector declares its own in the
 *  schema: see `PrefEnumOption.parent`. */
export type PrefLineage = Readonly<Record<string, PrefParentOf | PrefLiveParents>>;

/** The option, then each ancestor, nearest first. Empty for {@link PREF_ELSE}. */
export type PrefChainOf = (selector: string, option: string) => readonly string[];

/** What was thrown, in words. An object with no prototype converts to none, and throws for being asked. */
const textOf = (thrown: unknown): string => {
  try {
    return String(thrown);
  } catch {
    return 'it threw something with no text';
  }
};

/**
 * The chains of the parents `parentsOf` gives each selector, asked for on every read so a change of parent shows at
 * once. A chain ends at an option whose parent is itself or one already met, or whose `parentOf` throws, and `warn`
 * is told once of each such option.
 */
export function prefChainOf(parentsOf: (selector: string) => PrefParentOf | undefined, warn?: (text: string) => void): PrefChainOf {
  const warned = new Set<string>();
  const warnOf = (selector: string, options: readonly string[], problem: () => string): void => {
    if (!warn) return;
    const keys = options.map((option) => JSON.stringify([selector, option]));
    if (keys.every((key) => warned.has(key))) return;
    for (const key of keys) {
      warned.add(key);
      if (warned.size > 256) warned.delete(warned.values().next().value!);
    }
    warn(`the parent of "${options[0]}", an option of "${selector}", ${problem()}`);
  };
  const parentIn = (parentOf: PrefParentOf, selector: string, option: string): string | undefined => {
    let parent: string | undefined;
    try {
      parent = parentOf(option);
    } catch (error) {
      warnOf(selector, [option], () => `could not be read, so it has none: ${textOf(error)}`);
      return undefined;
    }
    if (parent !== option) return parent === PREF_ELSE ? undefined : parent;
    warnOf(selector, [option], () => 'is itself, so it has none');
    return undefined;
  };
  return (selector, option) => {
    if (option === PREF_ELSE) return [];
    const chain = [option];
    const parentOf = parentsOf(selector);
    if (!parentOf) return chain;
    for (let parent = parentIn(parentOf, selector, option); parent !== undefined; parent = parentIn(parentOf, selector, parent)) {
      const met = chain.indexOf(parent);
      if (met >= 0) {
        const cycle = chain.slice(met);
        warnOf(selector, cycle, () => `leads back to it, so the walk stops there: ${[...cycle, parent].join(' → ')}`);
        break;
      }
      chain.push(parent);
    }
    return chain;
  };
}

/** The parents an enum's options and `groups` name, or `undefined` where none names one. A parent that is neither an
 *  option nor a group is left out, and an option stands over a group of its name. An enum declared as data may lack its
 *  `options`, and has none, or hold a malformed option or group, which is passed over. */
export function prefEnumParents(leaf: PrefEnum): PrefParentOf | undefined {
  if (prefLeafLacks(leaf) !== undefined) return undefined;
  const nodes = [...(Array.isArray(leaf.groups) ? leaf.groups : []), ...leaf.options].filter(isRecord);
  if (nodes.every(({ parent }) => parent === undefined)) return undefined;
  const parents = new Map(nodes.map(({ value, parent }) => [value, parent]));
  return (option) => {
    const parent = parents.get(option);
    return parent !== undefined && parents.has(parent) ? parent : undefined;
  };
}
