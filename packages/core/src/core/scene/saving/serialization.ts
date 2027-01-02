import type { PageInfo } from '../../pages/pageNodes';
import { pageIdOfNode } from '../layers/pageMembership';
/**
 * A scene to and from its JSON snapshot: the walk that writes one, and the
 * two readers that turn one back into layer records and node specs.
 */
import {
  NODE_FN_FIELDS, derivePoseStandIn, fnKeysOf, takesDerivePoseStandIn, type FnBearingNode, type NodeFnField, type NodeFnFieldName,
} from '../nodeFields/nodeFnFields';
import type { SerializedDoc } from './docValues';
import { treePreorder } from '../hierarchy/treeOrder';
import type { PoseComposition } from '../posing/composeFrame';
import { RIGID_POSE_COMPOSITION } from '../posing/composePose';
import { localizeWorldPoses } from './worldSave';
import { foldable } from '../posing/rigidFoldable';
import { withKitRegistry } from '../nodeFields/kitRegistry';
import { assertSnapshotShape, SnapshotKeyError } from './snapshotShape';
import { isPageStructure } from '../nodeState/nodeGates';
import { pageSizeFault } from '../../pages/pages';
import { nestedPageRun, sizedPagePose, tiltOf, uprightPose } from '../layers/uprightPages';
import { detach } from '../store/owned';
import { foundHiddenNamed } from '../pathEffects/derive';
import { statedFields } from '../nodeFields/statedFields';
import type { SavedNode } from '../nodeFields/sceneRegistry';
import type {
  AddNodeSpec, LayerRecord, Node, NodeId, SavedScene, SceneRegistry, SerializedLayer, SerializedNode, SerializedNodeV1,
  SerializedScene,
} from '../types';
import { getOwn } from '@weasel-js/registry';

/** Distinguish snapshots from live scenes by version and the nodes array.
 *  loadScene and specsFromSerialized validate the snapshot and throw SnapshotShapeError on invalid shape. */
export function isSerializedScene<TData, TLayer extends string, TPose>(
  value: unknown,
): value is SavedScene<TData, TLayer, TPose> {
  const version = typeof value === 'object' && value != null
    ? (value as { version?: unknown }).version : undefined;
  return (version === 1 || version === 2 || version === 3)
    && Array.isArray((value as { nodes?: unknown }).nodes);
}

/** What a snapshot is written from. */
export interface SerializableState<TData, TLayer extends string, TPose> {
  nodes: Map<NodeId, Node<TData, TLayer, TPose>>;
  roots: NodeId[];
  layers: LayerRecord<TLayer>[];
}

/** One layer record from its snapshot form. A snapshot with no `kind` predates
 *  user layers, so everything in it was a system layer. */
export function layerFromSerialized<TLayer extends string>(
  spec: SerializedLayer<TLayer>,
): LayerRecord<TLayer> {
  const base = {
    id: spec.id,
    visible: spec.visible ?? true,
    locked: spec.locked ?? false,
    ...(spec.parallax ? { parallax: detach(spec.parallax) } : {}),
    ...(spec.annotation ? { annotation: true } : {}),
  };
  return spec.kind === 'user'
    ? { ...base, kind: 'user', name: spec.name ?? spec.id }
    : { ...base, kind: 'system' };
}

/** One node as `toJSON` writes it, with `copy` applied to its pose, `data` and declared fields. */
export function serializeNode<TData, TLayer extends string, TPose>(
  n: Node<TData, TLayer, TPose>,
  fnFields: readonly NodeFnField[],
  copy: <T>(value: T) => T = detach,
): SerializedNode<TData, TLayer, TPose> {
  const id = n.id;
  const out: SerializedNode<TData, TLayer, TPose> = {
    id,
    kind: n.kind,
    layer: n.layer,
    pose: copy(n.pose),
    data: copy(n.data),
  };
  if (n.parent != null) out.parent = n.parent;
  if (n.dependsOn === 'children') out.dependsOn = 'children';
  else if (n.dependsOn && n.dependsOn.length > 0) out.dependsOn = copy(n.dependsOn);
  Object.assign(out, statedFields(n, copy));
  Object.assign(
    out,
    fnKeysOf(fnFields, n as unknown as FnBearingNode, (field) => {
      throw new Error(
        `Scene.toJSON: node '${id}' has ${field.spec.field} but no matching registry key. ` +
        `The function must be registered via createScene's registry option to round-trip.`
      );
    }),
  );
  return out;
}

