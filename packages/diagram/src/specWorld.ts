import { RIGID_POSE_COMPOSITION, worldPosesOf, type DerivedDep, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { DiagramSpec } from './dataTypes';

/** Where each of `specs` draws, by id: its pose folded through the containers above it under `composition`, which
 *  must be the one `diagramScene` was given (default, as there, {@link RIGID_POSE_COMPOSITION}). */
export const specWorldPoses = (
  specs: readonly DiagramSpec[],
  composition: PoseComposition<RectPose> = RIGID_POSE_COMPOSITION,
): Map<string, RectPose> => worldPosesOf(specs as never, composition) as Map<string, RectPose>;

/** Each spec by id as an edge router reads one of its ends: the spec, at the pose it draws at. */
export function specDeps(specs: readonly DiagramSpec[], world: ReadonlyMap<string, RectPose>): (id: unknown) => DerivedDep<RectPose> | undefined {
  const byId = new Map(specs.map((s) => [s.id as string, s]));
  return (id) => {
    const s = byId.get(id as string);
    if (s === undefined) return undefined;
    const pose = world.get(s.id as string) ?? (s.pose as RectPose);
    return { node: { ...s, parent: null, pose } as never, pose, path: null };
  };
}

/** `specs` in the order a scene loaded from them draws: tree preorder, each beside its siblings where its `index`
 *  puts it, else after them. One whose parent is not listed is a root; one in a parent cycle, which no scene
 *  loads, is left out. */
export function specRenderOrder(specs: readonly DiagramSpec[]): DiagramSpec[] {
  const ids = new Set(specs.map((s) => s.id as string));
  const childrenOf = new Map<string | null, DiagramSpec[]>();
  for (const spec of specs) {
    const parent = spec.parent != null && ids.has(spec.parent) ? (spec.parent as string) : null;
    const siblings = childrenOf.get(parent) ?? [];
    const last = siblings.length;
    siblings.splice(Math.max(0, Math.min(spec.index ?? last, last)), 0, spec);
    childrenOf.set(parent, siblings);
  }
  const out: DiagramSpec[] = [];
  const stack = [...(childrenOf.get(null) ?? [])].reverse();
  while (stack.length > 0) {
    const spec = stack.pop()!;
    out.push(spec);
    const children = childrenOf.get(spec.id as string) ?? [];
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!);
  }
  return out;
}
