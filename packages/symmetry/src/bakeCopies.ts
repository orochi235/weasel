import type { Affine, Point } from '@weasel-js/geom';
import {
  DRAWS_SELF, composeWorldPose, definesFrame, findNodeShape, nodeGates, ownClipOf, planeKey,
  sceneDerivedPathOf, sceneViewPoseAdapter, standaloneCopyNode, statedFields, worldPoseOf, type ClipFromPoseFn, type NodeClip, type NodeId, type Scene, type SceneNode,
} from '@weasel-js/core';
import { carryPose, isBox, type BoxPose } from './carry';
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

/** `pose` moved back by `shift`: from where it shows to where it is stored. */
export function unshown<P extends BoxPose>(pose: P, shift: Point): P {
  return shift.x === 0 && shift.y === 0 ? pose : { ...pose, x: pose.x - shift.x, y: pose.y - shift.y };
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

/** What a symmetry group clips its contents with, as a node spec's fields: empty when it clips nothing. */
export function clipFieldsOf(group: SceneNode<unknown, string, unknown>): { clip?: NodeClip; clipFromPose?: ClipFromPoseFn<unknown> } {
  return {
    ...(group.clip !== undefined ? { clip: group.clip } : {}),
    ...(group.clipFromPose ? { clipFromPose: group.clipFromPose } : {}),
  };
}

/**
 * Add a group under `parent` drawn at `world`, a document pose, clipping as `group` does: one instance of a clipped
 * symmetry group's contents, the originals or one copy, clipped on its own as the live copy was. Its pose is stated,
 * never derived from its children, so the clip is not remade from what it holds; it keeps `group`'s `data.path`, which
 * an `outline` clip reads.
 */
export function addInstance(scene: AnyScene, group: SceneNode<unknown, string, unknown>, parent: NodeId, world: unknown): NodeId {
  const path: unknown = (group.data as { path?: unknown } | null | undefined)?.path;
  return scene.add({
    kind: 'group',
    layer: group.layer,
    pose: localPoseUnder(scene, world, parent) ?? world,
    data: path !== undefined ? { path } : {},
    parent,
    ...clipFieldsOf(group),
  });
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

interface Placement {
  plan: CopyPlan;
  id: NodeId;
  parent: NodeId;
  world: unknown;
}

function allocateCopies(scene: AnyScene, plans: readonly CopyPlan[], parent: NodeId): Placement[] {
  return plans.flatMap((plan) => {
    const id = scene.mintId();
    return [{ plan, id, parent, world: plan.world }, ...allocateCopies(scene, plan.children, id)];
  });
}

/** Copy each reproducible node under `parent`, preserving the hierarchy through structural proxies. */
export function copyAll(scene: AnyScene, ids: readonly NodeId[], parent: NodeId, run: CopyRun): void {
  const placements = allocateCopies(scene, planCopies(scene, ids, run), parent);
  const copyOf = new Map(placements.filter(({ plan }) => !plan.proxy).map(({ plan, id }) => [plan.node.id, id]));
  const copied = new Set(copyOf.keys());
  const adapter = sceneViewPoseAdapter(scene);
  const specs = placements.map((placement) => {
    const { plan, id, parent } = placement;
    const { node, proxy } = plan;
    const source = proxy ? node : standaloneCopyNode(scene, node, copied);
    if (source !== node && source.data !== node.data) {
      placement.world = composeWorldPose({
        ...adapter,
        getPose: (key) => key === node.id ? source.pose : adapter.getPose(key),
      }, node.id, scene.composition.compose);
    }
    const dependsOn = Array.isArray(source.dependsOn)
      ? source.dependsOn.map((dep: NodeId) => copyOf.get(dep) ?? dep)
      : source.dependsOn;
    return {
      ...copySpec(source, proxy), id, parent, layer: source.layer,
      ...(!proxy && dependsOn !== undefined ? { dependsOn } : {}),
    };
  });
  for (const [index, spec] of specs.entries()) {
    const layer = placements[index]!.plan.proxy ? scene.get(spec.parent)!.layer : spec.layer;
    scene.add({ ...spec, layer });
  }
  placeCopies(scene, placements, run);
  for (const { plan, id } of placements) if (plan.node.locked === true) scene.setLocked(id, true);
}

function copySpec(node: SourceNode, proxy: boolean) {
  const { locked: _lock, ...fields } = statedFields(node);
  if (proxy) {
    const { clip: _clip, consumesChildren: _consumes, lod: _lod, ...structural } = fields;
    const { fill, stroke, opacity } = (node.data ?? {}) as { fill?: unknown; stroke?: unknown; opacity?: unknown };
    return { kind: 'group' as const, pose: node.pose, data: { fill, stroke, opacity }, ...structural };
  }
  return {
    kind: node.kind,
    pose: node.pose,
    data: node.data,
    ...fields,
    ...(node.derivePose ? { derivePose: node.derivePose } : {}),
    ...(node.derivePath ? { derivePath: node.derivePath } : {}),
    ...(node.clipFromPose ? { clipFromPose: node.clipFromPose } : {}),
    ...(node.layout ? { layout: node.layout } : {}),
  };
}

function placeCopies(scene: AnyScene, placements: readonly Placement[], run: CopyRun): void {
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
    if (!isBox(world)) return;
    const target = unshown(carryPose(world, run.m), run.shift);
    const local = localPoseUnder(scene, target, parent);
    if (local === null) throw new Error(`bakeSymmetry: "${node.id}" would sit in a singular frame`);
    scene.setPose(id, local);
  }
  for (const { id } of placements) place(id);
}
