import type { IconRef } from '@weasel-js/icons';
import type { OperandsDep, Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import {
  alignDeltaFor,
  alignTargetBounds,
  type AlignEdge,
} from './align';
import { actionReferenceSources, scenePoseFrame, drawnBoxes, moveEachOps, independentItems, movesKey, withoutPageStructure, planeOf, rectFromPlane } from '@weasel-js/core';
import type { Action, ActionDeps } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import type { AlignParams } from '../../actionParamSchema';
import { icon } from '../../icons.gen';
import { ALIGN_GROUP } from '../../actionGroups';
import { commitTransform, transformAnswer } from '../lockedWrites';
const ID_FOR = {
  'left': 'align.left',
  'right': 'align.right',
  'top': 'align.top',
  'bottom': 'align.bottom',
  'center-x': 'align.centerX',
  'center-y': 'align.centerY',
} as const satisfies Record<AlignEdge, string>;
const LABEL_FOR: Record<AlignEdge, string> = {
  'left': 'Align Left',
  'right': 'Align Right',
  'top': 'Align Top',
  'bottom': 'Align Bottom',
  'center-x': 'Align Centers Horizontally',
  'center-y': 'Align Centers Vertically',
};
const ICON_FOR: Record<AlignEdge, IconRef> = {
  'left': icon('alignLeft'),
  'right': icon('alignRight'),
  'top': icon('alignTop'),
  'bottom': icon('alignBottom'),
  'center-x': icon('alignCenterX'),
  'center-y': icon('alignCenterY'),
};

// ---------------------------------------------------------------------------
// Shared helper for descriptor invokers
// ---------------------------------------------------------------------------

/**
 * The ops an align of the current selection commits, read through the
 * `poseDescriptor` dep; what the selection aligns to comes from `params.to`
 * (an `AlignReference`, default `'union'`). Empty when nothing would move.
 *
 * The edge every member lines up on is a world edge, so the bounds are read
 * and translated in world and each result is stored back in its own parent's
 * frame.
 */
function alignOps(
  deps: ActionDeps,
  selection: Pick<OperandsDep, 'get'>,
  scene: Scene<unknown, string, unknown>,
  edge: AlignEdge,
  params: Readonly<Partial<AlignParams>> | undefined,
): Op[] {
  const frame = scenePoseFrame(scene);
  // A key object stays put, so an item whose move would carry it is left where it is.
  const ids = independentItems(scene, frame, withoutPageStructure(scene, selection.get()))
    .filter((id) => !movesKey(scene, params?.to, id));
  const boxes = drawnBoxes(deps, frame);
  const bounds = ids.map((id) => {
    const box = boxes.aabb(id, frame.world(id));
    const node = scene.get(id);
    const plane = node && planeOf(deps.view, node.layer, scene.layers);
    return plane ? rectFromPlane(plane, box) : box;
  });
  const target = alignTargetBounds(
    bounds,
    params?.to,
    actionReferenceSources(params, deps.pointer, scene, frame, boxes, deps.view),
  );
  if (target === null) return [];
  const moves = ids.map((id, i) => ({ ids: [id], space: 'camera' as const, ...alignDeltaFor(bounds[i], target, edge) }));
  return moveEachOps(scene, moves, deps, 'Align');
}

// ---------------------------------------------------------------------------
// Static descriptors
// ---------------------------------------------------------------------------

function makeAlignAction(edge: AlignEdge): Action {
  return defineAction({
    id: ID_FOR[edge],
    label: LABEL_FOR[edge],
    icon: ICON_FOR[edge],
    group: ALIGN_GROUP,
    eligible: { capability: 'selection.transform' },
    requires: ['operands', 'scene', 'applyOps', 'geometryProjection', 'poseDescriptor', 'pointer', 'view', 'boundsIncludeStroke', 'drawnBoxes', 'transformFollowers'],
    // No default keybindings — six edges/centers don't fit a clean default
    // chord set. Wire bindings explicitly via the actions registry override map.
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const selection = deps.operands;
        const scene = deps.scene;
        if (!selection || !scene) return;
        const ops = alignOps(deps, selection, scene, edge, params);
        commitTransform(deps, scene, ops, 'Align');
      },
    },
    enabled: (deps, _at, _carried, params) => {
      const selection = deps?.operands;
      const scene = deps?.scene;
      if (!selection || !scene || selection.get().length === 0) return ActionDisabledReason.SelectionRequired;
      return transformAnswer(deps, scene, alignOps(deps, selection, scene, edge, params), 'Align');
    },
  });
}

/** Static descriptor for align-left. */
export const alignLeftAction    = makeAlignAction('left');
/** Static descriptor for align-right. */
export const alignRightAction   = makeAlignAction('right');
/** Static descriptor for align-top. */
export const alignTopAction     = makeAlignAction('top');
/** Static descriptor for align-bottom. */
export const alignBottomAction  = makeAlignAction('bottom');
/** Static descriptor for align-center-x. */
export const alignCenterXAction = makeAlignAction('center-x');
/** Static descriptor for align-center-y. */
export const alignCenterYAction = makeAlignAction('center-y');

