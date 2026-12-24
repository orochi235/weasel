/**
 * `useNodeOverlayFrame` — the coordinate frame a DOM overlay pinned to one
 * scene node needs: the node's world box, the projection from that box's
 * frame into overlay pixels, and the overlay's measured size.
 *
 * `toScreen` maps the node's **unrotated world box** frame, which is the
 * frame `paintToLocalUnits` resolves a `units: 'bounds'` paint into and the
 * one `pathInPoseBox` projects geometry into. The pose's rotation and
 * `transform` live in this hook, not in those: a node's stored geometry is
 * in its box by definition.
 */
import { useCallback, useInsertionEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import {
  transformPoint, invert, poseFrameOf, viewScreenToWorld, viewWorldToScreen, type Affine, type Rect,
} from '@weasel-js/geom';
import type { Node, RectPose, Scene } from '../scene/types';
import { useCanvasSize } from './useCanvasSize';
import type { View } from './view';
import { composeRectPose, composeWorldPose } from 'core/scene/composePose';
import { definesFrame, effectivePose } from 'core/scene/effectivePose';

/** Structural point, matching every other `{ x, y }` the kit passes across a
 *  boundary. */
export interface OverlayPoint {
  x: number;
  y: number;
}

/** The overlay frame for one node. `null` from the hook means there is no
 *  frame yet — no node, or nothing measured to draw it on. */
export interface NodeOverlayFrame {
  /** The node's composed world box, **unrotated**: the frame `toScreen` maps
   *  from, and the box to hand `paintToLocalUnits` / `paintToBoundsUnits`. */
  box: Rect;
  /** Node box frame → overlay pixels: the pose's rotation and `transform`,
   *  then the view. While the node is gone, or its frame or a live view flattens
   *  an axis or scales one to infinity, it and `toLocal` use the last node frame
   *  or view this hook read that had an inverse, and the other as it is now. */
  toScreen: (p: OverlayPoint) => OverlayPoint;
  /** Overlay pixels → node box frame. Inverts `toScreen`. */
  toLocal: (p: OverlayPoint) => OverlayPoint;
  /** The container's size in CSS pixels — the overlay's own box. */
  width: number;
  height: number;
}

/** Options for `useNodeOverlayFrame`. */
export interface UseNodeOverlayFrameOptions<TPose> {
  /**
   * Current viewport. A thunk is re-read on every projection, which is what
   * an uncontrolled `SceneCanvas` needs — its camera moves without a render,
   * so pass the handle's `getView`. Omit it and world units are handed
   * through as screen pixels.
   */
  view?: View | (() => View);
  /** Fold a child pose into its parent's frame. Default `composeRectPose`. */
  compose?: (parent: TPose, child: TPose) => TPose;
}

/**
 * Resolve the overlay frame for `nodeId` against `containerRef` — the element
 * the overlay is positioned in, which must be the canvas's own box for the
 * projection to land.
 *
 * Returns `null` when there is no node under `nodeId`, when the container has
 * not been measured, or when the view or the pose's `transform` collapses an
 * axis to zero or scales one to infinity.
 */
export function useNodeOverlayFrame<TData, TLayer extends string, TPose extends RectPose>(
  scene: Scene<TData, TLayer, TPose>,
  containerRef: RefObject<HTMLElement | null>,
  nodeId: string | null | undefined,
  options: UseNodeOverlayFrameOptions<TPose> = {},
): NodeOverlayFrame | null {
  const { width, height } = useCanvasSize(containerRef);
  const { view, compose } = options;
  const snapshot = () => `${scene.getVersion()}:${scene.overrides.getGeneration()}`;
  useSyncExternalStore(
    useCallback((fn: () => void) => {
      const offScene = scene.subscribe(fn);
      const offOverrides = scene.overrides.subscribe(fn);
      return () => { offScene(); offOverrides(); };
    }, [scene]),
    snapshot,
    snapshot,
  );

  const read = useCallback((): Reading => {
    const box = worldBoxOf(scene, nodeId, compose);
    return { frame: box && nodeFrameOf(box), view: invertibleView(resolveView(view)) };
  }, [scene, nodeId, compose, view]);

  // Keyed by `read`, so a mapping handed out for one node never falls back to another's.
  const lastInvertible = useRef(new WeakMap<() => Reading, Reading>());

  /** Keeps each half of `live` that inverts, and answers the last of each that did. */
  const remember = useCallback((live: Reading): Reading => {
    const last = lastInvertible.current.get(read);
    const kept = { frame: live.frame ?? last?.frame ?? null, view: live.view ?? last?.view ?? null };
    lastInvertible.current.set(read, kept);
    return kept;
  }, [read]);

  // The commit that handed out toScreen and toLocal published both halves, so neither is null.
  const mapping = useCallback(() => remember(read()) as Projection, [remember, read]);

  const toScreen = useCallback((p: OverlayPoint): OverlayPoint => forward(mapping(), p), [mapping]);
  const toLocal = useCallback((p: OverlayPoint): OverlayPoint => backward(mapping(), p), [mapping]);

  const box = worldBoxOf(scene, nodeId, compose);
  const live = width !== 0 && height !== 0 ? read() : null;
  useInsertionEffect(() => {
    if (live) remember(live);
  });

  if (!box || !live?.frame || !live.view) return null;
  return { box: { x: box.x, y: box.y, width: box.width, height: box.height }, toScreen, toLocal, width, height };
}

function resolveView(view: View | (() => View) | undefined): View | undefined {
  return typeof view === 'function' ? view() : view;
}

function worldBoxOf<TData, TLayer extends string, TPose extends RectPose>(
  scene: Scene<TData, TLayer, TPose>,
  nodeId: string | null | undefined,
  compose: ((parent: TPose, child: TPose) => TPose) | undefined,
): TPose | null {
  if (nodeId == null) return null;
  const nodes = scene.nodes as ReadonlyMap<string, Node<TData, TLayer, TPose>>;
  if (!nodes.has(nodeId)) return null;
  // `effectivePose`, not `node.pose`: an overlay tracks what the renderer
  // draws, and a gesture override or a derived pose is exactly the difference.
  const adapter = {
    getPose: (id: string) => effectivePose(scene, nodes.get(id)!),
    getParent: (id: string) => nodes.get(id)?.parent ?? null,
    definesFrame: (id: string) => {
      const node = nodes.get(id);
      return node === undefined || definesFrame(node);
    },
  };
  return composeWorldPose(adapter, nodeId, compose ?? composeRectPose);
}

/** Node box frame → world, and back; `null` for a box with no frame of its own. */
interface NodeFrame {
  toWorld: Affine | null;
  fromWorld: Affine | null;
}

/** What `toScreen` maps through: the node's frame, then world → overlay pixels as
 *  `(world − view) × view.scale`. Kept as two steps: one matrix would add two values the
 *  size of `world × scale` and lose whole pixels far from the origin. */
interface Projection {
  frame: NodeFrame;
  view: View;
}

/** A projection as read now, each half `null` where it has no inverse, or the node is gone. */
interface Reading {
  frame: NodeFrame | null;
  view: View | null;
}

const NO_FRAME: NodeFrame = { toWorld: null, fromWorld: null };
const IDENTITY_VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function nodeFrameOf(box: RectPose): NodeFrame | null {
  const toWorld = poseFrameOf(box);
  if (!toWorld) return NO_FRAME;
  const fromWorld = invert(toWorld);
  return fromWorld && { toWorld, fromWorld };
}

function invertibleView(view: View = IDENTITY_VIEW): View | null {
  const { x, y, scale } = view;
  return [x, y, scale.x, scale.y, 1 / scale.x, 1 / scale.y].every(Number.isFinite) ? view : null;
}

function forward({ frame, view }: Projection, p: OverlayPoint): OverlayPoint {
  const [x, y] = frame.toWorld ? transformPoint(frame.toWorld, p.x, p.y) : [p.x, p.y];
  return viewWorldToScreen(view, { x, y });
}

function backward({ frame, view }: Projection, p: OverlayPoint): OverlayPoint {
  const w = viewScreenToWorld(view, p);
  if (!frame.fromWorld) return { x: w.x, y: w.y };
  const [x, y] = transformPoint(frame.fromWorld, w.x, w.y);
  return { x, y };
}
