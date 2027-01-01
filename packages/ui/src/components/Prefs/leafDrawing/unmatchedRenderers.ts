import { isDev } from '@weasel-js/registry';

import { prefChildrenOf, prefSectionLeaves, type PrefGroup, type PrefLeaf, type PrefList, type PrefObject, type PrefSection, type PrefUnion } from '@weasel-js/prefs';
import { prefLeavesHolding } from '@weasel-js/prefs-kernel/internal';

function leafKinds(schemas: readonly (PrefGroup | PrefSection | undefined)[]): Set<string> {
  const kinds = new Set<string>();
  const walk = (leaf: PrefLeaf): void => {
    kinds.add(leaf.kind);
    if (leaf.kind === 'object') {
      for (const [, field] of prefSectionLeaves(prefChildrenOf(leaf as PrefObject))) walk(field);
    } else if (leaf.kind === 'union') {
      for (const variant of Object.values((leaf as PrefUnion).variants ?? {})) walk(variant);
    } else if (leaf.kind === 'list' || leaf.kind === 'map') {
      const { item } = leaf as Partial<PrefList>;
      if (item) walk(item);
    }
  };
  const group = (schema: PrefGroup | PrefSection): void => {
    if ('members' in schema) {
      for (const [, leaf] of prefSectionLeaves(schema.members)) walk(leaf);
    } else {
      for (const child of Object.values(schema.children)) {
        if ('kind' in child) walk(child);
        else group(child);
      }
    }
  };
  for (const schema of schemas) if (schema) group(schema);
  return kinds;
}

function hasPath(schema: PrefGroup | PrefSection, path: string): boolean {
  const found = prefLeavesHolding(schema, path);
  return Array.isArray(found) && found.length > 0;
}

// Bounded, so a long-lived page whose schemas keep changing does not keep every key it ever warned of.
const WARNED_MAX = 256;
const warned = new Set<string>();

function noteWarned(key: string): void {
  if (warned.size >= WARNED_MAX) warned.delete(warned.values().next().value!);
  warned.add(key);
}

/** Warn once per key, in dev, of a `renderers` key that names neither a leaf path nor a leaf kind of `schemas`. */
export function warnUnmatchedRenderers(renderers: Readonly<Record<string, unknown>> | undefined, ...schemas: (PrefGroup | PrefSection | undefined)[]): void {
  if (!isDev() || renderers === undefined) return;
  const keys = Object.keys(renderers).filter((key) => !warned.has(key));
  if (keys.length === 0) return;
  const kinds = leafKinds(schemas);
  for (const key of keys) {
    if (kinds.has(key) || schemas.some((schema) => schema !== undefined && hasPath(schema, key))) continue;
    noteWarned(key);
    console.warn(`weasel: PrefsForm renderers has a key "${key}", which is neither a leaf path nor a leaf kind in its schema, so it draws nothing. Check the path or kind for a typo.`);
  }
}
