import { operandMethods, unionAabb, fixedCornerOf, framedBounds, visualBoundsViaDescriptor, type PoseDescriptor } from '@weasel-js/core/engine';
import type { InvocationCtx } from '@weasel-js/routing';
import { localToWorld, pointerStateOf, sceneGestureFrames, carryPose, invertPlane, planeOf, shapeSources } from '@weasel-js/core';
import { moveGestureAdapter } from '../move/gestureAdapter';
import type { NodeId, Scene, Bounds, GestureReaders, BoundsConstraint, GestureContext, ResizeAnchor } from '@weasel-js/core';
import type { ResizePolicy, PoseFrame, DrawnBoxes } from '@weasel-js/core/engine';
import { boxFrame } from './boxFrame';
import type { ResizeBox } from './session';
import {
  inkExtentsBetween,
  isNoInkExtents,
  NO_INK_EXTENTS,
  outsetBox,
  type InkExtents,
} from '@weasel-js/core';

const IDENTITY_EXPAND = (ids: string[]) => ids;

/** The `resizePolicy` dep's rules, or the defaults when it is unsourced. */
export function resolvePolicy(dep: ResizePolicy<unknown> | undefined): {
  constraints: BoundsConstraint<Bounds>[];
  expandIds: (ids: string[]) => string[];
} {
  if (!dep) {
    return {
      constraints: [],
      expandIds: IDENTITY_EXPAND,
    };
  }
  return {
    constraints: dep.constraints as unknown as BoundsConstraint<Bounds>[],
    expandIds: dep.expandIds,
  };
}

/** The ids the gesture writes, and whether one selected id stands for them.
 *  A lone id the policy expands into a different set is the group path:
 *  every leaf is written, against the union of their bounds. Otherwise the
 *  selected ids are written directly. A group whose pose derives from its
 *  children is resized by resizing them, whatever the policy expanded to.
 *  Null when there is nothing to write. */
export function captureTargets(
  scene: Scene<unknown, string, unknown>,
  ids: readonly NodeId[],
  expandIds: (ids: string[]) => string[],
): { writeIds: NodeId[]; isGroupPath: boolean } | null {
  // Each source taken on its own: a resize holds a written frame's contents where they draw, so a
  // selected node in a selected frame is not carried by it and is written as a member of the box.
  const expanded = [...new Set(expandIds(ids as unknown as string[]).flatMap((id) => shapeSources(scene, [id])))];
  if (expanded.length === 0) return null;
  const isGroupPath =
    ids.length === 1 && (expanded.length !== 1 || expanded[0] !== (ids[0] as string));
  const writeIds = (isGroupPath || ids.length > 1 ? expanded : (ids as unknown as string[])) as NodeId[];
  return { writeIds, isGroupPath };
}

export interface ResizeStarts {
  /** As stored. */
  startPoses: Map<NodeId, unknown>;
  /** In world, carried into the plane the edit is measured in. */
  startWorlds: Map<NodeId, unknown>;
  /** Each write id's pose box, unturned. */
  leafBounds: Bounds[];
  /** Each write id's pose box as it covers the world, turned. */
  drawnBounds: Bounds[];
  /** How far each write id's ink reaches past its pose box. */
  leafExtents: InkExtents[];
  /** `drawnBounds` with the ink. */
  inkedBounds: Bounds[];
}

export function captureStarts(
  scene: Scene<unknown, string, unknown>,
  writeIds: readonly NodeId[],
  geometryOf: (id: NodeId) => PoseDescriptor<unknown>,
  poseFrame: PoseFrame<unknown>,
  view: unknown,
  boxes: DrawnBoxes,
): ResizeStarts {
  const startPoses = new Map<NodeId, unknown>();
  const startWorlds = new Map<NodeId, unknown>();
  const leafBounds: Bounds[] = [];
  const drawnBounds: Bounds[] = [];
  const leafExtents: InkExtents[] = [];
  const inkedBounds: Bounds[] = [];
  for (const id of writeIds) {
    const node = scene.get(id);
    if (!node) continue;
    startPoses.set(id, node.pose);
    const g = geometryOf(id);
    const world = carryPose(g, poseFrame.world(id), invertPlane(planeOf(view, node.layer)));
    startWorlds.set(id, world);
    leafBounds.push(g.getBounds(world));
    drawnBounds.push(visualBoundsViaDescriptor(world, g));
    leafExtents.push(boxes.extents(id, world));
    inkedBounds.push(boxes.aabb(id, world));
  }
  return { startPoses, startWorlds, leafBounds, drawnBounds, leafExtents, inkedBounds };
}

