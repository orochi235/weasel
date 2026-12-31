import type { Node } from 'core/scene/types';

/** The `data.label` the kit lays over a node a painter does not label, or none for a text node. */
export function overlaidLabelOf(node: Node<unknown, string, unknown>): string | undefined {
  const data = node.data as { label?: string; text?: string } | null;
  return data?.label && data.text == null ? data.label : undefined;
}
