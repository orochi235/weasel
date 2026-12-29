/** Which ids a pipeline takes in the scene: the ones it declares, and those under each, `<id>/…`, which are for the
 *  parts drawn for it: a stage's rows and marks, a cluster's title, a wire's label. */
import type { EffectPipeline } from './types';

/** Every stage, cluster, and wire id `pipeline` declares, and what the first to declare it is. */
export function declaredIds(pipeline: EffectPipeline): Map<string, 'stage' | 'group' | 'wire'> {
  const ids = new Map<string, 'stage' | 'group' | 'wire'>();
  const add = (id: string | undefined, kind: 'stage' | 'group' | 'wire') => {
    if (id !== undefined && !ids.has(id)) ids.set(id, kind);
  };
  for (const s of pipeline.stages) add(s.id, 'stage');
  for (const g of pipeline.clusters ?? []) add(g.id, 'group');
  for (const w of pipeline.wires) add(w.id, 'wire');
  return ids;
}

/** Each id that `id` is under, outermost first: `a` and `a/b` for `a/b/c`. */
function idsOver(id: string): string[] {
  const out: string[] = [];
  for (let slash = id.indexOf('/'); slash !== -1; slash = id.indexOf('/', slash + 1)) out.push(id.slice(0, slash));
  return out;
}

/** The id in `declared` that `id` is under, so that a part drawn for it could have `id` too, or `undefined`. */
export const declaredOver = (id: string, declared: { has(id: string): boolean }): string | undefined =>
  idsOver(id).find((over) => declared.has(over));

/** Namespaces already needed by declared descendants. */
export const namespacesOf = (ids: Iterable<string>): Set<string> =>
  new Set([...ids].flatMap(idsOver));

/** Every id a new declaration may not take: the declared ones, and each that one of them is under. */
export function sceneIdsOf(pipeline: EffectPipeline): Set<string> {
  const declared = [...declaredIds(pipeline).keys()];
  return new Set([...declared, ...namespacesOf(declared)]);
}
