import type { Node } from 'core/scene/types';

/** The nonempty string in a node's application data that can be drawn as a label. */
export function overlaidLabelOf(node: Node<unknown, string, unknown>): string | undefined {
  const label = (node.data as { label?: unknown } | null)?.label;
  return typeof label === 'string' && label.length > 0 ? label : undefined;
}
