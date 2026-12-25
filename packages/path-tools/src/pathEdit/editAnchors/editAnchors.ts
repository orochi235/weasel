/**
 * `editAnchorsAction` — ongoing Action descriptor for editing polygon anchors.
 *
 *   - **Press** selects. Bare press replaces the anchor selection; Shift
 *     toggles the pressed anchor in or out of it. Pressing an anchor that
 *     is already part of a multi-anchor selection leaves the selection
 *     alone, so you can grab a set and move it.
 *   - **Drag** then moves whatever the press left selected — one anchor,
 *     or every selected anchor together. The pressed anchor snaps through
 *     the `snap` dep's `point` session, to what the drag leaves still of the
 *     path and to the canvas's targets; Shift holds it to the axes and
 *     diagonals through its press, and Ctrl suspends the snap.
 *   - **Dragging a control handle** moves just that handle, mirroring the
 *     opposite one while the anchor is smooth. Alt breaks the mirror; Shift
 *     holds the handle to the angle it had at the press, changing only its
 *     length; Mod (Cmd or Ctrl) holds its length, changing only its angle;
 *     both freeze it. The `editAnchors` dep's `handleLocks`, or else the
 *     `handleLock` param ({@link EditAnchorsParams}), holds a lock with no
 *     modifier. The lock in force draws its guide as a `polyline` overlay
 *     of role `lock`: the line, or the circle round the anchor.
 *   - **Path-edit extensions shape the drag** through their `drag`: anchors
 *     that follow an anchor drag by a share of it, where a dragged handle
 *     goes after the locks, the wheel mid-drag, and overlays of their own.
 *   - **Every frame is finished** by the dep's `finishEdit`, so what a
 *     path-edit extension keeps true holds while the drag runs.
 *   - **Under a `pathSymmetry` dep**, on a path that is its own image under
 *     some of its transforms, every image of what is dragged follows it.
 *
 * Selection lives on the `editAnchors` dep (flat anchor indices) rather
 * than in this handle's scratch, because the keyboard actions
 * (`nudgeAnchors`, `deleteAnchors`) and the overlay all need to read it
 * between gestures.
 *
 * Operational when the consumer wires the `editAnchors` dep, and
 * `buildAffordanceAt` with a `getAnchorState` thunk so the dispatcher
 * classifies anchor/control-handle hits as `anchor:N`, `controlIn:N`, or
 * `controlOut:N` affordances on pointerdown. On any other affordance `start`
 * returns `{}` so other bindings can handle the drag.
 */

import type { Action } from '@weasel-js/routing';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingOverlay, WorldPoint } from '@weasel-js/routing';
import type { EditAnchorsDep, PathEditDrag, PathEditOther } from '@weasel-js/core';
import {
  type EditAnchorsParams, editingLayer, finiteThroughout, inPlane, locksOf, pathOperationTags, SNAP_ROLES, snapMods,
} from '@weasel-js/core';
import { isAnchorOrControl, resolveParams, roleMods, roleReader, type ModifierRoles } from '@weasel-js/routing';
import {
  anchorAt,
  editAnchorSetTracked,
  moveHandleSymmetric,
  moveHandleTo,
  translateAnchorsSymmetric,
  type AnchorSet,
  type AnchorSymmetry,
  type PenAnchor,
  type PointOrigin,
} from '@weasel-js/geom';
import { pathToAnchors, samePolygon, type PolygonPath } from '@weasel-js/geom';
import { HANDLE_LOCK_ROLES, lockHandle, locksInForce, type HandlePress } from './handleDrag';
import { finishPathEditFrame, createPathEditPreview, pressedPathHolds } from './preview';
import {
  claimWheel, dragWeights, extensionDragEnds, extensionOverlays, placeHandle, runEach, startExtensionDrags,
  translateWeighted, unwindAndThrow,
} from './extensionDrags';
import { editedPathSymmetries } from './symmetry';
import { anchorDragSnap } from './dragSnap';
import {
  draggedByPress, heldSelection, parseAnchorAffordance, pressStillHolds, putBackSelection, type AnchorPart,
} from './anchorPress';

export { selectionAfterAnchorPress } from './anchorPress';
import type {} from '../../actionParamSchema';

/** Lets the link gesture commit the anchor drag and link together. */
export interface LinkableAnchorDrag extends OngoingHandle {
  editedPath?(): PolygonPath | null;
  finishLinked?(): void;
}

