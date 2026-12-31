// Checked by the typecheck, never run: each action's behaviors are handed the context that action fills in,
// and a field another action has is not on it.
import type {
  BoundsConstraint, CloneBehavior, InsertBehavior, LassoSelectBehavior, MoveBehavior,
} from '@weasel-js/core';

import type { Path, FramedRect as Bounds } from '@weasel-js/geom';
import type { SceneCanvasSnap } from 'domains/snap/types';
import { pathOriginProjection } from 'domains/paths/originProjection';
import { RECT_ORIGIN_PROJECTION, type OriginProjection } from './shared/originProjection';

// An insert with no scene has no adapter, so a behavior checks for one before reading the scene.
export const insertReads: InsertBehavior<unknown> = {
  onStart(ctx) {
    // @ts-expect-error the adapter is absent when the insert runs with no scene
    ctx.adapter.getChildren(null);
    ctx.adapter?.getChildren(null);
    // The start is a point the behavior may move, not a map keyed by a stand-in id.
    ctx.start = { x: ctx.start.x + 1, y: ctx.start.y };
    // @ts-expect-error an insert has no per-id poses
    void ctx.origin;
  },
};

// A resize shapes one box, which a constraint reads by name, not by an id.
export const resizeReads: BoundsConstraint = {
  onMove(ctx, { pose }) {
    const start: Bounds = ctx.startBox;
    // @ts-expect-error the ids are the selection's own list, which a constraint only reads
    ctx.draggedIds.sort();
    const now: Bounds = ctx.currentBox;
    // @ts-expect-error a resize has no per-id poses
    void ctx.origin.get(ctx.draggedIds[1]!);
    return start.width === now.width ? undefined : { pose };
  },
};

// A move keeps a pose per dragged id, and its adapter is always there.
export const moveReads: MoveBehavior<Bounds> = {
  onMove(ctx, proposed) {
    const id = ctx.draggedIds[0]!;
    // @ts-expect-error the ids are borrowed, so a behavior sorts a copy
    ctx.draggedIds.sort();
    // @ts-expect-error nor can it add one
    ctx.draggedIds.push(id);
    // @ts-expect-error behaviors propose new poses through their return value
    ctx.origin.set(id, { x: 0, y: 0, width: 1, height: 1 });
    // @ts-expect-error the current map belongs to the move action
    ctx.current.clear();
    // @ts-expect-error only the action publishes the current snap target
    ctx.snap = null;
    // @ts-expect-error the modifier sample belongs to the action
    ctx.modifiers.shift = true;
    const at: Bounds | undefined = ctx.current.get(id) ?? ctx.origin.get(id);
    ctx.adapter.getChildren(null);
    return at && proposed.dx !== 0 ? { transform: proposed } : undefined;
  },
};

// A lasso's start pose is named, with Shift as held at the press.
export const lassoReads: LassoSelectBehavior = {
  onEnd(ctx) {
    // @ts-expect-error Shift at the press is fixed for the gesture
    ctx.start.shiftHeld = true;
    const shift: boolean = ctx.start.shiftHeld;
    // @ts-expect-error a lasso has no per-id poses
    void ctx.origin;
    return shift ? null : undefined;
  },
};

export const translatedBounds: Bounds = RECT_ORIGIN_PROJECTION.translate({ x: 0, y: 0, width: 1, height: 1 }, 2, 3);
export const boundsProjection: OriginProjection<Bounds> = RECT_ORIGIN_PROJECTION;

export const pathSnap: SceneCanvasSnap<Path> = { originProjection: pathOriginProjection };
export const mixedSnap: SceneCanvasSnap<Path | Bounds> = {
  // @ts-expect-error the projection must accept every pose the canvas can supply
  originProjection: pathOriginProjection,
};

export const lassoHistory: LassoSelectBehavior = {
  // @ts-expect-error lasso commits are always transient
  defaultTransient: false,
};
export const cloneHistory: CloneBehavior<unknown> = {
  // @ts-expect-error clone commits are always tracked
  defaultTransient: true,
};

export const narrowResize: BoundsConstraint = {
  // @ts-expect-error the proposed box carries no consumer pose fields
  onMove: (_ctx, proposed: { pose: Bounds & { limits: { minWidth: number } } }) => ({
    pose: { ...proposed.pose, width: proposed.pose.limits.minWidth },
  }),
};

export const resizedBox: BoundsConstraint = {
  onMove: (_ctx, { pose }) => ({ pose: { ...pose, width: 42 } }),
};
