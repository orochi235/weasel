import type { Program } from 'oxc-parser';
import { namespaceScopes } from './namespaceScope.ts';
import { bindingScope, FUNCTIONS, lexicalBindings, moduleBindings, namedBinding, patternBindings, scope, varBindings, variableDeclaration, type Scope } from './scopeBindings.ts';
import { isRequireCall } from './requireScope.ts';
import { isNode, unwrapped, type Node } from './scopeNodes.ts';
import { child, childKeys } from './walk.ts';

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
const NON_VALUE_KEYS = new Map([
  ['TSAsExpression', new Set(['typeAnnotation'])],
  ['TSSatisfiesExpression', new Set(['typeAnnotation'])],
  ['TSTypeAssertion', new Set(['typeAnnotation'])],
  ['TSEnumMember', new Set(['id'])],
  ['JSXAttribute', new Set(['name'])],
  // `A.icon` in a type or an `import x = A.icon` names a member of `A`, as a member expression's property does.
  ['TSQualifiedName', new Set(['right'])],
]);

/** The value a JSX element name reads, if any: the root of a member name, or an identifier that is not an intrinsic tag. */
function jsxReference(name: Node): Node | undefined {
  let n = name;
  while (n.type === 'JSXMemberExpression') n = n.object as Node;
  if (n.type !== 'JSXIdentifier') return undefined;
  return n === name && /^[a-z]|-/.test(n.name as string) ? undefined : n;
}
const LABELED = new Set(['LabeledStatement', 'BreakStatement', 'ContinueStatement']);
const one = (key: string): ReadonlySet<string> => new Set([key]);

/** The identifier a callee names, through what {@link unwrapped} takes off. */
function calleeName(callee: Node): string | undefined {
  const n = unwrapped(callee);
  return n.type === 'Identifier' ? (n.name as string) : undefined;
}

type Call = (node: Node, name: string) => void;
type Reference = (node: Node) => void;

/** Calls the visitors for uses of the given module-level bindings. */
export function unshadowedUses(program: Program, names: ReadonlySet<string>, onCall: Call, onOther: Reference): void {
  visitUses(program, onCall, { names, onOther });
}

/** Calls the visitor for the global CommonJS loader and loaders from Node's createRequire. */
export function requireCalls(program: Program, onCall: Call): void {
  visitUses(program, onCall);
}

function visitUses(program: Program, onCall: Call, references?: { names: ReadonlySet<string>; onOther: Reference }): void {
  const namespaces = namespaceScopes((body) => [...varBindings(body), ...lexicalBindings(body)]);
  const children = (node: Node, hidden: Scope, skip?: ReadonlySet<string>) => {
    for (const key of childKeys(node.type)) if (!skip?.has(key)) visit(child(node, key), hidden);
  };
  const visitBody = (body: Node[], hidden: Scope) => {
    namespaces.enter(body, hidden);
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
    const resolves = (name: string | undefined): name is string => name !== undefined && references?.names.has(name) === true && !bindingScope(hidden, name);
    if (node.type === 'Identifier') {
      if (resolves(node.name as string)) references?.onOther(node);
      return children(node, hidden);
    }
    if (FUNCTIONS.has(node.type)) {
      const self = node.type === 'FunctionExpression' && isNode(node.id) ? [namedBinding(node.id)] : [];
      const params = scope(hidden, [...self, ...(node.params as Node[]).flatMap((p) => patternBindings(p))]);
      for (const param of node.params as Node[]) {
        visit(param.decorators, hidden);
        if (param.type === 'Identifier') continue;
        children(param, params, one('decorators'));
      }
      const body = node.body as Node | null;
      if (body?.type === 'BlockStatement') {
        visitBody(body.body as Node[], scope(params, [...varBindings(body.body), ...lexicalBindings(body.body as Node[])]));
      } else visit(body, params);
      return;
    }
    switch (node.type) {
      case 'CallExpression': {
        const name = calleeName(node.callee as Node);
        if (name === undefined || !(references ? resolves(name) : isRequireCall(hidden, name))) break;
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
        if (ref && resolves(ref.name as string)) references?.onOther(ref);
        return children(node, hidden, one('name'));
      }
      case 'BlockStatement':
      case 'StaticBlock': {
        const body = node.body as Node[];
        const vars = node.type === 'StaticBlock' ? varBindings(body) : [];
        return visitBody(body, scope(hidden, [...vars, ...lexicalBindings(body)]));
      }
      case 'TSModuleBlock':
        return visitBody(node.body as Node[], namespaces.get(node) ?? hidden);
      case 'SwitchStatement': {
        visit(node.discriminant, hidden);
        const cases = node.cases as Node[];
        const body = cases.flatMap((c) => c.consequent as Node[]);
        const shared = scope(hidden, lexicalBindings(body));
        namespaces.enter(body, shared);
        return visit(cases, shared);
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const head = (node.type === 'ForStatement' ? node.init : node.left) as Node | null;
        if (head?.type === 'VariableDeclaration' && head.kind !== 'var') return children(node, scope(hidden, variableDeclaration(head)));
        break;
      }
      case 'CatchClause':
        return children(node, scope(hidden, patternBindings(node.param)));
      case 'ClassExpression':
        if (isNode(node.id)) return children(node, scope(hidden, [namedBinding(node.id)]));
        break;
    }
    const nonValue = NON_VALUE_KEYS.get(node.type);
    if (nonValue) return children(node, hidden, nonValue);
    if (KEYED.has(node.type) && !node.computed) return children(node, hidden, one('key'));
    if (LABELED.has(node.type)) return children(node, hidden, one('label'));
    children(node, hidden);
  };
  visitBody(program.body as unknown as Node[], scope(undefined, references ? [] : moduleBindings(program)));
}
