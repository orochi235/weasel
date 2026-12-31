/** Which page a node exports to. */
import { isPageStructure, pageHolding, pageIdOf, type PlacedPage, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { documentBoundsOf } from '@weasel-js/diagram';

/**
 * The page of `pages` node `id` exports to: its page ancestor's
 * (`pageIdOf`), else, for a node on the pasteboard, the one holding its
 * outermost container's box below any page structure (`pageHolding`). `null` when `pages` is empty.
 */
export function exportPageOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, pages: readonly PlacedPage[], id: NodeId,
): string | null {
  const under = pageIdOf(scene, id);
  if (under !== null) return under;
  let root = id;
  for (let up = scene.get(root)?.parent; up != null && !isPageStructure(scene.get(up)); up = scene.get(root)?.parent) root = up;
  return pageHolding(pages, documentBoundsOf(scene as never, scene.get(root) as never))?.id ?? null;
}
