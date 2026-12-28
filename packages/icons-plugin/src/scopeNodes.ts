export interface Node {
  readonly type: string;
  readonly [key: string]: unknown;
}

export const isNode = (value: unknown): value is Node =>
  value !== null && typeof value === 'object' && typeof (value as { type?: unknown }).type === 'string';

export const declarationOf = (node: Node): Node => isNode(node.declaration) ? node.declaration : node;
