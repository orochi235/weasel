import { namespacePath } from './namespaceValue.ts';
import { scope, type Binding, type Scope } from './scopeBindings.ts';
import { declarationOf, isNode, type Node } from './scopeNodes.ts';

interface Block {
  readonly node: Node;
  readonly parent: Scope;
  readonly implicit: readonly Group[];
}

interface Group {
  readonly blocks: Block[];
  readonly children: Map<string, Group>;
  exported: Binding[];
}

function add(groups: Map<string, Group>, node: Node, parent: Scope): void {
  const path = namespacePath(node.id);
  if (!path.length || !isNode(node.body)) return;
  const chain: Group[] = [];
  for (const segment of path) {
    let group = groups.get(segment);
    if (!group) {
      group = { blocks: [], children: new Map(), exported: [] };
      groups.set(segment, group);
    }
    chain.push(group);
    groups = group.children;
  }
  chain.pop()!.blocks.push({ node: node.body, parent, implicit: chain });
}

const statementsOf = (block: Node) => block.body as Node[];
const exportsOf = (block: Node) => statementsOf(block).filter((s) => s.type === 'ExportNamedDeclaration' && s.exportKind !== 'type');

export function namespaceScopes(bindings: (statements: Node[]) => Binding[]) {
  const scopes = new WeakMap<Node, Scope>();
  const index = (groups: Map<string, Group>) => {
    for (const group of groups.values()) {
      group.exported = group.blocks.flatMap(({ node }) =>
        bindings(exportsOf(node)).map(({ name }) => ({ name, origin: () => scopes.get(node)! })),
      );
      for (const { node, parent, implicit } of group.blocks) {
        const visible = scope(parent, [...implicit.flatMap((group) => group.exported), ...group.exported]);
        const local = scope(visible, bindings(statementsOf(node)));
        scopes.set(node, local);
        for (const statement of exportsOf(node)) {
          const nested = declarationOf(statement);
          if (nested.type === 'TSModuleDeclaration') add(group.children, nested, local);
        }
      }
      index(group.children);
    }
  };
  return {
    enter(statements: readonly Node[], parent: Scope) {
      const groups = new Map<string, Group>();
      for (const statement of statements) {
        const node = declarationOf(statement);
        if (node.type === 'TSModuleDeclaration' && isNode(node.body) && !scopes.has(node.body)) add(groups, node, parent);
      }
      index(groups);
    },
    get: (block: Node) => scopes.get(block),
  };
}
