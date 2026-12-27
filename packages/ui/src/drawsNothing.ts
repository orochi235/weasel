import { Fragment, isValidElement, type ReactNode } from 'react';

/** Whether React draws nothing for `node`: null, undefined, a boolean, as `show && <svg />` gives while `show` is
 *  false, the empty string, or an array or fragment of only those. A component that renders nothing counts as drawn. */
export function drawsNothing(node: ReactNode): boolean {
  if (node === null || node === undefined || typeof node === 'boolean' || node === '') return true;
  if (Array.isArray(node)) return node.every((n: ReactNode) => drawsNothing(n));
  return isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment && drawsNothing(node.props.children);
}
