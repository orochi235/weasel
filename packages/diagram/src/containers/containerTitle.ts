/**
 * A double-click on a region's header: the action that reports which region's
 * title to edit, and its binding.
 */
import { type RectPose } from '@weasel-js/core';
import {
  ActionDisabledReason, defineAction, type Action, type ActionDeps, type GestureBinding,
} from '@weasel-js/routing';
import { bodyPredicate } from '@weasel-js/gestures';
import { diagramContainerOf, headerBox, regionHeaderOf, regionTitleId } from './trait';
import type {} from '../actionParamSchema';
import { rectContainsPointHalfOpen } from '@weasel-js/geom';
import { targetTransformOf, worldPoses, worldToLocal, type AnyScene } from '@weasel-js/core';

/** The action a double-click on a region's header runs. */
export const EDIT_CONTAINER_TITLE_ACTION_ID = 'diagram.editContainerTitle';

/** The container, pool, or lane whose header holds `at`: the node under it, or a region around that. Null where that
 *  region or its title is locked, as its title cannot be edited. */
export function regionHeaderAt(deps: ActionDeps | undefined, at: { x: number; y: number } | undefined): string | null {
  if (deps === undefined || at === undefined) return null;
  const scene = deps.scene;
  const world = scene === undefined ? null : worldPoses(scene as unknown as AnyScene);
  for (let id = deps.nodeAtPoint?.(at) ?? null; id != null && scene !== undefined; id = scene.get(id)?.parent ?? null) {
    const node = scene.get(id);
    const trait = node === undefined ? null : diagramContainerOf(node);
    if (node === undefined || trait === null) continue;
    const box = world!(id) as RectPose;
    const h = headerBox(box, regionHeaderOf(node));
    // Tested in the region's unturned box as drawn, so a rotated or scrolled region's header is where it shows, and
    // half-open as its body is, so the edge between them is the body's.
    const p = worldToLocal(targetTransformOf(box), at.x, at.y);
    if (h !== null && p !== null && rectContainsPointHalfOpen(h, p.x, p.y)) {
      const doc = scene as unknown as AnyScene;
      const title = regionTitleId(doc, id);
      const locked = doc.isLocked(id) || (title !== undefined && doc.isLocked(title));
      return locked ? null : (id as string);
    }
  }
  return null;
}

/** The action that hands `commit` the region whose header a double-click landed on. It declines anywhere else, and on
 *  a locked region's header. */
export function createEditContainerTitleAction(commit: (id: string) => void): Action {
  return defineAction({
    id: EDIT_CONTAINER_TITLE_ACTION_ID,
    label: 'Edit container title',
    group: 'diagram',
    requires: ['scene', 'nodeAtPoint'],
    eligible: { mode: 'normal' },
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const world = params?.press ?? params?.world;
        const id = world ? regionHeaderAt(deps, world) : null;
        if (id === null) return 'pass';
        commit(id);
        return undefined;
      },
    },
    enabled: (deps, at) => (regionHeaderAt(deps, at) !== null ? true : ActionDisabledReason.NotApplicable),
  });
}

const onBody = bodyPredicate((target) => target === 'selected-body' || target === 'unselected-body');

/** A double-click on a node's body; the action declines unless it lands in a region's header. */
export function editContainerTitleBinding(): GestureBinding {
  return {
    spec: { kind: 'doubleClick', target: { kindOf: onBody } },
    actionId: EDIT_CONTAINER_TITLE_ACTION_ID,
    opts: { id: `${EDIT_CONTAINER_TITLE_ACTION_ID}.doubleClick` },
  };
}
