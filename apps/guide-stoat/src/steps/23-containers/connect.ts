import {
  SNAP_ANGLE_STEP, SNAP_ROLES, gesturing, not, snapMods, worldPoseOf, type FeaturePreset, type RectPose, type Scene,
  type SurfaceContribution,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, type InvocationCtx, type NodeId } from '@weasel-js/routing';
import { boxCenters } from '../19-snapping/centers';
import { CORNER, LINK_PAINTER } from './drawBox';
import { linkEnds } from './outline';
import type { StoatData } from './model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from '../19-snapping/handle';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };

/** The center of a node as it is drawn, in world coordinates, inside a group or not. */
function centerOf(scene: LinkedScene, id: NodeId): At | null {
  const pose = worldPoseOf(scene, id);
  return pose ? { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 } : null;
}

/** Adds a link between two boxes as one undo entry, running between their outlines along the line between their
 *  centers, since it paints above them. The boxes' poses are world poses, and the link goes at the top of the tree,
 *  on no page, so its pose is in world coordinates too. Boxes that touch or overlap along that line leave nothing to
 *  draw, so they get no link and no entry. */
function addLink(scene: LinkedScene, from: NodeId, to: NodeId, a: RectPose, b: RectPose): void {
  const ends = linkEnds(a, b, CORNER);
  if (!ends) return;
  const [p, q] = ends;
  scene.batch('Connect', () => scene.add({
    kind: 'mark', layer: 'boxes',
    pose: { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), width: Math.abs(q.x - p.x), height: Math.abs(q.y - p.y) },
    data: { role: 'link', from, to, rising: (q.x - p.x) * (q.y - p.y) < 0 },
  }));
}

/** Drags a line from a box's handle and, let go over another box, links the two. While the drag runs, the handle
 *  shows the line as an overlay, its end snapped onto a box's center when one is near; nothing is written until the
 *  end. */
export const connectAction = defineAction({
  id: 'stoat.connect',
  label: 'Connect',
  requires: ['scene', 'nodeAtPoint', 'snap'],
  // Ctrl suspends snapping and Shift holds the line to steps of 15 degrees; a binding can remap them.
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
      const origin = scene && from ? centerOf(scene, from) : null;
      if (!scene || !nodeAtPoint || !from || pressed === undefined || !origin) return {};
      // The source's center as it is now, or `null` once an undo, a delete, or an opened file has taken the box
      // pressed (`incarnation` tells it from another box that has its id), or it is hidden or locked, itself or
      // through a group, a page, or its layer. No longer a box, it links nothing.
      const source = () => {
        if (scene.incarnation(from) !== pressed || scene.isHidden(from) || scene.isLocked(from)) return null;
        return scene.get(from)?.data?.role === 'box' ? centerOf(scene, from) : null;
      };
      // The topmost box under a point, the source among them: a pick, so it lands on what is drawn there. It passes
      // through anything else, so a link over a box does not hide it from the drop.
      const topBoxAt = (at: At): NodeId | null => {
        const passed: NodeId[] = [];
        let id = nodeAtPoint(at, passed);
        while (id && scene.get(id)?.data?.role !== 'box') {
          passed.push(id);
          id = nodeAtPoint(at, passed);
        }
        return id;
      };
      // The box a release at a point links: the topmost one, unless that is the source, which links nothing rather
      // than reach a box it covers.
      const boxAt = (at: At): NodeId | null => {
        const id = topBoxAt(at);
        return id === from ? null : id;
      };
      // A point gesture drawn from the source box's center, which offers no target. It asks the canvas's sources
      // and the centers of the boxes a release would link, but not the grid. Shift holds the line to steps of 15
      // degrees.
      const snap = ctx.deps.snap?.begin({
        gesture: 'point', press: ctx.drag?.start ?? ctx.world, origin, exclude: [from],
        sources: [boxCenters(boxAt)], omit: ['grid'], constrain: { step: SNAP_ANGLE_STEP },
      }) ?? null;
      let at = ctx.world;
      // Where the line's end lands for the pointer now, with the snap modifiers held now. A release the page never
      // saw (`unseenRelease`) reports where the pointer came back, not where it was let go, so it moves nothing.
      const follow = (move: InvocationCtx) => {
        if (move.unseenRelease) return;
        const p = move.drag?.current ?? move.world;
        at = snap ? snap.at(p, snapMods(move)).point : p;
      };
      return {
        kind: 'connect',
        onMove: follow,
        overlay: () => {
          const a = source();
          return a ? { kind: 'polyline', points: [a, at], role: 'connector' } : null;
        },
        onEnd(end, reason) {
          try {
            if (reason === 'cancel') return;
            follow(end);
            if (!source()) return;
            // A guide can pull the end off the box under the pointer, which is still the one meant. A snap onto
            // another box's center links that box, as the line showed, and one onto the source links nothing. Under
            // Shift the pointer may be far from the line, so only the line's end counts.
            const hit = topBoxAt(at) ?? (snapMods(end).constrain ? null : topBoxAt(end.drag?.current ?? end.world));
            const fromPose = worldPoseOf(scene, from);
            const toPose = hit && hit !== from ? worldPoseOf(scene, hit) : null;
            if (hit && fromPose && toPose) addLink(scene, from, hit, fromPose, toPose);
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
      // The handle claims a press whatever is held with it, and a spec naming no mods matches only an unmodified one.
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
