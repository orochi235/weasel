// Several layers' caches read as one.

import type { StoreCache, StoreLayer } from './layers';

/** Every layer's cache as one. A name's record is that of the nearest layer that may hold it. */
export interface JoinedCache extends StoreCache {
  readonly layers: readonly StoreLayer[];
  detached(): JoinedCache;
}

let revisions = 0;

/** `layers` as one cache. It reads the list as it is at each call, so that a layer in it may be replaced. */
export function joinLayers(layers: readonly StoreLayer[], writes: () => number, holds: (layer: string, record: string) => boolean): JoinedCache {
  const nearest = (name: string): StoreCache | undefined => layers.find((layer) => holds(layer.name, name) && layer.cache.has(name))?.cache;
  const all = async (ask: (cache: StoreCache) => Promise<boolean>): Promise<boolean> => (await Promise.all(layers.map(({ cache }) => ask(cache)))).every(Boolean);
  let seen: readonly number[] = [];
  let revision = 0;
  return {
    layers,
    get revision() {
      if (layers.some(({ cache }, i) => cache.revision !== seen[i])) {
        seen = layers.map(({ cache }) => cache.revision);
        revision = ++revisions;
      }
      return revision;
    },
    get writable() {
      return layers[writes()]?.cache.writable ?? false;
    },
    has: (name) => nearest(name) !== undefined,
    get: (name) => nearest(name)?.get(name),
    entries: (namePrefix) => {
      const out = new Map<string, unknown>();
      for (const { name: layer, cache } of layers) {
        for (const [name, record] of cache.entries(namePrefix)) if (!out.has(name) && holds(layer, name)) out.set(name, record);
      }
      return [...out];
    },
    read: () => all((cache) => cache.read()),
    whenRead: async () => void (await Promise.all(layers.map(({ cache }) => cache.whenRead()))),
    flush: () => all((cache) => cache.flush()),
    close: () => all((cache) => cache.close()),
    detached: () => joinLayers(layers.map((layer) => ({ ...layer, cache: layer.cache.detached() })), writes, holds),
  };
}
