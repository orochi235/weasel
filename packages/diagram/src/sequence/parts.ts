/**
 * Which scene node draws each part of a sequence. `sequenceSpecs` names a
 * part's node under its root (`seq/msg:m1`); a copied sequence's nodes hold
 * ids the scene minted, so they are told apart by what their traits say.
 */
import type { AnyScene, NodeId } from '@weasel-js/core';
import { escapeSeqId } from './partId';
import { sequenceSpecs } from './specs';
import { sequencePartOf, sequenceRootOf, type SeqPartTrait } from './trait';

type PartNode = NonNullable<ReturnType<AnyScene['get']>>;

/** The part trait with its current owner, or null for a detached or unrelated node. */
export function ownedSequencePart(scene: AnyScene, node: PartNode): SeqPartTrait | null {
  const part = sequencePartOf(node);
  if (part === null) return null;
  for (let id = node.parent; id != null;) {
    const parent = scene.get(id);
    if (parent === undefined) return null;
    if (sequenceRootOf(parent) !== null) return part.root === id ? part : { ...part, root: id };
    id = parent.parent;
  }
  return null;
}

/** The parts under a root, including grouped parts and excluding nested sequences. */
export function* sequencePartIds(scene: AnyScene, root: string): Iterable<NodeId> {
  for (const id of scene.childrenOf(root as NodeId)) {
    const node = scene.get(id)!;
    if (sequenceRootOf(node) !== null) continue;
    if (sequencePartOf(node) !== null) yield id;
    if (scene.childrenOf(id).length > 0) yield* sequencePartIds(scene, id);
  }
}

/** What a part draws, as a key two parts share only where one step draws both (a lost message's line and its cross). */
const drawnBy = (node: { data: unknown }): string => {
  const part = sequencePartOf(node)!;
  return JSON.stringify([part.part, part.id, part.target]);
};

/** The participant, step, or box a part belongs to. */
function ownerOf({ id, target }: SeqPartTrait): string | undefined {
  if (target === undefined) return id;
  if ('participant' in target) return target.participant;
  if ('step' in target) return target.step;
  return 'box' in target ? target.box : target.fragment;
}

/** Whether `key`, a part's id under its root, is the one `seqPartId` gives it: a scene saved before those ids were
 *  escaped holds others, which may name another part now. */
function namedNow(key: string, part: SeqPartTrait): boolean {
  if (part.part === 'activation') return true;
  const owner = ownerOf(part);
  if (owner === undefined) return true;
  const own = escapeSeqId(owner);
  return own === owner || key.slice(key.indexOf(':') + 1).split('/')[0] === own;
}

/** The node ids of root `id`'s parts, by the id each part has under its root (`msg:m1`). */
export function partNodesOf(scene: AnyScene, id: string): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  const copied: string[] = [];
  for (const child of sequencePartIds(scene, id)) {
    const part = sequencePartOf(scene.get(child as never)!);
    if (part === null) continue;
    const key = child.startsWith(`${id}/`) ? child.slice(id.length + 1) : null;
    if (part.key !== undefined) out.set(part.key, child);
    else if (key !== null && namedNow(key, part)) out.set(key, child);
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
