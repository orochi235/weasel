import {
  ANY_MODS, ActionDisabledReason, SNAP_ANGLE_STEP, SNAP_ROLES, defineAction, gesturing, not, snapMods, worldPoseOf,
  type FeaturePreset, type InvocationCtx, type NodeId, type RectPose, type Scene, type SurfaceContribution,
} from '@weasel-js/core';
import { boxCenters } from '../19-snapping/centers';
import { LINK_PAINTER } from './drawBox';
import type { StoatData } from '../18-picking/model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from '../19-snapping/handle';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };

/** The center of a node as it is drawn, in world coordinates, inside a group or not. */
function centerOf(scene: LinkedScene, id: NodeId): At | null {
  const pose = worldPoseOf(scene, id);
  return pose ? { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 } : null;
}

/** Adds a link from one center to the other as one undo entry. Index 0 puts it first on its layer, under every box. */
function addLink(scene: LinkedScene, from: NodeId, to: NodeId, a: At, b: At): void {
  scene.batch('Connect', () => scene.add({
    kind: 'mark', layer: 'boxes', index: 0,
    pose: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) },
    data: { role: 'link', from, to, rising: (b.x - a.x) * (b.y - a.y) < 0 },
  }));
}

/** Drags a line from a box's handle and, let go over another box, links the two. While the drag runs, the handle
 *  shows the line as an overlay, its end snapped onto a box's center when one is near; nothing is written until the
 *  end. */
export const connectAction = defineAction({
  id: 'stoat.connect',
  label: 'Connect',
  requires: ['scene', 'nodeAtPoint', 'snap'],
  // Ctrl suspends snapping and Shift holds the line to 15 degree steps; a binding can remap them.
  modifierRoles: SNAP_ROLES,
  // Shown for the whole drag. Over the handle itself, the handle's own cursor is shown first.
  cursor: CONNECT_CURSOR,
  // `start` declines without these, so the action says it is unavailable rather than predict a drag it would refuse.
  enabled: (deps) => (deps?.scene && deps.nodeAtPoint ? true : ActionDisabledReason.NotApplicable),
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const scene = ctx.deps.scene as LinkedScene | undefined;
      const nodeAtPoint = ctx.deps.nodeAtPoint;
      const from = (ctx.drag?.affordance?.payload as ConnectScratch | undefined)?.from;
      const start = scene && from ? centerOf(scene, from) : null;
      if (!scene || !nodeAtPoint || !from || !start) return {};
      // The topmost box under a point, the source left out: a pick, so it lands on what is drawn there.
      // Anything else drawn over a box, such as a link brought to the front, is passed through.
      const boxAt = (at: At): NodeId | null => {
        const passed = [from];
        let id = nodeAtPoint(at, passed);
        while (id && scene.get(id)?.data.role !== 'box') {
          passed.push(id);
          id = nodeAtPoint(at, passed);
        }
        return id;
      };
      // A point gesture drawn from the source box's center, which offers no target. It asks the canvas's sources
      // and the centers of the boxes a release would link, but not the grid.
      const snap = ctx.deps.snap?.begin({
        gesture: 'point', press: ctx.drag?.start ?? ctx.world, origin: start, exclude: [from],
        constrain: { step: SNAP_ANGLE_STEP }, sources: [boxCenters(boxAt)], omit: ['grid'],
      }) ?? null;
      let at = ctx.world;
      // The pointer and whether Shift constrained, as last held.
      let pointer = ctx.drag?.current ?? ctx.world;
      let constrained = snapMods(ctx).constrain;
      // Where the line's end lands for the pointer now, with the snap modifiers held now. A release the page never
      // saw (`unseenRelease`) reports where the pointer came back, not where it was let go, so it moves nothing.
      const follow = (move: InvocationCtx) => {
        if (move.unseenRelease) return;
        pointer = move.drag?.current ?? move.world;
        constrained = snapMods(move).constrain;
        at = snap ? snap.at(pointer, snapMods(move)).point : pointer;
      };
      return {
        kind: 'connect',
        onMove: follow,
        overlay: () => ({ kind: 'polyline', points: [start, at], role: 'connector' }),
        onEnd(end, reason) {
          try {
            if (reason === 'cancel') return;
            follow(end);
            // A guide can pull the end off the box under the pointer, which is still the one meant. Under Shift the
            // pointer may be far from the line, so only the line's end counts.
            const to = boxAt(at) ?? (constrained ? null : boxAt(pointer));
            const toCenter = to ? centerOf(scene, to) : null;
            if (to && toCenter) addLink(scene, from, to, start, toCenter);
          } finally {
            // Ending the session clears its marks from the readout.
            snap?.end();
          }
        },
      };
    },
  },
});

/** Absorbs a click on a handle. The handle claims the whole press, so a click no binding takes would be dropped
 *  with a warning in development. */
const grabHandleAction = defineAction({
  id: 'stoat.connect.grab',
  label: 'Grab connection handle',
  invoker: { timing: 'immediate', run: () => {} },
});

/** The handles' layer, the actions, and the bindings that reach them from a press on a handle, as one entry. */
function connectContribution(sceneOf: () => Scene<unknown, string, unknown>): SurfaceContribution {
  const target = `affordance:layer:${CONNECT_HANDLE}` as const;
  return {
    id: CONNECT_HANDLE,
    // Live at the ambient tier, and only for input that hit this entry's own layer.
    eligibility: { claimed: true },
    // In `layers`, which are hit-tested. A layer passed as an `overlay`, or to `<SceneCanvas layers>`, is only drawn.
    layers: [createConnectLayer(sceneOf)],
    actions: [connectAction, grabHandleAction],
    bindings: [
      // The handle claims a press with any modifiers held, and a spec naming no mods matches only an unmodified one.
      { spec: { kind: 'drag', target, mods: ANY_MODS }, actionId: 'stoat.connect', opts: { id: 'stoat.connect.drag' } },
      { spec: { kind: 'click', target, mods: ANY_MODS }, actionId: 'stoat.connect.grab', opts: { id: 'stoat.connect.click' } },
    ],
  };
}

/** Connecting boxes, as a preset: the link painter, the handles' visibility rule, and the entry that carries the
 *  rest. The entry is made in `build`, because the handles ask the canvas's scene which selected nodes are boxes. */
export const connectPreset: FeaturePreset = {
  id: 'stoat.connect',
  label: 'Connect boxes',
  shapes: [LINK_PAINTER],
  // Hidden, and so out of reach, while any gesture runs: a move, a resize, or a connect.
  chromeRules: { [CONNECT_HANDLE]: not(gesturing) },
  build: (ctx) => ({ contributions: [connectContribution(() => ctx.scene())] }),
};
