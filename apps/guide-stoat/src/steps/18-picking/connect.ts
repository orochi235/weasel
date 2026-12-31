import {
  gesturing, not, worldPoseOf, type FeaturePreset, type RectPose, type Scene, type SurfaceContribution,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, type NodeId } from '@weasel-js/routing';
import { LINK_PAINTER } from './drawBox';
import type { StoatData } from './model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from './handle';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };

// --8<-- [start:center-of]
/** The center of a node as it is drawn, in world coordinates, inside a group or not. */
function centerOf(scene: LinkedScene, id: NodeId): At | null {
  const pose = worldPoseOf(scene, id);
  return pose ? { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 } : null;
}

/** Adds a link from one center to the other as one undo entry. Index 0 puts it first on its layer, under every box. A
 *  locked layer takes no link. */
function addLink(scene: LinkedScene, from: NodeId, to: NodeId, a: At, b: At): void {
  if (scene.layers.find((l) => l.id === 'boxes')?.locked) return;
  scene.batch('Connect', () => scene.add({
    kind: 'mark', layer: 'boxes', index: 0,
    pose: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) },
    data: { role: 'link', from, to, rising: (b.x - a.x) * (b.y - a.y) < 0 },
  }));
}
// --8<-- [end:center-of]

// --8<-- [start:connect-action]
/** Drags a line from a box's handle and, let go over another box, links the two. While the drag runs, the handle
 *  shows the line as an overlay; nothing is written until the end. */
export const connectAction = defineAction({
  id: 'stoat.connect',
  label: 'Connect',
  requires: ['scene', 'nodeAtPoint'],
  // --8<-- [start:cursor]
  // Shown for the whole drag. Over the handle itself, the handle's own cursor is shown first.
  cursor: CONNECT_CURSOR,
  // `start` declines without these, so the action says it is unavailable rather than predict a drag it would refuse.
  enabled: (deps) => (deps?.scene && deps.nodeAtPoint ? true : ActionDisabledReason.NotApplicable),
  // --8<-- [end:cursor]
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const scene = ctx.deps.scene as LinkedScene | undefined;
      const nodeAtPoint = ctx.deps.nodeAtPoint;
      const from = (ctx.drag?.affordance?.payload as ConnectScratch | undefined)?.from;
      const pressed = scene && from ? scene.incarnation(from) : undefined;
      if (!scene || !nodeAtPoint || !from || pressed === undefined) return {};
      // The source's center as it is now, or `null` once an undo, a delete, or an opened file has taken the box
      // pressed (`incarnation` tells it from another box that has its id), or it is hidden or locked, itself or
      // through a group or its layer.
      const sourceCenter = () => (
        scene.incarnation(from) === pressed && !scene.isHidden(from) && !scene.isLocked(from) ? centerOf(scene, from) : null
      );
      // Resolve the visible target before rejecting a self-connection.
      const boxAt = (at: At): NodeId | null => {
        const id = nodeAtPoint(at);
        return id && id !== from && scene.get(id)?.data.role === 'box' ? id : null;
      };
      let at = ctx.world;
      return {
        kind: 'connect',
        // A release the page never saw (`unseenRelease`) reports where the pointer came back, not where it was let
        // go, so the line keeps the point it last held.
        onMove(move) {
          if (move.drag && !move.unseenRelease) at = move.drag.current;
        },
        overlay() {
          const start = sourceCenter();
          return start && { kind: 'polyline', points: [start, at], role: 'connector' };
        },
        onEnd(end, reason) {
          const start = sourceCenter();
          if (reason === 'cancel' || !start) return;
          const to = boxAt(end.unseenRelease ? at : end.drag?.current ?? at);
          const toCenter = to ? centerOf(scene, to) : null;
          if (to && toCenter) addLink(scene, from, to, start, toCenter);
        },
      };
    },
  },
});
// --8<-- [end:connect-action]

/** Absorbs a click on a handle. The handle claims the whole press, so a click no binding takes would be dropped
 *  with a warning in development. */
const grabHandleAction = defineAction({
  id: 'stoat.connect.grab',
  label: 'Grab connection handle',
  invoker: { timing: 'immediate', run: () => {} },
});

// --8<-- [start:connect-contribution]
/** The handles' layer, the actions, and the bindings that reach them from a press on a handle, as one entry. */
function connectContribution(sceneOf: () => Scene<unknown, string, unknown>): SurfaceContribution {
  const target = `affordance:layer:${CONNECT_HANDLE}` as const;
  return {
    id: CONNECT_HANDLE,
    // Live at the ambient tier, and only for input that hit this entry's own layer.
    eligibility: { claimed: true },
    // In `layers`, which are hit-tested. A layer passed as an `overlay` is only drawn.
    layers: [createConnectLayer(sceneOf)],
    actions: [connectAction, grabHandleAction],
    bindings: [
      { spec: { kind: 'drag', target, mods: ANY_MODS }, actionId: 'stoat.connect', opts: { id: 'stoat.connect.drag' } },
      { spec: { kind: 'click', target, mods: ANY_MODS }, actionId: 'stoat.connect.grab', opts: { id: 'stoat.connect.click' } },
    ],
  };
}
// --8<-- [end:connect-contribution]

/** Connecting boxes, as a preset: the link painter, the handles' visibility rule, and the entry that carries the
 *  rest. The entry is made in `build`, because the handles ask the canvas's scene which selected nodes are boxes. */
// --8<-- [start:connect-preset]
export const connectPreset: FeaturePreset = {
  id: 'stoat.connect',
  label: 'Connect boxes',
  shapes: [LINK_PAINTER],
  // Hidden, and so out of reach, while any gesture runs: a move, a resize, or a connect.
  chromeRules: { [CONNECT_HANDLE]: not(gesturing) },
  build: (ctx) => ({ contributions: [connectContribution(() => ctx.scene())] }),
};
// --8<-- [end:connect-preset]
