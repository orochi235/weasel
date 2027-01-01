import { planeToPlane, rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import type { LayerPlaneOf } from '../deps/insertParent';
/**
 * The scene adapter's clipboard seam: what a copy captures and what a paste
 * mints from it.
 *
 * `pasteSceneSnapshot` is a pure factory — it mints fresh nodes and never
 * touches the scene. Insertion happens through the caller's InsertOps (one per
 * created node, parents before children).
 *
 * A snapshot item carries its node's function fields twice: live, for a paste
 * in the same session, and as the scene's registry keys, for a snapshot that
 * crossed JSON on the way back.
 */
import { holderOf } from '@weasel-js/select';
import type { ClipboardSnapshot, PasteCtx, PasteOmission } from 'core/adapters/types';
import type { Node, Scene } from 'core/scene/types';
import { dwarn, type NodeId } from '@weasel-js/routing';
import { asNodeId } from 'core/scene/types';
import { hasChildren } from 'core/scene/hierarchy/treeShape';
import { detach } from 'core/scene/store/owned';
import { sourcesOf } from 'core/scene/derived/dependents';
import { definesFrame } from 'core/scene/posing/effectivePose';
import { composesFrames } from 'core/scene/posing/composePose';
import { copiedRoots } from 'interactions/actions/targets/selectionSubtree';
import {
  NODE_FN_FIELDS, createNodeFnFields, fnFieldsOfNode, fnKeysOf, type FnBearingNode,
} from 'core/scene/nodeFields/nodeFnFields';
import { foundHiddenNamed } from 'core/scene/pathEffects/derive';
import { statedFields } from 'core/scene/nodeFields/statedFields';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { LayoutStrategy } from '../../layout/types';
import type { InsertSite } from '../deps/insertSite';
import { isFollower } from 'core/pages/pagePlacement';
import type { ArrivingNode, CanDropIntoDep } from 'interactions/actions/depTypes/layoutDeps';
import type { ContainerRefusal } from 'core/adapters/types';
import { pasteOnPages, type PageLanding } from './pasteOnPages';
import { getOwn } from '@weasel-js/registry';
import { clipboardFault } from './pasteShape';

/** What the seam needs from the adapter it serves. */
export interface SceneClipboardEnv<TData, TLayer extends string, TPose> {
  scene: Scene<TData, TLayer, TPose>;
  worldPoseOf(id: string): TPose;
  /** The nearest frame-defining container at or above `id`. */
  frameAtOrAbove(id: string | null): string | null;
  poseBounds(pose: TPose, node: unknown): Bounds;
  translate(pose: TPose, dx: number, dy: number, node?: unknown): TPose;
  /** Where the pasted cluster's roots, which `canDropInto` is told of as `arriving`, land; absent, or naming no parent, they keep their layer, at the top of the
   *  tree or, in a paged scene, where `pasteOnPages` puts them. */
  landing?: (arriving: readonly ArrivingNode[]) => InsertSite;
  /** The `canDropInto` dep, read at each paste: a page it answers `false` for is passed over as an insert's would be,
   *  and one it refuses with a reason refuses the paste. */
  canDropInto?: () => CanDropIntoDep | undefined;
  planeOf?: () => LayerPlaneOf | null;
  remapPose?: (pose: TPose, map: PlaneMap, node: unknown) => TPose;
}

// Spread-level copy per the clipboard contract: mutating a snapshot's
// pose/data/children must not touch the scene.
function copyField<T>(value: T): T {
  if (ArrayBuffer.isView(value)) return detach(value);
  if (Array.isArray(value)) return [...value] as T;
  if (value !== null && typeof value === 'object') return { ...(value as object) } as T;
  return value;
}

type Item<TData, TLayer extends string, TPose> =
  Node<TData, TLayer, TPose> & Record<string, unknown>;

export function snapshotSceneSelection<TData, TLayer extends string, TPose>(
  env: SceneClipboardEnv<TData, TLayer, TPose>,
  ids: string[],
): ClipboardSnapshot {
  const { scene } = env;
  const fnFields = createNodeFnFields<TPose>(scene.registry as never);
  // An id an ancestor holds comes with that ancestor's subtree walk. A page
  // or the run is never copied, whatever selection named it.
  const roots = copiedRoots(scene as never, ids);
  const idSet = new Set<string>(roots);
  const taken = new Set<string>();
  const items: Node<TData, TLayer, TPose>[] = [];
  // DFS from one snapshot root: push the node, then its subtree —
  // parents-before-children, so paste can re-insert in array order.
  const capture = (id: string): void => {
    if (taken.has(id)) return;
    const n = scene.get(asNodeId(id));
    if (!n) return;
    taken.add(id);
    items.push({
      kind: n.kind,
      id: n.id,
      layer: n.layer,
      parent: n.parent,
      pose: n.pose,
      data: copyField(n.data),
      ...(n.children !== undefined ? { children: [...n.children] } : {}),
      ...statedFields(n),
      ...(n.dependsOn !== undefined ? { dependsOn: copyField(n.dependsOn) } : {}),
      ...fnFieldsOfNode(n),
      ...fnKeysOf(fnFields, n as unknown as FnBearingNode),
    } as Node<TData, TLayer, TPose>);
    if (hasChildren(n)) {
      for (const cid of scene.childrenOf(asNodeId(id))) capture(cid);
    }
  };
  const parentOf = (id: string) => scene.get(asNodeId(id))?.parent;
  const covered = (id: string): boolean => holderOf(idSet, id, parentOf) !== null;
  // A hidden node cannot be selected, so one that a copied node derives from
  // comes with it, ahead of it: without it the paste would leave the copy out.
  // What hid it may be a container or a layer that stays behind, so it says so itself.
  const carrying = new Set<string>();
  const carrySources = (id: string): void => {
    if (carrying.has(id)) return;
    carrying.add(id);
    const n = scene.get(asNodeId(id));
    if (!n) return;
    for (const source of sourcesOf(n)) {
      if (taken.has(source) || covered(source) || scene.get(source) === undefined || !scene.isHidden(source)) continue;
      carrySources(source);
      const at = items.length;
      capture(source);
      if (items[at]) items[at] = { ...items[at], hidden: true };
    }
    if (hasChildren(n)) for (const cid of scene.childrenOf(asNodeId(id))) carrySources(cid);
  };
  for (const id of roots) {
    carrySources(id);
    capture(id);
  }
  return { items: items.map((item) => {
    const frame = env.frameAtOrAbove(item.parent);
    const pose = frame !== null && taken.has(frame) ? item.pose : env.worldPoseOf(item.id);
    return { ...item, pose: copyField(pose) };
  }) };
}

// JSON drops a function, and turns a layout strategy into an object with no
// methods on it: neither is something a pasted node can run.
const isLive = (value: unknown): boolean =>
  typeof value === 'function'
  || typeof (value as Partial<LayoutStrategy<unknown>> | null | undefined)?.childPoses === 'function';

/**
 * The item's function fields: for each, what its registry key names in this
 * scene, else the live one it carries, else nothing.
 */
function restoredFnFields<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  item: Item<TData, TLayer, TPose>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const registry = scene.registry as Record<string, Record<string, unknown> | undefined>;
  for (const spec of NODE_FN_FIELDS) {
    const key = item[spec.jsonKey];
    const table = registry[spec.field];
    const registered = typeof key === 'string' ? getOwn(table, key) : undefined;
    const fn = registered ?? (isLive(item[spec.field]) ? item[spec.field] : undefined);
    if (fn !== undefined) out[spec.field] = fn;
  }
  return out;
}

