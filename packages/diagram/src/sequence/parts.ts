/**
 * Which scene node draws each part of a sequence. `sequenceSpecs` names a
 * part's node under its root (`seq/msg:m1`); a copied sequence's nodes hold
 * ids the scene minted, so they are told apart by what their traits say.
 */
import type { AnyScene } from '@weasel-js/core';
import { sequenceSpecs } from './specs';
import { sequencePartOf, sequenceRootOf } from './trait';

/** What a part draws, as a key two parts share only where one step draws both (a lost message's line and its cross). */
const drawnBy = (node: { data: unknown }): string => {
  const part = sequencePartOf(node)!;
  return JSON.stringify([part.part, part.id, part.target]);
};

/** The node ids of root `id`'s parts, by the id each part has under its root (`msg:m1`). */
export function partNodesOf(scene: AnyScene, id: string): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  const copied: string[] = [];
  for (const child of scene.childrenOf(id as never) as readonly string[]) {
    if (sequencePartOf(scene.get(child as never)!) === null) continue;
    if (child.startsWith(`${id}/`)) out.set(child.slice(id.length + 1), child);
    else copied.push(child);
  }
  if (copied.length === 0) return out;
  // Parts one step draws alike stand in the order their specs do.
  const keys = new Map<string, string[]>();
  for (const spec of sequenceSpecs(sequenceRootOf(scene.get(id as never)!)!.sequence, { id }).slice(1)) {
    const key = String(spec.id).slice(id.length + 1);
    if (!out.has(key)) keys.set(drawnBy(spec), [...(keys.get(drawnBy(spec)) ?? []), key]);
  }
  for (const node of copied) {
    const key = keys.get(drawnBy(scene.get(node as never)!))?.shift();
    if (key !== undefined) out.set(key, node);
  }
  return out;
}