/** The snapshot of `state`: layers in order, nodes in tree preorder, and the
 *  document values when there are any. Throws
 *  when a node carries a function the registry has no key for. */
export function serializeScene<TData, TLayer extends string, TPose>(
  state: SerializableState<TData, TLayer, TPose>,
  fnFields: readonly NodeFnField[],
  doc?: SerializedDoc,
  /** What a pose, `data` or declared-field value becomes in the snapshot: `detach` for one the caller owns. */
  copy: <T>(value: T) => T = detach,
): SerializedScene<TData, TLayer, TPose> {
  const nodes: SerializedNode<TData, TLayer, TPose>[] = [];
  for (const n of treePreorder(state.roots, state.nodes)) nodes.push(serializeNode(n, fnFields, copy));
  const systemLayers = state.layers.map((l) => {
    const layer: SerializedLayer<TLayer> = l.kind === 'user'
      ? { id: l.id, kind: 'user', name: l.name }
      : { id: l.id };
    if (l.visible === false) layer.visible = false;
    if (l.locked === true) layer.locked = true;
    if (l.parallax) layer.parallax = copy(l.parallax);
    if (l.annotation) layer.annotation = true;
    return layer;
  });
  return { version: 3, systemLayers, nodes, ...(doc ? { doc } : {}) };
}

/** Decides what a version 1 `container` becomes; `leaf` is always a mark. */
export type V1Classifier<TData, TLayer extends string, TPose> =
  (node: SerializedNodeV1<TData, TLayer, TPose>) => 'mark' | 'group';

/** Options for {@link specsFromSerialized}. */
export interface SpecsFromSerializedOptions<TData, TLayer extends string, TPose> {
  /** What a version 1 `container` loads as; see {@link V1Classifier}. */
  classifyV1?: V1Classifier<TData, TLayer, TPose>;
  /** `'skip'` loads a node whose registry key is unknown without that
   *  function, for a save that outlived the code that registered it.
   *  Default `'throw'`. */
  unknownKeys?: 'throw' | 'skip';
  /** Hears each key `unknownKeys: 'skip'` leaves out, as it is left out. */
  onSkip?: (skipped: SkippedKey) => void;
  /** How a version 1 or 2 save's world poses are made local to their
   *  containers' frames. Default `RIGID_POSE_COMPOSITION`; a scene passes its own. */
  composition?: PoseComposition<TPose>;
}

/** A registry key a load left out: the node, the function field it named,
 *  and the key. */
export interface SkippedKey {
  id: NodeId;
  field: NodeFnFieldName;
  key: string;
}

/** Map a `SerializedScene` to construction specs. Shared by `loadScene`
 *  (new instance) and `Scene.loadState` (in-place). Validates version and
 *  resolves every `NODE_FN_FIELDS` key → function via the registry, with the
 *  kit's own entries under it as every scene has them;
 *  throws `SnapshotShapeError` on a snapshot of the wrong shape or an unsupported version, and `SnapshotKeyError`
 *  on an unknown registry key unless `opts.unknownKeys` is `'skip'`. A page or the page run saved with a rotation
 *  or a transform loads upright, with a warning (`uprightPages`). */
