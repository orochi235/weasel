/**
 * Moving an edge label along and beside its edge.
 *
 * The label layer (`createLabelDragLayer`) claims the press; this action moves the
 * label. The drag previews the label's own data at the station the pointer
 * proposes, and the pose that data derives, so the preview stands where the
 * commit will.
 */
import type { Action, InvocationCtx, OngoingHandle } from '@weasel-js/core';
import type { Path, Vec2 } from '@weasel-js/core/math';
import type { Affine } from '@weasel-js/geom';
import { LABEL_PLACEMENT, diagramLabelOf, draggedLabel, type DiagramLabel, type LabelDragSpot } from './labelTrait';
import type { LabelSize } from './labels/extent';
import { labelCenter, labelSpotAt } from './labels/station';
import { labelEditable, labelScratchOf } from './labelDragLayer';
import { carried, labelPlaceOf } from './labelPlace';
import { AUTO_LAYOUT_FRAME } from './layoutFrame';

/** The action that drags an edge label. */
export const MOVE_LABEL_ACTION_ID = 'diagram.moveLabel';

/** A label placed: where a drag left it on its edge, which records where it stood before (`draggedFrom`); or, for
 *  Reset label, where it stood before its first drag, without that record, and `null` when that placement was inherited. */
export interface LabelEdit {
  labelId: string;
  edgeId: string;
  placement: DiagramLabel | null;
}

/** Options for {@link createMoveLabelAction}. */
export interface MoveLabelOptions {
  /** Defaults to {@link commitLabelToScene} against `deps.scene`. */
  commit?: (edit: LabelEdit, ctx: InvocationCtx) => void;
  id?: string;
}

/** The placement a drag leaves: `data`'s label pinned at `spot`. The preview and the commit both come through here,
 *  so they agree on where the label stood before (`draggedFrom`). */
const placementAt = (data: unknown, spot: LabelDragSpot): DiagramLabel =>
  draggedLabel(diagramLabelOf({ data }) ?? LABEL_PLACEMENT, spot);

/** `data` with its label trait set where `placement` says. */
function placedData(data: unknown, placement: DiagramLabel): Record<string, unknown> {
  const record = data as Record<string, unknown>;
  return { ...record, diagram: { ...(record.diagram as Record<string, unknown>), label: placement } };
}

/** `data` with its label trait at `spot`, owned by the author from now on:
 *  placement's `placed` is dropped, and placement won't move it again. The
 *  label remembers where it stood before its first drag, for Reset label. */
export function movedLabelData(data: unknown, spot: LabelDragSpot): Record<string, unknown> {
  return placedData(data, placementAt(data, spot));
}

/** The default commit: the label's placement in `data.diagram.label`, as one
 *  history entry labeled "Reset label" where it drops the record of a drag
 *  (`draggedFrom`) or is `null`, and "Move label" otherwise. */
export function commitLabelToScene(edit: LabelEdit, ctx: InvocationCtx): void {
  const scene = ctx.deps.scene;
  const node = scene?.get(edit.labelId as never);
  const was = node === undefined ? null : diagramLabelOf(node);
  if (scene === undefined || node === undefined || was === null) return;
  const placement = edit.placement ?? was.draggedFrom ?? LABEL_PLACEMENT;
  const reset = edit.placement === null || (was.draggedFrom !== undefined && placement.draggedFrom === undefined);
  scene.batch(reset ? 'Reset label' : 'Move label', () => {
    scene.update(node.id, { data: placedData(node.data, placement) as never });
  });
}

/** What a label drag keeps from its press: whose label it is, and where on it the pointer took hold. */
interface LabelPress {
  labelId: string;
  edgeId: string;
  /** The label's center less the press point, in the label's parent's frame. */
  grab: Vec2;
  deps: InvocationCtx['deps'];
}

/** The label and its edge as the document holds them now, in the label's parent's frame: the frame its pose is stored
 *  in and its placement is read in, so a parent that scales it scales its offset too. */
interface LabelNow {
  data: unknown;
  pose: unknown;
  size: LabelSize;
  center: Vec2;
  path: Path;
  /** World to that frame; `null` where they are the same. */
  toLocal: Affine | null;
}

/** The label `labelId` on edge `edgeId` as `scene` holds it now, or `null` while an edit may not move it: either is gone
 *  or locked, the label is hidden, the edge derives no path, or the label's parent frame is singular. */
