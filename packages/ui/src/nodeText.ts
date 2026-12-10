import { isValidElement, type ReactNode } from 'react';

/** The text a React node renders: its strings, numbers and bigints, through elements' children and any iterable, in
 *  order. A label measured for layout is read this way. */
export function nodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') return String(node);
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  if (isIterable(node)) return Array.from(node, nodeText).join('');
  return '';
}

/** `node` with any single-use iterable in it (a generator), at its top or in an array, read into an array, so it can
 *  be read more than once: for its text, and again to render it. */
export function reusableNode(node: ReactNode): ReactNode {
  if (Array.isArray(node)) return node.some(isIterable) ? node.map(reusableNode) : node;
  return isIterable(node) ? Array.from(node, reusableNode) : node;
}

const isIterable = (node: unknown): node is Iterable<ReactNode> =>
  typeof node === 'object' && node !== null && typeof (node as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function';
