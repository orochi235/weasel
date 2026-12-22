import { cloneElement, Fragment, isValidElement, type ReactNode } from 'react';

/** The text a React node renders: its strings, numbers and bigints, through elements' children and any iterable, in
 *  order. A label measured for layout is read this way. */
export function nodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') return String(node);
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  if (isIterable(node)) return Array.from(node, nodeText).join('');
  return '';
}

/** The name of the first component element in `node` (any type but a host tag or a fragment), whose rendered text
 *  {@link nodeText} cannot see, or `undefined` where it sees all of it. Normalize single-use children with reusableNode first. */
export function opaqueElementIn(node: ReactNode): string | undefined {
  if (isIterable(node)) {
    for (const child of node) {
      const found = opaqueElementIn(child);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  const { type } = node;
  if (typeof type === 'string' || type === Fragment) return opaqueElementIn(node.props.children);
  const named = type as { displayName?: string; name?: string };
  return named.displayName || named.name || 'component';
}

/** `node` with any single-use iterable in it (a generator) read into an array, so it can
 *  be read more than once: for its text, and again to render it. */
export function reusableNode(node: ReactNode): ReactNode {
  if (isValidElement<{ children?: ReactNode }>(node) && (typeof node.type === 'string' || node.type === Fragment)) {
    const children = reusableNode(node.props.children);
    return children === node.props.children ? node : cloneElement(node, { children });
  }
  if (Array.isArray(node)) {
    const children = node.map(reusableNode);
    return children.some((child, index) => child !== node.at(index)) ? children : node;
  }
  return isIterable(node) ? Array.from(node, reusableNode) : node;
}

const isIterable = (node: unknown): node is Iterable<ReactNode> =>
  typeof node === 'object' && node !== null && typeof (node as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function';
