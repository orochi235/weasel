import {
  ANY_MODS, ActionDisabledReason, SNAP_ANGLE_STEP, SNAP_ROLES, defineAction, followerHome, gesturing, nodeGates, not,
  snapMods, worldPoseOf,
  type DerivedDep, type FeaturePreset, type InvocationCtx, type NodeId, type RectPose, type Scene,
  type SurfaceContribution,
} from '@weasel-js/core';
import { boxCenters } from '../21-surfaces/centers';
import { LINK_CURSOR } from './cursors';
import type { StoatData } from '../27-clipboard/model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from './handle';
import { LINK_STROKE, linkDraws, linkPath, linkPose } from '../27-clipboard/link';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };

/** The center of a node as it is drawn, in world coordinates, inside a group or not. */
function centerOf(scene: LinkedScene, id: NodeId): At | null {
  const pose = worldPoseOf(scene, id);
  return pose ? { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 } : null;
}

/** Whether a link between two boxes would show. Boxes that touch or overlap leave it no line to draw or pick. */
function canLink(scene: LinkedScene, from: NodeId, to: NodeId): boolean {
  const [a, b] = [worldPoseOf(scene, from), worldPoseOf(scene, to)];
  return a !== undefined && b !== undefined && linkDraws(a, b);
}

/** Adds a link between two boxes as one undo entry. The link stores no geometry: `dependsOn` names the boxes, and
 *  the scene computes its path and its pose from them whenever either changes or is shown somewhere else. Two boxes
 *  that touch or overlap leave the link no line to draw or pick, and a locked layer, or a locked page to hold the
 *  link, takes none: each adds nothing, and the release says nothing, as a box drawn there does. */
function addLink(scene: LinkedScene, from: NodeId, to: NodeId): void {
  const dependsOn = [from, to];
  const ends = dependsOn.map((id) => {
    const pose = worldPoseOf(scene, id);
    return pose ? ({ pose } as DerivedDep<RectPose>) : undefined;
  });
  if (!linkPath(null, ends)) return;
  const parent = followerHome(scene, { dependsOn });
  if (scene.layers.find((layer) => layer.id === 'boxes')?.locked) return;
  if (parent && nodeGates(scene).locked(parent)) return;
  scene.batch('Connect', () => scene.add({
    kind: 'mark', layer: 'boxes',
    // The page both boxes are on, or the page run when they are on two: where the kit's edits keep a follower.
    parent,
    dependsOn, derivePath: linkPath, derivePose: linkPose,
    // A stored pose is required, and nothing reads this one while `linkPose` answers.
    pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { role: 'link', stroke: LINK_STROKE },
  }));
}

/** Whether a client point is inside an element's box: a release outside the canvas lands on nothing drawn in it. */
function inside(el: Element, at: { x: number; y: number }): boolean {
  const box = el.getBoundingClientRect();
  return at.x >= box.left && at.x <= box.right && at.y >= box.top && at.y <= box.bottom;
}

/** Whether a link between two boxes would show. Boxes that touch or overlap leave it no line to draw or pick, so a
 *  drop there adds nothing. */
function canLink(scene: LinkedScene, from: NodeId, to: NodeId): boolean {
  const [a, b] = [worldPoseOf(scene, from), worldPoseOf(scene, to)];
  return a !== undefined && b !== undefined && linkDraws(a, b);
}

/** Drags a line from a box's handle and, let go over another box, links the two. While the drag runs, the handle
 *  shows the line as an overlay, its end snapped onto a box's center when one it could link is near; nothing is
 *  written until the end. */
