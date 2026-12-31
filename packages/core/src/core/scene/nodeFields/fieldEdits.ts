/**
 * The scene's edits to one node's fields: its data, pose, layer, dependency
 * list, and layout. Each checks its arguments, then records.
 */
import type { LayoutStrategy } from '../../../layout/types';
import type { ArrivalWindow } from '../layout/arrivalWindow';
import { sameDependsOn } from '../derived/dependents';
import { sameValue } from '../posing/sameValue';
import { foundHiddenRetargeted } from '../pathEffects/foundHidden';
import type { SetLayoutPayload } from '../ops/kitOps';
import type { createLayerStack } from '../layers/layerStack';
import { resized, type ResolvedLayoutFrame } from '../layout/layoutPass';
import type { LockGuard } from '../sessions/lockGuard';
import type { NodeFnField } from './nodeFnFields';
import type { createNodeStore } from '../nodeState/nodeStore';
import type { Recorder } from '../undoRecording/recorder';
import { relayerMisfit } from '../hierarchy/treeRules';
import type { NodeId, Scene } from '../types';
import { refuseTiltedPage } from '../layers/uprightPages';

export interface FieldEditsEnv<TData, TLayer extends string, TPose> {
  store: Pick<ReturnType<typeof createNodeStore<TData, TLayer, TPose>>, 'requireNode' | 'descendants'>;
  locks: Pick<LockGuard<TLayer>, 'refuse' | 'refuseLayer'>;
  layers: Pick<ReturnType<typeof createLayerStack<TLayer>>, 'requireLayerIndex' | 'assertSubtreeLayer'>;
  recorder: Pick<Recorder, 'record' | 'edit' | 'batch'>;
  arrivals: Pick<ArrivalWindow<TPose>, 'noteChange' | 'layoutDeclared' | 'handlerInstalled'>;
  layoutFrame: ResolvedLayoutFrame<TPose>;
  /** The registry's layouts, by key and back. */
  layoutField: NodeFnField;
  /** Where a live `kit:setLayout` payload's strategies are kept. */
  layoutRefs: WeakMap<object, { from: LayoutStrategy<TPose> | null; to: LayoutStrategy<TPose> | null }>;
}

export type FieldEdits<TData, TLayer extends string, TPose> = Pick<
  Scene<TData, TLayer, TPose>,
  'update' | 'setPose' | 'setLayer' | 'setDependsOn' | 'setLayout'
>;

export function createFieldEdits<TData, TLayer extends string, TPose>(
  env: FieldEditsEnv<TData, TLayer, TPose>,
): FieldEdits<TData, TLayer, TPose> {
  const { layoutFrame, layoutField, layoutRefs } = env;
  const { requireNode, descendants } = env.store;
  const { refuse, refuseLayer } = env.locks;
  const { requireLayerIndex, assertSubtreeLayer } = env.layers;
  const { record, edit, batch } = env.recorder;
  const { noteChange, layoutDeclared, handlerInstalled } = env.arrivals;
  const ruleReads = { node: (id: string) => requireNode(id as NodeId), layerIndex: requireLayerIndex };

  return {
    update(id, patch) {
      const node = requireNode(id);
      refuse(id, 'update');
      // A patch is the whole new data: one without it (a pose, say, which `setPose` writes) would replace the data with
      // nothing.
      if (!Object.hasOwn(patch, 'data')) throw new TypeError(`Scene.update: the patch for "${id}" carries no data; a pose is written with setPose`);
      if (sameValue(node.data, patch.data)) return;
      record('kit:setData', { id, from: node.data, to: patch.data }, 'update');
    },

    setPose(id, pose, options) {
      const node = requireNode(id);
      refuse(id, 'set the pose of');
      if (sameValue(node.pose, pose)) return;
      refuseTiltedPage('setPose', id, pose, node);
      // The layout pass hears only containers with a layout, which own where their children go however one is
      // moved; an installed handler arranges any container, so it hears them all.
      const custom = handlerInstalled();
      const container = custom ? node.kind === 'group' || (node.children?.length ?? 0) > 0 : node.layout !== undefined;
      const resizes = container && resized(layoutFrame, id, node.pose, pose);
      const parent = node.parent === null ? undefined : requireNode(node.parent);
      const arranger = parent !== undefined && (custom || parent.layout !== undefined) ? parent.id : null;
      edit('setPose', resizes || arranger !== null, () => {
        if (resizes) noteChange(id);
        noteChange(arranger);
        const anchor = options?.anchor;
        record('kit:setPose', { id, from: node.pose, to: pose, ...(anchor === undefined ? {} : { anchor }) }, 'setPose');
      });
    },

    setLayer(id, layer) {
      requireLayerIndex(layer);
      const node = requireNode(id);
      refuse(id, 'relayer');
      if (node.layer !== layer) refuseLayer(layer, 'move nodes onto');
      if (relayerMisfit(ruleReads, id, layer) === 'sinks') {
        assertSubtreeLayer(id, layer, node.parent!, requireNode(node.parent!).layer, 'relayer');
      }
      if (node.layer === layer) return;
      const subtree: NodeId[] = [id];
      descendants(id, subtree);
      for (const sid of subtree) refuse(sid, 'relayer');
      if (subtree.length === 1) {
        record('kit:setLayer', { id, from: node.layer, to: layer }, 'setLayer');
      } else {
        // Lowered nodes top-down, then raised ones bottom-up: no step puts a child below its parent, so a
        // replay's floor check never skips one.
        const at = requireLayerIndex(layer);
        const lowered = subtree.filter((sid) => requireLayerIndex(requireNode(sid).layer) > at);
        const raised = subtree.filter((sid) => requireLayerIndex(requireNode(sid).layer) < at).reverse();
        batch('setLayer', () => {
          for (const sid of [...lowered, ...raised]) {
            const cur = requireNode(sid);
            record('kit:setLayer', { id: sid, from: cur.layer, to: layer }, 'setLayer');
          }
        });
      }
    },

    setDependsOn(id, dependsOn) {
      const node = requireNode(id);
      refuse(id, 'retarget');
      if (sameDependsOn(node.dependsOn, dependsOn)) return;
      const to = dependsOn === undefined || dependsOn === 'children' ? dependsOn : [...dependsOn];
      const data = foundHiddenRetargeted(node.data, node.dependsOn, to);
      if (data === null) return void record('kit:setDependsOn', { id, from: node.dependsOn, to }, 'setDependsOn');
      batch('setDependsOn', () => {
        record('kit:setDependsOn', { id, from: node.dependsOn, to }, 'setDependsOn');
        record('kit:setData', { id, from: node.data, to: data }, 'setDependsOn');
      });
    },

    setLayout(id, layout) {
      const node = requireNode(id);
      refuse(id, 'set the layout of');
      let to: LayoutStrategy<TPose> | null;
      if (typeof layout === 'string') {
        to = (layoutField.fnOf(layout) as LayoutStrategy<TPose> | undefined) ?? null;
        if (to === null) throw new Error(`Scene: no layout "${layout}" in this scene's registry`);
      } else {
        to = layout;
      }
      const from = node.layout ?? null;
      if (from === to) return;
      if (to !== null) layoutDeclared();
      const payload: SetLayoutPayload = {
        id,
        ...(from !== null ? { fromKey: layoutField.keyOf(from) ?? null } : {}),
        ...(to !== null ? { toKey: layoutField.keyOf(to) ?? null } : {}),
      };
      layoutRefs.set(payload, { from, to });
      edit('setLayout', true, () => {
        noteChange(id);
        record('kit:setLayout', payload, 'setLayout');
      });
    },
  };
}