/**
 * Which items a paste leaves out, and why. A node deriving from an id list is
 * pasted only with everything it depends on, since a copy still naming the
 * originals would follow them rather than the copies beside it; and only with
 * a derivation to run, since without one it is a placeholder that paints
 * nothing. Leaving one out can strand another, so this runs to a fixed point.
 */
function omissions<TData, TLayer extends string, TPose>(
  src: readonly Item<TData, TLayer, TPose>[],
  fns: ReadonlyMap<string, Record<string, unknown>>,
): Map<string, PasteOmission> {
  const out = new Map<string, PasteOmission>();
  const present = new Set(src.map((item) => item.id as string));
  for (let changed = true; changed;) {
    changed = false;
    for (const item of src) {
      if (out.has(item.id)) continue;
      let omission: PasteOmission | undefined;
      const deps = sourcesOf(item);
      const missing = deps.filter((dep) => !present.has(dep));
      const fn = fns.get(item.id)!;
      if (item.parent !== null && out.has(item.parent)) {
        omission = { id: item.id, reason: 'container-not-pasted' };
      } else if (missing.length > 0) {
        omission = { id: item.id, reason: 'dependency-not-copied', missing };
      } else if ((deps.length > 0 || item.dependsOn === 'children') && fn.derivePath === undefined && fn.derivePose === undefined) {
        omission = { id: item.id, reason: 'derivation-not-registered' };
      }
      if (omission === undefined) continue;
      out.set(item.id, omission);
      present.delete(item.id);
      changed = true;
    }
  }
  return out;
}

/** `items` in their order, but each after its parent, which another app's clipboard may list later. */
function parentsFirst<T extends { id: string; parent: string | null }>(items: readonly T[]): T[] {
  const waiting = new Map(items.map((item) => [item.id, item]));
  const out: T[] = [];
  for (const item of items) {
    const chain: T[] = [];
    for (let at = waiting.get(item.id); at !== undefined; at = at.parent === null ? undefined : waiting.get(at.parent)) {
      waiting.delete(at.id);
      chain.push(at);
    }
    out.push(...chain.reverse());
  }
  return out;
}

