import type { Program } from 'oxc-parser';
import { child, childKeys } from './walk.ts';

import { namespaceName, namespaceScopes } from './namespaceScope.ts';
import { declarationOf, isNode, type Node } from './scopeNodes.ts';

type Scope = ReadonlySet<string>;

const FUNCTIONS = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  // Bodiless: an overload, a `declare function` and an abstract or overloaded method.
  'TSDeclareFunction',
  'TSEmptyBodyFunctionExpression',
]);
/** Nodes a `var` does not hoist out of. */
const VAR_BARRIERS = new Set([...FUNCTIONS, 'ClassBody', 'StaticBlock', 'TSModuleDeclaration']);
/** Bodies that are a `var` scope of their own, as a function body is. */
const VAR_SCOPES = new Set(['StaticBlock', 'TSModuleBlock']);
const LEXICAL_DECLARATIONS = new Set(['ClassDeclaration', 'FunctionDeclaration', 'TSDeclareFunction', 'TSEnumDeclaration', 'TSImportEqualsDeclaration']);

/** Every name a binding pattern declares. */
function bindingNames(pattern: unknown, out: string[] = []): string[] {
  if (!isNode(pattern)) return out;
  switch (pattern.type) {
    case 'Identifier':
      out.push(pattern.name as string);
      break;
    case 'ObjectPattern':
      for (const p of pattern.properties as Node[]) bindingNames(p.type === 'RestElement' ? p : p.value, out);
      break;
    case 'ArrayPattern':
      for (const e of pattern.elements as unknown[]) bindingNames(e, out);
      break;
    case 'RestElement':
      bindingNames(pattern.argument, out);
      break;
    case 'AssignmentPattern':
      bindingNames(pattern.left, out);
      break;
    case 'TSParameterProperty':
      bindingNames(pattern.parameter, out);
      break;
  }
  return out;
}

/** Whether a declarator binds a name to the CommonJS loader, as `require = createRequire(import.meta.url)` does. */
type IsLoader = (declarator: Node) => boolean;

/** The names a variable declaration binds, less those it binds to the CommonJS loader. */
const declaratorNames = (decl: Node, isLoader: IsLoader) =>
  (decl.declarations as Node[]).flatMap((d) => (isLoader(d) ? [] : bindingNames(d.id)));

/** The names `let`, `const`, `class` and `function` declarations directly in `statements` bind, exported ones included. */
function lexicalNames(statements: readonly Node[], isLoader: IsLoader): string[] {
  const out: string[] = [];
  for (const statement of statements) {
    const s = declarationOf(statement);
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') out.push(...declaratorNames(s, isLoader));
    else if (s.type === 'TSModuleDeclaration') {
      const name = namespaceName(s);
      if (name !== undefined) out.push(name);
    } else if (LEXICAL_DECLARATIONS.has(s.type) && s.importKind !== 'type' && isNode(s.id) && s.id.type === 'Identifier') out.push(s.id.name as string);
  }
  return out;
}

/** The names `var` declarations anywhere in a function body bind, nested functions aside. */
function varNames(node: unknown, isLoader: IsLoader, out: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const n of node) varNames(n, isLoader, out);
    return out;
  }
  if (!isNode(node) || VAR_BARRIERS.has(node.type)) return out;
  if (node.type === 'VariableDeclaration' && node.kind === 'var') out.push(...declaratorNames(node, isLoader));
  for (const key of childKeys(node.type)) varNames(child(node, key), isLoader, out);
  return out;
}

const isAmbient = (statement: Node) => (isNode(statement.declaration) ? statement.declaration : statement).declare === true;
const isTypeOnly = (n: Node) => n.importKind === 'type';

/** The names a module binds at its top level. An ambient declaration binds none: it describes a global. */
function moduleNames(program: Program, isLoader: IsLoader): string[] {
  const body = (program.body as unknown as Node[]).filter((s) => !isAmbient(s));
  const imported = body
    .filter((s) => s.type === 'ImportDeclaration' && !isTypeOnly(s))
    .flatMap((s) => (s.specifiers as Node[]).filter((e) => !isTypeOnly(e)).map((e) => (e.local as Node).name as string));
  return [...imported, ...lexicalNames(body, isLoader), ...varNames(body, isLoader)];
}

