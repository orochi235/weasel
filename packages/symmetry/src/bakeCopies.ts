import type { Affine, Point } from '@weasel-js/geom';
import {
  DRAWS_SELF, composeWorldPose, definesFrame, findNodeShape, nodeGates, ownClipOf, planeKey, sceneDerivedPathOf,
  sceneViewPoseAdapter, standaloneCopyNode, statedFields, worldPoseOf, type Scene, type SceneNode,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { carriedClip, unshown } from './bakeClips';
import { carryPose, isBox } from './carry';
import { localPoseUnder } from './frames';

type AnyScene = Scene<unknown, string, unknown>;

/** One copy a bake makes of a symmetry group's contents. */
export interface CopyRun {
  /** The copy's transform, as the group drew it: in the shown world. */
  m: Affine;
  /** How far the shown world sits from the document where the copies go, a scroll's offset, taken back out of each
   *  carried pose so the copy draws where the live one did. */
  shift: Point;
  /** The layer of the group drawing the copy: a node on another parallax plane is not copied. */
  layer: string;
  /** Where every node the bake cannot copy is reported. */
  skipped: NodeId[];
}

/** Whether layers `a` and `b` draw in one plane: neither a parallax plane, or both the same one. A copy carried into
 *  another plane moves with the camera, which no stored pose reproduces. */
function samePlane(scene: AnyScene, a: string, b: string): boolean {
  if (a === b) return true;
  const plane = (l: string) => scene.layers.find((r) => r.id === l)?.parallax;
  return planeKey(plane(a)) === planeKey(plane(b));
}

/** How far `ids` show from where they are stored, read off the first of them with a box pose. */
export function shownShift(scene: AnyScene, ids: readonly NodeId[]): Point {
  for (const id of ids) {
    if (!definesFrame(scene.get(id)!)) continue;
    const shown = worldPoseOf(scene, id, 'shown');
    const doc = worldPoseOf(scene, id, 'document');
    if (isBox(shown) && isBox(doc)) return { x: shown.x - doc.x, y: shown.y - doc.y };
  }
  return { x: 0, y: 0 };
}

/** Store each node of `shown` where its pose there showed, `shift` taken back out, so it shows there still. */
export function keepShown(scene: AnyScene, shown: readonly (readonly [NodeId, unknown])[], shift: Point): void {
  for (const [n, pose] of shown) {
    const local = isBox(pose) ? localPoseUnder(scene, unshown(pose, shift), scene.get(n)?.parent ?? null) : null;
    if (local !== null) scene.setPose(n, local);
  }
}

type SourceNode = SceneNode<unknown, string, unknown>;

interface CopyPlan {
  node: SourceNode;
  world: unknown;
  proxy: boolean;
  children: CopyPlan[];
}

function drawsOwnPaint(node: SourceNode): boolean {
  if (node.kind === 'mark' || findNodeShape(node) !== undefined) return true;
  const data = node.data as { background?: unknown; border?: unknown; label?: unknown } | null | undefined;
  return Boolean(data?.background || data?.border || data?.label);
}

function planCopies(scene: AnyScene, ids: readonly NodeId[], run: CopyRun): CopyPlan[] {
  const parts = nodeGates(scene).parts;
  const derivedPath = sceneDerivedPathOf(scene);
  function plan(id: NodeId, cut: boolean): CopyPlan[] {
    const node = scene.get(id);
    if (!node) return [];
    const proxy = !samePlane(scene, node.layer, run.layer);
    const world = worldPoseOf(scene, id, 'shown');
    const draws = drawsOwnPaint(node) && (parts(node) & DRAWS_SELF) !== 0;
    const clipped = proxy && ownClipOf(node, world, () => derivedPath(node)) !== null;
    if ((cut || proxy) && draws) run.skipped.push(id);
    if (!cut && !proxy && !isBox(world) && !(node.dependsOn !== undefined && node.derivePose !== undefined)) {
      run.skipped.push(id);
      return [];
    }
    const children = scene.childrenOf(id).flatMap((child) => plan(child, cut || clipped));
    return cut || clipped || (proxy && children.length === 0) ? [] : [{ node, world, proxy, children }];
  }
  return ids.flatMap((id) => plan(id, false));
}

interface Target {
  id: NodeId;
  parent: NodeId;
  world: unknown;
}

function copySources(plans: readonly CopyPlan[], copied = new Set<NodeId>()): Set<NodeId> {
  for (const plan of plans) {
    if (!plan.proxy) copied.add(plan.node.id);
    copySources(plan.children, copied);
  }
  return copied;
}

function prepareCopies(scene: AnyScene, plans: readonly CopyPlan[], run: CopyRun) {
  const copied = copySources(plans);
  const adapter = sceneViewPoseAdapter(scene);
  function prepare(plan: CopyPlan): PreparedCopy {
    const { node, proxy } = plan;
    const source = proxy ? node : standaloneCopyNode(scene, node, copied);
    const world = source !== node && source.data !== node.data ? composeWorldPose({
      ...adapter,
      getPose: (key) => key === node.id ? source.pose : adapter.getPose(key),
    }, node.id, scene.composition.compose) : plan.world;
    const clip = !proxy && node.clipFromPose ? carriedClip(node, plan.world, run.m, run.shift, source === node) : null;
    return {
      source, proxy,
      world: isBox(world) ? unshown(carryPose(world, run.m), run.shift) : undefined,
      clip,
      children: plan.children.map(prepare),
    };
  }
  return plans.map(prepare);
}

interface PreparedCopy {
  source: SourceNode;
  proxy: boolean;
  world: unknown;
  clip: ReturnType<typeof carriedClip>;
  children: PreparedCopy[];
}

/** Copy each reproducible node under `parent`, preserving the hierarchy through structural proxies. */
export function copyAll(scene: AnyScene, ids: readonly NodeId[], parent: NodeId, run: CopyRun): void {
  const prepared = prepareCopies(scene, planCopies(scene, ids, run), run);
  const targets: Target[] = [];
  const copyOf = new Map<NodeId, NodeId>();
  const relink = new Map<NodeId, readonly NodeId[]>();
  const relock: NodeId[] = [];
  function insert(copy: PreparedCopy, parent: NodeId): void {
    const { source, proxy, world, clip, children } = copy;
    const id = scene.add({
      ...copySpec(source, proxy), parent,
      layer: proxy ? scene.get(parent)!.layer : source.layer,
      ...(!proxy && source.dependsOn === 'children' ? { dependsOn: 'children' } : {}),
      ...(clip?.clipFromPose ? { clipFromPose: clip.clipFromPose } : {}),
    });
    targets.push({ id, parent, world });
    if (!proxy) {
      copyOf.set(source.id, id);
      if (Array.isArray(source.dependsOn)) relink.set(id, source.dependsOn);
    }
    if (source.locked === true) relock.push(id);
    let home = id;
    if (children.length > 0 && clip !== null && clip.clipFromPose === undefined) {
      home = scene.add({ ...clip, parent: id });
      targets.push({ id: home, parent: id, world: clip.pose });
    }
    for (const child of children) insert(child, home);
  }
  for (const copy of prepared) insert(copy, parent);
  for (const [id, deps] of relink) scene.setDependsOn(id, deps.map((dep) => copyOf.get(dep) ?? dep));
  placeCopies(scene, targets);
  for (const id of relock) scene.setLocked(id, true);
}

function copySpec(node: SourceNode, proxy: boolean) {
  const { locked: _lock, ...fields } = statedFields(node);
  if (proxy) {
    const { clip: _clip, consumesChildren: _consumes, lod: _lod, ...structural } = fields;
    const { fill, stroke, opacity } = (node.data ?? {}) as { fill?: unknown; stroke?: unknown; opacity?: unknown };
    return { kind: 'group' as const, pose: node.pose, data: { fill, stroke, opacity }, ...structural };
  }
  const { clip, ...rest } = fields;
  return {
    kind: node.kind,
    pose: node.pose,
    data: node.data,
    ...rest,
    ...(clip !== undefined && !node.clipFromPose ? { clip } : {}),
    ...(node.derivePose ? { derivePose: node.derivePose } : {}),
    ...(node.derivePath ? { derivePath: node.derivePath } : {}),
    ...(node.layout ? { layout: node.layout } : {}),
  };
}

function placeCopies(scene: AnyScene, placements: readonly Target[]): void {
  const pending = new Map(placements.map((placement) => [placement.id, placement]));
  const resolved = new Set<NodeId>();
  function resolve(id: NodeId): void {
    if (resolved.has(id)) return;
    resolved.add(id);
    place(id);
    if (scene.get(id)?.dependsOn === 'children') for (const child of scene.childrenOf(id)) resolve(child);
  }
  function place(id: NodeId): void {
    const placement = pending.get(id);
    if (!placement) return;
    pending.delete(id);
    const { parent, world } = placement;
    const node = scene.get(id)!;
    place(parent);
    if (Array.isArray(node.dependsOn)) for (const dep of node.dependsOn) resolve(dep);
    if (world === undefined) return;
    const local = localPoseUnder(scene, world, parent);
    if (local === null) throw new Error(`bakeSymmetry: "${node.id}" would sit in a singular frame`);
    scene.setPose(id, local);
  }
  for (const { id } of placements) place(id);
}
