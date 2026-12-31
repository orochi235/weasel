import { isDev } from '@weasel-js/registry';

// A section's key is no segment of its leaves' paths, as `prefSectionLeaves` flattens it.
const isSection = (node: unknown): boolean =>
  node !== null && typeof node === 'object' && !('kind' in node) && 'members' in node;

// What stands for an entry's step in a path: a list's index, or a map's key.
const INDEX = '#';
const KEY = '*';

/** Every leaf path and leaf kind a schema holds, entries and union variants included: an entry's step is `INDEX` or `KEY`. */
function pathsAndKinds(schemas: readonly unknown[]): { paths: Set<string>; kinds: Set<string> } {
  const paths = new Set<string>();
  const kinds = new Set<string>();
  const walk = (node: unknown, path: string): void => {
    if (node === null || typeof node !== 'object') return;
    const n = node as { kind?: unknown; children?: unknown; members?: unknown; item?: unknown; variants?: unknown };
    if (typeof n.kind === 'string') {
      kinds.add(n.kind);
      if (path) paths.add(path);
    }
    for (const nested of [n.children, n.members]) {
      if (nested === null || typeof nested !== 'object') continue;
      for (const [key, child] of Object.entries(nested)) walk(child, isSection(child) ? path : path ? `${path}.${key}` : key);
    }
    walk(n.item, `${path}.${n.kind === 'list' ? INDEX : KEY}`);
    if (n.variants !== null && typeof n.variants === 'object') for (const v of Object.values(n.variants)) walk(v, path);
  };
  for (const schema of schemas) walk(schema, '');
  return { paths, kinds };
}

/** Whether `key` names the leaf at `path`, whose entry steps stand for any index or key. */
function names(path: string, key: string): boolean {
  if (!path.includes(INDEX) && !path.includes(KEY)) return path === key;
  const steps = path.split('.');
  const asked = key.split('.');
  return steps.length === asked.length && steps.every((step, i) =>
    step === INDEX ? /^\d+$/.test(asked[i]!) : step === KEY ? asked[i] !== '' : step === asked[i]);
}

// Bounded, so a long-lived page whose schemas keep changing does not keep every key it ever warned of.
const WARNED_MAX = 256;
const warned = new Set<string>();

function noteWarned(key: string): void {
  if (warned.size >= WARNED_MAX) warned.delete(warned.values().next().value!);
  warned.add(key);
}

/** Warn once per key, in dev, of a `renderers` key that names neither a leaf path nor a leaf kind of `schemas`. */
export function warnUnmatchedRenderers(renderers: Readonly<Record<string, unknown>> | undefined, ...schemas: unknown[]): void {
  if (!isDev() || renderers === undefined) return;
  const keys = Object.keys(renderers).filter((key) => !warned.has(key));
  if (keys.length === 0) return;
  const { paths, kinds } = pathsAndKinds(schemas);
  for (const key of keys) {
    if (kinds.has(key) || [...paths].some((path) => names(path, key))) continue;
    noteWarned(key);
    console.warn(`weasel: PrefsForm renderers has a key "${key}", which is neither a leaf path nor a leaf kind in its schema, so it draws nothing. Check the path or kind for a typo.`);
  }
}
