import { type AnyScene, derivedDepOf, documentOf, readEffectSource } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { isTextData, laidOutSource, type TextOutlineSource } from '@weasel-js/text';
import { measurePath } from '@weasel-js/geom';

/** Whether text `data` sets anything but blank space, read as layout reads it: the runs when there are any, else
 *  `text`. */
function setsInk(data: Pick<TextOutlineSource, 'text' | 'runs'>): boolean {
  const source = laidOutSource(data);
  return typeof source === 'string' ? source.trim() !== '' : source.some((run) => run.text.trim() !== '');
}

/** Whether a path effect reading node `id` finds an outline there, expects one once a text face loads, or can lay its items. */
export function readsAsSource(scene: AnyScene, id: NodeId, laysItems = false): boolean {
  const dep = derivedDepOf(documentOf(scene), id);
  if (dep === undefined) return false;
  const data = dep.node.data;
  if (isTextData(data)) return setsInk(data);
  const source = readEffectSource(dep);
  return source?.world != null || (laysItems && source?.items !== undefined);
}

/** Whether node `id` serves as a path an effect lays something along: its outline, read as the effect reads it, has a
 *  length to measure. A path drawn to one point, `M 10 10 L 10 10`, has none. Text counts while it sets ink, its outline
 *  waiting on a face that may not have loaded. */
export function measuresAsPath(scene: AnyScene, id: NodeId): boolean {
  const dep = derivedDepOf(documentOf(scene), id);
  if (dep === undefined) return false;
  const data = dep.node.data;
  if (isTextData(data)) return setsInk(data);
  const source = readEffectSource(dep);
  const measured = source?.world == null ? null : measurePath(source.world);
  return measured !== null && measured.length > 0;
}
