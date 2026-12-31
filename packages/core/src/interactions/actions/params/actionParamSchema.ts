/**
 * The params the kit's own actions read, merged into routing's
 * `ActionParamSchema` so `<SceneCanvas tune>` types them. An action that
 * reads params gets its entry here, beside the others.
 */
import type { DragSample, ImmediateParams, WorldPoint } from '@weasel-js/routing';
import type { IngestItem } from '@weasel-js/gestures';
import type { LassoHitMode } from 'core/adapters/types';
import type { RunLifecycleOptions } from '../transforms/runLifecycle';
import type { DragPanParams } from '../defaults/viewportDragPan';
import type { Paint, VertexWidth } from '@weasel-js/paint';
import type { EditAnchorsParams } from '../edit-anchors/params';
import type { SetAnchorFieldParams } from 'domains/paths/useAnchorFields';
import type { LayoutDropTargetMode } from '../../../layout/types';

/** A nudge action's params: the small or the big step. */
export type NudgeParams = { magnitude: 'small' | 'big' };
/** `insert`'s and `place`'s params: the kind of node to make, `'rect'` by default, and whatever else the node
 *  factory for that kind reads — a polygon's `sides`, a star's `points`, a sticky's look. */
export type InsertParams = { kind?: string; samples?: ReadonlyArray<DragSample>; [param: string]: unknown };
/** `place`'s params: an insert's, the size of the node to center on the click, and where the click landed. */
export type PlaceParams = InsertParams & { size?: { width: number; height: number } } & Pick<ImmediateParams, 'world' | 'mods'>;
/** The params of an action stepping a tool's count option: a key binding's `delta`, or a wheel's `deltaY` and
 *  `deltaMode`, counted as travel. */
export type CountStepParams = { delta?: number } & Pick<ImmediateParams, 'deltaY' | 'deltaMode'>;
/** `setFillOpacity`'s and `setStrokeOpacity`'s params: the paint's opacity, 0..1. */
export type OpacityParams = { alpha01?: number; ids?: readonly string[] };
/** `viewport.zoom`'s params: the zoom a binding asks for, and the wheel or pinch it read. */
export type ViewportZoomParams = { kind?: 'wheel' | 'pinch' | 'in' | 'out' | 'reset' | 'fit' } &
  Pick<ImmediateParams, 'clientX' | 'clientY' | 'deltaY' | 'scale'>;
/** A wheel scroll's params: the axis it is held to, whether Shift turned it across, and the wheel's deltas. */
export type WheelScrollParams = { axis?: 'both' | 'x' | 'y'; swapAxis?: boolean } & Pick<ImmediateParams, 'deltaX' | 'deltaY'>;
/** The params of a click picking what is under it. */
export type PickParams = Pick<ImmediateParams, 'world' | 'mods' | 'viewId' | 'pressId'>;
/** Allowed values for `move`'s `reparentOnDrop` param. `'off'` (the default) translates only. `'top'` lands the
 *  moved node at the top of the container under the cursor. `'above'` lands it immediately above the hit sibling
 *  in z-order (falling back to `'top'` when the hit is itself a container or shares no parent with the moved node). */
export type ReparentOnDrop = 'off' | 'top' | 'above';
/** Allowed values for `move`'s `swapOnDrop` param. `'off'` (the default) never swaps. `'dwell'` arms a swap when
 *  one dragged node is held still for a second over a node it may trade places with (`swappable`), and a release
 *  while armed trades them. */
export type SwapOnDrop = 'off' | 'dwell';
/** `move`'s params: its history and lifecycle, where a drop lands the moved nodes, whether it swaps them, and
 *  the ids a drag carries. */
export type MoveParams = RunLifecycleOptions & {
  reparentOnDrop?: ReparentOnDrop;
  /** Which layout container takes the drop when several contain the drop point, for both the drag-time reflow
   *  preview and the commit. Default `'innermost'`. */
  layoutDropTarget?: LayoutDropTargetMode;
  swapOnDrop?: SwapOnDrop;
  expandIds?: (ids: string[]) => string[];
};
/** `rotate`'s params: its history and lifecycle, and the pivot a multi-selection turns about. */
export type RotateParams = RunLifecycleOptions & { pivot?: 'each' | 'union' };
/** The params of an action finishing a path being drawn: `viaDoubleClick` when a double-click finished it, whose
 *  first click placed a point to take back. */
export type FinishPathParams = { viaDoubleClick?: boolean };
/** `setFill`'s and `setStroke`'s params: a hex color, or a whole paint, which shadows the color. `ids` names the
 *  nodes to paint in place of the selection. */
export type PaintParams = { color?: string; paint?: Paint | null; ids?: readonly string[] };
/** `ingest`'s params: what a drop or a paste brings and where it landed. */
export type IngestParams = { items?: readonly IngestItem[]; world?: WorldPoint };

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    'nudge.up': NudgeParams;
    'nudge.down': NudgeParams;
    'nudge.left': NudgeParams;
    'nudge.right': NudgeParams;
    'tool.activate': { toolId: string };
    insert: InsertParams;
    place: PlaceParams;
    'insert.rotate': Pick<ImmediateParams, 'deltaX' | 'deltaY'>;
    'polygon.adjustSides': CountStepParams;
    'star.adjustPoints': CountStepParams;
    lassoSelect: { mode?: LassoHitMode; minVertexSpacing?: number };
    move: MoveParams;
    rotate: RotateParams;
    'viewport.dragPan': DragPanParams;
    ingest: IngestParams;
    'clipboard.pasteEvent': IngestParams;
    'clipboard.paste': Pick<ImmediateParams, 'world'>;
    'viewport.wheelPan': WheelScrollParams;
    'viewport.zoom': ViewportZoomParams;
    'container.scroll': WheelScrollParams & Pick<ImmediateParams, 'world'>;
    'select.pick': PickParams;
    'select.deep': PickParams;
    'select.collapseDeferred': Pick<ImmediateParams, 'mods'>;
    'group.enter': Pick<ImmediateParams, 'world' | 'press' | 'viewId' | 'pressId'>;
    'group.leave': Pick<ImmediateParams, 'world' | 'viewId'>;
    'eyedropper.pick': Pick<ImmediateParams, 'press'>;
    /** `to` is the older spelling of `end`. */
    'present.step': { by?: number; end?: 'first' | 'last'; to?: 'first' | 'last' };
    'present.go': { to?: string | number; end?: 'first' | 'last' };
    setFill: PaintParams;
    setStroke: PaintParams;
    setFillOpacity: OpacityParams;
    setStrokeOpacity: OpacityParams;
    /** `ids`, as for every paint action, names the nodes to edit in place of the selection. */
    setStrokeWidth: { width?: number; vertexWidths?: readonly VertexWidth[] | null; ids?: readonly string[] };
    setVertexColor: { index?: number; rgba?: readonly [number, number, number, number] | null; ids?: readonly string[] };
    editAnchors: EditAnchorsParams;
    setAnchorField: SetAnchorFieldParams;
  }
}

export type { ActionParamSchema, ActionTunings } from '@weasel-js/routing';