export function specsFromSerialized<TData, TLayer extends string, TPose>(
  json: SavedScene<TData, TLayer, TPose>,
  registry: SceneRegistry<TPose, TData, TLayer>,
  opts: SpecsFromSerializedOptions<TData, TLayer, TPose> = {},
): AddNodeSpec<TData, TLayer, TPose>[] {
  assertSnapshotShape(json);
  json = upgradedSave(json, registry);
  const warned = new Set<NodeId>();
  const specs = currentSpecs(json, withKitRegistry(registry), opts);
  repairSavedPageMembership(specs);
  for (const spec of specs) straightenSavedPage(spec, warned);
  if (json.version === 3) return specs;
  const composition = opts.composition ?? (RIGID_POSE_COMPOSITION as PoseComposition<TPose>);
  // The rigid fold reads only rects: a nested pose it cannot read is refused, saying to pass the composition, before
  // localizing it would throw or read NaN.
  if (composition === RIGID_POSE_COMPOSITION) foldable(specs, undefined);
  const localized = localizeWorldPoses(specs, composition);
  for (const spec of localized) straightenSavedPage(spec, warned);
  return localized;
}

function repairSavedPageMembership<TSpec extends { id?: NodeId; parent?: NodeId | null; page?: PageInfo; pageRun?: unknown }>(
  specs: readonly TSpec[],
): void {
  let run: NodeId | undefined;
  for (const spec of specs) {
    if (spec.pageRun === undefined) continue;
    if (run === undefined) run = spec.id!;
    else {
      console.warn(`[weasel] Scene: "${spec.id}" has a second page run, which is dropped`);
      delete spec.pageRun;
    }
  }
  if (run === undefined) return;
  const claimed = new Map<string, TSpec>();
  const conflicts = new Set<TSpec>();
  for (const spec of specs) {
    if (spec.parent !== run || spec.page === undefined) continue;
    const key = pageIdOfNode(spec.id!, spec.page);
    const other = claimed.get(key);
    if (other === undefined || key === spec.id) {
      if (other !== undefined) conflicts.add(other);
      claimed.set(key, spec);
    } else {
      conflicts.add(spec);
    }
  }
  for (const spec of conflicts) {
    const id = spec.id!;
    const other = claimed.get(id);
    if (other !== undefined && other !== spec) conflicts.add(other);
    claimed.set(id, spec);
    const { id: key, ...metadata } = spec.page!;
    spec.page = metadata;
    console.warn(`[weasel] Scene: "${id}" has a duplicate page id "${key}", which is dropped`);
  }
}

function straightenSavedPage<TPose>(
  spec: { id?: NodeId; pose: TPose; page?: unknown; pageRun?: unknown },
  warned: Set<NodeId>,
): void {
  if (!isPageStructure(spec)) return;
  if (pageSizeFault(spec.pose) !== null) {
    console.warn(`[weasel] Scene: "${spec.id}" has an invalid page size; each invalid dimension is set to zero`);
    spec.pose = sizedPagePose(spec.pose);
  }
  const tilt = tiltOf(spec.pose);
  if (tilt === null) return;
  const id = spec.id!;
  if (!warned.has(id)) {
    console.warn(`[weasel] Scene: "${id}" is page structure, which is upright; the save gave it ${tilt}, which is dropped`);
    warned.add(id);
  }
  spec.pose = uprightPose(spec.pose);
}

/** `json` with each node passed through the registry's `upgrades`, in key order, and checked again. */
function upgradedSave<TData, TLayer extends string, TPose>(
  json: SavedScene<TData, TLayer, TPose>,
  registry: Pick<SceneRegistry<TPose, TData, TLayer>, 'upgrades'>,
): SavedScene<TData, TLayer, TPose> {
  const byKey = registry.upgrades ?? {};
  const upgrades = Object.keys(byKey).sort().map((key) => byKey[key]!);
  if (upgrades.length === 0) return json;
  const nodes = (json.nodes as readonly SavedNode[]).map((n) => upgrades.reduce((node, up) => up(node), n));
  const out = { ...json, nodes } as unknown as SavedScene<TData, TLayer, TPose>;
  assertSnapshotShape(out);
  return out;
}

