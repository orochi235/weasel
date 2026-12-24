import { type AnyScene, derivedDepOf, documentOf, type NodeId, readEffectSource } from '@weasel-js/core';
import { isTextData, type TextOutlineSource } from '@weasel-js/text';

/** Whether text `data` sets anything but blank space. */
function setsInk(data: Pick<TextOutlineSource, 'text' | 'runs'>): boolean {
  return [data.text, ...(data.runs ?? []).map((run) => run.text)].some((text) => text.trim() !== '');
}

/** Whether a path effect reading node `id` finds an outline there, or will once a text's face has loaded. */
export function readsAsSource(scene: AnyScene, id: NodeId): boolean {
  const dep = derivedDepOf(documentOf(scene), id);
  if (dep === undefined) return false;
  const data = dep.node.data;
  return isTextData(data) ? setsInk(data) : readEffectSource(dep) !== null;
}
