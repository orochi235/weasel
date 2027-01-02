import type { NodeId } from '../types';

/** `mint`, passing over any id `taken` already holds: a document and history reloaded into a new session keep the ids
 *  the last session minted, and a generator restarted with the session can mint them again. */
export function freshIds(mint: () => NodeId, taken: (id: NodeId) => boolean): () => NodeId {
  return () => {
    // Only a stuck generator repeats itself; one that keeps giving new ids passes the finite taken set.
    const seen = new Set<NodeId>();
    for (let repeats = 0; repeats < 1000;) {
      const id = mint();
      if (!taken(id)) return id;
      if (seen.has(id)) repeats++;
      else seen.add(id);
    }
    throw new Error('scene: generateId keeps giving ids the scene already holds');
  };
}
