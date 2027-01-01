/**
 * The sources a path effect with `hideSources` holds hidden, and the ones a
 * removal takes with it. Apart from `effectSources.ts`, which reads text, so
 * deleting a node loads no typography.
 */
import { pathEffectOf } from 'core/scene/pathEffects/derive';
import { foundHiddenIn } from 'core/scene/pathEffects/foundHidden';
import { sourcesOf } from 'core/scene/derived/dependents';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';

/**
 * The sources path-effect node `id` holds hidden: with `hideSources`, each of
 * its sources but those it found hidden. Empty for any other node.
 */
export function sourcesHiddenBy<TData, TLayer extends string, TPose>(
  scene: Pick<Scene<TData, TLayer, TPose>, 'get'>,
  id: NodeId,
): NodeId[] {
  const node = scene.get(id);
  const effect = pathEffectOf(node);
  if (effect?.hideSources !== true) return [];
  const sources = sourcesOf(node);
  const found = foundHiddenIn(effect, sources);
  return sources.filter((source) => !found.includes(source));
}

/**
 * The sources a removal of `ids` takes with it: those that a path effect with
 * `hideSources` in the removal hid, and that nothing staying still derives
 * from. A source another effect still reads stays, and so does one shown
 * again since or holding a node named in `keep`, itself or a member. Transitive, so an effect's hidden effect
 * takes its own too.
 */
export function hiddenSourcesTakenWith<TData, TLayer extends string, TPose>(
  scene: Pick<Scene<TData, TLayer, TPose>, 'get' | 'removalClosure'>,
  ids: readonly NodeId[],
  keep: ReadonlySet<NodeId> = new Set(),
  { replacing = false }: { replacing?: boolean } = {},
): NodeId[] {
  // Replacement lifts children and retargets readers of its original nodes.
  const going = new Set(replacing ? ids : scene.removalClosure(ids));
  const removal = replacing ? { keep: ids } : undefined;
  const candidates = new Map<NodeId, { closure: readonly NodeId[]; subtree: readonly NodeId[] }>();
  const excluded = new Set<NodeId>();
  const include = (source: NodeId): void => {
    if (going.has(source) || excluded.has(source) || candidates.has(source) || scene.get(source)?.hidden !== true) return;
    const closure = scene.removalClosure([source], removal);
    if (closure.some((id) => keep.has(id))) return;
    const subtree = closure.filter((id) => {
      for (let at: NodeId | null | undefined = id; at != null; at = scene.get(at)?.parent) {
        if (at === source) return true;
      }
      return false;
    });
    candidates.set(source, { closure, subtree });
    for (const id of subtree) for (const hidden of sourcesHiddenBy(scene, id)) include(hidden);
  };
  for (const id of going) for (const source of sourcesHiddenBy(scene, id)) include(source);
  while (candidates.size > 0) {
    const covered = new Set(going);
    for (const { subtree } of candidates.values()) for (const id of subtree) covered.add(id);
    const rejected = [...candidates].filter(([, { closure }]) => closure.some((id) => !covered.has(id)));
    if (rejected.length === 0) break;
    for (const [source] of rejected) excluded.add(source);
    candidates.clear();
    for (const id of going) for (const source of sourcesHiddenBy(scene, id)) include(source);
  }
  return [...candidates.keys()].filter((source) => {
    for (let at = scene.get(source)?.parent; at != null; at = scene.get(at)?.parent) {
      if (candidates.has(at)) return false;
    }
    return true;
  });
}
