import type * as t from '@babel/types';
import { patternNames } from './topLevel.ts';

/** Keys holding types, which name no value a component could render. */
const TYPE_KEYS = new Set(['typeAnnotation', 'typeParameters', 'typeArguments', 'returnType', 'superTypeParameters', 'implements']);
const SKIPPED_KEYS = new Set(['leadingComments', 'trailingComments', 'innerComments', 'loc', 'start', 'end', 'extra', 'range']);

type Names = ReadonlySet<string>;

const isNode = (value: unknown): value is t.Node =>
  !!value && typeof value === 'object' && typeof (value as { type?: unknown }).type === 'string';

const isFunction = (n: t.Node): n is t.Function =>
  n.type === 'FunctionDeclaration' ||
  n.type === 'FunctionExpression' ||
  n.type === 'ArrowFunctionExpression' ||
  n.type === 'ObjectMethod' ||
  n.type === 'ClassMethod' ||
  n.type === 'ClassPrivateMethod';

/** A tag JSX compiles to a string, as React's transform decides: lowercase, dashed or namespaced. */
const isIntrinsic = (name: t.Node): boolean =>
  name.type === 'JSXNamespacedName' || (name.type === 'JSXIdentifier' && (/^[a-z]/.test(name.name) || name.name.includes('-')));

const plus = (names: Names, more: Iterable<string>): Names => {
  const out = new Set(names);
  for (const name of more) out.add(name);
  return out;
};

/**
 * The names `let`, `const`, `class`, `function`, and TypeScript's runtime declarations (an enum, a namespace, an
 * import alias) declare directly in `statements`, which shadow for the block.
 */
function lexicalNames(statements: readonly t.Node[]): string[] {
  return statements.flatMap((s) => {
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') return s.declarations.flatMap((d) => patternNames(d.id));
    if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) return [s.id.name];
    if ('declare' in s && s.declare) return [];
    if (s.type === 'TSEnumDeclaration') return [s.id.name];
    if (s.type === 'TSModuleDeclaration') return s.id.type === 'Identifier' ? [s.id.name] : [];
    if (s.type === 'TSImportEqualsDeclaration' && s.importKind !== 'type') return [s.id.name];
    return [];
  });
}

/** The names `var` declares anywhere in `node` short of a nested function, which shadow for the whole function. */
function varNames(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(varNames);
  if (!isNode(node) || isFunction(node) || node.type.startsWith('TS')) return [];
  if (node.type === 'VariableDeclaration' && node.kind === 'var') return node.declarations.flatMap((d) => patternNames(d.id));
  if (!/Statement$|Clause$|Declaration$|^SwitchCase$/.test(node.type)) return [];
  return Object.entries(node).flatMap(([k, child]) => (SKIPPED_KEYS.has(k) ? [] : varNames(child)));
}

/** The values a TS-only node holds outside type positions: a namespace's body, enum initializers, an import alias. */
function tsValues(n: t.Node, scope: Names, walk: (value: unknown, scope: Names) => void): void {
  if ('declare' in n && n.declare) return;
  switch (n.type) {
    case 'TSModuleDeclaration': {
      const own = n.id.type === 'Identifier' ? [n.id.name] : [];
      return walk(n.body, plus(scope, own));
    }
    case 'TSModuleBlock': {
      const declared = n.body.map((s) => (s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s));
      return walk(declared, plus(scope, [...lexicalNames(declared), ...varNames(declared)]));
    }
    case 'TSEnumDeclaration': {
      const members = 'members' in n ? (n.members as t.TSEnumMember[]) : n.body.members;
      const inner = plus(scope, [n.id.name, ...members.flatMap((m) => [m.id.type === 'Identifier' ? m.id.name : m.id.value])]);
      for (const m of members) walk(m.initializer, inner);
      return;
    }
    case 'TSImportEqualsDeclaration': {
      let ref: t.Node = n.moduleReference;
      while (ref.type === 'TSQualifiedName') ref = ref.left;
      if (ref.type === 'Identifier') walk(ref, scope);
      return;
    }
  }
}

/** `a.b`, `a['b']` or `<a.b>`: the identifier read from and the member, where both are written out; else null. */
function staticMember(n: t.Node): [string, string] | null {
  if (n.type === 'JSXMemberExpression') return n.object.type === 'JSXIdentifier' ? [n.object.name, n.property.name] : null;
  if ((n.type !== 'MemberExpression' && n.type !== 'OptionalMemberExpression') || n.object.type !== 'Identifier') return null;
  const key = n.property;
  const member = !n.computed && key.type === 'Identifier' ? key.name : key.type === 'StringLiteral' ? key.value : null;
  return member === null ? null : [n.object.name, member];
}

