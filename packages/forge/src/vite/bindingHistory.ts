import type * as t from '@babel/types';

interface Initializer {
  node: t.Node;
  start: number;
}

const histories = new WeakMap<ReadonlyMap<string, t.Node>, Map<string, Initializer[]>>();

export function recordInitializer(bindings: ReadonlyMap<string, t.Node>, name: string, node: t.Node, start: number): void {
  let history = histories.get(bindings);
  if (!history) {
    history = new Map();
    histories.set(bindings, history);
  }
  const writes = history.get(name) ?? [];
  writes.push({ node, start });
  history.set(name, writes);
}

const UNINITIALIZED: t.UnaryExpression = {
  type: 'UnaryExpression',
  operator: 'void',
  prefix: true,
  argument: { type: 'NumericLiteral', value: 0 },
};

/** What a binding held when a reference read it. A redeclared `var` starts out undefined. */
export function bindingAt(bindings: ReadonlyMap<string, t.Node>, name: string, until = Infinity): t.Node | undefined {
  const final = bindings.get(name);
  const writes = histories.get(bindings)?.get(name);
  if (!writes || final !== writes.at(-1)?.node) return final;
  for (let i = writes.length - 1; i >= 0; i--) {
    const write = writes[i];
    if (write && write.start < until) return write.node;
  }
  return UNINITIALIZED;
}

const importedNames = new WeakMap<ReadonlyMap<string, t.Node>, ReadonlySet<string>>();

export function recordImports(bindings: ReadonlyMap<string, t.Node>, names: ReadonlySet<string>): void {
  if (names.size > 0) importedNames.set(bindings, names);
}

export function isUnbound(bindings: ReadonlyMap<string, t.Node>, name: string): boolean {
  return !bindings.has(name) && !importedNames.get(bindings)?.has(name);
}
