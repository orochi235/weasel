import {
  composesFrames, frameInverts, heldInFrame, rebaseLocalPose, scenePoseAdapter, scenePoseFrame, worldPoseOf,
  type ShownOverride,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { deepEqual, getOwn } from '@weasel-js/registry';
import type { Point } from '@weasel-js/geom';
import type { SymmetryChange, SymmetryController } from './controller';
import { centerOfPose, centerUnder, isSymmetryGroup, symmetrySpecOf } from './group';
import type { SymmetrySpec } from './kinds';

type Scene = SymmetryController['scene'];

function storedSpec(data: unknown): Record<string, unknown> {
  const spec = (data as { symmetry?: unknown } | null | undefined)?.symmetry;
  return typeof spec === 'object' && spec !== null ? spec as Record<string, unknown> : {};
}

export function withSymmetrySpec(data: unknown, change: Partial<SymmetrySpec>): unknown {
  const next = { ...(data as object), symmetry: { ...storedSpec(data), ...change } };
  return deepEqual(symmetrySpecOf(data), symmetrySpecOf(next)) ? data : next;
}

export function readDragBaseline(scene: Scene, id: NodeId) {
  return { spec: storedSpec(scene.get(id)?.data), pose: worldPoseOf(scene, id, 'document') };
}

export function changeStillCurrent(
  scene: Scene, id: NodeId, change: SymmetryChange, before: ReturnType<typeof readDragBaseline>,
): SymmetryChange {
  const now = readDragBaseline(scene, id);
  const spec = Object.fromEntries(Object.entries(change.spec ?? {}).filter(([key]) =>
    Object.hasOwn(before.spec, key) === Object.hasOwn(now.spec, key)
    && deepEqual(getOwn(before.spec, key), getOwn(now.spec, key))));
  return { spec, ...(change.center && deepEqual(now.pose, before.pose) ? { center: change.center } : {}) };
}

/** Plan both sides of the rebase before changing either frame. */
export function centerMove(
  scene: Scene, id: NodeId, center: Point,
): { pose: unknown; contents: Map<NodeId, unknown> } | null {
  const node = scene.get(id);
  if (!node) return null;
  const at = centerUnder(scene, center, node.parent);
  if (!at) return null;
  const { x, y } = centerOfPose(node.pose);
  const box = node.pose as { x?: number; y?: number };
  const pose = { ...box, x: (box.x ?? 0) + (at.x - x), y: (box.y ?? 0) + (at.y - y) };
  if (deepEqual(pose, node.pose)) return null;
  const contents = new Map<NodeId, unknown>();
  const { compose, decompose } = scene.composition;
  if (!composesFrames(scene.composition)) return { pose, contents };
  const adapter = scenePoseAdapter(scene);
  const moved = { ...adapter, getPose: (key: string) => key === id ? pose : adapter.getPose(key) };
  const held = heldInFrame(scene, id);
  if (held.length && !frameInverts(moved, id, scene.composition)) return null;
  for (const child of held) {
    const node = scene.get(child)!;
    if (node.derivePose) continue;
    const local = rebaseLocalPose(moved, worldPoseOf(scene, child, 'document'), node.parent, compose, decompose);
    if (local === null) return null;
    contents.set(child, local);
  }
  return { pose, contents };
}

export function createPreview(scene: Scene, id: NodeId) {
  const hold = scene.overrides.hold();
  const incarnation = scene.incarnation(id);
  const initial = new Map(heldInFrame(scene, id).map((child) => [child, scene.incarnation(child)]));
  let movedCenter = false;

  const arrivals = () => heldInFrame(scene, id).filter((child) =>
    initial.get(child) !== scene.incarnation(child) && !scene.get(child)?.derivePose);

  const current = () => incarnation === scene.incarnation(id);
  return {
    current,
    show(change: SymmetryChange) {
      if (!current() || scene.isLocked(id)) return;
      const frame = new Map<NodeId, ShownOverride<unknown>>();
      const group: ShownOverride<unknown> = {};
      if (change.spec) {
        const spec = change.spec;
        group.data = (stored) => withSymmetrySpec(stored, spec);
      }
      if (change.center) {
        const move = centerMove(scene, id, change.center);
        if (move) {
          group.pose = move.pose;
          for (const [child, pose] of move.contents) frame.set(child, { pose });
        }
      }
      if (movedCenter) {
        const next = scenePoseFrame(scene, new Map([[id, group.pose ?? scene.get(id)!.pose]]));
        for (const child of arrivals()) {
          const pose = next.local(child, worldPoseOf(scene, child));
          if (pose !== null) frame.set(child, { pose });
        }
      }
      movedCenter ||= group.pose !== undefined && composesFrames(scene.composition);
      frame.set(id, group);
      hold.show(frame);
    },
    drop() {
      if (!movedCenter || !current()) {
        hold.drop();
        return;
      }
      const added = arrivals().map((child) => ({
        child, node: scene.get(child), world: worldPoseOf(scene, child),
      }));
      hold.drop();
      const frame = scenePoseFrame(scene);
      scene.untracked(() => scene.unlocked(() => {
        for (const { child, node, world } of added) {
          if (scene.get(child) !== node) continue;
          const pose = frame.local(child, world);
          if (pose !== null && !deepEqual(pose, node?.pose)) scene.setPose(child, pose);
        }
      }));
    },
  };
}

export function createSymmetryPreviews(scene: Scene) {
  const previews = new Map<NodeId, ReturnType<typeof createPreview>>();
  return (id: NodeId, change: SymmetryChange | null): void => {
    let preview = previews.get(id);
    if (change === null) {
      previews.delete(id);
      preview?.drop();
      return;
    }
    if (!isSymmetryGroup(scene, id) || scene.isLocked(id)) return;
    if (preview && !preview.current()) {
      preview.drop();
      preview = undefined;
    }
    if (!preview) {
      preview = createPreview(scene, id);
      previews.set(id, preview);
    }
    preview.show(change);
  };
}
