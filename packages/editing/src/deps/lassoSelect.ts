/**
 * `useLassoSelectDepSource` — wires the `lassoSelect` dep consumed by
 * `lassoSelectAction`: `hitTestLasso` tests the lasso polygon itself, and
 * `hitTestArea` is the same silhouette-aware rect test `areaSelect` uses.
 */
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { LassoSelectDep, PickingView, PoseDescriptor } from '@weasel-js/core/engine';
import type { Scene, NodeId, ScenePickSourceOptions } from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import { hitTestRect, hitTestLassoPolygon, regionPickOptions } from '@weasel-js/core';

export function lassoSelectDep(
  scene: Scene<unknown, string, unknown>,
  selection: SelectionApi,
  descriptor?: PoseDescriptor<unknown>,
  /** The painted alpha the surface's layers apply, which every view shares. */
  alphaOf?: (id: string) => number,
  /** Whether a node can be reached at all: the canvas's one answer, which picking reads too. */
  reachable?: (id: string) => boolean,
  /** The node selecting a hit selects, as a click picks. */
  targetOf?: (id: string) => string,
  /** What a view draws each node as (`CanvasPickers.lodFor`), so a group drawn as one box is taken as one item.
   *  Absent, every node is tested at full detail. */
  lodFor?: (view?: PickingView) => ScenePickSourceOptions<unknown>['lod'],
): LassoSelectDep {
  const keep = (ids: NodeId[]): NodeId[] => (reachable ? ids.filter((id) => reachable(id)) : ids);
  return {
    hitTestLasso: (polygon, mode, view) =>
      keep(hitTestLassoPolygon(scene, polygon, mode, regionPickOptions(view, alphaOf, lodFor?.(view)), descriptor)),
    hitTestArea: (bounds, view) =>
      keep(hitTestRect(scene, bounds, regionPickOptions(view, alphaOf, lodFor?.(view)), descriptor)),
    ...(targetOf ? { targetOf } : {}),
    getSelection: () => selection.current as NodeId[],
    setSelection: (ids) => selection.set(ids as NodeId[]),
  };
}

export function useLassoSelectDepSource(...args: Parameters<typeof lassoSelectDep>): void {
  const latest = useLatest(args);
  useDepSource('lassoSelect', () => lassoSelectDep(...latest.current));
}