interface EditAnchorsScratch {
  dep: EditAnchorsDep;
  id: string;
  anchorIndex: number;
  /** `'anchor'` drags on-curve points (and their handles) by a delta.
   *  `'controlIn'` / `'controlOut'` drag one control point to an absolute
   *  world coord. */
  part: AnchorPart;
  /** Anchors this drag moves — the pressed one, or the whole anchor
   *  selection when the press landed inside it. Flat indices. */
  dragging: readonly number[];
  /** World position of the pressed anchor at drag start; the drag delta is
   *  measured from here rather than accumulated per move, so the geometry
   *  is always derived from `originPose` in one step. */
  anchorOrigin: { x: number; y: number };
  /** The anchor and the dragged control handle at the press, for a handle drag. */
  handlePress: HandlePress | null;
  /** How far the press landed from the point it grabbed, so the point follows the pointer's displacement rather
   *  than jumping under it. */
  grab: { x: number; y: number };
  /** The guide the lock in force drew at the last move. */
  guide: OngoingOverlay | null;
  /** The path-edit extensions' shares of this drag. */
  drags: readonly PathEditDrag[];
  /** The last move, to redo when an extension claims the wheel. */
  lastMove: InvocationCtx | null;
  originPose: PolygonPath;
  /** The last frame an extension could finish, as the drag made it: what the
   *  drag commits, since `applyEdit` finishes it again. */
  frame: PolygonPath;
  /** `frame` finished, which the preview shows. */
  currentPose: PolygonPath;
  /** The transforms `originPose` is its own image under, read at the press. */
  symmetries: readonly AnchorSymmetry[];
  /** Where each point of `currentPose` came from in `originPose`. */
  origins?: readonly (PointOrigin | null)[];
  /** Other nodes' world paths the finished edit moves with it. */
  others: readonly PathEditOther[];
}

const paramsOf = (opts: BindingOptions | undefined): EditAnchorsParams =>
  (resolveParams(opts?.params) ?? {}) as EditAnchorsParams;

/** Take `next` as the frame to show, finished by the dep. A frame it cannot
 *  finish is dropped, so the path stays at the last one it could. */
function track(scratch: EditAnchorsScratch, next: ReturnType<typeof editAnchorSetTracked>): void {
  if (!next) return;
  const { dep, id } = scratch;
  const done = finishPathEditFrame(dep, id, next.path, next.origins);
  if (!done) return;
  scratch.frame = next.path;
  scratch.currentPose = done.path as PolygonPath;
  scratch.others = done.others;
  scratch.origins = next.origins;
}

/** The anchor and the handle a press on `part` grabbed; null for an anchor press. */
function handlePressOf(
  origin: PenAnchor,
  part: EditAnchorsScratch['part'],
): HandlePress | null {
  const handle = part === 'controlIn' ? origin.inHandle : part === 'controlOut' ? origin.outHandle : undefined;
  return handle ? { anchor: { x: origin.x, y: origin.y }, handle: { ...handle } } : null;
}

/** Move the dragged anchors to follow `to`, and the anchors the extensions
 *  weight by their shares. A weighted drag moves no symmetric images. */
function moveAnchors(scratch: EditAnchorsScratch, to: WorldPoint): void {
  const dx = to.x - scratch.anchorOrigin.x;
  const dy = to.y - scratch.anchorOrigin.y;
  const weights = dragWeights(scratch.drags, scratch.dragging);
  track(scratch, editAnchorSetTracked(scratch.originPose, (set) => {
    if (weights) translateWeighted(set, weights, dx, dy);
    else translateAnchorsSymmetric(set, scratch.dragging, dx, dy, scratch.symmetries);
  }));
}

/** Every anchor `moveAnchors` moves: the extensions' weighted ones, else the dragged ones and their images. */
function movedAnchors(scratch: EditAnchorsScratch): Set<number> {
  const weights = dragWeights(scratch.drags, scratch.dragging);
  if (weights) return new Set([...weights].filter(([, w]) => w !== 0).map(([flat]) => flat));
  const out = new Set(scratch.dragging);
  for (const s of scratch.symmetries) for (const flat of scratch.dragging) out.add(s.partners[flat]);
  return out;
}

/** The modifiers `editAnchors` reads while it runs: Shift on the press adds
 *  to the anchor selection, Alt breaks a smooth anchor's mirror, the handle
 *  locks, and Shift holds an anchor drag to the axes and diagonals. An anchor
 *  drag also reads `snap.suspend` at its default key, Ctrl, which is not
 *  declared here because on a handle Ctrl holds the length. */
export const EDIT_ANCHORS_ROLES = {
  'selection.add': { label: 'Add to the anchor selection', keys: ['shift'] },
  'mirror.break': { label: "Break the handles' mirror", keys: ['alt'] },
  ...HANDLE_LOCK_ROLES,
  'snap.constrain': SNAP_ROLES['snap.constrain'],
} as const satisfies ModifierRoles;

