/**
 * `useAreaSelectDepSource` — wires the `areaSelect` dep consumed by
 * `areaSelectAction`. The dep exposes:
 *   - `hitTestArea(bounds)` — `hitTestRect`, an indexed pick walk that tests each
 *     node's drawn outline and honors clips, planes, and copies.
 *   - `getSelection` / `setSelection` — passthrough to the kit selection api.
 *
 * Built once per render and stabilized by `useDepSource` (which reads via a
 * ref internally), so callers can pass fresh selection/scene refs without
 * triggering re-registration.
 */
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { AreaSelectDep, PickingView, PoseDescriptor } from '@weasel-js/core/engine';
import type { Scene, NodeId, ScenePickSourceOptions } from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import { hitTestRect, regionPickOptions } from '@weasel-js/core';

export function areaSelectDep(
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
): AreaSelectDep {
  const keep = (ids: NodeId[]): NodeId[] => (reachable ? ids.filter(reachable) : ids);
  return {
    hitTestArea: (bounds, view) =>
      keep(hitTestRect(scene, bounds, regionPickOptions(view, alphaOf, lodFor?.(view)), descriptor)),
    ...(targetOf ? { targetOf } : {}),
    getSelection: () => selection.current as NodeId[],
    setSelection: (ids) => selection.set(ids),
  };
}

export function useAreaSelectDepSource(...args: Parameters<typeof areaSelectDep>): void {
  const live = useLatest(args);
  useDepSource('areaSelect', () => areaSelectDep(...live.current));
}
