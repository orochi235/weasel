import { cannotAttach, defInUse } from './errors';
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

/** Throw a structural error for `id` if `def` cannot be wired into a graph on `ctx`: its output and every input must
 *  belong to `ctx`, its output must have an output, and each input node must take one. */
export function checkAttach(ctx: BaseAudioContext, id: string, def: GraphNodeDef): void {
  const out = def.output;
  if (out.context !== ctx) throw cannotAttach(id, 'its output belongs to another context');
  if (!(out.numberOfOutputs > 0)) throw cannotAttach(id, 'its output node has no output');
  for (const port of Object.keys(def.inputs)) {
    const node = def.inputs[port];
    if (node.context !== ctx) throw cannotAttach(id, `its input "${port}" belongs to another context`);
    if (!(node.numberOfInputs > 0)) throw cannotAttach(id, `its input "${port}" takes no input`);
  }
}
