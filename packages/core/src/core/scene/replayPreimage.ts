/**
 * What a replayed kit op replaces, read from the live scene just before it runs, so the applied log takes a refused
 * replay back to what this scene held rather than to the other half of the op's payload. On a peer that half is the
 * sender's preimage, and on an own undo it is what the entry saw, which an untracked edit may since have changed.
 */
import { getOwn, setOwn } from '@weasel-js/registry';
import type { LayoutStrategy } from '../../layout/types';
import { DECLARED_FIELD_OF } from './declaredFieldSetters';
import type { RemoveSnapshot } from './kitOps';
import type { LayerRecord, Node } from './types';
import type { NodeId } from '@weasel-js/routing';

/** What the preimage reads of the scene. */
export interface ReplayPreimageEnv<TData, TLayer extends string, TPose> {
  nodes: ReadonlyMap<NodeId, Node<TData, TLayer, TPose>>;
  layers: readonly LayerRecord<TLayer>[];
  layerIndex: ReadonlyMap<TLayer, number>;
  docValues: ReadonlyMap<string, unknown>;
  siblingsOf(parent: NodeId | null): readonly NodeId[];
  /** The strategies a live `kit:setLayout` payload swaps between, by payload. */
  layoutRefs: WeakMap<object, { from: LayoutStrategy<TPose> | null; to: LayoutStrategy<TPose> | null }>;
  /** Mark a `kit:remove` payload as one made from live nodes, whose function fields ride on the nodes themselves. */
  noteLiveRemove(payload: object): void;
}

/**
 * The payload to take back an op of `kind` with, after it ran `forward` (or backward) over `payload`: a copy whose side
 * the take-back writes (`from` after a forward run, `to` after a backward one) holds what the scene holds now.
 * `undefined` when `payload` already says it: a kind the kit does not own, a take-back that only deletes what the op
 * made, or a node or layer the scene does not hold, which the op itself will refuse.
 */
export type ReplayPreimage = (kind: string, payload: unknown, forward: boolean) => unknown;

type Payload = Record<string, unknown>;

const NODE_FIELD: ReadonlyMap<string, (node: Payload) => unknown> = new Map([
  ['kit:setPose', (n) => n.pose],
  ['kit:setData', (n) => n.data],
  ['kit:setLayer', (n) => n.layer],
  ['kit:setDependsOn', (n) => n.dependsOn],
  ['kit:setHidden', (n) => n.hidden === true],
  ['kit:setLocked', (n) => n.locked === true],
]);

const LAYER_FIELD: ReadonlyMap<string, (record: Payload) => unknown> = new Map([
  ['kit:setLayerVisible', (r) => r.visible],
  ['kit:setLayerLocked', (r) => r.locked],
  ['kit:setLayerParallax', (r) => r.parallax],
  ['kit:renameLayer', (r) => r.name],
]);

export function createReplayPreimage<TData, TLayer extends string, TPose>(
  env: ReplayPreimageEnv<TData, TLayer, TPose>,
): ReplayPreimage {
  const nodeOf = (payload: Payload): Payload | undefined => env.nodes.get(payload.id as NodeId) as Payload | undefined;
  const indexIn = (parent: NodeId | null, id: NodeId): number => env.siblingsOf(parent).indexOf(id);
  const layerAt = (layer: unknown): number | undefined => env.layerIndex.get(layer as TLayer);

  function nodeField(read: (node: Payload) => unknown, payload: Payload, side: 'from' | 'to'): Payload | undefined {
    const node = nodeOf(payload);
    return node && { ...payload, [side]: read(node) };
  }

  /** The receiver's own copies of the nodes a removal takes, where each stood. */
  function liveRemoval(payload: RemoveSnapshot<TData, TLayer, TPose>): RemoveSnapshot<TData, TLayer, TPose> | undefined {
    const nodes: Node<TData, TLayer, TPose>[] = [];
    for (const { id } of payload.nodes) {
      const n = env.nodes.get(id);
      if (n) nodes.push(n.children ? { ...n, children: [...n.children] } : { ...n });
    }
    const detached: RemoveSnapshot<TData, TLayer, TPose>['detached'] = [];
    for (const { id } of payload.detached) {
      const n = env.nodes.get(id);
      if (!n) return undefined;
      detached.push({ id, parent: n.parent, index: indexIn(n.parent, id) });
    }
    detached.sort((l, r) => l.index - r.index);
    const live = { nodes, detached, ...(payload.dependedBy ? { dependedBy: payload.dependedBy } : {}) };
    env.noteLiveRemove(live);
    return live;
  }

  function liveLayer(id: unknown): { record: LayerRecord<TLayer>; index: number } | undefined {
    const index = layerAt(id);
    return index === undefined ? undefined : { record: { ...env.layers[index] }, index };
  }

  return (kind, raw, forward) => {
    if (raw === null || typeof raw !== 'object') return undefined;
    const payload = raw as Payload;
    const side = forward ? 'from' : 'to';
    const read = NODE_FIELD.get(kind);
    if (read) return nodeField(read, payload, side);
    const declared = DECLARED_FIELD_OF.get(kind);
    if (declared !== undefined) return nodeField((n) => getOwn(n, declared), payload, side);
    const layerRead = LAYER_FIELD.get(kind);
    if (layerRead) {
      const at = layerAt(payload.layer);
      return at === undefined ? undefined : { ...payload, [side]: layerRead(env.layers[at] as unknown as Payload) };
    }
    switch (kind) {
      case 'kit:setDoc':
        return { ...payload, [side]: env.docValues.get(payload.key as string) };
      case 'kit:moveLayer': {
        const at = layerAt(payload.layer);
        return at === undefined ? undefined : { ...payload, [side]: at };
      }
      case 'kit:move': {
        const node = nodeOf(payload);
        if (!node) return undefined;
        const parent = node.parent as NodeId | null;
        const index = indexIn(parent, payload.id as NodeId);
        return forward ? { ...payload, fromParent: parent, fromIndex: index } : { ...payload, toParent: parent, toIndex: index };
      }
      case 'kit:reconcileShape': {
        const node = nodeOf(payload);
        const written = payload[forward ? 'to' : 'from'];
        if (!node || written === null || typeof written !== 'object') return undefined;
        const live: Payload = {};
        for (const field of Object.keys(written)) setOwn(live, field, getOwn(node, field));
        return { ...payload, [side]: live };
      }
      case 'kit:setLayout': {
        const node = nodeOf(payload);
        if (!node) return undefined;
        const layout = (node.layout as LayoutStrategy<TPose> | undefined) ?? null;
        const copy = { ...payload };
        env.layoutRefs.set(copy, { from: layout, to: layout });
        return copy;
      }
      case 'kit:remove':
        return forward ? liveRemoval(payload as unknown as RemoveSnapshot<TData, TLayer, TPose>) : undefined;
      case 'kit:removeLayer':
        return forward ? liveLayer((payload.record as Payload | undefined)?.id) : undefined;
      case 'kit:addLayer':
        return forward ? undefined : liveLayer((payload.record as Payload | undefined)?.id);
      default:
        return undefined;
    }
  };
}
