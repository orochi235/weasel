import {
  SNAP_ANGLE_STEP, SNAP_ROLES, gesturing, nodeGates, not, snapMods, worldPoseOf, type FeaturePreset, type RectPose,
  type Scene, type SurfaceContribution,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, type InvocationCtx, type NodeId } from '@weasel-js/routing';
import { boxCenters } from './centers';
import { LINK_PAINTER } from '../18-picking/drawBox';
import type { StoatData } from '../18-picking/model';
import { CONNECT_CURSOR, CONNECT_HANDLE, createConnectLayer, type ConnectScratch } from './handle';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type LinkedScene = Scene<StoatData, string, RectPose>;
type At = { x: number; y: number };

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

/** Drags a line from a box's handle and, let go over another box, links the two. While the drag runs, the handle
 *  shows the line as an overlay, ending at the center of the box a release would link, or else where the snapped
 *  pointer is; nothing is written until the end. */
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
      const start = scene && from ? centerOf(scene, from) : null;
      if (!scene || !nodeAtPoint || !from || pressed === undefined || !start) return {};
      // The topmost box under a point, the source among them: a pick, so it lands on what is drawn there. It passes
      // through anything else, so a link brought to the front does not hide a box from the drop.
      const topBoxAt = (at: At): NodeId | null => {
        const passed: NodeId[] = [];
        let id = nodeAtPoint(at, passed);
        while (id && scene.get(id)?.data.role !== 'box') {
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
      // The source's center now: it may have moved since the press. Gone, replaced by another node with its id, no
      // longer a box, or hidden or locked by its own flag, a group's, or a layer's, it links nothing.
      const source = (): At | null => {
        if (scene.incarnation(from) !== pressed || scene.get(from)?.data.role !== 'box') return null;
        const gates = nodeGates(scene);
        return gates.hidden(from) || gates.locked(from) ? null : centerOf(scene, from);
      };
      // --8<-- [start:snap]
      // A point gesture drawn from the source box's center, which offers no target. It asks the canvas's sources
      // and the centers of the boxes a release would link, but not the grid. Shift holds the line to steps of 15
      // degrees.
      const snap = ctx.deps.snap?.begin({
        gesture: 'point', press: ctx.drag?.start ?? ctx.world, origin: start, exclude: [from],
        sources: [boxCenters(boxAt)], omit: ['grid'], constrain: { step: SNAP_ANGLE_STEP },
      }) ?? null;
      // What a release would link for the pointer and the snap modifiers of `move`, and where the line ends: the one
      // answer the overlay and the drop both read, so the line shown is the link made.
      const reach = (move: InvocationCtx): { to: NodeId | null; end: At } => {
        const pointer = move.drag?.current ?? move.world;
        const mods = snapMods(move);
        const snapped = snap ? snap.at(pointer, mods).point : pointer;
        // The box at the snapped point. A guide can pull the point off the box under the pointer, which is still the
        // one meant; under Shift the pointer may be far from the line, so only a box the line's end lands on counts.
        // A snap onto the source, or a release on it, links nothing.
        const top = topBoxAt(snapped) ?? (mods.constrain ? null : topBoxAt(pointer));
        const to = top === from ? null : top;
        const center = to ? centerOf(scene, to) : null;
        // A link ends at its box's center, so the line does too.
        return to && center ? { to, end: center } : { to: null, end: snapped };
      };
      let held = reach(ctx);
      // A release the page never saw (`unseenRelease`) reports where the pointer came back, not where it was let go,
      // so it moves nothing: the drop links what the line last showed.
      const follow = (move: InvocationCtx) => {
        if (!move.unseenRelease) held = reach(move);
      };
      return {
        kind: 'connect',
        onMove: follow,
        overlay: () => {
          const a = source();
          return a ? { kind: 'polyline', points: [a, held.end], role: 'connector' } : null;
        },
        onEnd(end, reason) {
          try {
            if (reason === 'cancel') return;
            follow(end);
            const a = source();
            if (a && held.to) addLink(scene, from, held.to, a, held.end);
          } finally {
            // Ending the session clears its marks from the readout.
            snap?.end();
          }
        },
      };
      // --8<-- [end:snap]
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
      // --8<-- [start:drag-binding]
      // The handle claims a press with any modifiers held, and a spec naming no mods matches only an unmodified one.
      // `snapMods` still reads Shift and Ctrl from each move.
      { spec: { kind: 'drag', target, mods: ANY_MODS }, actionId: 'stoat.connect', opts: { id: 'stoat.connect.drag' } },
      // --8<-- [end:drag-binding]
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
