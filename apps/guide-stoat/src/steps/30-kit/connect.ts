import {
  SNAP_ANGLE_STEP, SNAP_ROLES, followerHome, gesturing, nodeGates, not, snapMods, worldPoseOf, type FeaturePreset,
  type RectPose, type Scene, type SurfaceContribution,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, type InvocationCtx, type NodeId } from '@weasel-js/routing';
import { boxCenters } from '../21-surfaces/centers';
import type { StoatData } from '../27-clipboard/model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from '../19-snapping/handle';
import { LINK_STROKE, linkDraws, linkPath, linkPose } from '../27-clipboard/link';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };

/** The center of a node as it is drawn, in world coordinates, inside a group or not. */
function centerOf(scene: LinkedScene, id: NodeId): At | null {
  const pose = worldPoseOf(scene, id);
  return pose ? { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 } : null;
}

/** Whether a client point is over an element, or the question cannot be asked: no point, or no element. */
function over(el: Element | undefined, at: At | undefined): boolean {
  if (!el || !at) return true;
  const r = el.getBoundingClientRect();
  return at.x >= r.left && at.x <= r.right && at.y >= r.top && at.y <= r.bottom;
}

/** Whether a release links `from` to `to`, with the scene as it is at the release. The source must still be the box
 *  pressed (`pressed`, its incarnation then), shown and unlocked, since a locked box loses its handle and a hidden one
 *  is not there to drag from. The target must be another box. The link must have a line to draw, which boxes that
 *  touch or overlap leave none, and somewhere to go: not a locked boxes layer, nor a locked page to hold it. */
export function linkable(scene: LinkedScene, from: NodeId, pressed: number, to: NodeId | null): to is NodeId {
  if (to === null || to === from || scene.incarnation(from) !== pressed) return false;
  const gates = nodeGates(scene);
  if (gates.locked(from) || gates.hidden(from)) return false;
  const [a, b] = [worldPoseOf(scene, from), worldPoseOf(scene, to)];
  if (!a || !b || !linkDraws(a, b)) return false;
  if (scene.layers.find((layer) => layer.id === 'boxes')?.locked) return false;
  const parent = followerHome(scene, { dependsOn: [from, to] });
  return !(parent && gates.locked(parent));
}

/** Adds a link between two boxes as one undo entry. The link stores no geometry: `dependsOn` names the boxes, and
 *  the scene computes its path and its pose from them whenever either changes or is shown somewhere else. */
function addLink(scene: LinkedScene, from: NodeId, to: NodeId): void {
  const dependsOn = [from, to];
  scene.batch('Connect', () => scene.add({
    kind: 'mark', layer: 'boxes',
    // The page both boxes are on, or the page run when they are on two: where the kit's edits keep a follower.
    parent: followerHome(scene, { dependsOn }),
    dependsOn, derivePath: linkPath, derivePose: linkPose,
    // A stored pose is required, and nothing reads this one while `linkPose` answers.
    pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { role: 'link', stroke: LINK_STROKE },
  }));
}

/** Drags a line from a box's handle and, let go over another box, links the two. While the drag runs, the handle
 *  shows the line as an overlay from where the source is now, its end snapped onto a box's center when one it could
 *  link is near; nothing is written until the end, and `linkable` decides then whether anything is. */
export const connectAction = defineAction({
  id: 'stoat.connect',
  label: 'Connect',
  requires: ['scene', 'nodeAtPoint', 'snap', 'inputSurface'],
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
      // The canvas the drag began on: a release outside it is over something else, where the target is clipped from
      // view, so it links nothing.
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
      // The box a release at a point links: the topmost one, while a release there would link it, so not the source,
      // which links nothing rather than reach a box it covers. The centers offered are the boxes it would link.
      const boxAt = (at: At): NodeId | null => {
        const id = topBoxAt(at);
        return linkable(scene, from, pressed, id) ? id : null;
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
        overlay() {
          const start = sourceCenter();
          return start && { kind: 'polyline', points: [start, at], role: 'connector' };
        },
        onEnd(end, reason) {
          try {
            if (reason === 'cancel' || !over(surface, end.screen)) return;
            follow(end);
            // A guide can pull the end off the box under the pointer, which is still the one meant. A snap onto
            // another box's center links that box, as the line showed, and one onto the source links nothing. Under
            // Shift the pointer may be far from the line, so only the line's end counts.
            const hit = topBoxAt(at) ?? (snapMods(end).constrain ? null : topBoxAt(end.drag?.current ?? end.world));
            if (linkable(scene, from, pressed, hit)) addLink(scene, from, hit);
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
 *  with a warning in development. It has no invoker: a binding matched to it counts as handled, and an action with
 *  none is offered in no palette, menu, or bar, where running it would do nothing. */
export const grabHandleAction = defineAction({
  id: 'stoat.connect.grab',
  label: 'Grab connection handle',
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
