import type { Program } from 'oxc-parser';
import { namespaceName } from './namespaceValue.ts';
import { declarationOf, isNode, type Node } from './scopeNodes.ts';
import { child, childKeys } from './walk.ts';

export const FUNCTIONS = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  'TSDeclareFunction',
  'TSEmptyBodyFunctionExpression',
]);

const VAR_BARRIERS = new Set([...FUNCTIONS, 'ClassBody', 'StaticBlock', 'TSModuleDeclaration']);
const LEXICAL_DECLARATIONS = new Set(['ClassDeclaration', 'FunctionDeclaration', 'TSDeclareFunction', 'TSEnumDeclaration', 'TSImportEqualsDeclaration']);

export type LoaderValue = 'module' | 'maker' | 'loader';

export interface Binding {
  readonly name: string;
  readonly origin?: () => Scope;
  readonly builtin?: LoaderValue;
  readonly initializer?: { readonly node: Node; readonly member?: string; readonly constant: boolean };
}

export interface Scope {
  readonly parent?: Scope;
  readonly bindings: ReadonlyMap<string, Binding>;
}

export function scope(parent: Scope | undefined, declared: readonly Binding[]): Scope {
  if (parent && declared.length === 0) return parent;
  const bindings = new Map<string, Binding>();
  for (const binding of declared) bindings.set(binding.name, binding);
  return { parent, bindings };
}

export function bindingScope(at: Scope, name: string): Scope | undefined {
  for (let current: Scope | undefined = at; current; current = current.parent) {
    if (current.bindings.has(name)) return current;
  }
  return undefined;
}

export const namedBinding = (id: Node): Binding => ({ name: id.name as string });

export function patternBindings(pattern: unknown, out: Binding[] = []): Binding[] {
  if (!isNode(pattern)) return out;
  switch (pattern.type) {
    case 'Identifier':
      out.push(namedBinding(pattern));
      break;
    case 'ObjectPattern':
      for (const p of pattern.properties as Node[]) patternBindings(p.type === 'RestElement' ? p : p.value, out);
      break;
    case 'ArrayPattern':
      for (const e of pattern.elements as unknown[]) patternBindings(e, out);
      break;
    case 'RestElement':
      patternBindings(pattern.argument, out);
      break;
    case 'AssignmentPattern':
      patternBindings(pattern.left, out);
      break;
    case 'TSParameterProperty':
      patternBindings(pattern.parameter, out);
      break;
  }
  return out;
}

export function propertyName(key: Node, computed: unknown): string | undefined {
  if (!computed && key.type === 'Identifier') return key.name as string;
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
  return undefined;
}

export function variableDeclaration(decl: Node): Binding[] {
  const constant = decl.kind === 'const';
  return (decl.declarations as Node[]).flatMap(({ id, init }) => {
    if (!isNode(id) || !isNode(init)) return patternBindings(id);
    if (id.type === 'Identifier') return [{ ...namedBinding(id), initializer: { node: init, constant } }];
    if (id.type !== 'ObjectPattern' || !constant) return patternBindings(id);
    return (id.properties as Node[]).flatMap((p) => {
      if (p.type === 'RestElement') return patternBindings(p);
      const value = p.value as Node;
      const member = propertyName(p.key as Node, p.computed);
      if (member === undefined || value.type !== 'Identifier') return patternBindings(value);
      return [{ ...namedBinding(value), initializer: { node: init, member, constant } }];
    });
  });
}

export function lexicalBindings(statements: readonly Node[]): Binding[] {
  const out: Binding[] = [];
  for (const statement of statements) {
    const node = declarationOf(statement);
    if (node.type === 'VariableDeclaration' && node.kind !== 'var') out.push(...variableDeclaration(node));
    else if (node.type === 'TSModuleDeclaration') {
      const name = namespaceName(node);
      if (name !== undefined) out.push({ name });
    } else if (LEXICAL_DECLARATIONS.has(node.type) && node.importKind !== 'type' && isNode(node.id) && node.id.type === 'Identifier') {
      out.push(namedBinding(node.id));
    }
  }
  return out;
}

export function varBindings(node: unknown, out: Binding[] = []): Binding[] {
  if (Array.isArray(node)) {
    for (const n of node) varBindings(n, out);
    return out;
  }
  if (!isNode(node) || VAR_BARRIERS.has(node.type)) return out;
  if (node.type === 'VariableDeclaration' && node.kind === 'var') out.push(...variableDeclaration(node));
  for (const key of childKeys(node.type)) varBindings(child(node, key), out);
  return out;
}

export function moduleBindings(program: Program): Binding[] {
  const body = (program.body as unknown as Node[]).filter((s) => declarationOf(s).declare !== true);
  const imported: Binding[] = [];
  for (const node of program.body) {
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type') continue;
    const fromNode = /^(?:node:)?module$/.test(node.source.value);
    for (const specifier of node.specifiers) {
      const name = specifier.local.name;
      if (specifier.type === 'ImportSpecifier') {
        if (specifier.importKind === 'type') continue;
        const original = specifier.imported.type === 'Identifier' ? specifier.imported.name : specifier.imported.value;
        const builtin = original === 'createRequire' ? 'maker' : original === 'default' ? 'module' : undefined;
        imported.push({ name, builtin: fromNode ? builtin : undefined });
      } else imported.push({ name, builtin: fromNode ? 'module' : undefined });
    }
  }
  return [...imported, ...lexicalBindings(body), ...varBindings(body)];
}
