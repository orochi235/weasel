/**
 * The `'slide'` look of a reorder: the carried item under the pointer and the
 * others in the places they would take, published as pose overrides so
 * everything that derives its pose from them follows.
 */
import {
  composesFrames, composeWorldPose, effectivePose, rebaseLocalPose, sceneViewPoseAdapter, type AnyScene,
  type PoseAdapter, type TargetTransform,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { ReorderItem, ReorderSlots } from './reorder';
import { REORDER_FRAME, type FramedReorderSlots } from './reorderFrame';
import type { Rect } from '@weasel-js/geom';

/** Where an item stands along the axis: its start and its length. */
interface Span {
  start: number;
  size: number;
}

/**
 * Where each item starts along the axis once they stand in `order`: packed
 * from where the first stood, each gap kept at its place in the row.
 */
function packed(items: readonly string[], spans: ReadonlyMap<string, Span>, order: readonly string[]): Map<string, number> {
  const gaps = items.slice(1).map((m, i) => spans.get(m)!.start - (spans.get(items[i]!)!.start + spans.get(items[i]!)!.size));
  const out = new Map<string, number>();
  let at = items.length > 0 ? spans.get(items[0]!)!.start : 0;
  order.forEach((m, i) => {
    out.set(m, at);
    at += spans.get(m)!.size + (gaps[i] ?? gaps[gaps.length - 1] ?? 0);
  });
  return out;
}

/** The scene nodes that move with `item`. */
export const carriedBy = (item: ReorderItem): readonly string[] => item.carries ?? [item.id];

type MovedPose = (delta: number) => unknown | null;

/** Capture the nodes that need their own pose override for this move along the sequence axis. */
export function captureCarried(scene: AnyScene, item: ReorderItem, axis: ReorderSlots['axis'], transform?: TargetTransform): Map<NodeId, MovedPose> {
  const { composition } = scene;
  const direction = axis === 'x' ? 0 : 2;
  const dx = transform?.toWorld[direction] ?? (axis === 'x' ? 1 : 0);
  const dy = transform?.toWorld[direction + 1] ?? (axis === 'y' ? 1 : 0);
  const shift = (pose: Rect, delta: number) => ({ ...pose, x: pose.x + dx * delta, y: pose.y + dy * delta });
  const framed = composesFrames(composition);
  const adapter = sceneViewPoseAdapter(scene);
  const poses = new Map<NodeId, MovedPose>();
  for (const id of carriedBy(item) as readonly NodeId[]) {
    const node = scene.get(id);
    if (node === undefined || node.derivePose !== undefined) continue;
    if (!framed) {
      const pose = effectivePose(scene, node) as Rect;
      poses.set(id, (delta) => shift(pose, delta));
      continue;
    }
    const parent = adapter.getParent(id);
    const world = composeWorldPose(adapter, id, composition.compose) as Rect;
    const local = (pose: Rect) => rebaseLocalPose(adapter, pose, parent, composition.compose, composition.decompose);
    if (local(world) !== null) poses.set(id, (delta) => local(shift(world, delta)));
  }
  if (framed) {
    const moving = new Set(poses.keys());
    for (const id of moving) {
      if (ridesCarriedFrame(adapter, id, moving)) poses.delete(id);
    }
  }
  return poses;
}

function ridesCarriedFrame(adapter: PoseAdapter<unknown>, id: NodeId, moving: ReadonlySet<NodeId>): boolean {
  const seen = new Set<string>([id]);
  for (let parent = adapter.getParent(id); parent !== null && !seen.has(parent); parent = adapter.getParent(parent)) {
    if ((adapter.definesFrame?.(parent) ?? true) && moving.has(parent as NodeId)) return true;
    seen.add(parent);
  }
  return false;
}

const RELEASE_MS = 500;

/** Slides `slots`' items around `carried` until dropped, or kept past a commit. */
export function slideOthers(scene: AnyScene, slots: FramedReorderSlots, carried: string) {
  const { axis } = slots;
  const size = axis === 'x' ? 'width' : 'height';
  const ids = slots.items.map((i) => i.id);
  const spans = new Map(slots.items.map((i) => [i.id, { start: i.bounds[axis], size: i.bounds[size] }]));
  const nodes = slots.items.map((item) => ({ id: item.id, poses: captureCarried(scene, item, axis, slots[REORDER_FRAME]) }));
  const hold = scene.overrides.hold();
  return {
    /** The items standing in `order`, or as they were for `null`, with the carried one `by` along. */
    show(order: readonly string[] | null, by: number): void {
      const starts = packed(ids, spans, order ?? ids);
      hold.set(nodes.flatMap(({ id, poses }) => {
        const d = id === carried ? by : starts.get(id)! - spans.get(id)!.start;
        const overrides: (readonly [NodeId, unknown])[] = [];
        for (const [node, move] of poses) {
          const pose = move(d);
          if (pose !== null) overrides.push([node, pose]);
        }
        return overrides;
      }));
    },
    drop: () => hold.drop(),
    /** Held until the host's new specs land, so the items do not jump back for
     *  the frames in between; a host that keeps the old order gets it back shortly after. */
    keep(): () => void {
      const release = () => {
        stop();
        clearTimeout(timer);
        hold.drop();
      };
      const stop = scene.subscribe(release);
      const timer = setTimeout(release, RELEASE_MS);
      return release;
    },
  };
}
