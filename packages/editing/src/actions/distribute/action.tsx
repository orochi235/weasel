import type { IconRef } from '@weasel-js/icons';
import type { OperandsDep, Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { drawnBoxes, scenePoseFrame, moveEachOps, independentItems, withoutPageStructure, planeOf, rectFromPlane } from '@weasel-js/core';
import type { DistributeAxis, DistributeMode } from './distribute';
import { planDistribute } from './plan';
import type { Action, ActionDeps } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import type { DistributeParams } from '../../actionParamSchema';
import { icon } from '../../icons.gen';
import { DISTRIBUTE_GROUP } from '../../actionGroups';
import { commitTransform, transformAnswer } from '../lockedWrites';

const ID_FOR = { x: 'distribute.horizontal', y: 'distribute.vertical' } as const satisfies Record<DistributeAxis, string>;
const LABEL_FOR: Record<DistributeAxis, string> = { x: 'Distribute Horizontally', y: 'Distribute Vertically' };
const ICON_FOR: Record<DistributeAxis, IconRef> = {
  x: icon('core:distributeHorizontal'),
  y: icon('core:distributeVertical'),
};

// ---------------------------------------------------------------------------
// Shared helper for descriptor invokers
// ---------------------------------------------------------------------------

/**
 * The ops a distribute of the current selection commits, read through the
 * `poseDescriptor` dep. Empty with fewer than three members, or when they
 * are spaced already.
 *
 * The span being divided is a world span, so the bounds are read and
 * translated in world and each result is stored back in its own parent's
 * frame.
 */
function distributeOps(
  deps: ActionDeps,
  selection: Pick<OperandsDep, 'get'>,
  scene: Scene<unknown, string, unknown>,
  axis: DistributeAxis,
  mode: DistributeMode,
): Op[] {
  const frame = scenePoseFrame(scene);
  const ids = independentItems(scene, frame, withoutPageStructure(scene, selection.get()));
  if (ids.length < 3) return [];
  const boxes = drawnBoxes(deps, frame);

  const items = ids.map((id) => {
    const pose = frame.world(id);
    const box = boxes.aabb(id, pose);
    const node = scene.get(id);
    const plane = node && planeOf(deps.view, node.layer, scene.layers);
    return { id, b: plane ? rectFromPlane(plane, box) : box };
  });
  const targets = planDistribute(items.map((it) => it.b), axis, mode);

  const moves = items.map((it, i) => {
    const delta = targets[i] - (axis === 'x' ? it.b.x : it.b.y);
    return { ids: [it.id], space: 'camera' as const, dx: axis === 'x' ? delta : 0, dy: axis === 'y' ? delta : 0 };
  });
  return moveEachOps(scene, moves, deps, 'Distribute');
}

const modeOf = (params: Readonly<Partial<DistributeParams>> | undefined): DistributeMode => params?.mode ?? 'centers';

// ---------------------------------------------------------------------------
// Static descriptors
// ---------------------------------------------------------------------------

function makeDistributeAction(axis: DistributeAxis): Action {
  return defineAction({
    id: ID_FOR[axis],
    label: LABEL_FOR[axis],
    icon: ICON_FOR[axis],
    group: DISTRIBUTE_GROUP,
    eligible: { capability: 'selection.transform' },
    requires: ['operands', 'scene', 'applyOps', 'geometryProjection', 'poseDescriptor', 'view', 'boundsIncludeStroke', 'drawnBoxes', 'transformFollowers'],
    // No default keybindings. Wire bindings explicitly via the actions registry.
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const selection = deps.operands;
        const scene = deps.scene;
        if (!selection || !scene) return;
        const ops = distributeOps(deps, selection, scene, axis, modeOf(params));
        commitTransform(deps, scene, ops, 'Distribute');
      },
    },
    enabled: (deps, _at, _carried, params) => {
      const selection = deps?.operands;
      const scene = deps?.scene;
      if (!selection || !scene || selection.get().length < 3) return ActionDisabledReason.SelectionRequired;
      return transformAnswer(deps, scene, distributeOps(deps, selection, scene, axis, modeOf(params)), 'Distribute');
    },
  });
}

/** Static descriptor for distribute-horizontal. */
export const distributeHorizontalAction = makeDistributeAction('x');
/** Static descriptor for distribute-vertical. */
export const distributeVerticalAction   = makeDistributeAction('y');

