/**
 * What makes an edge label grabbable, so a drag can move it along and beside
 * its edge (`moveLabelAction`).
 *
 * Built the way the route handles are: rect regions with no paint, composed
 * into a layer whose id is the kind a press reports. A region is in world, with
 * a `null` `targetId`, unless the label's parents turn or scale it; then it
 * names the label, so the frame the canvas draws the label in turns it too.
 */
import {
  axisAlignedBounds, composeAffordanceLayer, type Affordance, type AffordanceRegion, type RenderLayer, type AnyScene,
} from '@weasel-js/core';
import type { CursorSpec } from '@weasel-js/cursor';
import type { NodeId } from '@weasel-js/routing';
import { createPart } from '@weasel-js/registry';
import { boxIndex, boxesMeeting, keyedIndex, type BoxIndex } from './keyedIndex';
import { diagramLabelOf, type DiagramLabel } from './labelTrait';
import { carried, labelPlaceOf } from './labelPlace';
import { payloadOf } from './payload';
import {
  poseFrameInverseOf, rectContainsPoint, type FramedRect as Bounds, type Path, type Point as Vec2,
} from '@weasel-js/geom';

/** The layer id the label regions are composed into. */
export const LABEL_DRAG_LAYER_ID = 'diagram-edge-labels';

/** The affordance kind a press on an edge label reports. */
export const LABEL_DRAG_AFFORDANCE_KIND = `layer:${LABEL_DRAG_LAYER_ID}` as const;

/** What a press on an edge label hands the label actions, as the hit's `payload`. */
export interface LabelScratch {
  targetId: string;
  labelId: string;
  edgeId: string;
}

/** Read a label press's scratch back off the hit an action was handed. */
export function labelScratchOf(hit: unknown): LabelScratch | null {
  const payload = payloadOf(hit) as LabelScratch | undefined;
  return payload !== undefined && typeof payload.labelId === 'string' && typeof payload.edgeId === 'string'
    ? payload : null;
}

/** A label a press can pick up: its box and its edge's route as the document places them, in world. */
export interface DraggableLabel {
  labelId: string;
  edgeId: string;
  /** Where the label is drawn: its world box before any turn its parents give it, and that turn as `rotation` and
   *  `transform` about the box's center. */
  box: Bounds;
  path: Path;
}

/** Whether an edit may touch a label: neither it nor its edge is locked, and it is not hidden. */
export const labelEditable = (scene: AnyScene, labelId: NodeId, edgeId: NodeId): boolean =>
  !scene.isLocked(labelId) && !scene.isLocked(edgeId) && !scene.isHidden(labelId);

/** A label an edit may touch, and the one edge it stands on. */
export interface EditableLabel {
  labelId: NodeId;
  edgeId: NodeId;
  label: DiagramLabel;
}

/** Every label in `scene`, in render order, locked and hidden ones too: a node carrying the
 *  label trait on exactly one edge. With `edges`, only the labels on those edges. */
export function* edgeLabels(
  scene: AnyScene, edges?: ReadonlySet<string>,
): Iterable<EditableLabel> {
  for (const node of scene.renderOrderNodes()) {
    const label = diagramLabelOf(node);
    if (label === null) continue;
    const deps = node.dependsOn;
    if (!Array.isArray(deps) || deps.length !== 1) continue;
    const edgeId = deps[0] as NodeId;
    if (edges !== undefined && !edges.has(edgeId)) continue;
    yield { labelId: node.id, edgeId, label };
  }
}

/** The {@link edgeLabels} that `labelEditable` passes. */
export function* editableLabels(
  scene: AnyScene, edges?: ReadonlySet<string>,
): Iterable<EditableLabel> {
  for (const found of edgeLabels(scene, edges)) {
    if (labelEditable(scene, found.labelId, found.edgeId)) yield found;
  }
}

/** A label as it is drawn, whether or not an edit may touch it. */
interface ShownLabel extends DraggableLabel {
  editable: boolean;
}

/** Every label in `scene` that is not hidden and whose edge derives a path, in render order. */
function* shownLabels(scene: AnyScene): Iterable<ShownLabel> {
  for (const { labelId, edgeId } of edgeLabels(scene)) {
    if (scene.isHidden(labelId)) continue;
    const place = labelPlaceOf(scene, labelId, edgeId);
    if (place === null) continue;
    yield { labelId, edgeId, box: place.worldBox, path: place.worldPath, editable: labelEditable(scene, labelId, edgeId) };
  }
}

/** Every editable label in `scene` whose edge derives a path, in render order. */
export function* draggableLabels(scene: AnyScene): Iterable<DraggableLabel> {
  for (const { editable, ...label } of shownLabels(scene)) {
    if (editable) yield label;
  }
}