/** Knows `createRequire(…)`, however the module names it, as what gives `program` the CommonJS loader. */
function loaderIn(program: Program): IsLoader {
  const makers = new Set(['createRequire']);
  for (const node of program.body) {
    if (node.type !== 'ImportDeclaration' || !/^(?:node:)?module$/.test(node.source.value)) continue;
    for (const e of node.specifiers) {
      if (e.type === 'ImportSpecifier' && (e.imported.type === 'Identifier' ? e.imported.name : e.imported.value) === 'createRequire') makers.add(e.local.name);
    }
  }
  return ({ init }) => {
    const call = isNode(init) ? unwrapped(init) : undefined;
    if (call?.type !== 'CallExpression') return false;
    const callee = unwrapped(call.callee as Node);
    const name = callee.type === 'MemberExpression' && !callee.computed ? (callee.property as Node) : callee;
    return name.type === 'Identifier' && makers.has(name.name as string);
  };
}

/** Nodes whose non-computed `key` names a property, not a binding. */
const KEYED = new Set([
  'Property',
  'MethodDefinition',
  'PropertyDefinition',
  'AccessorProperty',
  'TSAbstractMethodDefinition',
  'TSAbstractPropertyDefinition',
  'TSAbstractAccessorProperty',
  'TSPropertySignature',
  'TSMethodSignature',
]);
/** Type-level nodes and module syntax the caller reads itself: no value reference sits under them. */
const OPAQUE = new Set([
  'ImportDeclaration',
  'ExportAllDeclaration',
  'MetaProperty',
  'TSTypeAnnotation',
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'TSTypeParameterDeclaration',
  'TSTypeParameterInstantiation',
  'TSClassImplements',
  'TSIndexSignature',
  'JSXClosingElement',
]);
/** Keys holding a bare type, or a name that is no reference, under a node that is otherwise read. */
const NON_VALUE_KEYS: Record<string, ReadonlySet<string>> = {
  TSAsExpression: new Set(['typeAnnotation']),
  TSSatisfiesExpression: new Set(['typeAnnotation']),
  TSTypeAssertion: new Set(['typeAnnotation']),
  TSEnumMember: new Set(['id']),
  JSXAttribute: new Set(['name']),
  // `A.icon` in a type or an `import x = A.icon` names a member of `A`, as a member expression's property does.
  TSQualifiedName: new Set(['right']),
};

/** The value a JSX element name reads, if any: the root of a member name, or an identifier that is not an intrinsic tag. */
function jsxReference(name: Node): Node | undefined {
  let n = name;
  while (n.type === 'JSXMemberExpression') n = n.object as Node;
  if (n.type !== 'JSXIdentifier') return undefined;
  return n === name && /^[a-z]|-/.test(n.name as string) ? undefined : n;
}
const LABELED = new Set(['LabeledStatement', 'BreakStatement', 'ContinueStatement']);
const one = (key: string): ReadonlySet<string> => new Set([key]);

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

/** The identifier a callee names, through what {@link unwrapped} takes off. */
function calleeName(callee: Node): string | undefined {
  const n = unwrapped(callee);
  return n.type === 'Identifier' ? (n.name as string) : undefined;
}

/**
 * Calls `onCall` on each call whose callee is one of `names` and resolves to the module-level
 * binding, and `onOther` on each other value reference to that binding: a parameter or local
 * declaration of the same name in an enclosing scope hides it. Export specifiers are left to the caller.
 * With `global`, a name is the global of that name, which a module-level binding hides too.
 */