function labelNow(scene: InvocationCtx['deps']['scene'], labelId: string, edgeId: string): LabelNow | null {
  const node = scene?.get(labelId as never);
  if (scene === undefined || node === undefined || diagramLabelOf(node) === null) return null;
  if (!labelEditable(scene as never, labelId as never, edgeId as never)) return null;
  const place = labelPlaceOf(scene as never, labelId, edgeId);
  if (place === null) return null;
  const { box } = place;
  return {
    data: node.data, pose: place.pose, path: place.path, toLocal: place.toLocal,
    center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    size: { width: box.width, height: box.height, rotation: AUTO_LAYOUT_FRAME.rotation?.(place.pose) ?? 0 },
  };
}

function pressOf(ctx: InvocationCtx): LabelPress | null {
  const pressed = labelScratchOf(ctx.drag?.affordance);
  const now = pressed === null ? null : labelNow(ctx.deps.scene, pressed.labelId, pressed.edgeId);
  if (pressed === null || now === null) return null;
  const press = carried(now.toLocal, ctx.drag?.start ?? { x: ctx.world.x, y: ctx.world.y });
  return {
    labelId: pressed.labelId, edgeId: pressed.edgeId,
    grab: { x: now.center.x - press.x, y: now.center.y - press.y },
    deps: ctx.deps,
  };
}

/** The station the label's center stands at with the pointer at world point `pointer`. */
function spotAt(p: LabelPress, now: LabelNow, pointer: Vec2): LabelDragSpot | null {
  const at = carried(now.toLocal, pointer);
  return labelSpotAt(now.path, { x: at.x + p.grab.x, y: at.y + p.grab.y }, now.size, diagramLabelOf({ data: now.data }) ?? LABEL_PLACEMENT);
}

/** The label's stored pose now, moved to where `spot` derives its center: a pose in its parent's frame, as
 *  `previewPose` answers. */
function poseAt(now: LabelNow, spot: LabelDragSpot): unknown {
  const c = labelCenter(now.path, placementAt(now.data, spot), now.size);
  return c === null ? now.pose : AUTO_LAYOUT_FRAME.translate(now.pose, c.x - now.center.x, c.y - now.center.y);
}

/** The `diagram.moveLabel` action: an ongoing drag moving one edge label along and beside its edge. */
export function createMoveLabelAction(opts: MoveLabelOptions = {}): Action {
  const { commit = commitLabelToScene } = opts;
  return {
    id: opts.id ?? MOVE_LABEL_ACTION_ID,
    label: 'Move label',
    group: 'diagram',
    requires: ['scene'],
    eligible: { mode: 'normal' },
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const p = pressOf(ctx);
        if (p === null) return {};
        // Null until the pointer moves, so a still click commits nothing.
        let pointer: Vec2 | null = null;
        let open = true;
        // Read on every call, so an edge moved, or a label locked, with the pointer still is seen at once.
        const proposed = (): { now: LabelNow; spot: LabelDragSpot } | null => {
          const now = open && pointer !== null ? labelNow(p.deps.scene, p.labelId, p.edgeId) : null;
          const spot = now === null ? null : spotAt(p, now, pointer!);
          return now === null || spot === null ? null : { now, spot };
        };
        return {
          kind: 'diagram-move-label',
          onMove(moveCtx: InvocationCtx): void {
            pointer = { x: moveCtx.world.x, y: moveCtx.world.y };
          },
          previewIds: () => (proposed() === null ? null : [p.labelId]),
          previewPose: (id) => {
            const next = id === p.labelId ? proposed() : null;
            return next === null ? null : poseAt(next.now, next.spot);
          },
          previewData: (id) => {
            const next = id === p.labelId ? proposed() : null;
            return next === null ? undefined : { base: next.now.data, value: movedLabelData(next.now.data, next.spot) };
          },
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            const moved = reason === 'commit' && pointer !== null;
            if (moved) pointer = { x: endCtx.world.x, y: endCtx.world.y };
            const final = moved ? proposed() : null;
            open = false;
            if (final !== null) {
              commit({ labelId: p.labelId, edgeId: p.edgeId, placement: placementAt(final.now.data, final.spot) }, { ...endCtx, deps: p.deps });
            }
          },
        };
      },
    },
    enabled: () => true as const,
  };
}
