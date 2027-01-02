import { markLoaded } from './saving/loadVersion';
import { withKitRegistry } from './nodeFields/kitRegistry';
import { createArrivalWindow } from './layout/arrivalWindow';
import { documentReads, sceneMutators } from './store/sceneMutators';
import { registerLayoutWrites } from './layout/layoutWriters';
import { registerLockGuard } from './sessions/lockGuard';
import { registerOwnFrame } from './poseWrites/departedPoses';
import { createNotifier, type Notifier } from './store/notifier';
import type { SerializedDoc } from './saving/docValues';
import { contentVersionOf, sceneChanges } from './store/sceneChanges';
import { createSceneTouches, type SceneTouchesEnv } from './store/sceneTouches';
import { createTouchJournal } from './store/touchJournal';
import { createPoseWriteLog } from './poseWrites/poseWrites';
import type { RemovalView } from './poseWrites/poseRemovals';
import { definesFrame, effectivePose, type PoseSource } from './posing/effectivePose';
import { nodeAsShown } from './nodeState/nodeAsShown';
import { createEditMode } from './sessions/editMode';
import { readingWith } from './sessions/editingSession';
import { createSceneEdits } from './store/sceneEdits';
import { createSceneRecording } from './undoRecording/sceneRecording';
import { createSessionHost, type SessionHost, type SessionState } from './sessions/sessionHost';
import { createSceneState } from './store/sceneState';
import { systemLayerRecord } from './layers/layerStack';
import { layerFromSerialized, specsFromSerialized, type SpecsFromSerializedOptions } from './saving/serialization';
import { assertSnapshotShape } from './saving/snapshotShape';
import { assignConstructionIds } from './hierarchy/treeEdits';
import { freshIds } from './hierarchy/freshIds';
import { foldable } from './posing/rigidFoldable';
import { resolveLayoutFrame, runLayoutPass, sceneLayoutSource } from './layout/layoutPass';
import type { PoseComposition } from './posing/composeFrame';
import { RIGID_POSE_COMPOSITION } from './posing/composePose';
import { placingOnPageRunWrite } from '../pages/placeOnPages';
import { initialPageSpecs } from '../pages/pageNodes';
import { quantizePass, quantizedSpecs } from './poseWrites/outputGrid';
import type { SceneOptions } from './store/useSceneOptions';
import { isTrivialOptions, trivialSceneOptions, type DefaultLayer, type UseSceneTrivialOptions } from './trivialScene';
import {
  asNodeId,
  type PoseOverrides,
  type AddNodeSpec,
  type LayerRecord,
  type NodeId,
  type Node,
  type Scene,
  type SceneRegistry,
  type SavedScene,
  type UseSceneOptions,
} from './types';

function removalView<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, session: SessionState,
): RemovalView<TPose, Node<TData, TLayer, TPose>> {
  const overrides = session.overrides as Scene<TData, TLayer, TPose>['overrides'];
  // A reading of the scene itself, so a derivation that looks a table up by its scene (its painters) finds the
  // document's.
  const source: PoseSource<TPose> = readingWith(scene, overrides);
  return {
    parent: (id) => scene.get(id)?.parent,
    definesFrame,
    shown(id) {
      const node = scene.get(id);
      if (!node) return undefined;
      const scroll = session.scroll.get(id);
      const shown = nodeAsShown(overrides, node);
      const { alpha, path } = overrides.read(id) ?? {};
      return {
        node, pose: effectivePose(source, node),
        ...(path === undefined ? {} : { path }),
        ...(scroll ? { scroll } : {}),
        ...(shown.data !== node.data ? { data: shown.data } : {}),
        ...(shown.hidden !== node.hidden ? { hidden: shown.hidden === true } : {}),
        ...(alpha !== undefined && alpha !== 1 ? { alpha } : {}),
      };
    },
  };
}

function scenePoseWrites<TData, TLayer extends string, TPose>(
  scene: () => Scene<TData, TLayer, TPose>, sessions: SessionHost, changes: Notifier,
  untracked: () => boolean, composition: PoseComposition<TPose>, stored: (id: NodeId) => { pose: TPose; parent: NodeId | null } | undefined,
) {
  const views = new WeakMap<SessionState, RemovalView<TPose, Node<TData, TLayer, TPose>>>();
  return createPoseWriteLog({
    untracked, changes, composition, stored,
    view() {
      const acting = sessions.acting();
      return views.get(acting) ?? views.set(acting, removalView(scene(), acting)).get(acting)!;
    },
  });
}