/** A drop point places the cluster's origin, ignoring placeholder poses of path-only roots. */
function pasteOffset<TPose, T extends { id: string; pose: TPose; dependsOn?: unknown }>(
  roots: readonly T[], fns: ReadonlyMap<string, Record<string, unknown>>,
  poseBounds: (pose: TPose, node: T) => Bounds, offset: { dx: number; dy: number },
  drop?: { x: number; y: number },
): { dx: number; dy: number } {
  if (drop === undefined) return offset;
  const pathOnly = (item: T): boolean => {
    const fn = fns.get(item.id)!;
    return sourcesOf(item).length > 0 && fn.derivePath !== undefined && fn.derivePose === undefined;
  };
  const placing = roots.filter((item) => !pathOnly(item));
  let minX = Infinity;
  let minY = Infinity;
  for (const item of placing.length > 0 ? placing : roots) {
    const box = poseBounds(item.pose, item);
    if (box.x < minX) minX = box.x;
    if (box.y < minY) minY = box.y;
  }
  return Number.isFinite(minX) && Number.isFinite(minY)
    ? { dx: drop.x - minX, dy: drop.y - minY } : offset;
}

export function pasteSceneSnapshot<TData, TLayer extends string, TPose>(
  env: SceneClipboardEnv<TData, TLayer, TPose>,
  clipboard: ClipboardSnapshot,
  offset: { dx: number; dy: number },
  ctx?: PasteCtx,
): Node<TData, TLayer, TPose>[] {
  const fault = clipboardFault(clipboard.items, new Set(env.scene.layers.map((l) => l.id)), env.poseBounds as never);
  if (fault) {
    dwarn('clipboard', `paste: the clipboard is malformed, so nothing is pasted: ${fault}`);
    return [];
  }
  const all = clipboard.items as Item<TData, TLayer, TPose>[];
  if (all.length === 0) return [];
  const fns = new Map(all.map((item) => [item.id as string, restoredFnFields(env.scene, item)]));
  const omitted = omissions(all, fns);
  if (ctx?.onOmit) for (const item of all) {
    const omission = omitted.get(item.id);
    if (omission) ctx.onOmit(omission);
  }
  const src = parentsFirst(omitted.size === 0 ? all : all.filter((item) => !omitted.has(item.id)));

  const idMap = new Map<string, NodeId>();
  for (const item of src) idMap.set(item.id, env.scene.mintId());
  // Items whose captured parent isn't part of the snapshot become roots
  // of the pasted cluster.
  const isRoot = (item: Node<TData, TLayer, TPose>): boolean =>
    item.parent === null || !idMap.has(item.parent);
  // A node inside a pasted frame rides it, and offsetting it as well would
  // move it twice. A scene that does not compose stores every pose in world.
  const byId = new Map(src.map((item) => [item.id as string, item]));
  const composes = composesFrames(env.scene.composition);
  const ridesPastedFrame = (item: Node<TData, TLayer, TPose>): boolean => {
    if (!composes) return false;
    let p = item.parent === null ? undefined : byId.get(item.parent);
    while (p !== undefined) {
      if (definesFrame(p)) return true;
      p = p.parent === null ? undefined : byId.get(p.parent);
    }
    return false;
  };
  const roots = src.filter(isRoot);
  const planeOf = env.planeOf?.() ?? undefined;
  const boundsInCamera = (pose: TPose, node: Item<TData, TLayer, TPose>): Bounds =>
    cameraBounds(env.poseBounds(pose, node), node.layer, planeOf);
  const { dx, dy } = pasteOffset(roots, fns, boundsInCamera, offset, ctx?.dropPoint);
  const site = env.landing?.(roots);
  if (site?.refused) {
    if (site.refusal) ctx?.onRefuse?.(site.refusal);
    return [];
  }
  const into = site?.parent != null ? site : null;
  // With no container named, a paged scene puts each root on a page, moved with its subtree to reach it.
  const rootOf = (item: Item<TData, TLayer, TPose>): Item<TData, TLayer, TPose> =>
    isRoot(item) ? item : rootOf(byId.get(item.parent as string)!);
  const rootIdOf = (id: string) => {
    const item = byId.get(id);
    return item && rootOf(item).id as string;
  };
  const paged = into === null ? pagedLandings(env, roots, { dx, dy }, ctx?.dropPoint, rootIdOf, planeOf) : null;
  if (paged && 'refusal' in paged) {
    ctx?.onRefuse?.(paged.refusal);
    return [];
  }
  const landing = (item: Item<TData, TLayer, TPose>): InsertSite | null => {
    if (!isRoot(item)) return null;
    return paged ? paged.get(item.id)!.site : into;
  };
  // A root placed under a container takes its layer, as an insert there does, and a node below a lifted parent
  // rises with it: the scene refuses a child below its parent's layer.
  const stack = new Map(env.scene.layers.map((l, i) => [l.id as string, i]));
  const layerOf = (item: Item<TData, TLayer, TPose>): TLayer => {
    if (isRoot(item)) {
      const site = landing(item);
      return site?.parent != null ? site.layer as TLayer : item.layer;
    }
    const above = layerOf(byId.get(item.parent as string)!);
    return (stack.get(item.layer) ?? 0) < (stack.get(above) ?? 0) ? above : item.layer;
  };
  const translated = (item: Item<TData, TLayer, TPose>, delta: { dx: number; dy: number }): TPose => {
    const from = planeOf?.(item.layer) ?? null;
    const to = planeOf?.(layerOf(item)) ?? null;
    const moved = env.translate(copyField(item.pose), delta.dx * (from?.scale.x ?? 1), delta.dy * (from?.scale.y ?? 1), item);
    const map = planeToPlane(from, to);
    return map && env.remapPose ? env.remapPose(moved, map, item) : moved;
  };
  const namedFit = into?.pageFit;
  const namedShifts = namedFit && new Map(roots.map((root) =>
    [root.id, namedFit.shift(translated(root, { dx, dy }))]));
  const placed = (item: Item<TData, TLayer, TPose>): TPose => {
    if (ridesPastedFrame(item)) return copyField(item.pose);
    // Captured in world, so it is made local to the frame its root lands under.
    const root = rootOf(item);
    const shift = paged?.get(root.id)!.shift;
    let moved = translated(item, { dx: dx + (shift?.dx ?? 0), dy: dy + (shift?.dy ?? 0) });
    const namedShift = namedShifts?.get(root.id);
    if (namedShift) moved = env.translate(moved, namedShift.dx, namedShift.dy, item);
    const site = landing(root);
    return (site?.pageFit ?? site)?.local(moved) as TPose ?? moved;
  };
  // `src` is parents-before-children, so children re-attach
  // to freshly inserted parents when the caller's InsertOps apply in order.
  return src.map((item) => ({
    id: idMap.get(item.id)!,
    kind: item.kind,
    layer: layerOf(item),
    parent: isRoot(item) ? landing(item)?.parent ?? null : idMap.get(item.parent as string)!,
    pose: placed(item),
    data: foundHiddenNamed(copyField(item.data), item.dependsOn, (dep) => idMap.get(dep) ?? dep),
    ...statedFields(item),
    ...(item.children !== undefined
      ? { children: item.children.filter((c) => idMap.has(c)).map((c) => idMap.get(c)!) }
      : {}),
    ...(item.dependsOn === 'children'
      ? { dependsOn: 'children' as const }
      : sourcesOf(item).length > 0
        ? { dependsOn: sourcesOf(item).map((dep) => idMap.get(dep)!) }
        : {}),
    ...fns.get(item.id),
  } as Node<TData, TLayer, TPose>));
}