const roleHeld = roleReader(EDIT_ANCHORS_ROLES);

/** Move the dragged handle toward the pointer, under the locks in force, then
 *  wherever the extensions place it. */
function moveHandle(scratch: EditAnchorsScratch, ctx: InvocationCtx, pointer: WorldPoint, params: EditAnchorsParams): void {
  const side = scratch.part === 'controlIn' ? 'in' : 'out';
  // Modifiers and held locks are read live, so either can change mid-drag.
  const held = scratch.dep.handleLocks ?? locksOf(params.handleLock);
  const locks = locksInForce(held, ctx);
  const locked = scratch.handlePress ? lockHandle(scratch.handlePress, pointer, locks) : { to: pointer, guide: null };
  scratch.guide = locked.guide;
  const to = placeHandle(scratch.drags, locked.to, { locks });
  const alt = roleHeld(ctx, 'mirror.break');
  // Each answers nothing, so a handle dragged back to where it started, or frozen there by both locks, still shows
  // there rather than at the last frame.
  const move = scratch.symmetries.length > 0
    ? (set: AnchorSet) => { moveHandleSymmetric(set, scratch.anchorIndex, side, to.x, to.y, alt, scratch.symmetries); }
    : (set: AnchorSet) => { moveHandleTo(set, scratch.anchorIndex, side, to.x, to.y, alt); };
  track(scratch, editAnchorSetTracked(scratch.originPose, move));
}

