import { declarationOf, isNode, type Node } from './scopeNodes.ts';

export function namespacePath(id: unknown): string[] {
  if (!isNode(id)) return [];
  if (id.type === 'Identifier') return [id.name as string];
  if (id.type === 'TSQualifiedName') return [...namespacePath(id.left), ...namespacePath(id.right)];
  return [];
}

export function namespaceName(node: Node): string | undefined {
  const body = node.body as Node | undefined;
  if (!body || node.global) return undefined;
  const statements = body.body as Node[];
  return statements.some(namespaceValue) ? namespacePath(node.id)[0] : undefined;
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
