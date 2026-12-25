import { defInUse } from './errors';
import type { GraphNodeDef } from './types';

/** Every def a graph holds, live or fading out, in any graph on any context. A def is wired into one node of one
 *  graph, and two graphs sharing one would each start, stop and dispose the other's nodes. */
const claimed = new WeakSet<GraphNodeDef>();

/** Whether some graph holds `def` now. */
export const held = (def: GraphNodeDef): boolean => claimed.has(def);

/** Throw the def-in-use error for `id` if some graph holds `def`. */
export function checkFree(id: string, def: GraphNodeDef): void {
  if (claimed.has(def)) throw defInUse(id);
}

/** Record `def` as held: called once it is wired in, so a def that failed to attach is never claimed. */
export function claim(def: GraphNodeDef): void {
  claimed.add(def);
}

/** Free `def` once it is released, whether or not its stop or dispose threw. */
export function unclaim(def: GraphNodeDef): void {
  claimed.delete(def);
}
