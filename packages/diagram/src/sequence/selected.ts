/**
 * What a selection names in a sequence: the root it is in, and the
 * participants, messages, notes, fragments, and boxes its parts draw. What a
 * host's panel reads to offer the edits that apply to a selection.
 */
import type { AnyScene } from '@weasel-js/core';
import { sequenceRootOf } from './trait';
import { ownedSequencePart } from './parts';
import type { SequenceData } from './types';

/** A selection read as one sequence's parts. Each list is in selection order, without repeats. */
export interface SequenceSelection {
  /** The root's id. */
  root: string;
  data: SequenceData;
  participants: string[];
  messages: string[];
  notes: string[];
  fragments: string[];
  boxes: string[];
}

const LIST_OF = {
  head: 'participants', lifeline: 'participants', message: 'messages', note: 'notes', fragment: 'fragments', divider: 'fragments',
  box: 'boxes',
} as const;

/**
 * What `ids` select in each sequence they reach, one selection per root, in
 * the order `ids` first reach it by a part or by the root itself. With none
 * reached, the scene's only sequence with nothing selected in it, else none.
 */
export function sequenceSelectionsOf(scene: AnyScene, ids: readonly string[]): SequenceSelection[] {
  const byRoot = new Map<string, SequenceSelection | null>();
  const selectionIn = (root: string): SequenceSelection | null => {
    if (!byRoot.has(root)) {
      const node = scene.get(root as never);
      const held = node === undefined ? null : sequenceRootOf(node);
      byRoot.set(root, held && { root, data: held.sequence, participants: [], messages: [], notes: [], fragments: [], boxes: [] });
    }
    return byRoot.get(root)!;
  };
  for (const id of ids) {
    const node = scene.get(id as never);
    if (node === undefined) continue;
    const part = ownedSequencePart(scene, node);
    if (part === null) {
      if (sequenceRootOf(node) !== null) selectionIn(id);
      continue;
    }
    const at = selectionIn(part.root);
    const list = LIST_OF[part.part as keyof typeof LIST_OF];
    if (at !== null && part.id !== undefined && list !== undefined && !at[list].includes(part.id)) at[list].push(part.id);
  }
  const reached = [...byRoot.values()].filter((s) => s !== null);
  if (reached.length > 0) return reached;
  const all = scene.renderOrderNodes().filter((n) => sequenceRootOf(n) !== null);
  const only = all.length === 1 ? selectionIn(all[0]!.id) : null;
  return only === null ? [] : [only];
}

/** The first of {@link sequenceSelectionsOf}, for a host that edits one sequence at a time; `null` for none. Parts of
 *  any other root are left out. */
export const sequenceSelectionOf = (scene: AnyScene, ids: readonly string[]): SequenceSelection | null =>
  sequenceSelectionsOf(scene, ids)[0] ?? null;
