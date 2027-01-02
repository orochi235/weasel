import { flatten, pairNodes, type OriginOf } from './schemaExport';
import type { SchemaRoot } from './schemaEdit';
import { assetOf, type AssetSet } from './assetSet';

/**
 * Where each node an editor has shown sat in its asset's baseline, followed one edit at a time. One edit changes a
 * node's key or its name, not both, so a step's diff pairs it where a diff from the baseline, seeing both, could not.
 */
export interface NodeOrigins {
  /** The asset `id`'s origins, for `diffSchemas`. */
  of(id: string): OriginOf;
  /** Carry every origin in `before` to the node it became in `after`. */
  follow(before: AssetSet, after: AssetSet): void;
}

/** Origins seeded from `base`, each of its nodes at its own path. */
export function trackOrigins(base: AssetSet): NodeOrigins {
  const byAsset = new Map<string, WeakMap<SchemaRoot, Map<string, string>>>();
  const mapOf = (id: string) => {
    let map = byAsset.get(id);
    if (!map) byAsset.set(id, (map = new WeakMap()));
    return map;
  };
  for (const asset of base.assets) {
    mapOf(asset.id).set(asset.root, new Map([...flatten(asset.root).keys()].map((path) => [path, path])));
  }
  return {
    of: (id) => {
      const map = byAsset.get(id);
      return (_node, path, root) => root !== undefined && path !== undefined ? map?.get(root)?.get(path) : undefined;
    },
    follow(before, after) {
      for (const asset of after.assets) {
        const was = assetOf(before, asset.id)?.root;
        if (was === undefined || was === asset.root) continue;
        const map = mapOf(asset.id);
        if (map.has(asset.root)) continue;
        const prior = map.get(was);
        if (!prior) continue;
        const current = new Map<string, string>();
        for (const [from, to] of pairNodes(was, asset.root).pairs) {
          const origin = prior.get(from);
          if (origin !== undefined) current.set(to, origin);
        }
        map.set(asset.root, current);
      }
    },
  };
}