/**
 * Every name `node` refers to as a value and does not declare itself, JSX tags included: a parameter, an inner
 * `const` or a catch binding shadows a top-level name of the same spelling. Types and property names are left out.
 * Each member read off such a name (`Parts.Item`) goes into `members`, where given, as `Parts.Item`.
 */
export function freeNames(node: t.Node, members?: Set<string>): Set<string> {
  const out = new Set<string>();

  const pattern = (p: t.Node | null | undefined, scope: Names): void => {
    switch (p?.type) {
      case 'ObjectPattern':
        for (const prop of p.properties) {
          if (prop.type === 'RestElement') pattern(prop.argument, scope);
          else {
            if (prop.computed) walk(prop.key, scope);
            pattern(prop.value, scope);
          }
        }
        return;
      case 'ArrayPattern':
        for (const e of p.elements) pattern(e, scope);
        return;
      case 'RestElement':
        return pattern(p.argument, scope);
      case 'AssignmentPattern':
        pattern(p.left, scope);
        return walk(p.right, scope);
      case 'TSParameterProperty':
        return pattern(p.parameter, scope);
      case 'Identifier':
      case undefined:
        return;
      default:
        return walk(p, scope);
    }
  };

  const children = (n: t.Node, scope: Names): void => {
    for (const [k, child] of Object.entries(n)) {
      if (SKIPPED_KEYS.has(k) || TYPE_KEYS.has(k)) continue;
      if ((n.type === 'MemberExpression' || n.type === 'OptionalMemberExpression') && k === 'property' && !n.computed) continue;
      if (n.type === 'JSXMemberExpression' && k === 'property') continue;
      if ((n.type === 'ObjectProperty' || n.type === 'ClassProperty' || n.type === 'ClassAccessorProperty') && k === 'key' && !n.computed) continue;
      if (n.type === 'JSXAttribute' && k === 'name') continue;
      if ((n.type === 'JSXOpeningElement' || n.type === 'JSXClosingElement') && k === 'name' && isIntrinsic(n.name)) continue;
      walk(child, scope);
    }
  };

  const walk = (value: unknown, scope: Names): void => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item, scope);
      return;
    }
    if (!isNode(value)) return;
    const n = value;
    if (n.type.startsWith('TS') && !('expression' in n)) return tsValues(n, scope, walk);
    const read = members && staticMember(n);
    if (read && !scope.has(read[0])) members.add(read.join('.'));
    if (isFunction(n)) {
      if ((n.type === 'ObjectMethod' || n.type === 'ClassMethod') && n.computed) walk(n.key, scope);
      if (n.type === 'ClassMethod' || n.type === 'ClassPrivateMethod') walk(n.decorators, scope);
      for (const p of n.params) walk('decorators' in p ? p.decorators : undefined, scope);
      const own = n.type === 'FunctionExpression' && n.id ? [n.id.name] : [];
      // Parameter defaults have a scope of their own, which the body's `var`s do not reach.
      const params = plus(scope, [...own, ...n.params.flatMap((p) => patternNames(p.type === 'TSParameterProperty' ? p.parameter : p))]);
      for (const p of n.params) pattern(p, params);
      walk(n.body, plus(params, varNames(n.body)));
      return;
    }
    switch (n.type) {
      case 'Identifier':
      case 'JSXIdentifier':
        if (!scope.has(n.name)) out.add(n.name);
        return;
      case 'BlockStatement':
        return walk(n.body, plus(scope, lexicalNames(n.body)));
      case 'StaticBlock':
        return walk(n.body, plus(scope, [...lexicalNames(n.body), ...varNames(n.body)]));
      case 'SwitchStatement': {
        walk(n.discriminant, scope);
        return walk(n.cases, plus(scope, lexicalNames(n.cases.flatMap((c) => c.consequent))));
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const head = n.type === 'ForStatement' ? n.init : n.left;
        return children(n, head?.type === 'VariableDeclaration' && head.kind !== 'var' ? plus(scope, lexicalNames([head])) : scope);
      }
      case 'CatchClause': {
        const inner = plus(scope, patternNames(n.param));
        pattern(n.param, inner);
        return walk(n.body, inner);
      }
      case 'ClassExpression':
        return children(n, n.id ? plus(scope, [n.id.name]) : scope);
      case 'VariableDeclarator':
        pattern(n.id, scope);
        return walk(n.init, scope);
      case 'LabeledStatement':
        return walk(n.body, scope);
      case 'JSXNamespacedName':
      case 'BreakStatement':
      case 'ContinueStatement':
      case 'PrivateName':
      case 'MetaProperty':
        return;
      default:
        return children(n, scope);
    }
  };

  walk(node, new Set());
  return out;
}
