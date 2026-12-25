import { useLayoutEffect, useRef, useState, type ReactElement, type RefObject } from 'react';
import { paintToLocalUnits, paintToBoundsUnits } from '@weasel-js/renderer';
import {
  isGradientPaint, resolveFill, resolveStroke, type Paint, type PaintUnits, type GradientPaint, type Stroke, type Fill, type Inherit,
} from '@weasel-js/paint';
import { useActionsRegistry, useOngoingAction } from '@weasel-js/routing/react';
import { viewScreenToWorld, viewWorldToScreen, type View } from '@weasel-js/geom';
import { isMeshGradientPaint, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import {
  useNodeOverlayFrame,
  type NodeOverlayFrame,
  type OverlayPoint,
  type RectPose,
  type Scene,
} from '@weasel-js/core';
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
  const edit = useOngoingAction(slot === 'fill' ? 'setFill' : 'setStroke');
  // An edit is open here only while a handle is held, so one still open at unmount is a drag cut short, and
  // that is a cancel. `useOngoingAction` would commit it in its own cleanup, which this layout cleanup runs
  // ahead of; the handle's unmount cancel comes after both and must not open a second edit to cancel.
  const gone = useRef(false);
  useLayoutEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      edit.cancel();
    };
  }, [edit]);

  const paint = frame ? paintOf(scene, nodeId, slot) : null;
  if (!frame || !paint) return null;
  const space = paintSpace(paint, frame, view);

  const dispatch = (next: Paint, phase: 'input' | 'commit'): void => {
    if (gone.current) return;
    const params = { paint: space.write(next), ids: [nodeId!] };
    if (phase === 'commit') edit.commit(params);
    else edit.input(params);
  };
  const common = {
    toScreen: space.toScreen,
    toLocal: space.toLocal,
    width: frame.width,
    height: frame.height,
    className,
    onInput: (next: Paint) => dispatch(next, 'input'),
    onChange: (next: Paint) => dispatch(next, 'commit'),
    onCancel: () => edit.cancel(),
  };

  if (isGradientPaint(paint)) {
    return <GradientHandles value={space.read(paint) as GradientPaint} {...common} />;
  }
  if (isMeshGradientPaint(paint)) {
    const resolved = space.read(paint) as unknown as MeshGradientPaint;
    // Still in the bounds frame means the mesh kind has not loaded, and
    // handles drawn now would sit in fractions of the box.
    if (resolved.units === 'bounds') return null;
    return <MeshHandles value={resolved} {...common} />;
  }
  return null;
}

/** How the handles see a paint stored in `units`: what they are handed (`read`), what an edit writes back in the
 *  stored units (`write`), and the projection between that geometry and overlay pixels. */
interface PaintSpace {
  read: (paint: Paint) => Paint;
  write: (next: Paint) => Paint;
  toScreen: (p: OverlayPoint) => OverlayPoint;
  toLocal: (p: OverlayPoint) => OverlayPoint;
}

function paintSpace(stored: Paint, frame: NodeOverlayFrame, view: View | (() => View) | undefined): PaintSpace {
  const raw = unitsOf(stored);
  // Absent `units` is `'screen'`, as the renderer reads it.
  const units: PaintUnits = raw ?? 'screen';
  if (units === 'bounds') {
    return {
      read: (paint) => paintToLocalUnits(paint, frame.box),
      write: (next) => paintToBoundsUnits(next, frame.box),
      toScreen: frame.toScreen,
      toLocal: frame.toLocal,
    };
  }
  const keep = { read: (paint: Paint) => paint, write: (next: Paint) => inUnits(next, raw) };
  // The renderer draws a node in its unrotated box's frame, wrapped in the pose's turn: the frame's own projection.
  if (units === 'local') return { ...keep, toScreen: frame.toScreen, toLocal: frame.toLocal };
  if (units === 'world') {
    const now = (): View => (typeof view === 'function' ? view() : view) ?? IDENTITY_VIEW;
    return { ...keep, toScreen: (p) => viewWorldToScreen(now(), p), toLocal: (p) => viewScreenToWorld(now(), p) };
  }
  // The overlay is the canvas's own box, so its pixels are the surface's.
  return { ...keep, toScreen: (p) => p, toLocal: (p) => p };
}

const IDENTITY_VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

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