export const connectAction = defineAction({
  id: 'stoat.connect',
  label: 'Connect',
  requires: ['scene', 'nodeAtPoint', 'snap', 'inputSurface'],
  // Ctrl suspends snapping and Shift holds the line to steps of 15 degrees; a binding can remap them.
  modifierRoles: SNAP_ROLES,
  // --8<-- [start:cursors]
  // Where a drag would start this action, the kit's crosshair with its "add" mark. Over the handle itself, the
  // handle's own cursor is shown first.
  cursor: CONNECT_CURSOR,
  // While the drag runs, Stoat's own glyph: the crosshair carrying the link mark.
  activeCursor: LINK_CURSOR,
  // --8<-- [end:cursors]
  // `start` declines without these, so the action says it is unavailable rather than predict a drag it would refuse.
  enabled: (deps) => (deps?.scene && deps.nodeAtPoint ? true : ActionDisabledReason.NotApplicable),
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const scene = ctx.deps.scene as LinkedScene | undefined;
      const nodeAtPoint = ctx.deps.nodeAtPoint;
      // The canvas the press began on: a release is picked in it only where it lands inside it.
      const surface = ctx.deps.inputSurface;
      const from = (ctx.drag?.affordance?.payload as ConnectScratch | undefined)?.from;
      const pressed = scene && from ? scene.incarnation(from) : undefined;
      const origin = scene && from ? centerOf(scene, from) : null;
      if (!scene || !nodeAtPoint || !from || pressed === undefined || !origin) return {};
      // The source's center as it is now, or `null` once an undo, a delete, or an opened file has taken the box
      // pressed: `incarnation` tells it from another box that has its id.
      const sourceCenter = () => (scene.incarnation(from) === pressed ? centerOf(scene, from) : null);
      // The topmost box under a point, the source among them: a pick, so it lands on what is drawn there. It passes
      // through anything else, so a link or a picture over a box does not hide it from the drop.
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
        if (scene.incarnation(from) !== pressed) return null;
        const id = topBoxAt(at);
        return id !== null && id !== from && canLink(scene, from, id) ? id : null;
      };
      // A point gesture drawn from the source box's center, which offers no target. It asks the canvas's sources
      // and the centers of the boxes a release would link, but not the grid. Shift holds the line to steps of 15
      // degrees.
      const snap = ctx.deps.snap?.begin({
        gesture: 'point', press: ctx.drag?.start ?? ctx.world, origin, exclude: [from],
        sources: [boxCenters(boxAt)], omit: ['grid'], constrain: { step: SNAP_ANGLE_STEP },
      }) ?? null;
      // The line's end, the pointer it was snapped from, and where that pointer was on the screen, as last seen.
      let at = ctx.world;
      let pointer = ctx.world;
      let screen = ctx.screen;
      // Where the line's end lands for the pointer now, with the snap modifiers held now. A release the page never
      // saw carries where the pointer came back, not where it was let go, so it moves nothing.
      const follow = (move: InvocationCtx) => {
        if (move.unseenRelease === true) return;
        pointer = move.drag?.current ?? move.world;
        screen = move.screen;
        at = snap ? snap.at(pointer, snapMods(move)).point : pointer;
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
            if (reason === 'cancel' || !sourceCenter()) return;
            follow(end);
            // Let go off the canvas, over the page around it, the release lands on no box the canvas draws, even one
            // its world reaches past the canvas's edge.
            if (surface && screen && !inside(surface, screen)) return;
            // A guide can pull the end off the box under the pointer, which is still the one meant. A snap onto
            // another box's center links that box, as the line showed, and one onto the source links nothing. Under
            // Shift the pointer may be far from the line, so only the line's end counts.
            const hit = topBoxAt(at) ?? (snapMods(end).constrain ? null : topBoxAt(pointer));
            if (hit && hit !== from && canLink(scene, from, hit)) addLink(scene, from, hit);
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
 *  with a warning in development. It means something only as that click's handler, so it is available only where a
 *  click lands: run with no point, from the command palette or a key, it says it does not apply rather than offer to
 *  do nothing. */
export const grabHandleAction = defineAction({
  id: 'stoat.connect.grab',
  label: 'Grab connection handle',
  enabled: (_deps, at) => (at ? true : ActionDisabledReason.NotApplicable),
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
      // The handle claims a press whatever is held with it, and a spec naming no mods matches only an unmodified one.
      { spec: { kind: 'drag', target, mods: ANY_MODS }, actionId: 'stoat.connect', opts: { id: 'stoat.connect.drag' } },
      { spec: { kind: 'click', target, mods: ANY_MODS }, actionId: 'stoat.connect.grab', opts: { id: 'stoat.connect.click' } },
    ],
  };
}

/** Connecting boxes, as a preset: the handles' visibility rule and the entry that carries the rest. A link needs no
 *  painter of its own, since the kit's built-in one draws any node that derives a path. The entry is made in `build`,
 *  because the handles ask the canvas's scene which selected nodes are boxes. */
export const connectPreset: FeaturePreset = {
  id: 'stoat.connect',
  label: 'Connect boxes',
  // Hidden, and so out of reach, while any gesture runs: a move, a resize, or a connect.
  chromeRules: { [CONNECT_HANDLE]: not(gesturing) },
  build: (ctx) => ({ contributions: [connectContribution(() => ctx.scene())] }),
};
