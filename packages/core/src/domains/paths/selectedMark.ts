/**
 * A selected extension mark's identity: what it stood for when selected, kept with it so a reader can tell when the
 * list its index numbers changed under it.
 */
import { deepEqual } from '@weasel-js/registry';
import type { PathEditExtension, PathEditMark, PathEditTarget } from './pathEditExtension';

type Node = PathEditTarget['node'] | null | undefined;

/** `mark` as it is selected on `node`: with what its owner says it stands for, unless it already carries that. */
export function identifiedMark(mark: PathEditMark, extensions: readonly PathEditExtension[], node: Node): PathEditMark {
  if ('identity' in mark) return mark;
  const owner = extensions.find((e) => e.id === mark.owner);
  if (!owner?.markIdentity || !node) return mark;
  return { ...mark, identity: owner.markIdentity(node, mark.index) };
}

/** `mark` if it still names what it was selected for on `node`, else null. A mark with no identity, or whose owner
 *  gives none, holds by its index alone. */
export function heldMark(mark: PathEditMark | null, extensions: readonly PathEditExtension[], node: Node): PathEditMark | null {
  if (!mark || !('identity' in mark)) return mark;
  const owner = extensions.find((e) => e.id === mark.owner);
  if (!owner?.markIdentity) return mark;
  if (!node) return null;
  const now = owner.markIdentity(node, mark.index);
  return now !== undefined && deepEqual(now, mark.identity) ? mark : null;
}