function cameraBounds(bounds: Bounds, layer: string, planeOf: LayerPlaneOf | undefined): Bounds {
  const plane = planeOf?.(layer);
  return plane ? rectFromPlane(plane, bounds) : bounds;
}

/** {@link pasteOnPages} for `roots` once moved by `offset`, by root id. */
function pagedLandings<TData, TLayer extends string, TPose>(
  env: SceneClipboardEnv<TData, TLayer, TPose>,
  roots: readonly Item<TData, TLayer, TPose>[],
  offset: { dx: number; dy: number },
  dropPoint: { x: number; y: number } | null | undefined,
  rootOf: (id: string) => string | undefined,
  planeOf: LayerPlaneOf | undefined,
): Map<string, PageLanding> | { refusal: ContainerRefusal } | null {
  const landings = pasteOnPages(env.scene as never, roots.map((item) => ({
    id: item.id as string,
    node: item,
    bounds: (() => {
      const source = planeOf?.(item.layer);
      const moved = env.translate(item.pose, offset.dx * (source?.scale.x ?? 1), offset.dy * (source?.scale.y ?? 1), item);
      const box = env.poseBounds(moved, item);
      return source ? rectFromPlane(source, box) : box;
    })(),
    ...(isFollower(item) ? { follows: sourcesOf(item).map((dep) => rootOf(dep) ?? dep) } : {}),
  })), dropPoint, env.canDropInto?.(), planeOf);
  if (landings === null || 'refusal' in landings) return landings;
  return new Map(roots.map((item, i) => [item.id as string, landings[i]!]));
}
