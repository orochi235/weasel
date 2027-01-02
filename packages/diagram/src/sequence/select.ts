/**
 * Picking a sequence's parts and deleting them. A click on a head, a message,
 * a note, a fragment's tab, or a box's label strip selects the scene node that
 * draws it; Delete on a selection holding such nodes removes what they draw
 * from their root's data, one edit per root, and the rest of the selection as
 * core's delete would.
 */
import { ActionDisabledReason, commitOps, defineAction, type Action, type ActionDeps, type NodeId, type SelectionApi, type AnyScene } from '@weasel-js/core';
import { removeBox, removeParticipant } from './author';
import { removeMarks, removeStep } from './authorSteps';
import { sequenceCommitOf, type SequenceEditOptions } from './commit';
import { sequenceLocked, sequenceScratchOf, type SequenceScratch } from './layer';
import { seqPartId } from './partId';
import { ownedSequencePart, partNodesOf } from './parts';
import { sequenceRootOf } from './trait';
import type { SeqMarkRef, SequenceData } from './types';
import type {} from '../actionParamSchema';
import { commitDeleteToScene, createDeleteAction } from '@weasel-js/editing';

/** The action a click on a sequence part runs. */
export const SELECT_SEQUENCE_PART_ACTION_ID = 'diagram.sequence.select';

/** The id of the node that draws what `s` names, among its root's parts: a head, a message, a note, a fragment's box, a box. */
export function sequencePartNodeOf(scene: AnyScene, s: Pick<SequenceScratch, 'root' | 'part' | 'id' | 'painted'>): string | null {
  const painted = s.painted === undefined ? undefined : scene.get(s.painted as never);
  if (painted !== undefined && ownedSequencePart(scene, painted)?.root === s.root) return s.painted!;
  const names = s.part === 'mark' ? [s.id]
    : s.part === 'head' ? [seqPartId('head', s.id)]
    : s.part === 'box' ? [seqPartId('box', s.id)]
    : s.part === 'end' ? [seqPartId('msg', s.id)]
    : [seqPartId('msg', s.id), seqPartId('note', s.id), seqPartId('frag', s.id)];
  const nodes = partNodesOf(scene, s.root);
  return names.map((n) => nodes.get(n)).find((id) => id !== undefined) ?? null;
}

/** The sequence part's click: selects the node drawing it, or with Shift adds it to the selection or takes it out. */
export const selectSequencePartAction: Action = defineAction({
  id: SELECT_SEQUENCE_PART_ACTION_ID, label: 'Select sequence part', group: 'diagram', requires: ['scene', 'selection'],
  invoker: {
    timing: 'immediate',
    run(deps, params) {
      const scene = deps.scene as AnyScene | undefined;
      const selection = deps.selection as SelectionApi | undefined;
      const scratch = sequenceScratchOf(params?.affordance);
      const id = scene === undefined || scratch === null ? null : sequencePartNodeOf(scene, scratch);
      if (id === null || selection === undefined) return;
      const held = selection.get() as readonly string[];
      const shift = params?.mods?.shift === true;
      selection.set((!shift ? [id] : held.includes(id) ? held.filter((h) => h !== id) : [...held, id]) as NodeId[]);
    },
  },
  enabled: () => true as const,
});

/** What a selected part removes from its root's data: a head or lifeline its participant, a box itself, a message's, note's, or fragment's part its step. */
function removing(data: SequenceData, part: { part: string; id: string }): SequenceData {
  if (part.part === 'head' || part.part === 'lifeline') return removeParticipant(data, part.id);
  if (part.part === 'box') return removeBox(data, part.id);
  if (part.part === 'message' || part.part === 'note' || part.part === 'fragment' || part.part === 'divider') return removeStep(data, part.id);
  return data;
}

/**
 * `ids` split into the sequence edits deleting them make, one per root, and
 * the ids that are no sequence's part. An activation bar or a destruction's
 * cross removes the marks and message flags that draw it. A part that draws
 * nothing an edit can remove (a number, a section label) is dropped.
 */
export function sequenceDeletes(scene: AnyScene, ids: readonly string[]): { edits: { id: string; data: SequenceData }[]; rest: string[] } {
  // Marks go by place, so they come out of each root's data as it was, before anything else shifts them.
  const byRoot = new Map<string, { was: SequenceData; marks: SeqMarkRef[]; parts: { part: string; id: string }[] }>();
  const rest: string[] = [];
  for (const id of ids) {
    const node = scene.get(id as never);
    const part = node === undefined ? null : ownedSequencePart(scene, node);
    if (part === null) {
      rest.push(id);
      continue;
    }
    const root = scene.get(part.root as never);
    const held = root === undefined ? null : sequenceRootOf(root);
    if (held === null) continue;
    const at = byRoot.get(part.root) ?? { was: held.sequence, marks: [], parts: [] };
    byRoot.set(part.root, at);
    if (part.marks !== undefined) at.marks.push(...part.marks);
    else if (part.id !== undefined) at.parts.push({ part: part.part, id: part.id });
  }
  const edits = [...byRoot].flatMap(([id, { was, marks, parts }]) => {
    const data = parts.reduce(removing, removeMarks(was, marks));
    return data === was ? [] : [{ id, data }];
  });
  return { edits, rest };
}

/** Options for {@link createSequenceDeleteAction}. */
export interface SequenceDeleteOptions extends SequenceEditOptions {
  /** Deletes the selected ids that are no sequence's part. Default core's `commitDeleteToScene`. The action empties
   *  the selection itself afterward, so this need only remove its ids. */
  others?: (ids: readonly NodeId[], deps: ActionDeps) => void;
}

/**
 * Core's `delete`, for a canvas holding sequences: the selected sequence parts
 * are removed from their roots' data (a head takes its participant and what
 * names it), the rest go to `others`, and the selection is emptied, all as one
 * undo entry.
 */
export function createSequenceDeleteAction(opts: SequenceDeleteOptions = {}): Action {
  const commit = sequenceCommitOf(opts);
  const others = opts.others ?? commitDeleteToScene;
  return createDeleteAction({
    canCommit: (ids, deps) => {
      const scene = deps.scene as AnyScene;
      const checked = new Set<string>();
      for (const id of ids) {
        const node = scene.get(id);
        if (node === undefined) continue;
        const part = ownedSequencePart(scene, node);
        if (part === null || checked.has(part.root)) continue;
        checked.add(part.root);
        const root = scene.get(part.root as never);
        if (root !== undefined && sequenceRootOf(root) !== null && sequenceLocked(scene, part.root)) {
          return ActionDisabledReason.Locked;
        }
      }
      return true;
    },
    commit: (ids, deps) => {
      const scene = deps.scene as AnyScene | undefined;
      if (scene === undefined) return;
      scene.batch('Delete', () => {
        const { edits, rest } = sequenceDeletes(scene, ids);
        for (const edit of edits) commit({ ...edit, label: 'Delete' }, { deps });
        if (rest.length > 0) others(rest as NodeId[], deps);
        // The operands Delete read are emptied whatever `others` did, and whether or not a host commit rebuilt the parts.
        commitOps(deps, [], 'Delete', { select: [] });
      });
    },
  });
}
