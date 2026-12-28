import { declarationOf, isNode, type Node } from './scopeNodes.ts';

function pathOf(id: unknown): string[] {
  if (!isNode(id)) return [];
  if (id.type === 'Identifier') return [id.name as string];
  if (id.type === 'TSQualifiedName') return [...pathOf(id.left), ...pathOf(id.right)];
  return [];
}

export function namespaceName(node: Node): string | undefined {
  const body = node.body as Node | undefined;
  if (!body || node.global) return undefined;
  const statements = body.body as Node[];
  return statements.some(namespaceValue) ? pathOf(node.id)[0] : undefined;
}

function namespaceValue(statement: Node): boolean {
  const node = declarationOf(statement);
  switch (node.type) {
    case 'TSInterfaceDeclaration':
    case 'TSTypeAliasDeclaration':
      return false;
    case 'TSImportEqualsDeclaration':
      return statement !== node && node.importKind !== 'type';
    case 'TSModuleDeclaration':
      return namespaceName(node) !== undefined;
    default:
      return statement.exportKind !== 'type';
  }
}

interface Group {
  readonly blocks: Node[];
  readonly children: Map<string, Group>;
}

function add(groups: Map<string, Group>, node: Node): void {
  let group: Group | undefined;
  for (const segment of pathOf(node.id)) {
    group = groups.get(segment);
    if (!group) {
      group = { blocks: [], children: new Map() };
      groups.set(segment, group);
    }
    groups = group.children;
  }
  if (group && isNode(node.body)) group.blocks.push(node.body);
}

export function namespaceScopes(names: (statements: Node[]) => string[]) {
  const scopes = new WeakMap<Node, readonly string[]>();
  const exportsOf = (block: Node) => (block.body as Node[]).filter((s) => s.type === 'ExportNamedDeclaration' && s.exportKind !== 'type');
  const index = (groups: Map<string, Group>, outer: readonly string[]) => {
    for (const { blocks, children } of groups.values()) {
      const exported = blocks.flatMap(exportsOf);
      const visible = [...outer, ...names(exported)];
      for (const block of blocks) scopes.set(block, visible);
      for (const statement of exported) {
        const node = declarationOf(statement);
        if (node.type === 'TSModuleDeclaration') add(children, node);
      }
      index(children, visible);
    }
  };
  return {
    enter(statements: readonly Node[]) {
      const groups = new Map<string, Group>();
      for (const statement of statements) {
        const node = declarationOf(statement);
        if (node.type === 'TSModuleDeclaration' && isNode(node.body) && !scopes.has(node.body)) add(groups, node);
      }
      index(groups, []);
    },
    visible: (block: Node) => scopes.get(block) ?? [],
  };
}
