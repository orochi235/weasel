import { endpointOwners } from '../endpointClaims';
import { cannotAttach, defInUse } from './errors';
import type { GraphNodeDef } from './types';

interface Endpoints {
  readonly output: AudioNode;
  readonly inputs: ReadonlyMap<string, AudioNode>;
}

export const endpointsOf = (def: GraphNodeDef): Endpoints => ({
  output: def.output,
  inputs: new Map(Object.entries(def.inputs)),
});

const claimed = new WeakMap<GraphNodeDef, Endpoints>();

export const held = (def: GraphNodeDef): boolean => claimed.has(def);

/** Every endpoint once, including a node serving as both input and output. */
export function endpointNodes(endpoints: Endpoints): Set<AudioNode> {
  return new Set([endpoints.output, ...endpoints.inputs.values()]);
}

export function claim(def: GraphNodeDef, endpoints: Endpoints): void {
  claimed.set(def, endpoints);
  for (const node of endpointNodes(endpoints)) endpointOwners.set(node, def);
}

export function unclaim(def: GraphNodeDef): void {
  const endpoints = claimed.get(def);
  if (!endpoints) return;
  for (const node of endpointNodes(endpoints)) endpointOwners.delete(node);
  claimed.delete(def);
}

export const nodeInUse = (id: string): Error => cannotAttach(id, 'an input or output node is already in use');

export function checkFree(id: string, def: GraphNodeDef): void {
  if (held(def)) throw defInUse(id);
}

export function checkAttach(ctx: BaseAudioContext, id: string, { output, inputs }: Endpoints): void {
  if (output.context !== ctx) throw cannotAttach(id, 'its output belongs to another context');
  if (!(output.numberOfOutputs > 0)) throw cannotAttach(id, 'its output node has no output');
  for (const [port, node] of inputs) {
    if (node.context !== ctx) throw cannotAttach(id, `its input "${port}" belongs to another context`);
    if (!(node.numberOfInputs > 0)) throw cannotAttach(id, `its input "${port}" takes no input`);
  }
}
