/** A text node left empty when its edit ends: what counts as empty, and its removal. */
import * as ops from '@weasel-js/core/ops';
import { asNodeId, defaultCommitAdapter, type Scene, type SceneNode } from '@weasel-js/core';
import type { StyledRun } from '@weasel-js/text';
import { textEditJoin } from './sceneTextDrafts';

/** Which nodes an edit that ends empty removes: `true` any text node, or a test of the node. */
export type DropEmpty<TData> = boolean | ((node: SceneNode<TData, string, unknown>) => boolean);

/** Whether text paints nothing: no character but whitespace, in `text` or in any run. Whitespace still picks, so a
 *  node holding only that is a box nobody can see. */
export function isBlankText(text: string, runs?: readonly StyledRun[]): boolean {
  return text.trim() === '' && (runs ?? []).every((run) => run.text.trim() === '');
}

/** Remove node `id` if its text is blank and `drop` names it, joined to the edit's undo run: a node made for the edit
 *  (`textEditJoin`) goes in the same entry it came in, so undo brings back no empty node. */
export function dropIfEmpty<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: string,
  drop: DropEmpty<TData> | undefined,
  read: { text: (data: TData) => string; runs: (data: TData) => readonly StyledRun[] | undefined },
): boolean {
  if (drop === undefined || drop === false) return false;
  const nid = asNodeId(id);
  const node = scene.get(nid);
  if (node === undefined || scene.isLocked(nid)) return false;
  if (!isBlankText(read.text(node.data), read.runs(node.data))) return false;
  if (drop !== true && !drop(node)) return false;
  const label = 'Remove empty text';
  scene.batch(label, () => {
    scene.applyBatch([ops.deleteNode(scene, node, label)], label, defaultCommitAdapter(scene));
  }, textEditJoin(id));
  return true;
}
