import { captureDeparture } from '../layout/captureDeparture';
/**
 * The scene's edits to its document — tree, node fields, layers, and document values — with
 * the kit ops they record.
 */
import type { ArrivalWindow } from '../layout/arrivalWindow';
import { createSceneDoc, type SceneDocValues } from '../saving/docValues';
import { createDeclaredFieldSetters, type SceneDeclaredFieldSetters } from '../nodeFields/declaredFieldSetters';
import { createFieldEdits, type FieldEdits } from '../nodeFields/fieldEdits';
import { registerKitOps } from '../ops/kitOps';
import { createNodeFlags } from '../nodeState/nodeFlags';
import { createReplayPreimage, type ReplayPreimage } from '../undo/replayPreimage';
import { createLayerEdits, type LayerEdits, type createLayerStack } from '../layers/layerStack';
import type { ResolvedLayoutFrame } from '../layout/layoutPass';
import type { LockGuard } from '../sessions/lockGuard';
import type { NodeFnField } from '../nodeFields/nodeFnFields';
import type { createNodeStore } from '../nodeState/nodeStore';
import type { OpTable } from '../ops/opTable';
import type { Recorder } from '../undoRecording/recorder';
import { createTreeEdits, type TreeEdits } from '../hierarchy/treeEdits';
import type { NodeId } from '../types';
import type { MutableNode } from '../nodeTypes';
import type { MutableLayerRecord } from '../layers/layerTypes';

export interface SceneEditsEnv<TData, TLayer extends string, TPose> {
  state: {
    nodes: Map<NodeId, MutableNode<TData, TLayer, TPose>>;
    layers: MutableLayerRecord<TLayer>[];
    layerIndex: Map<TLayer, number>;
    /** The scene's document values, which `doc` reads and records. */
    docValues: Map<string, unknown>;
  };
  store: ReturnType<typeof createNodeStore<TData, TLayer, TPose>>;
  locks: Pick<LockGuard<TLayer>, 'refuse' | 'refuseLayer' | 'lifted' | 'noteWritten'>;
  layers: Pick<
    ReturnType<typeof createLayerStack<TLayer>>,
    'requireLayerIndex' | 'rebuildLayerIndex' | 'assertSubtreeLayer'
  >;
  invalidateOrder(): void;
  fnFields: readonly NodeFnField[];
  ops: Pick<OpTable, 'register' | 'run'>;
  recorder: Pick<Recorder, 'record' | 'edit' | 'batch'>;
  arrivals: Pick<ArrivalWindow<TPose>, 'noteArrival' | 'noteDeparture' | 'noteChange' | 'layoutDeclared' | 'handlerInstalled'>;
  layoutFrame: ResolvedLayoutFrame<TPose>;
  generateId(): NodeId;
  narrowSelection(gone?: ReadonlySet<NodeId>): void;
  forgetViewState(id: NodeId, removed: object): void;
}

export interface SceneEdits<TData, TLayer extends string, TPose> {
  construct: TreeEdits<TData, TLayer, TPose>['construct'];
  /** What a replayed kit op replaces, read from the scene before it runs. */
  preimage: ReplayPreimage;
  methods: Omit<TreeEdits<TData, TLayer, TPose>, 'construct'>
    & FieldEdits<TData, TLayer, TPose>
    & LayerEdits<TData, TLayer, TPose>
    & ReturnType<typeof createNodeFlags<TData, TLayer, TPose>>
    & SceneDeclaredFieldSetters
    & SceneDocValues;
}

export function createSceneEdits<TData, TLayer extends string, TPose>(
  env: SceneEditsEnv<TData, TLayer, TPose>,
): SceneEdits<TData, TLayer, TPose> {
  const { state, store, locks, layers, fnFields, recorder, arrivals } = env;

  const { layoutRefs } = registerKitOps<TData, TLayer, TPose>({
    state,
    register: env.ops.register,
    store,
    requireLayerIndex: layers.requireLayerIndex,
    rebuildLayerIndex: layers.rebuildLayerIndex,
    invalidateOrder: env.invalidateOrder,
    fnFields,
    narrowSelection: env.narrowSelection,
    forgetViewState: env.forgetViewState,
    noteWritten: locks.noteWritten,
  });

  const { construct, ...treeEdits } = createTreeEdits<TData, TLayer, TPose>({
    nodes: state.nodes,
    generateId: env.generateId,
    store,
    locks,
    layers,
    fnFields,
    runOp: env.ops.run,
    recorder,
    arrivals,
  });

  const fieldEdits = createFieldEdits<TData, TLayer, TPose>({
    store,
    locks,
    layers,
    recorder,
    arrivals,
    layoutFrame: env.layoutFrame,
    layoutField: fnFields.find((f) => f.spec.field === 'layout')!,
    layoutRefs,
  });

  const layerEdits = createLayerEdits<TData, TLayer, TPose>({
    layers: state.layers,
    layerIndex: state.layerIndex,
    nodes: state.nodes,
    requireLayerIndex: layers.requireLayerIndex,
    record: recorder.record,
    lifted: locks.lifted,
    batch: recorder.batch,
    removeMany: treeEdits.removeMany,
  });

  const flagEdits = createNodeFlags<TData, TLayer, TPose>({
    register: env.ops.register,
    requireNode: store.requireNode,
    record: recorder.record,
    narrowSelection: () => env.narrowSelection(),
    fieldWritten: store.fieldWritten,
    noteWritten: locks.noteWritten,
  });

  const declaredEdits = createDeclaredFieldSetters<TData, TLayer, TPose>({
    nodes: state.nodes,
    register: env.ops.register,
    requireNode: store.requireNode,
    refuse: locks.refuse,
    record: recorder.record,
    fieldWritten: store.fieldWritten,
  });

  const doc = createSceneDoc({ values: state.docValues, register: env.ops.register, record: recorder.record });

  const preimage = createReplayPreimage<TData, TLayer, TPose>({
    nodes: state.nodes, layers: state.layers, layerIndex: state.layerIndex, docValues: state.docValues,
    siblingsOf: store.siblingsOf, layoutRefs,
    captureDeparture: (nodes, detached) => captureDeparture(env, nodes, detached),
  });

  return { construct, preimage, methods: { ...treeEdits, ...fieldEdits, ...layerEdits, ...flagEdits, ...declaredEdits, doc } };
}
