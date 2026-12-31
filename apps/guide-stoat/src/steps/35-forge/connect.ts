import '@weasel-js/routing';
import {
  SNAP_ROLES, followerHome, gesturing, not, snapMods, worldPoseOf, type FeaturePreset, type RectPose, type Scene,
  type SurfaceContribution,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, type DepName, type InvocationCtx, type NodeId } from '@weasel-js/routing';
import { boxCenters } from '../21-surfaces/centers';
import { LINK_CURSOR } from '../31-themes/cursors';
import type { StoatData } from '../27-clipboard/model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from '../32-editor/handle';
import { LINK_STROKE, linkDraws, linkPath, linkPose } from '../27-clipboard/link';

declare module '@weasel-js/routing' {
  interface DepSchema {
    /** Whether a drag snaps to the other boxes, the preference "Snap to other boxes": app state, published by
     *  `useDepSource`. Unpublished, it does. */
    'stoat.snapToBoxes'?: boolean;
  }
}

// An augmentation that stops merging still compiles; this line fails when the key is missing.
const _merged: DepName = 'stoat.snapToBoxes';
void _merged;

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };

/** The center of a node as it is drawn, in world coordinates, inside a group or not. */
function centerOf(scene: LinkedScene, id: NodeId): At | null {
  const pose = worldPoseOf(scene, id);
  return pose ? { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 } : null;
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

/** Whether a link between two boxes would show. Boxes that touch or overlap leave it no line to draw or pick. */
function canLink(scene: LinkedScene, from: NodeId, to: NodeId): boolean {
  const [a, b] = [worldPoseOf(scene, from), worldPoseOf(scene, to)];
  return a !== undefined && b !== undefined && linkDraws(a, b);
}

/** Drags a line from a box's handle and, let go over another box, links the two. While the drag runs, the handle
 *  shows the line as an overlay, its end snapped onto a box's center when one is near; nothing is written until the
 *  end. */
export const connectAction = defineAction({
  id: 'stoat.connect',
  label: 'Connect',
  requires: ['scene', 'nodeAtPoint', 'snap'],
  // Ctrl suspends snapping and Shift constrains, as on every snapping drag; a binding can remap them.
  modifierRoles: SNAP_ROLES,
  // Where a drag would start this action, the kit's crosshair with its "add" mark. Over the handle itself, the
  // handle's own cursor is shown first.
  cursor: CONNECT_CURSOR,
  // While the drag runs, Stoat's own glyph: the crosshair carrying the link mark.
  activeCursor: LINK_CURSOR,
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
      // through a group, a page, or its layer.
      const sourceCenter = () => (
        scene.incarnation(from) === pressed && !scene.isHidden(from) && !scene.isLocked(from) ? centerOf(scene, from) : null
      );
      // The box a release at a point links, or `null`: the topmost box there, the source left out, while the source
      // is the box pressed and the link would have a line to draw. A pick, so it lands on what is drawn there. It
      // passes through anything else, so a link or a picture over a box does not hide it from the drop.
      const boxAt = (at: At): NodeId | null => {
        if (!sourceCenter()) return null;
        const passed = [from];
        let id = nodeAtPoint(at, passed);
        while (id && scene.get(id)?.data?.role !== 'box') {
          passed.push(id);
          id = nodeAtPoint(at, passed);
        }
        return id && canLink(scene, from, id) ? id : null;
      };
      // A point gesture drawn from the source box's center, which offers no target. It asks the canvas's sources
      // and, while the preferences snap to other boxes, the centers of the boxes a release would link, but not the grid.
      const toBoxes = ctx.deps['stoat.snapToBoxes'] !== false;
      const snap = ctx.deps.snap?.begin({
        gesture: 'point', press: ctx.drag?.start ?? ctx.world, origin, exclude: [from],
        sources: toBoxes ? [boxCenters(boxAt)] : [], omit: ['grid'],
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
            if (reason === 'cancel' || !sourceCenter()) return;
            // A release the page never saw has no point of its own: `end` is where the pointer came back with the
            // button up. The line ends where its last move left it, as the kit's drags land.
            if (end.unseenRelease !== true) follow(end);
            const to = boxAt(at);
            if (to) addLink(scene, from, to);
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
