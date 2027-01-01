import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import { prefLeavesHolding } from '@weasel-js/prefs-schema/internal';
import { isDev } from '@weasel-js/registry';

function leafKinds(schemas: readonly (PrefGroup | PrefSection | undefined)[]): Set<string> {
  const kinds = new Set<string>();
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    const n = node as { kind?: unknown; children?: unknown; members?: unknown; item?: unknown; variants?: unknown };
    if (typeof n.kind === 'string') kinds.add(n.kind);
    for (const nested of [n.children, n.members, n.variants]) {
      if (nested !== null && typeof nested === 'object') for (const child of Object.values(nested)) walk(child);
    }
    walk(n.item);
  };
  for (const schema of schemas) walk(schema);
  return kinds;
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
    if (kinds.has(key) || schemas.some((schema) => schema !== undefined && Array.isArray(prefLeavesHolding(schema, key)))) continue;
    noteWarned(key);
    console.warn(`weasel: PrefsForm renderers has a key "${key}", which is neither a leaf path nor a leaf kind in its schema, so it draws nothing. Check the path or kind for a typo.`);
  }
}
