/**
 * A scene's document state — its nodes, roots, and layers — with the modules
 * that read and write it directly.
 */
import { createDocStore, type SerializedDoc } from '../saving/docValues';
import { createLayerStack } from '../layers/layerStack';
import { createLockGuard } from '../sessions/lockGuard';
import { createNodeFnFields } from '../nodeFields/nodeFnFields';
import { createNodeLineage } from '../hierarchy/nodeLineage';
import { createNodeStore } from '../nodeState/nodeStore';
import { createRenderOrder } from '../layers/renderOrder';
import { registerSharedJSON } from './owned';
import { serializeNode, serializeScene } from '../saving/serialization';
import { createStaleReplay } from '../undo/staleReplay';
import { createTreeReads } from '../hierarchy/treeReads';
import type { LayerRecord, Scene, SceneRegistry } from '../types';
import type { NodeId } from '@weasel-js/routing';
import type { MutableNode } from '../nodeTypes';
import type { MutableLayerRecord } from '../layers/layerTypes';

export function createSceneState<TData, TLayer extends string, TPose>(
  registry: SceneRegistry<TPose, TData, TLayer>,
  initialLayers: readonly LayerRecord<TLayer>[],
  /** Called when a node is given a layout. */
  layoutDeclared: () => void,
  initialDoc?: SerializedDoc,
) {
  const state = {
    nodes: new Map<NodeId, MutableNode<TData, TLayer, TPose>>(),
    roots: [] as NodeId[],
    layers: [] as MutableLayerRecord<TLayer>[],
    layerIndex: new Map<TLayer, number>(),
    docValues: new Map<string, unknown>(),
  };
  const order = createRenderOrder(state);
  /** The registry-keyed function fields, each with its key maps. A function
   *  cannot travel through a serializable op payload, so an op carries its key. */
  const fnFields = createNodeFnFields<TPose>(registry, (field) => {
    if (field === 'layout') layoutDeclared();
  });
  const store = createNodeStore(state, order.invalidate, fnFields);
  const layers = createLayerStack(state, order.invalidate);
  layers.reset(initialLayers);
  const locks = createLockGuard(state);
  const lineage = createNodeLineage(state.nodes);
  const layerLineage = createNodeLineage({
    get(id) {
      const at = state.layerIndex.get(id as TLayer);
      return at === undefined ? undefined : state.layers[at];
    },
  });
  const docValues = createDocStore(state.docValues);
  docValues.reset(initialDoc);

  const reads: Pick<
    Scene<TData, TLayer, TPose>,
    | 'get' | 'incarnation' | 'childrenOf' | 'ancestorsOf' | 'renderOrder' | 'renderOrderNodes'
    | 'nodesOnLayer' | 'isLocked' | 'isHidden' | 'layoutOf' | 'toJSON'
  > = {
    ...createTreeReads(state.nodes),
    renderOrder: order.ids,
    renderOrderNodes: order.nodes,
    nodesOnLayer: order.nodesOnLayer,
    isLocked: (id) => locks.isLocked(id),
    isHidden: (id) => locks.isHidden(id),
    layoutOf(id) {
      const node = state.nodes.get(id);
      return node?.layout ?? null;
    },
    toJSON: () => serializeScene(state, fnFields, docValues.toJSON()),
  };
  registerSharedJSON(
    reads.toJSON,
    () => serializeScene(state, fnFields, docValues.toJSON((v) => v), (v) => v),
    (id) => {
      const node = state.nodes.get(id as NodeId);
      return node && serializeNode(node, fnFields, (v) => v);
    },
  );

  return {
    state,
    order,
    locks,
    stale: createStaleReplay(state, store.dependents, { lineage, layerLineage }),
    memory: { lineage, layerLineage },
    fnFields,
    store,
    layers,
    reads,
    docValues,

    /** Empty the document and give it `records` as its layers and `values` as its document values. */
    reset(records: readonly LayerRecord<TLayer>[], values?: SerializedDoc): void {
      docValues.reset(values);
      store.dependents.clear();
      store.childDerived.clear();
      state.nodes.clear();
      state.roots.length = 0;
      layers.reset(records);
    },
  };
}
