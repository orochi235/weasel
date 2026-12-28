export interface Node {
  readonly type: string;
  readonly [key: string]: unknown;
}

export const isNode = (value: unknown): value is Node =>
  value !== null && typeof value === 'object' && typeof (value as { type?: unknown }).type === 'string';

export const declarationOf = (node: Node): Node => isNode(node.declaration) ? node.declaration : node;

const ERASED = new Set([
  'ParenthesizedExpression',
  'TSNonNullExpression',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion',
  'TSInstantiationExpression',
]);

/** The expression under every wrapper around `node` that compiling leaves no trace of: parentheses, assertions and type arguments. */
export function unwrapped<N extends { readonly type: string }>(node: N): N {
  let n = node;
  while (ERASED.has(n.type)) n = (n as N & { readonly expression: N }).expression;
  return n;
}