export function unshadowedUses(
  program: Program,
  names: ReadonlySet<string>,
  onCall: (node: Node, name: string) => void,
  onOther: (node: Node) => void,
  global = false,
): void {
  const isLoader = loaderIn(program);
  const namespaces = namespaceScopes((body) => [...lexicalNames(body, isLoader), ...varNames(body, isLoader)]);
  const scope = (outer: Scope, declared: readonly string[]): Scope => {
    const hidden = declared.filter((n) => names.has(n) && !outer.has(n));
    return hidden.length === 0 ? outer : new Set([...outer, ...hidden]);
  };
  const children = (node: Node, hidden: Scope, skip?: ReadonlySet<string>) => {
    for (const key of childKeys(node.type)) if (!skip?.has(key)) visit(child(node, key), hidden);
  };
  const visitBody = (body: Node[], hidden: Scope) => {
    namespaces.enter(body);
    visit(body, hidden);
  };
  const visit = (value: unknown, hidden: Scope): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, hidden);
      return;
    }
    if (!isNode(value)) return;
    const node = value;
    if (OPAQUE.has(node.type)) return;
    const resolves = (name: string | undefined): name is string => name !== undefined && names.has(name) && !hidden.has(name);
    if (node.type === 'Identifier') {
      if (resolves(node.name as string)) onOther(node);
      return children(node, hidden);
    }
    if (FUNCTIONS.has(node.type)) {
      const self = node.type === 'FunctionExpression' && isNode(node.id) ? [node.id.name as string] : [];
      const params = scope(hidden, [...self, ...(node.params as Node[]).flatMap((p) => bindingNames(p))]);
      for (const param of node.params as Node[]) {
        visit(param.decorators, hidden);
        if (param.type === 'Identifier') continue;
        children(param, params, one('decorators'));
      }
      const body = node.body as Node | null;
      if (body?.type === 'BlockStatement') {
        visitBody(body.body as Node[], scope(params, [...varNames(body.body, isLoader), ...lexicalNames(body.body as Node[], isLoader)]));
      } else visit(body, params);
      return;
    }
    switch (node.type) {
      case 'CallExpression': {
        const name = calleeName(node.callee as Node);
        if (!resolves(name)) break;
        onCall(node, name);
        return children(node, hidden, one('callee'));
      }
      case 'MemberExpression':
        return children(node, hidden, node.computed ? undefined : one('property'));
      case 'ExportNamedDeclaration':
        return children(node, hidden, one('specifiers'));
      case 'ExportDefaultDeclaration':
        if ((node.declaration as Node).type === 'Identifier') return;
        break;
      case 'TSModuleDeclaration':
        return children(node, hidden, one('id'));
      case 'JSXOpeningElement': {
        const ref = jsxReference(node.name as Node);
        if (ref && resolves(ref.name as string)) onOther(ref);
        return children(node, hidden, one('name'));
      }
      case 'BlockStatement':
      case 'StaticBlock':
      case 'TSModuleBlock': {
        const body = node.body as Node[];
        const vars = VAR_SCOPES.has(node.type) ? varNames(body, isLoader) : [];
        const merged = node.type === 'TSModuleBlock' ? namespaces.visible(node) : [];
        return visitBody(body, scope(hidden, [...merged, ...vars, ...lexicalNames(body, isLoader)]));
      }
      case 'SwitchStatement': {
        visit(node.discriminant, hidden);
        const cases = node.cases as Node[];
        const body = cases.flatMap((c) => c.consequent as Node[]);
        namespaces.enter(body);
        return visit(cases, scope(hidden, lexicalNames(body, isLoader)));
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const head = (node.type === 'ForStatement' ? node.init : node.left) as Node | null;
        if (head?.type === 'VariableDeclaration' && head.kind !== 'var') return children(node, scope(hidden, declaratorNames(head, isLoader)));
        break;
      }
      case 'CatchClause':
        return children(node, scope(hidden, bindingNames(node.param)));
      case 'ClassExpression':
        if (isNode(node.id)) return children(node, scope(hidden, [node.id.name as string]));
        break;
    }
    if (Object.hasOwn(NON_VALUE_KEYS, node.type)) return children(node, hidden, NON_VALUE_KEYS[node.type]);
    if (KEYED.has(node.type) && !node.computed) return children(node, hidden, one('key'));
    if (LABELED.has(node.type)) return children(node, hidden, one('label'));
    children(node, hidden);
  };
  visitBody(program.body as unknown as Node[], scope(new Set(), global ? moduleNames(program, isLoader) : []));
}
