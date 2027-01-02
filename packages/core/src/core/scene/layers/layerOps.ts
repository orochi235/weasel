/**
 * The kit's layer op kinds: visibility, lock, parallax, and adding, removing,
 * renaming, and moving a layer.
 */
import type { ParallaxOptions } from 'core/viewport/parallax';
import type { KitOpsEnv } from '../ops/kitOps';
import type { LayerRecord, RegisteredOp, UserLayerRecord } from '../types';
import type { MutableLayerRecord } from './layerTypes';
import { own } from '../store/owned';

/** Kept by reference, by the layer and the undo payload both, so owned as a pose is. */
function setParallax(record: { parallax?: ParallaxOptions }, to: ParallaxOptions | undefined): void {
  if (to === undefined) delete record.parallax;
  else record.parallax = own(to);
}

/** A copy of `record` for the stack, its parallax owned. */
function stacked<R extends { parallax?: ParallaxOptions }>(record: R): R {
  const copy = { ...record };
  if (copy.parallax !== undefined) copy.parallax = own(copy.parallax);
  return copy;
}

/** Register the layer op kinds against `env`'s layer stack. */
export function registerLayerOps<TData, TLayer extends string, TPose>(
  env: Pick<KitOpsEnv<TData, TLayer, TPose>, 'state' | 'register' | 'requireLayerIndex' | 'rebuildLayerIndex' | 'narrowSelection'>,
): void {
  const { state, requireLayerIndex, rebuildLayerIndex } = env;
  function registerKitOp<P>(kind: string, handler: RegisteredOp<P>): void {
    env.register(kind, handler as RegisteredOp<unknown>);
  }

  registerKitOp<{ layer: TLayer; from: boolean; to: boolean }>('kit:setLayerVisible', {
    apply: (p) => { state.layers[requireLayerIndex(p.layer)].visible = p.to; if (!p.to) env.narrowSelection(); },
    revert: (p) => { state.layers[requireLayerIndex(p.layer)].visible = p.from; if (!p.from) env.narrowSelection(); },
  });

  registerKitOp<{ layer: TLayer; from: boolean; to: boolean }>('kit:setLayerLocked', {
    apply: (p) => { state.layers[requireLayerIndex(p.layer)].locked = p.to; if (p.to) env.narrowSelection(); },
    revert: (p) => { state.layers[requireLayerIndex(p.layer)].locked = p.from; if (p.from) env.narrowSelection(); },
  });

  registerKitOp<{ layer: TLayer; from?: ParallaxOptions; to?: ParallaxOptions }>('kit:setLayerParallax', {
    apply: (p) => { setParallax(state.layers[requireLayerIndex(p.layer)], p.to); },
    revert: (p) => { setParallax(state.layers[requireLayerIndex(p.layer)], p.from); },
  });

  // Adding and removing find the layer to take out by id, as `placeLayer`
  // does: a replay or a restored history onto a stack in another order then
  // takes out the layer it names, or throws when the scene does not hold it.
  function putLayer(record: LayerRecord<TLayer>, index: number): void {
    // As `kit:add` refuses a node id it holds, so a diverged replay fails whole.
    if (state.layers.some((l) => l.id === record.id)) throw new Error(`Scene: duplicate layer id "${record.id}"`);
    state.layers.splice(index, 0, stacked(record) as MutableLayerRecord<TLayer>);
    rebuildLayerIndex();
  }
  function takeLayer(id: TLayer): void {
    const at = requireLayerIndex(id);
    if (state.layers.length === 1) throw new Error('Scene: cannot remove the last layer');
    for (const n of state.nodes.values()) if (n.layer === id) throw new Error(`Scene: cannot remove layer "${id}" while node "${n.id}" is on it`);
    state.layers.splice(at, 1);
    rebuildLayerIndex();
  }

  registerKitOp<{ record: UserLayerRecord<TLayer>; index: number }>('kit:addLayer', {
    apply: (p) => putLayer(p.record, p.index),
    revert: (p) => takeLayer(p.record.id),
  });

  registerKitOp<{ record: LayerRecord<TLayer>; index: number }>('kit:removeLayer', {
    apply: (p) => takeLayer(p.record.id),
    revert: (p) => putLayer(p.record, p.index),
  });

  registerKitOp<{ layer: TLayer; from: string; to: string }>('kit:renameLayer', {
    apply: (p) => { (state.layers[requireLayerIndex(p.layer)] as Extract<MutableLayerRecord<TLayer>, { kind: 'user' }>).name = p.to; },
    revert: (p) => { (state.layers[requireLayerIndex(p.layer)] as Extract<MutableLayerRecord<TLayer>, { kind: 'user' }>).name = p.from; },
  });

  /** Finds the layer by id, not by where the payload last left it: moves of
   *  one layer coalesce, and the entry then reverts the first payload from
   *  wherever the last one put the layer. */
  function placeLayer(layer: TLayer, index: number): void {
    const from = requireLayerIndex(layer);
    const place = (id: TLayer): number => {
      const at = requireLayerIndex(id);
      if (at === from) return index;
      const afterRemoval = at > from ? at - 1 : at;
      return afterRemoval >= index ? afterRemoval + 1 : afterRemoval;
    };
    for (const node of state.nodes.values()) {
      const parent = node.parent === null ? undefined : state.nodes.get(node.parent);
      if (parent && place(node.layer) < place(parent.layer)) {
        throw new Error(`Scene: moveLayer("${layer}", ${index}) — a child may not render below its parent's layer`);
      }
    }
    const [record] = state.layers.splice(from, 1);
    state.layers.splice(index, 0, record);
    rebuildLayerIndex();
  }

  registerKitOp<{ layer: TLayer; from: number; to: number }>('kit:moveLayer', {
    apply: (p) => placeLayer(p.layer, p.to),
    revert: (p) => placeLayer(p.layer, p.from),
  });
}