let defaultIdCounter = 0;
const defaultGenerateId = (): NodeId =>
  asNodeId(`n${(defaultIdCounter++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

/** Build a scene outside React from a flat list of items: one layer named
 *  `'default'`, each item added as a leaf with `pose === data === item`. */
export function createScene<TItem extends { id: string }>(
  options: UseSceneTrivialOptions<TItem>,
): Scene<TItem, DefaultLayer, TItem>;
/** Build a scene outside React. `useScene` is the usual entry point; reach for
 *  this in tests, in headless rendering, or wherever a scene must outlive a
 *  component. Takes the same two call shapes `useScene` does. Throws if no
 *  system layers are declared. */
export function createScene<TData, TLayer extends string, TPose = import('./posing/composePose').RectPose>(
  options: UseSceneOptions<TData, TLayer, TPose>,
): Scene<TData, TLayer, TPose>;
export function createScene(options: unknown): Scene<unknown, string, unknown> {
  const full = (isTrivialOptions(options) ? trivialSceneOptions(options) : options) as UseSceneOptions<unknown, string, unknown>;
  const { pages, initial } = full;
  const nodes: InitialNodes<unknown, string, unknown> = pages === undefined
    ? () => initial
    : (_, scene) => [...initialPageSpecs(scene, pages, initial ?? []), ...(initial ?? [])];
  return buildScene(full, (full.systemLayers ?? []).map(systemLayerRecord), nodes, full.doc);
}

/** The sessions over a scene's document. Session state is deliberately not part of the document's `state`: never
 *  in `toJSON` or history. The scene's own selection changing is a scene change to every subscriber. */
function sceneSessions(
  doc: {
    state: { nodes: ReadonlyMap<NodeId, { parent: NodeId | null; data?: unknown; dependsOn?: unknown; derivePose?: unknown }> };
    locks: { reachable(ids: readonly NodeId[]): readonly NodeId[] };
    store: { invalidateDependents(id: NodeId): void };
  },
  notifier: Notifier,
  differs: (removed: object, live: object) => boolean,
): SessionHost {
  const { state, locks, store } = doc;
  const sessions = createSessionHost({
    reachable: locks.reachable,
    parentOf: (id) => state.nodes.get(id)?.parent,
    getNode: (id) => state.nodes.get(id),
    invalidateDependents: store.invalidateDependents,
    hasFrame: (id) => {
      const node = state.nodes.get(id);
      return node === undefined || definesFrame(node);
    },
    whenSettled: notifier.whenSettled,
    differs,
  });
  sessions.own.selection.subscribe(notifier.notify);
  return sessions;
}

/** The touched-ids feed over a scene's document and the view state of every session on it. */
function sceneTouchesOver(
  doc: { state: { nodes: SceneTouchesEnv['nodes'] }; store: Pick<SceneTouchesEnv, 'dependents' | 'childDerived'> },
  sessions: Pick<SessionHost, 'each'>,
) {
  const journal = createTouchJournal();
  const touches = createSceneTouches({
    journal,
    nodes: doc.state.nodes,
    dependents: doc.store.dependents,
    childDerived: doc.store.childDerived,
    eachShown: (fn) => sessions.each((s) => { fn(s.overrides); fn(s.scroll); }),
  });
  return { journal, touches };
}

/** Throws when a `loadState` would replace the state an open edit or journal works against. */
function refuseLoadMidEdit(editOpen: boolean, journalOpen: boolean): void {
  if (editOpen) throw new Error('Scene: cannot loadState inside another edit — it replaces the state that edit would revert to');
  if (journalOpen) {
    throw new Error('Scene: cannot loadState while a journal is open — commit or cancel it first; its entries edit the state this replaces');
  }
}

type SceneConfig<TData, TLayer extends string, TPose> =
  Omit<SceneOptions<TData, TLayer, TPose>, 'systemLayers' | 'initial' | 'pages' | 'doc'>;

/** The nodes a new scene starts with, given the registry their functions resolve against and the scene that mints
 *  their ids. */
type InitialNodes<TData, TLayer extends string, TPose> = (
  registry: SceneRegistry<TPose, TData, TLayer>, scene: Scene<TData, TLayer, TPose>,
) => readonly AddNodeSpec<TData, TLayer, TPose>[] | undefined;

/** A scene holding `layers`, the document values `initialDoc`, and the nodes
 *  `initialNodes` answers with. */
function buildScene<TData, TLayer extends string, TPose>(
  options: SceneConfig<TData, TLayer, TPose>,
  layers: readonly LayerRecord<TLayer>[],
  initialNodes: InitialNodes<TData, TLayer, TPose>,
  initialDoc: SerializedDoc | undefined,
): Scene<TData, TLayer, TPose> {
  if (layers.length === 0) throw new Error('Scene: systemLayers must declare at least one layer, or pass { items } for a one-layer scene of plain items');

  // The kit's own registry entries sit under the consumer's, so a snapshot carrying a kit-attached
  // function (a grouped container's derived pose) reloads in any scene, not only one that registered it.
  const registry = withKitRegistry(options.registry ?? {});

  const doc = createSceneState<TData, TLayer, TPose>(registry, layers, () => arrivals.layoutDeclared(), initialDoc);
  const { state, locks, reads } = doc;
  // The notifier calls its subscribers with no session acting; the sessions are made over it, so it reads them late.
  let outside = (fn: () => void): void => fn();
  const notifier = createNotifier((fn) => locks.enforced(() => outside(fn)), () => sessions.forgetGone());
  const mode = createEditMode();
  const sessions = sceneSessions(doc, notifier, doc.memory.lineage.differs);
  outside = sessions.outside;
  const composition = options.composition ?? (RIGID_POSE_COMPOSITION as PoseComposition<TPose>);
  const poseWrites = scenePoseWrites(() => scene, sessions, notifier, mode.untracked, composition, (id) => state.nodes.get(id));
  const writePose = (id: string, pose: unknown): void => {
    // The arrival window has already checked the locks for every placement.
    locks.lifted(() => poseWrites.layout(() => scene.setPose(asNodeId(id), pose as TPose)));
  };

  const layoutFrame = resolveLayoutFrame(options.layoutFrame);
  const afterEdit = (fn: () => void): void => sessions.outside(() => {
    if (mode.open()) fn();
    else poseWrites.afterEdit(fn);
  });
  const arrivals = createArrivalWindow<TData, TLayer, TPose>({
    nodes: state.nodes,
    layoutPass: (arrived, touched, departed, before) =>
      runLayoutPass(sceneLayoutSource(scene), reads.layoutOf, arrived, touched, layoutFrame, departed, before),
    recordsBareEdits: () => !mode.open(),
    writePose,
    refuses: (id) => !locks.isLifted() && locks.isLocked(id),
    locksLifted: locks.isLifted,
    outside: afterEdit,
  });

  // `recording` is assigned below, before anything mints an id.
  const generateId = freshIds(options.generateId ?? defaultGenerateId, (id) => state.nodes.has(id) || recording.namesNode(id));
  const { selection } = sessions.own;
  const { journal, touches } = sceneTouchesOver(doc, sessions);

  const recording = createSceneRecording({
    notifier,
    contentVersion: contentVersionOf(notifier, selection),
    mode,
    passAdapter: () => ({ ...sceneMutators(scene), ...documentReads(scene) }),
    stale: doc.stale, memory: doc.memory,
    lifted: locks.lifted,
    selection: sessions.actingSelection,
    eachSelection: (fn) => sessions.each((held) => fn(held.selection)),
    saveViewState: sessions.savepoint,
    arrivals,
    writePose,
    touched: touches.noteOp,
    touching: touches.noteLeaving,
    // `edits` is assigned below; only a replay reads a preimage, and none runs before the scene is built.
    preimage: (kind, payload, forward) => edits.preimage(kind, payload, forward),
    poseWrites,
    config: options,
    outside: sessions.outside, afterEdit,
  });

  const edits = createSceneEdits<TData, TLayer, TPose>({
    state,
    store: doc.store,
    locks,
    layers: doc.layers,
    invalidateOrder: doc.order.invalidate,
    fnFields: doc.fnFields,
    ops: { ...recording.ops, register: poseWrites.reporting(recording.ops.register) },
    recorder: recording.recorder,
    arrivals,
    layoutFrame,
    generateId,
    narrowSelection: sessions.narrow,
    forgetViewState: sessions.forget,
  });
  for (const [kind, handler] of Object.entries(options.ops ?? {})) recording.methods.registerOp(kind, handler);

  const scene: Scene<TData, TLayer, TPose> = {
    get nodes() { return state.nodes; },
    get roots() { return state.roots; },
    get layers() { return state.layers; },
    registry,

    ...reads,

    mintId: generateId, quantize: options.quantize,
    composition,

    ...placingOnPageRunWrite(() => scene, edits.methods),
    ...recording.methods,

    unlocked: (fn) => locks.lifted(fn),

    setArrivalHandler: arrivals.setHandler,
    onReflow: arrivals.onReflow,
    onPoseWrite: poseWrites.subscribe,

    overrides: sessions.own.overrides as PoseOverrides<TPose, TData>,
    scroll: sessions.own.scroll,

    getSelection: selection.get,
    setSelection: (ids) => selection.set([...ids]), selectable: selection.legal,

    loadState(json, opts) {
      // Validate + map up front: throws on a bad shape, version or registry key before live state is touched.
      assertSnapshotShape(json);
      const layers = json.systemLayers.map(layerFromSerialized);
      const loaded = foldable(
        specsFromSerialized(json, registry, { ...opts, composition: scene.composition }), options.composition,
      );
      const specs = quantizedSpecs(assignConstructionIds(loaded, generateId), options.quantize, json.doc, layers);
      refuseLoadMidEdit(mode.open(), recording.journalOpen());
      buildScene(options, json.systemLayers.map(layerFromSerialized), () => specs, json.doc); // a dry run: a bad snapshot keeps the document
      // One notification for the load, a write a history listener makes included. A view-state listener hears of its
      // clearing once the loaded document is built, too: what it does then is done to that document.
      notifier.deferred(() => {
        // Session state, and every id is a new node after this.
        markLoaded(scene);
        sessions.clearShown();
        journal.reset();
        doc.reset(json.systemLayers.map(layerFromSerialized), json.doc);
        recording.forgetLineage();
        poseWrites.quiet(() => edits.construct(specs));
        sessions.keepLegal();
        // Cleared once the loaded document is built: a history listener reads it, and a write it makes is an
        // ordinary edit on it.
        recording.clearHistory();
        notifier.notify();
      });
    },

    ...sceneChanges(notifier, selection),
    changesSince: touches.changesSince,
    childrenVersion: touches.childrenVersion,
  };
  sessions.serve(scene);
  registerLayoutWrites(scene, {
    bracket: poseWrites.layout,
    restore: (fn) => notifier.deferred(() => arrivals.withoutChanges(() => poseWrites.layout(fn))),
    noteArranged: arrivals.noteArranged,
    handlerInstalled: arrivals.handlerInstalled,
  });
  registerLockGuard(scene, locks);
  registerOwnFrame(scene, layoutFrame as never);

  if (options.quantize) recording.setTerminalPass(quantizePass(scene, options.quantize));
  const initial = initialNodes(registry, scene);
  if (initial) {
    const specs = quantizedSpecs(assignConstructionIds(initial, generateId), options.quantize, initialDoc, scene.layers);
    poseWrites.quiet(() => edits.construct(specs));
    notifier.notify();
  }

  return scene;
}

/** Options for {@link loadScene}: the scene settings a snapshot does not
 *  carry, and how its nodes are read back. */
export type LoadSceneOptions<TData, TLayer extends string, TPose> = Pick<
  SceneOptions<TData, TLayer, TPose>,
  'registry' | 'opRegistry' | 'historyLimit' | 'coalesceWindowMs' | 'generateId' | 'ops' | 'composition' | 'layoutFrame' | 'quantize'
> & SpecsFromSerializedOptions<TData, TLayer, TPose>;

/** Reconstruct a Scene from a JSON snapshot produced by `scene.toJSON()`.
 *  Function fields (e.g., `clipFromPose`) are resolved by string key via the
 *  registry passed in `options`. Throws on unknown version, unknown registry
 *  keys, or invalid scene shape (cross-layer subtrees, unknown layer ids).
 *  The scene starts with empty history. */
export function loadScene<TData, TLayer extends string, TPose>(
  json: SavedScene<TData, TLayer, TPose>,
  options: LoadSceneOptions<TData, TLayer, TPose> = {},
): Scene<TData, TLayer, TPose> {
  assertSnapshotShape(json);
  return buildScene(
    options,
    json.systemLayers.map(layerFromSerialized),
    (registry) => foldable(specsFromSerialized(json, registry, options), options.composition),
    json.doc,
  );
}