/** How far the ink of everything in a box reaches past it: a lone target's
 *  own extents, or the members as drawn past the box. */
function boxExtents(
  starts: Pick<ResizeStarts, 'leafExtents' | 'inkedBounds'>,
  bounds: Bounds,
  lone: boolean,
): InkExtents {
  const { leafExtents } = starts;
  if (lone) return leafExtents[0]!;
  if (leafExtents.every(isNoInkExtents)) return NO_INK_EXTENTS;
  const inked = unionAabb(starts.inkedBounds);
  return inked ? inkExtentsBetween(bounds, inked) : NO_INK_EXTENTS;
}

/** The box the drag resizes, and that box as the constraints read it.
 *  `starts` must hold at least one pose. */
export function captureBox(
  starts: Pick<ResizeStarts, 'startWorlds' | 'leafBounds' | 'drawnBounds' | 'leafExtents' | 'inkedBounds'>,
  writeIds: readonly NodeId[],
  isGroupPath: boolean,
  anchor: ResizeAnchor,
  geometry: PoseDescriptor<unknown>,
  geometryOf: (id: NodeId) => PoseDescriptor<unknown>,
): { box: ResizeBox; ruleOrigin: Bounds } {
  const { leafBounds, drawnBounds } = starts;
  // A shared box is resized axis-aligned, whatever its members' frames.
  const lone = !isGroupPath && writeIds.length === 1;
  // A shared box's handles sit on the union of what is drawn — a multi-selection's, and a group's,
  // whose pose is `unionOfChildren` — so that is the box its drag resizes.
  const bounds = lone ? leafBounds[0]! : unionAabb(drawnBounds)!;
  const originPose = lone ? starts.startWorlds.get(writeIds[0]) : (bounds as unknown);
  // A lone target is read as its own shape; a shared box is a plain rect.
  const originGeometry = lone ? geometryOf(writeIds[0]) : geometry;
  // A lone target's frame is the one its chrome is drawn in.
  const framed = lone ? framedBounds(originPose, originGeometry) : null;
  const rotation = framed?.rotation ?? 0;
  const transform = framed?.transform;

  const fixedLocal = fixedCornerOf(bounds, anchor);
  const fixedWorld = localToWorld(boxFrame({ rotation, transform }, bounds), fixedLocal.x, fixedLocal.y);
  const extents = boxExtents(starts, bounds, lone);
  return {
    box: { bounds, anchor, rotation, transform, fixedWorld, extents },
    ruleOrigin: outsetBox(framed ?? bounds, extents),
  };
}

/** The context the constraints read. `draggedIds` is the selection, not the
 *  ids written, and the one pose it tracks is keyed by the first selected id. */
export function buildGestureContext(
  ctx: InvocationCtx,
  scene: Scene<unknown, string, unknown>,
  ids: readonly NodeId[],
  ruleOrigin: Bounds,
  startWorld: { x: number; y: number },
  readers: GestureReaders,
): GestureContext<Bounds> {
  return {
    draggedIds: ids as unknown as string[],
    origin: new Map<string, Bounds>([[ids[0] as string, ruleOrigin]]),
    current: new Map<string, Bounds>([[ids[0] as string, ruleOrigin]]),
    snap: null,
    modifiers: { ...ctx.modifiers },
    pointer: pointerStateOf(startWorld, ctx),
    view: readers.view(),
    plane: readers.plane(),
    kitSettings: readers.kitSettings,
    frames: sceneGestureFrames(scene, ctx.deps) as GestureContext<Bounds>['frames'],
    adapter: moveGestureAdapter(scene, undefined, operandMethods(ctx.deps.operands)) as unknown as GestureContext<Bounds>['adapter'],
    scratch: {},
  };
}
