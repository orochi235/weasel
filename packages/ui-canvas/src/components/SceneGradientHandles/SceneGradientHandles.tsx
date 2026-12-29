import { useState, type ReactElement, type RefObject } from 'react';
import { paintToLocalUnits, paintToBoundsUnits } from '@weasel-js/renderer';
import {
  isGradientPaint, resolveFill, resolveStroke, type Paint, type PaintUnits, type GradientPaint, type Stroke, type Fill, type Inherit,
} from '@weasel-js/paint';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { type View } from '@weasel-js/geom';
import { isMeshGradientPaint, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import {
  asNodeId,
  useNodeOverlayFrame,
  type NodeOverlayFrame,
  type OverlayPoint,
  type RectPose,
  type Scene,
} from '@weasel-js/core';
import { useActionEdit } from '@weasel-js/ui/components/ActionEdit';
import { MeshHandles } from '@weasel-js/ui/components/MeshEditor';
import { GradientHandles } from '@weasel-js/ui/components/GradientEditor';
import type { PaintSlot } from '@weasel-js/paint';
import '@weasel-js/paint-kinds/mesh';

/** What `SceneGradientHandles` reads off a node. Every field is optional, so
 *  any richer app data shape satisfies it. */
export interface PaintedNodeData {
  fill?: Fill | Inherit | null;
  stroke?: Stroke | Inherit | null;
}

/** Props for {@link SceneGradientHandles}. */
export interface SceneGradientHandlesProps<
  TData extends PaintedNodeData,
  TLayer extends string,
  TPose extends RectPose,
> {
  scene: Scene<TData, TLayer, TPose>;
  /** The element the overlay is positioned in. Must be the canvas's own box,
   *  or the handles land somewhere other than the paint. */
  containerRef: RefObject<HTMLElement | null>;
  /** The node whose paint is being edited, and the one a drag writes to, whatever the selection holds. */
  nodeId: string | null | undefined;
  /** Which of the node's two paints these handles move. */
  slot: PaintSlot;
  /** Current viewport; a thunk is re-read per projection. See
   *  `useNodeOverlayFrame`. */
  view?: View | (() => View);
  className?: string;
}

/**
 * Scene-aware paint handles: on-canvas geometry handles for the gradient in
 * one node's `fill` or `stroke` — `GradientHandles` for the three ramps,
 * `MeshHandles` for a mesh — committed through the `setFill` / `setStroke`
 * actions, on `nodeId` alone, as a single undo entry per drag. A canceled drag cancels the action,
 * and so does unmounting the overlay while a handle is held.
 *
 * Renders nothing unless the targeted slot holds a gradient or a mesh. A drag
 * keeps the paint in the units it is stored in, and the handles project it
 * through that space's own frame: `'bounds'` is resolved onto the node's box
 * and every edit normalized back to fractions of it; `'local'` is the box's
 * frame the renderer draws the node in, turned with the node; `'world'` goes
 * through the view alone; and `'screen'`, as absent `units` is, is the
 * surface's own pixels.
 */
export function SceneGradientHandles<
  TData extends PaintedNodeData,
  TLayer extends string,
  TPose extends RectPose,
>(props: SceneGradientHandlesProps<TData, TLayer, TPose>): ReactElement | null {
  // The target is the node and slot in this scene, edited through this actions registry: a new scene or registry
  // is another target even under the same id, so it remounts the handles and a held drag is canceled.
  const registry = useActionsRegistry();
  const [owner, setOwner] = useState({ scene: props.scene as object, registry, generation: 0 });
  let generation = owner.generation;
  if (owner.scene !== props.scene || owner.registry !== registry) {
    generation += 1;
    setOwner({ scene: props.scene, registry, generation });
  }
  return <TargetGradientHandles key={JSON.stringify([generation, props.nodeId, props.slot])} {...props} />;
}

function TargetGradientHandles<
  TData extends PaintedNodeData,
  TLayer extends string,
  TPose extends RectPose,
>(props: SceneGradientHandlesProps<TData, TLayer, TPose>): ReactElement | null {
  const { scene, containerRef, nodeId, slot, view, className } = props;
  const frame = useNodeOverlayFrame(scene, containerRef, nodeId, { view });
  if (!frame || nodeId == null) return null;
  const target = asNodeId(nodeId);
  const paint = !scene.isHidden(target) ? paintOf(scene, target, slot) : null;
  if (!paint) return null;
  return <PaintHandles paint={paint} frame={frame} target={target} slot={slot}
    className={className} locked={scene.isLocked(target)} />;
}

function PaintHandles({ paint, frame, target, slot, className, locked }: {
  paint: Paint;
  frame: NodeOverlayFrame;
  target: ReturnType<typeof asNodeId>;
  slot: PaintSlot;
  className?: string;
  locked: boolean;
}): ReactElement | null {
  const space = paintSpace(paint, frame);
  const edit = useActionEdit(slot === 'fill' ? 'setFill' : 'setStroke', (next: Paint) => {
    const written = space.write(next);
    return written ? { paint: written, ids: [target] } : null;
  }, space.read(paint));
  const { shown, ...callbacks } = edit;
  const common = {
    toScreen: space.toScreen,
    toLocal: space.toLocal,
    width: frame.width,
    height: frame.height,
    className,
    disabled: locked || space.held === true,
    controlledPreview: true,
    ...callbacks,
  };

  if (isGradientPaint(paint)) {
    return <GradientHandles value={shown as GradientPaint} {...common} />;
  }
  if (isMeshGradientPaint(paint)) {
    const mesh = shown as unknown as MeshGradientPaint;
    // Still in the bounds frame means the mesh kind has not loaded, and
    // handles drawn now would sit in fractions of the box.
    if (mesh.units === 'bounds') return null;
    return <MeshHandles value={mesh} {...common} />;
  }
  return null;
}

/** How the handles see a paint stored in `units`: what they are handed (`read`), what an edit writes back in the
 *  stored units (`write`), and the projection between that geometry and overlay pixels. */
interface PaintSpace {
  held?: boolean;
  read: (paint: Paint) => Paint;
  write: (next: Paint) => Paint | null;
  toScreen: (p: OverlayPoint) => OverlayPoint;
  toLocal: (p: OverlayPoint) => OverlayPoint;
}

function paintSpace(stored: Paint, frame: NodeOverlayFrame): PaintSpace {
  const raw = unitsOf(stored);
  // Absent `units` is `'screen'`, as the renderer reads it.
  const units: PaintUnits = raw ?? 'screen';
  if (units === 'bounds') {
    const { width, height } = frame.box;
    const flat = width === 0 || height === 0;
    return {
      held: flat && (!isGradientPaint(stored) || (width === 0 && height === 0)),
      read: (paint) => paintToLocalUnits(paint, frame.box),
      write: (next) => writeBounds(stored, next, frame.box),
      toScreen: frame.toScreen,
      toLocal: frame.toLocal,
    };
  }
  const keep = { read: (paint: Paint) => paint, write: (next: Paint) => inUnits(next, raw) };
  // The renderer draws a node in its unrotated box's frame, wrapped in the pose's turn: the frame's own projection.
  if (units === 'local') return { ...keep, toScreen: frame.toScreen, toLocal: frame.toLocal };
  if (units === 'world') {
    return { ...keep, toScreen: frame.worldToScreen, toLocal: frame.screenToWorld };
  }
  // The overlay is the canvas's own box, so its pixels are the surface's.
  return { ...keep, toScreen: (p) => p, toLocal: (p) => p };
}

function writeBounds(stored: Paint, next: Paint, box: NodeOverlayFrame['box']): Paint | null {
  const { x, y, width, height } = box;
  if (width !== 0 && height !== 0) {
    const bounds = paintToBoundsUnits(next, box);
    return unitsOf(bounds) === 'bounds' ? bounds : null;
  }
  if ((width === 0 && height === 0) || !isGradientPaint(stored) || !isGradientPaint(next)) return null;
  const coordinate = (previous: OverlayPoint, point: OverlayPoint): OverlayPoint => ({
    x: width === 0 ? previous.x : (point.x - x) / width,
    y: height === 0 ? previous.y : (point.y - y) / height,
  });
  if (stored.kind === 'linear-gradient' && next.kind === stored.kind) {
    return { ...next, from: coordinate(stored.from, next.from), to: coordinate(stored.to, next.to), units: 'bounds' };
  }
  if (stored.kind === 'radial-gradient' && next.kind === stored.kind) {
    return { ...next, center: coordinate(stored.center, next.center), radius: next.radius * Math.SQRT2 / Math.hypot(width, height), units: 'bounds' };
  }
  if (stored.kind === 'conic-gradient' && next.kind === stored.kind) {
    return { ...next, center: coordinate(stored.center, next.center), units: 'bounds' };
  }
  return null;
}

/** The `units` a paint states, if any. */
function unitsOf(paint: Paint): PaintUnits | undefined {
  return 'units' in paint ? paint.units : undefined;
}

/** `next` with the `units` the stored paint had, absent staying absent: an edit never moves a paint to another space. */
function inUnits(next: Paint, units: PaintUnits | undefined): Paint {
  if (unitsOf(next) === units) return next;
  if (units !== undefined) return { ...next, units } as Paint;
  const { units: _dropped, ...rest } = next as Paint & { units?: PaintUnits };
  return rest as Paint;
}

function paintOf<TData extends PaintedNodeData, TLayer extends string, TPose extends RectPose>(
  scene: Scene<TData, TLayer, TPose>,
  nodeId: string | null | undefined,
  slot: PaintSlot,
): Paint | null | undefined {
  if (nodeId == null) return undefined;
  const data = (scene.nodes as ReadonlyMap<string, { data: TData }>).get(nodeId)?.data;
  if (!data) return undefined;
  // An inherited paint is its container's, and is edited there.
  return slot === 'fill' ? resolveFill(data.fill)?.paint : resolveStroke(data.stroke)?.paint;
}
