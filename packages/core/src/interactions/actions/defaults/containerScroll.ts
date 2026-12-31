/**
 * Wheel scrolling of a layout container whose content runs past its bounds,
 * such as `tileGrid({ overflow: 'scroll' })`. The strategy's `contentExtent`
 * says how far; the offset goes to `scene.scroll`, which moves what the view
 * shows and leaves the document where it is.
 */
import { invert, transformPoint, pathContainsPoint, type Rect, rectContainsPoint } from '@weasel-js/geom';
import { ownClipOf } from 'canvas/nodeDraw/ownClip';
import { defineAction, type ActionDeps } from '@weasel-js/routing';
import { poseDescriptorForNode, translatePoseViaDescriptor, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { targetTransformOf, worldToLocal } from 'core/geometry/targetFrame';
import { composeWorldPose } from 'core/scene/posing/composePose';
import { sceneLayoutSource } from 'core/scene/layout/layoutPass';
import { nodeGates } from 'core/scene/nodeState/nodeGates';
import { scenePoseAdapter } from 'core/scene/store/scenePoseAdapter';
import { strategyView, viewedContainer } from 'core/scene/layout/strategyView';
import type { NodeId } from 'core/scene/types';
import { wheelPan } from 'core/viewport/wheelHandler';
import { scenePoseFrame } from '../transforms/poseFrame';
import { poseDescriptorOf } from '../depTypes/poseDescriptorDep';
import type { AnyScene } from 'core/scene/anyScene';
import type {} from '../params/actionParamSchema';
import { VIEWPORT_GROUP } from '../params/actionGroups';

/** How far a container's content can scroll on each axis, in its own units:
 *  `[min, max]`, zero included, so an unscrolled container is in range. */
export interface ScrollRange {
  x: readonly [number, number];
  y: readonly [number, number];
}

/**
 * How far `id`'s content can scroll: the span its layout's `contentExtent`
 * reaches past its bounds, read through the document fold the layout pass
 * arranges it in. The strategy sees the container as the pass shows it,
 * upright where its unturned box sits, so the span runs along the axes a scroll
 * offset does and a turned container scrolls by its own length rather than its box's. `null` for a node whose layout reports no extent, one whose
 * pose is not a frame or is a singular one, and under a composition that cannot scroll.
 */
export function scrollRange(scene: AnyScene, id: NodeId, descriptor: PoseDescriptor<unknown>): ScrollRange | null {
  const layout = scene.layoutOf(id);
  const node = scene.get(id);
  const { composition } = scene;
  if (!layout?.contentExtent || !node || !composition.scroll) return null;
  const doc = scenePoseAdapter(scene);
  if (doc.definesFrame?.(id) === false) return null;
  const world = (at: NodeId): unknown => composeWorldPose(doc, at, composition.compose);
  const own = poseDescriptorForNode(descriptor, node);
  const view = strategyView(
    world(id),
    composition,
    (p) => own.getBounds(p),
    (p, from, to) => translatePoseViaDescriptor(p, to.x - from.x, to.y - from.y, own),
  );
  if (view === null) return null;
  const { container, children } = viewedContainer(view, sceneLayoutSource(scene), id, world);
  const e = layout.contentExtent(container, children);
  const b = view.bounds;
  return { x: overhang(e.x, e.width, b.x, b.width), y: overhang(e.y, e.height, b.y, b.height) };
}

/** How far the span at `from` runs past the one at `at` on each side. Rounding far from the origin is not a span: a
 *  container whose content fits would take the wheel for it. */
function overhang(from: number, length: number, at: number, size: number): readonly [number, number] {
  const rounding = (Math.abs(at) + Math.abs(size)) * 1e-12;
  const before = from - at;
  const after = from + length - (at + size);
  return [before < -rounding ? before : 0, after > rounding ? after : 0];
}

const canScroll = (r: ScrollRange): boolean => r.x[0] < r.x[1] || r.y[0] < r.y[1];

const isBox = (p: unknown): p is Rect => {
  const b = p as Partial<Rect> | null;
  return typeof b?.x === 'number' && typeof b.y === 'number' && typeof b.width === 'number' && typeof b.height === 'number';
};

/** Whether the world point `at` falls on a container shown at `pose`, tested
 *  in its own unturned box, so a turned container takes only its own area. */
function shownAt(pose: unknown, at: { x: number; y: number }, bounds: () => Rect): boolean {
  const b = isBox(pose) ? pose : bounds();
  const p = isBox(pose) ? worldToLocal(targetTransformOf(pose), at.x, at.y) : at;
  return p !== null && rectContainsPoint(b, p.x, p.y);
}

/** A container whose content can scroll, with how far. */
export interface ScrollableContainer { id: NodeId; range: ScrollRange }

interface ShownScrollable extends ScrollableContainer { pose: unknown }

/** The shown containers under the world point `at` whose content can scroll,
 *  innermost first: the innermost one and each that holds it. A container's
 *  clip hides what it holds from the point wherever it leaves the point out. */
function scrollablesAt(scene: AnyScene, at: { x: number; y: number }, descriptor: PoseDescriptor<unknown>, top?: string): ShownScrollable[] {
  const gates = nodeGates(scene);
  const view = scenePoseFrame(scene);
  const hits = new Map<NodeId, ShownScrollable>();
  let innermost: NodeId | null = null;
  const topId = top !== undefined && scene.get(top as NodeId) ? top as NodeId : undefined;
  const ancestors = topId === undefined ? undefined : new Set(scene.ancestorsOf(topId));
  const visit = (ids: readonly NodeId[], insideTop: boolean): void => {
    for (const id of ids) {
      const node = scene.get(id);
      if (!node || gates.hidden(id)) continue;
      const inside = insideTop || id === topId;
      if (!inside && !ancestors?.has(id)) continue;
      const pose = view.world(id);
      const range = scrollRange(scene, id, descriptor);
      if (range && canScroll(range) && shownAt(pose, at, () => poseDescriptorForNode(descriptor, node).getBounds(pose))) {
        hits.set(id, { id, range, pose });
        innermost = id;
      }
      const clip = ownClipOf(node, pose);
      if (clip === null || pathContainsPoint(clip, at.x, at.y)) visit(scene.childrenOf(id), inside);
    }
  };
  visit(scene.roots, topId === undefined);
  const out: ShownScrollable[] = [];
  for (let id: NodeId | null = innermost; id !== null; id = scene.get(id)?.parent ?? null) {
    const hit = hits.get(id);
    if (hit) out.push(hit);
  }
  return out;
}

/** The containers reached by the wheel on the painted hit branch, innermost first. */
function wheelChain(scene: AnyScene, deps: ActionDeps | undefined, at: { x: number; y: number }): ShownScrollable[] {
  return scrollablesAt(scene, at, poseDescriptorOf(deps?.poseDescriptor), deps?.hitAt?.(at)?.id);
}

/** The innermost shown container under the world point `at` whose content
 *  can scroll, with its range. `top`, the node painted topmost at `at`,
 *  leaves out every container it is painted over rather than inside. */
export function scrollableAt(
  scene: AnyScene,
  at: { x: number; y: number },
  descriptor: PoseDescriptor<unknown>,
  top?: string,
): ScrollableContainer | null {
  const hit = scrollablesAt(scene, at, descriptor, top)[0];
  return hit ? { id: hit.id, range: hit.range } : null;
}

/** The wheel delta expressed in the container's scroll axes. */
function localScrollDelta(scene: AnyScene, pose: unknown, by: { x: number; y: number }): { x: number; y: number } {
  const { composition } = scene;
  if (!composition.scroll) return by;
  const at = pose as Partial<Rect> | null;
  const basis = (offset: { x: number; y: number }) => {
    // Called on its composition, whose `scroll` may read `this`.
    const moved = composition.scroll?.(pose, offset) as Partial<Rect> | undefined;
    return [(at?.x ?? NaN) - (moved?.x ?? NaN), (at?.y ?? NaN) - (moved?.y ?? NaN)] as const;
  };
  const [ax, ay] = basis({ x: 1, y: 0 });
  const [bx, byAxis] = basis({ x: 0, y: 1 });
  if (![ax, ay, bx, byAxis].every(Number.isFinite)) return by;
  const local = invert([ax, ay, bx, byAxis, 0, 0]);
  if (!local) return by;
  const [x, y] = transformPoint(local, by.x, by.y);
  return { x, y };
}

/** `from` moved by `d`, clamped to `range` but never past `from` in `d`'s
 *  direction, so an offset left outside a range that shrank steps back by the
 *  wheel rather than jumping to the range's edge. */
function stepToward(from: number, d: number, [lo, hi]: readonly [number, number]): number {
  if (d > 0) return Math.min(from + d, Math.max(hi, from));
  if (d < 0) return Math.max(from + d, Math.min(lo, from));
  return from;
}

function sceneOf(deps: ActionDeps | undefined): AnyScene | undefined {
  return (deps as { scene?: AnyScene } | undefined)?.scene;
}

/**
 * Wheel over a container whose content runs past its bounds scrolls that
 * content along the container's own axes, clamped to the strategy's
 * `contentExtent`; Shift+wheel scrolls it across. A container already at the
 * end of its range in the wheel's direction hands the wheel to the scrollable
 * container holding it, and past the outermost one the action passes, so the
 * wheel pans the viewport. Anywhere else it declines, as it does over a node
 * the `hitAt` classifier finds painted over the container.
 */
export const containerScrollAction = defineAction({
  id: 'container.scroll',
  label: 'Scroll container (wheel)',
  group: VIEWPORT_GROUP,
  defaultBinding: [
    { spec: { kind: 'wheel' }, opts: { id: 'container.scroll.wheel', yields: true } },
    {
      spec: { kind: 'wheel', mods: { shift: true } },
      opts: { id: 'container.scroll.swapAxis', yields: true, params: { swapAxis: true } },
    },
  ],
  requires: ['scene', 'view', 'poseDescriptor', 'hitAt'],
  enabled: (deps, at) => {
    const scene = sceneOf(deps);
    if (!scene || !at) return 'not-applicable';
    return wheelChain(scene, deps, at).length > 0 ? true : 'not-applicable';
  },
  invoker: {
    timing: 'immediate',
    run(deps, params) {
      const scene = sceneOf(deps);
      const view = deps.view?.get();
      const world = params?.world;
      if (!scene || !view || !world) return 'pass';
      const delta = { deltaX: params?.deltaX ?? 0, deltaY: params?.deltaY ?? 0 };
      // The pan's own conversion, from a view at the origin: how far the wheel moves in world units.
      const by = wheelPan({ x: 0, y: 0, scale: view.scale }, delta, { swapAxis: params?.swapAxis === true });
      for (const hit of wheelChain(scene, deps, world)) {
        const from = scene.scroll.get(hit.id) ?? { x: 0, y: 0 };
        const delta = localScrollDelta(scene, hit.pose, by);
        const to = {
          ...from,
          x: stepToward(from.x, delta.x, hit.range.x),
          y: stepToward(from.y, delta.y, hit.range.y),
        };
        if (to.x === from.x && to.y === from.y) continue;
        scene.scroll.set(hit.id, to);
        return undefined;
      }
      return 'pass';
    },
  },
});