/** Static descriptor for the `editAnchors` Action. */
export const editAnchorsAction: Action & { requires: string[] } = inPlane({
  id: 'editAnchors',
  label: 'Edit Anchors',
  tags: pathOperationTags('drag'),
  defaultBinding: [{
    spec: {
      kind: 'drag',
      // Only matches drags whose pointerdown hit an anchor or control handle.
      // Ties moveAction's `selected-body` on specificity and registers after
      // it, so move declines these presses in `start`.
      target: { kindOf: isAnchorOrControl },
      mods: roleMods(EDIT_ANCHORS_ROLES),
    },
    opts: { id: 'editAnchors.drag' },
  }],
  cursor: 'pointer',
  eligible: { capability: 'anchors.edit' },
  modifierRoles: EDIT_ANCHORS_ROLES,
  requires: ['operands', 'editAnchors', 'pathSymmetry', 'snap'],
  invoker: {
    timing: 'ongoing',
    start(ctx: InvocationCtx, opts): OngoingHandle {
      const dep = ctx.deps.editAnchors;
      if (!dep) return {};

      const affordance = ctx.drag?.affordance;
      if (!affordance) {
        // No affordance hit → this drag doesn't target an anchor handle.
        // Let other bindings handle it (the handle returns {}, dispatcher moves on).
        return {};
      }

      const anchorInfo = parseAnchorAffordance(affordance.kind);
      if (!anchorInfo) {
        // Affordance is a non-anchor kind (e.g. resize handle, rotate handle).
        return {};
      }

      const { editingId } = dep;
      // World-coord polygon. For pose-as-polygon nodes this equals
      // node.pose; for data.path nodes it's pathInWorld-projected (translate +
      // rotation) so the anchor world coords match what the user clicked.
      const worldPath = dep.getEditablePath(editingId) as PolygonPath | undefined;
      if (!worldPath || worldPath.kind !== 'polygon') return {};
      // A press on another path, or on this one before it changed, is stale: decline rather than guess which anchor
      // it meant.
      if (!pressStillHolds(affordance.payload, editingId, worldPath)) return {};

      // Decode once to check the index against the geometry, for a hit that carried no pressed path, and to read
      // the press origin.
      const decoded = pathToAnchors(worldPath) as AnchorSet;
      const origin = anchorAt(decoded, anchorInfo.anchorIndex);
      if (!origin) return {};
      if (anchorInfo.part === 'controlIn' && !origin.inHandle) return {};
      if (anchorInfo.part === 'controlOut' && !origin.outHandle) return {};

      let active = false;
      // Once something else changes the path, the drag is dead until release: no preview, no overlay, no commit.
      const holds = pressedPathHolds(dep, editingId);
      // The commit hands `applyEdit` the unfinished frame, which `committed` names.
      const preview = createPathEditPreview(
        dep, editingId,
        () => (active ? { path: scratch.currentPose, origins: scratch.origins, committed: scratch.frame } : null),
        () => (active ? scratch.others : []),
      );
      if (!preview) return {};

      const baseSelection = heldSelection(dep);
      const dragging = draggedByPress(dep, anchorInfo, roleHeld(ctx, 'selection.add'));
      const handlePress = handlePressOf(origin, anchorInfo.part);
      const grabbed = handlePress?.handle ?? origin;
      const pressedAt = ctx.drag?.start ?? ctx.world;

      // What the start opens is undone if a later step of it throws: the extensions' drags it began, and the
      // anchor selection the press changed.
      let drags: PathEditDrag[] = [];
      let scratch: EditAnchorsScratch;
      let snapAnchor: ReturnType<typeof anchorDragSnap>;
      try {
        drags = startExtensionDrags(dep.extensions, {
          id: editingId,
          node: dep.getNodeShape(editingId),
          path: worldPath,
          anchors: decoded,
          part: anchorInfo.part,
          anchorIndex: anchorInfo.anchorIndex,
          dragging: anchorInfo.part === 'anchor' ? dragging : [],
          scale: ctx.deps.view?.get().scale,
          ...(ctx.deps.snap ? { snap: ctx.deps.snap } : {}),
        });
        scratch = {
          dep,
          id: editingId,
          anchorIndex: anchorInfo.anchorIndex,
          part: anchorInfo.part,
          dragging,
          anchorOrigin: { x: origin.x, y: origin.y },
          handlePress,
          grab: { x: pressedAt.x - grabbed.x, y: pressedAt.y - grabbed.y },
          guide: null,
          drags,
          lastMove: null,
          originPose: worldPath,
          frame: worldPath,
          currentPose: worldPath,
          symmetries: editedPathSymmetries(ctx.deps.pathSymmetry, editingId, decoded),
          others: [],
        };
        const pressed = scratch;
        snapAnchor = anchorDragSnap(ctx.deps.snap, {
          id: editingId, origin: pressed.anchorOrigin, originPose: worldPath, moving: () => movedAnchors(pressed),
        });
      } catch (error) {
        unwindAndThrow(error, [...extensionDragEnds(drags), () => putBackSelection(dep, anchorInfo.part, baseSelection)]);
      }

      const move = (moveCtx: InvocationCtx): void => {
        scratch.lastMove = moveCtx;
        const pointer = { x: moveCtx.world.x - scratch.grab.x, y: moveCtx.world.y - scratch.grab.y };
        if (scratch.part !== 'anchor') return moveHandle(scratch, moveCtx, pointer, paramsOf(opts));
        if (scratch.dragging.length > 0) moveAnchors(scratch, snapAnchor.at(pointer, snapMods(moveCtx)));
      };

      // Every step runs even when one before it throws, so an extension's drag is ended whatever the snap does.
      const cleanup = () => {
        active = false;
        runEach([() => snapAnchor.end(), ...extensionDragEnds(scratch.drags)]);
      };
      const handle: LinkableAnchorDrag = {
        kind: 'edit-anchors',
        autoPan: true,
        onMove(moveCtx: InvocationCtx): void {
          // Not 'pass': a dead drag still owns the gesture, it just does nothing with it.
          if (!holds()) {
            active = false;
            return;
          }
          move(moveCtx);
          active = true;
        },
        onWheel(wheelCtx: InvocationCtx): boolean {
          if (!wheelCtx.wheel || !holds() || !claimWheel(scratch.drags, wheelCtx.wheel)) return false;
          if (scratch.lastMove) move(scratch.lastMove);
          return true;
        },
        overlay(): readonly OngoingOverlay[] | null {
          if (!active) return null;
          const extra = scratch.drags.length > 0
            ? extensionOverlays(scratch.drags, pathToAnchors(scratch.currentPose) as AnchorSet)
            : [];
          const all = scratch.guide ? [scratch.guide, ...extra] : extra;
          return all.length > 0 ? all : null;
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          try {
            // The selection the press replaced numbers a path that is gone.
            if (!holds()) return;
            if (reason === 'cancel') return putBackSelection(dep, scratch.part, baseSelection);
            // A release past the last move takes the drag to where it let go, while the snap session is still open;
            // an end with no drag carries no pointer.
            if (endCtx.drag && finiteThroughout(endCtx.world)) move(endCtx);
            if (samePolygon(scratch.frame, scratch.originPose)) return;
            scratch.dep.applyEdit(scratch.id, scratch.frame, 'Edit anchors', scratch.origins);
          } finally {
            cleanup();
          }
        },
        editedPath: () => (active && holds() ? scratch.currentPose : null),
        finishLinked: cleanup,
        previewIds: preview.previewIds,
        previewPose: preview.previewPose,
        previewData: preview.previewData,
        previewRemoves: preview.previewRemoves,
      };
      return handle;
    },
  },
}, editingLayer);