/** Each scene's shown labels, boxed. Read from document poses with view scroll. */
const labelIndexOf = createPart((scene: AnyScene): () => { labels: ShownLabel[]; boxes: BoxIndex } | null =>
  keyedIndex(
    () => (typeof scene.getVersion === 'function' ? [scene.getVersion(), scene.scroll?.getGeneration()] : undefined),
    () => {
      const labels = [...shownLabels(scene)];
      return {
        labels,
        boxes: boxIndex(labels.map(({ box }) => {
          const b = axisAlignedBounds(box);
          return [
            Math.min(b.x, b.x + b.width), Math.min(b.y, b.y + b.height),
            Math.max(b.x, b.x + b.width), Math.max(b.y, b.y + b.height),
          ] as const;
        })),
      };
    },
  ));

/** The shown labels whose box can hold `at`, in render order: every one, without an index. */
function labelsAt(scene: AnyScene, at: Vec2): Iterable<ShownLabel> {
  const built = labelIndexOf(scene)();
  const near = built && boxesMeeting(built.boxes, at.x, at.y, at.x, at.y);
  if (!built || !near) return shownLabels(scene);
  return near.map((i) => built.labels[i]!);
}


/** Whether the label drawn at `box` covers world point `at`. */
function holds(box: Bounds, at: Vec2): boolean {
  const unturned = box.rotation || box.transform ? poseFrameInverseOf(box) : null;
  if ((box.rotation || box.transform) && unturned === null) return false;
  const p = carried(unturned, at);
  return rectContainsPoint(box, p.x, p.y);
}

/** The topmost of `labels` whose box holds `at`. */
function topmost<L extends DraggableLabel>(labels: Iterable<L>, at: Vec2): L | null {
  let found: L | null = null;
  for (const label of labels) {
    if (holds(label.box, at)) found = label;
  }
  return found;
}

/** The label drawn topmost at `at`, `editable` or not. */
export const shownLabelAt = (scene: AnyScene, at: Vec2): { labelId: string; edgeId: string; editable: boolean } | null =>
  topmost(labelsAt(scene, at), at);

/** The label a press at `at` picks up: the one drawn topmost there, and only if an edit may touch it. A locked label
 *  drawn over an editable one takes the press and gives nothing, as it does for a double-click (`edgeUnder`). */
function draggableAt(scene: AnyScene, at: Vec2): DraggableLabel | null {
  const top = topmost(labelsAt(scene, at), at);
  if (top === null || !top.editable) return null;
  const { editable: _e, ...label } = top;
  return label;
}

/** The label a press at `at` picks up ({@link draggableAt}), as its press scratch. */
export function labelUnder(scene: AnyScene, at: Vec2): LabelScratch | null {
  const found = draggableAt(scene, at);
  return found && { targetId: found.labelId, labelId: found.labelId, edgeId: found.edgeId };
}

function createLabelDragAffordance(scene: AnyScene, cursor: CursorSpec): Affordance {
  const regionsOf = (labels: Iterable<DraggableLabel>): readonly AffordanceRegion[] => {
    const out: AffordanceRegion[] = [];
    for (const { labelId, edgeId, box } of labels) {
      out.push({
        id: labelId,
        // The canvas's bounds of the label carry the turn; a rect in world can't.
        targetId: box.rotation || box.transform ? labelId : null,
        shape: { kind: 'rect', x: box.x, y: box.y, width: box.width, height: box.height },
        cursor,
        strength: 'exclusive',
        claimedKinds: ['pointer'],
        bind: () => ({ initialScratch: { targetId: labelId, labelId, edgeId } satisfies LabelScratch }),
      });
    }
    return out;
  };
  return {
    id: LABEL_DRAG_LAYER_ID,
    regions: () => regionsOf(draggableLabels(scene)),
    regionsAt: (_state, wx, wy) => {
      const found = draggableAt(scene, { x: wx, y: wy });
      return regionsOf(found === null ? [] : [found]);
    },
  };
}

/** The composed layer, for `CanvasExtensionApi.registerLayer`. Register it
 *  before the port layer: the last registered is hit first, and a port or a
 *  route handle must win over a label beside it. */
export function createLabelDragLayer(
  scene: AnyScene,
  opts: { cursor?: CursorSpec } = {},
): RenderLayer<unknown> {
  return composeAffordanceLayer(
    LABEL_DRAG_LAYER_ID,
    'Diagram edge labels',
    [createLabelDragAffordance(scene, opts.cursor ?? 'move')],
  ) as unknown as RenderLayer<unknown>;
}
