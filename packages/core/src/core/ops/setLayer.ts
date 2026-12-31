import type { Op } from '@weasel-js/history';
import { priorFor } from './alreadyHolds';
import { writeWithRollback } from './writeWithRollback';

interface SetLayerAdapter {
  setLayer(id: string, layer: string): void;
  getNode?(id: string): { layer: unknown; parent?: string | null } | undefined;
  getChildren?(parentId: string | null): readonly string[];
}

/** A node under a relayered one and the layer it held of its own. */
export interface HeldLayer {
  id: string;
  layer: string;
}

/** Arguments to {@link createSetLayerOp}: move node `id` from layer `from` to layer `to`. */
export interface SetLayerArgs {
  id: string;
  from: string;
  to: string;
  label?: string;
  coalesceKey?: string;
  /** Layers to put back under `id` once it is on `to`, parents first: a scene relayers a whole subtree, so the
   *  inverse of a relayer names each descendant whose own layer differed from its root's. One gone, or already on
   *  its layer, is skipped. */
  restore?: HeldLayer[];
  /** The descendants whose layer differed from `id`'s as this op first applied, preorder. Written by `apply`, and
   *  what the inverse restores. */
  held?: HeldLayer[];
  /** The layers a replay leaves on every descendant still in the subtree. */
  laidOut?: HeldLayer[];
}

/** Every node under `id`, preorder, read through the adapter's tree reads; empty where it
 *  has none. */
function layersUnder(a: SetLayerAdapter, id: string): HeldLayer[] {
  if (!a.getNode || !a.getChildren) return [];
  const out: HeldLayer[] = [];
  const walk = (at: string): void => {
    for (const child of a.getChildren!(at)) {
      const node = a.getNode!(child);
      if (!node) continue;
      out.push({ id: child, layer: node.layer as string });
      walk(child);
    }
  };
  walk(id);
  return out;
}

function stillUnder(a: SetLayerAdapter, root: string, parent: string | null | undefined): boolean {
  for (let at = parent; at !== null; at = a.getNode?.(at)?.parent) {
    if (at === undefined || at === root) return true;
  }
  return false;
}

/** Op: set a node's `layer` tag, inverting back to what it replaced (see `Prior`), its descendants' own layers
 *  included. `coalesceKey` defaults to `setLayer:${id}` so successive layer changes to the same node
 *  merge into one undo entry within the history's coalesce window. Pass an
 *  explicit key to opt out. */
export function createSetLayerOp(args: SetLayerArgs): Op {
  const { id, to, label, coalesceKey = `setLayer:${id}`, restore } = args;
  const self: SetLayerArgs = {
    id, from: args.from, to, label, coalesceKey,
    ...(restore ? { restore } : {}), ...(args.held ? { held: args.held } : {}),
    ...(args.laidOut ? { laidOut: args.laidOut } : {}),
  };
  return {
    name: 'setLayer',
    args: self,
    label,
    coalesceKey,
    apply(adapter) {
      const a = adapter as SetLayerAdapter;
      const { held, prior } = priorFor(adapter, id, self.from, to, (node) => node.layer as string, (l, r) => l === r);
      self.from = prior;
      const replaced = (a.getNode?.(id)?.layer ?? prior) as string;
      const live = layersUnder(a, id);
      const layers = self.laidOut ?? restore;
      const liveDescendants = layers && a.getChildren && a.getNode ? new Set(live.map((d) => d.id)) : undefined;
      let restored = false;
      writeWithRollback((onRollback) => {
        a.setLayer(id, to);
        if (!held || layers?.length) onRollback(() => {
          if (!held) a.setLayer(id, replaced);
          for (const d of live) {
            const node = a.getNode?.(d.id);
            if (node && node.layer !== d.layer) a.setLayer(d.id, d.layer);
          }
        });
        for (const d of layers ?? []) {
          const node = a.getNode?.(d.id);
          if (a.getNode && (!node || node.layer === d.layer)) continue;
          if (!(liveDescendants?.has(d.id) ?? stillUnder(a, id, node?.parent))) continue;
          a.setLayer(d.id, d.layer);
          restored = true;
        }
      });
      const after = layersUnder(a, id);
      const heldLayers = live.filter((d) => d.layer !== replaced || held);
      if (heldLayers.length > 0) self.held = heldLayers;
      else delete self.held;
      if (self.laidOut === undefined && after.length > 0) self.laidOut = after;
      return held && !restored ? false : undefined;
    },
    invert() {
      return createSetLayerOp({
        id, from: to, to: self.from, label, coalesceKey,
        ...(self.held ? { restore: self.held } : {}),
      });
    },
  };
}