/** `json`'s nodes as specs, with every pose as the save stored it. */
function currentSpecs<TData, TLayer extends string, TPose>(
  json: SavedScene<TData, TLayer, TPose>,
  registry: SceneRegistry<TPose, TData, TLayer>,
  opts: SpecsFromSerializedOptions<TData, TLayer, TPose>,
): AddNodeSpec<TData, TLayer, TPose>[] {
  const entries = json.nodes.map((n) => ({
    n: n as Omit<SerializedNode<TData, TLayer, TPose>, 'kind'>,
    kind: json.version === 1 ? savedNodeKind(1, n, opts.classifyV1) : savedNodeKind(json.version, n),
  }));
  return entries.map(({ n, kind }) => {
    const spec: AddNodeSpec<TData, TLayer, TPose> = {
      id: n.id as NodeId,
      kind,
      layer: n.layer,
      pose: detach(n.pose),
      data: detach(n.data),
    };
    if (n.parent !== undefined) spec.parent = n.parent as NodeId;
    Object.assign(spec, statedFields(n, detach));
    if (nestedPageRun(spec.parent, spec.pageRun)) {
      console.warn(`[weasel] Scene: "${spec.id}" has nested page run metadata, which is dropped; a page run must be a root`);
      delete spec.pageRun;
    }
    if (spec.pageRun !== undefined) {
      const { origin, ...info } = spec.pageRun as typeof spec.pageRun & { origin?: unknown };
      if (origin !== undefined) {
        console.warn(`[weasel] Scene: "${spec.id}" has a stored page run origin, which is dropped; its pose places the pages`);
        spec.pageRun = info;
      }
    }
    if (n.dependsOn !== undefined) {
      spec.dependsOn = n.dependsOn === 'children'
        ? 'children'
        : detach(n.dependsOn as readonly NodeId[]);
      spec.data = foundHiddenNamed(spec.data, spec.dependsOn);
    }
    const serialized = n as unknown as Record<string, string | undefined>;
    for (const field of NODE_FN_FIELDS) {
      const key = serialized[field.jsonKey];
      if (key === undefined) continue;
      const named = registry[field.field] as Record<string, unknown> | undefined;
      const fn = getOwn(named, key);
      if (!fn && opts.unknownKeys === 'skip') {
        opts.onSkip?.({ id: spec.id!, field: field.field, key });
        // A container that derives from its children keeps them where the save stored them.
        if (takesDerivePoseStandIn(field.field, spec)) (spec as unknown as Record<string, unknown>)[field.field] = derivePoseStandIn(key);
        continue;
      }
      if (!fn) throw new SnapshotKeyError(spec.id as string, field.field, key);
      (spec as unknown as Record<string, unknown>)[field.field] = fn;
    }
    if (clipsAsV1(json.version, spec)) spec.clip = 'outline';
    return spec;
  });
}

/** Version 1 clipped a container with no clip function to its outline, which
 *  is what `clip: 'outline'` draws on a group. One a classifier makes a mark
 *  gets no clip, since which painter claims it is not known here; one whose
 *  clip key was skipped loads as it would have without it. */
function clipsAsV1(version: 1 | 2 | 3, spec: { kind: string; clipFromPose?: unknown }): boolean {
  return version === 1 && spec.kind === 'group' && spec.clipFromPose === undefined;
}

/** The kind a saved node loads as: its own from version 2; on version 1 a `leaf` is a
 *  mark and a `container` goes to `classify`, or is a group without one. */
export function savedNodeKind<TData, TLayer extends string, TPose>(
  version: 1 | 2 | 3,
  n: SerializedNode<TData, TLayer, TPose> | SerializedNodeV1<TData, TLayer, TPose>,
  classify?: V1Classifier<TData, TLayer, TPose>,
): 'mark' | 'group' {
  if (version !== 1) return (n as SerializedNode<TData, TLayer, TPose>).kind;
  if (n.kind === 'leaf') return 'mark';
  return classify ? classify(n as SerializedNodeV1<TData, TLayer, TPose>) : 'group';
}
