import {
  SNAP_ANGLE_STEP, SNAP_ROLES, gesturing, not, snapMods, worldPoseOf, type FeaturePreset, type RectPose, type Scene,
  type SurfaceContribution,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, type InvocationCtx, type NodeId } from '@weasel-js/routing';
import { boxCenters } from '../19-snapping/centers';
import { LINK_PAINTER } from './drawBox';
import type { StoatData } from '../18-picking/model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from '../19-snapping/handle';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };
/** Floating-point error, relative: a center reached through a snap or a pose's sums, not a tolerance. */
const EPSILON = 1e-9;

/** The center of a node as it is drawn, in world coordinates, inside a group or not. */
function centerOf(scene: LinkedScene, id: NodeId): At | null {
  const pose = worldPoseOf(scene, id);
  return pose ? { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 } : null;
}

/** Whether two points are one, but for floating-point error. */
function samePoint(a: At, b: At): boolean {
  return Math.abs(a.x - b.x) <= EPSILON * (1 + Math.abs(a.x)) && Math.abs(a.y - b.y) <= EPSILON * (1 + Math.abs(a.y));
}

/** Whether `p` lies on the ray from `a` through `through`, but for floating-point error. */
function onRay(a: At, through: At, p: At): boolean {
  const dx = through.x - a.x;
  const dy = through.y - a.y;
  const px = p.x - a.x;
  const py = p.y - a.y;
  const cross = dx * py - dy * px;
  return (dx !== 0 || dy !== 0) && dx * px + dy * py > 0 && Math.abs(cross) <= EPSILON * Math.hypot(dx, dy) * Math.hypot(px, py);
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
      const pressed = scene && from ? scene.incarnation(from) : undefined;
      const pressedCenter = scene && from ? centerOf(scene, from) : null;
      if (!scene || !nodeAtPoint || !from || pressed === undefined || !pressedCenter) return {};
      // The source's center as it is now, or `null` once an undo, a delete, or an opened file has taken the box
      // pressed (`incarnation` tells it from another box that has its id), or it is hidden or locked, itself or
      // through a group or its layer.
      const sourceCenter = () => (
        scene.incarnation(from) === pressed && !scene.isHidden(from) && !scene.isLocked(from) ? centerOf(scene, from) : null
      );
      // The topmost box under a point, the source among them: a pick, so it lands on what is drawn there. Anything
      // else drawn over a box, such as a link brought to the front, is passed through.
      const boxAt = (at: At): NodeId | null => {
        const passed: NodeId[] = [];
        let id = nodeAtPoint(at, passed);
        while (id && scene.get(id)?.data.role !== 'box') {
          passed.push(id);
          id = nodeAtPoint(at, passed);
        }
        return id;
      };
      // A point gesture drawn from the source box's center, which offers no target. It asks the canvas's sources
      // and the centers of the boxes a release would link, but not the grid. Its rays start at `origin`, so a source
      // that moves gets a new session.
      const sessionFrom = (origin: At) => ctx.deps.snap?.begin({
        gesture: 'point', press: ctx.drag?.start ?? ctx.world, origin, exclude: [from],
        constrain: { step: SNAP_ANGLE_STEP }, sources: [boxCenters(boxAt)], omit: ['grid'],
      }) ?? null;
      let origin = pressedCenter;
      let snap = sessionFrom(origin);
      let at = ctx.world;
      // The pointer and whether Shift constrained, as last held.
      let pointer = ctx.drag?.current ?? ctx.world;
      let constrained = snapMods(ctx).constrain;
      // Where the line's end lands for the pointer now, with the snap modifiers held now, from the source as it is now.
      // A release the page never saw (`unseenRelease`) reports where the pointer came back, not where it was let go,
      // so it moves nothing.
      const follow = (move: InvocationCtx) => {
        if (move.unseenRelease) return;
        const source = sourceCenter();
        if (source && !samePoint(source, origin)) {
          snap?.end();
          origin = source;
          snap = sessionFrom(origin);
        }
        pointer = move.drag?.current ?? move.world;
        constrained = snapMods(move).constrain;
        at = snap ? snap.at(pointer, snapMods(move)).point : pointer;
      };
      // The link a release now would make, from the pointer and Shift as last held: the box it joins and both centers,
      // or `null` for none. The line drawn is the one committed, so whatever it picks, it picks to match the line.
      const linkFor = (): { to: NodeId; a: At; b: At } | null => {
        const a = sourceCenter();
        if (!a) return null;
        const snapped = boxAt(at);
        const snappedCenter = snapped ? centerOf(scene, snapped) : null;
        let to: NodeId | null;
        if (constrained) {
          // Under Shift the pointer may be far from the line, so only the line's end picks, and only a box whose
          // center lies on the held ray: a link runs center to center, and any other would leave the held angle.
          to = snappedCenter && onRay(a, at, snappedCenter) ? snapped : null;
        } else if (snapped && snapped !== from && snappedCenter && samePoint(at, snappedCenter)) {
          // The end snapped onto a box's center: that box, as the line showed.
          to = snapped;
        } else {
          // A guide can pull the end off the box under the pointer, which is still the one meant.
          to = boxAt(pointer) ?? snapped;
        }
        // A release on the source links nothing, rather than reach a box it covers.
        if (!to || to === from) return null;
        const b = centerOf(scene, to);
        // Two centers in one place would make a link with no length, which draws nothing.
        return b && !samePoint(a, b) ? { to, a, b } : null;
      };
      return {
        kind: 'connect',
        onMove: follow,
        overlay() {
          const start = sourceCenter();
          return start && { kind: 'polyline', points: [start, at], role: 'connector' };
        },
        onEnd(end, reason) {
          try {
            if (reason === 'cancel') return;
            follow(end);
            const link = linkFor();
            if (link) addLink(scene, from, link.to, link.a, link.b);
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
    // In `layers`, which are hit-tested. A layer passed as an `overlay` is only drawn.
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
