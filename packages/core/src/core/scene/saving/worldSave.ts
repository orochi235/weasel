/**
 * Reading a save from before a scene's poses composed by default. Versions 1
 * and 2 stored every pose as world; version 3 stores a child's pose in the
 * frame of the nearest container that defines one.
 */
import { composeWorldPose, type PoseAdapter, type PoseComposition } from '../posing/composeFrame';
import { scenePoseAdapter } from '../store/scenePoseAdapter';
import { definesFrame, effectivePose, type PosedNode, type PoseSource } from '../posing/effectivePose';
import type { Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** What localizing reads of a node: where it sits, its pose, and whether it is a frame. */
export interface PlacedSpec<TPose> {
  id?: NodeId | string;
  parent?: NodeId | string | null;
  pose: TPose;
  dependsOn?: unknown;
  derivePose?: unknown;
}

/** `specs` by id, leaving out any without one. */
export function specsById<TSpec extends PlacedSpec<unknown>>(specs: readonly TSpec[]): Map<string, TSpec> {
  const byId = new Map<string, TSpec>();
  for (const spec of specs) if (spec.id !== undefined) byId.set(spec.id, spec);
  return byId;
}

/** The spec whose frame `spec`'s pose is stored in: its nearest ancestor among `byId` that defines one, passing over
 *  envelopes. `null` at the top of the tree, or where an ancestor is not among `byId`. */
export function frameSpecOf<TSpec extends PlacedSpec<unknown>>(spec: TSpec, byId: ReadonlyMap<string, TSpec>): TSpec | null {
  const seen = new Set<string>();
  let at = spec.parent == null ? undefined : byId.get(spec.parent);
  while (at !== undefined && at.id !== undefined && !seen.has(at.id)) {
    if (definesFrame(at)) return at;
    seen.add(at.id);
    at = at.parent == null ? undefined : byId.get(at.parent);
  }
  return null;
}

/**
 * `specs`, whose every pose is world, with each pose made local to the frame
 * it is stored in under `composition`: an old save as it loads, or a tree an
 * importer measured in world. A child of a container whose pose derives from
 * its children shares that container's frame, so it is rebased against the
 * frame above it. A spec under a singular frame keeps the pose it has: no
 * stored pose there draws where a world one does, and a load cannot refuse.
 */
export function localizeWorldPoses<TPose, TSpec extends PlacedSpec<TPose>>(
  specs: readonly TSpec[],
  composition: PoseComposition<TPose>,
): TSpec[] {
  return localizeAgainstDrawn(specs, composition);
}

/** {@link localizeWorldPoses}, with the ids in `settled` already at the pose they draw at, so not derived again. */
function localizeAgainstDrawn<TPose, TSpec extends PlacedSpec<TPose>>(
  specs: readonly TSpec[],
  composition: PoseComposition<TPose>,
  settled?: ReadonlySet<string>,
): TSpec[] {
  const byId = specsById(specs);
  const drawn = drawnResolver(byId, (spec) => spec.pose, settled);
  return specs.map((spec) => {
    const frame = frameSpecOf(spec, byId);
    const local = frame === null ? null : composition.decompose(drawn(frame), spec.pose);
    return local === null ? spec : { ...spec, pose: local };
  });
}

/**
 * `(spec) => the pose it draws at`, where `worldOf` answers each spec's world pose: what its `derivePose` makes of
 * its dependencies' drawn poses, by the scene's own resolver, or the given pose where it derives nothing. Every pose
 * read is world, so the derivation reads them as they are. A cycle answers the given pose where it closes.
 */
function drawnResolver<TPose, TSpec extends PlacedSpec<TPose>>(
  byId: ReadonlyMap<string, TSpec>,
  worldOf: (spec: TSpec) => TPose,
  settled?: ReadonlySet<string>,
): (spec: TSpec) => TPose {
  const kids = new Map<string, NodeId[]>();
  for (const [id, spec] of byId) {
    if (spec.parent == null) continue;
    const list = kids.get(spec.parent) ?? [];
    list.push(id as NodeId);
    kids.set(spec.parent, list);
  }
  const posed = new Map<string, PosedNode<TPose>>();
  const get = (id: string): PosedNode<TPose> | undefined => {
    let node = posed.get(id);
    if (node !== undefined) return node;
    const spec = byId.get(id);
    if (spec === undefined) return undefined;
    const { derivePose, ...rest } = spec as TSpec & { derivePose?: PosedNode<TPose>['derivePose'] };
    node = {
      ...(rest as object), id: id as NodeId, parent: (spec.parent ?? null) as NodeId | null, pose: worldOf(spec),
      ...(derivePose !== undefined && settled?.has(id) !== true ? { derivePose } : {}),
    } as PosedNode<TPose>;
    posed.set(id, node);
    return node;
  };
  const source: PoseSource<TPose> = {
    overrides: { read: () => undefined },
    get: (id) => get(id),
    childrenOf: (id) => kids.get(id) ?? [],
  };
  return (spec) => {
    const node = spec.id === undefined ? undefined : get(spec.id);
    return node === undefined ? worldOf(spec) : effectivePose(source, node);
  };
}

/**
 * Where each of `specs` draws: its pose folded through the frames above it
 * under `composition`, by id. The inverse of {@link localizeWorldPoses}, for
 * a reader of a spec list that is not in a scene yet.
 */
export function worldPosesOf<TPose, TSpec extends PlacedSpec<TPose>>(
  specs: readonly TSpec[],
  composition: PoseComposition<TPose>,
): Map<string, TPose> {
  const byId = specsById(specs);
  const world = new Map<string, TPose>();
  const busy = new Set<string>();
  const worldOf = (spec: TSpec): TPose => {
    const id = spec.id;
    if (id === undefined) return spec.pose;
    const known = world.get(id);
    if (known !== undefined) return known;
    if (busy.has(id)) return spec.pose;
    busy.add(id);
    const frame = frameSpecOf(spec, byId);
    const pose = frame === null ? spec.pose : composition.compose(drawn(frame), spec.pose);
    busy.delete(id);
    world.set(id, pose);
    return pose;
  };
  const drawn = drawnResolver(byId, worldOf);
  return new Map([...byId.values()].map((spec) => [spec.id as string, worldOf(spec)]));
}

/**
 * `specs`, whose every pose is world, as they are stored once added to
 * `scene`: each made local to the frame it lands in, whether that frame is
 * among `specs` or already in the scene.
 */
export function localizeInScene<TPose, TSpec extends PlacedSpec<TPose>>(
  scene: Scene<unknown, string, TPose>,
  specs: readonly TSpec[],
): TSpec[] {
  const own = new Set<string>();
  for (const spec of specs) if (spec.id !== undefined) own.add(spec.id);
  // Each container already in the scene, at the world pose it is drawn at.
  const above = new Map<string, PlacedSpec<TPose>>();
  const poses = scenePoseAdapter(scene as never) as unknown as PoseAdapter<TPose>;
  const reach = (id: NodeId | string | null | undefined): void => {
    while (id != null && !own.has(id) && !above.has(id)) {
      const node = scene.get(id as NodeId);
      if (node === undefined) return;
      above.set(id, { ...node, pose: composeWorldPose(poses, id, scene.composition.compose) });
      id = node.parent;
    }
  };
  for (const spec of specs) reach(spec.parent);
  if (above.size === 0) return localizeWorldPoses(specs, scene.composition);
  // Those carry the world pose they are drawn at already, and their dependencies may not be in the list.
  const all = localizeAgainstDrawn<TPose, PlacedSpec<TPose>>([...above.values(), ...specs], scene.composition, new Set(above.keys()));
  return all.slice(above.size) as TSpec[];
}
