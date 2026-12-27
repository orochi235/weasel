import type * as t from '@babel/types';
import { stringLiteral, uncast } from './ast.ts';
import { patternNames } from './topLevel.ts';

/** Keys holding types, which name no value a component could render. */
const TYPE_KEYS = new Set(['typeAnnotation', 'typeParameters', 'typeArguments', 'returnType', 'superTypeParameters', 'implements']);
const SKIPPED_KEYS = new Set(['leadingComments', 'trailingComments', 'innerComments', 'loc', 'start', 'end', 'extra', 'range']);

type Names = ReadonlySet<string>;
type Walk = (value: unknown, scope: Names) => void;
type WalkTaken = (pattern: t.Node, value: t.Node | null | undefined, scope: Names) => void;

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
function tsValues(n: t.Node, scope: Names, walk: Walk): void {
  if ('declare' in n && n.declare) return;
  switch (n.type) {
    case 'TSModuleDeclaration': {
      const own = n.id.type === 'Identifier' ? [n.id.name] : [];
      walk(n.body, plus(scope, own));
      return;
    }
    case 'TSModuleBlock': {
      const declared = n.body.map((s) => (s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s));
      walk(declared, plus(scope, [...lexicalNames(declared), ...varNames(declared)]));
      return;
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

/** Walk the values a binding pattern reads as it declares: its defaults and computed keys. */
function walkPattern(p: t.Node | null | undefined, scope: Names, walk: Walk, walkTaken: WalkTaken): void {
  switch (p?.type) {
    case 'ObjectPattern':
      for (const prop of p.properties) {
        if (prop.type === 'RestElement') walkPattern(prop.argument, scope, walk, walkTaken);
        else {
          if (prop.computed) walk(prop.key, scope);
          walkPattern(prop.value, scope, walk, walkTaken);
        }
      }
      return;
    case 'ArrayPattern':
      for (const e of p.elements) walkPattern(e, scope, walk, walkTaken);
      return;
    case 'RestElement':
      walkPattern(p.argument, scope, walk, walkTaken);
      return;
    case 'AssignmentPattern':
      walkPattern(p.left, scope, walk, walkTaken);
      walkTaken(p.left, p.right, scope);
      return;
    case 'TSParameterProperty':
      walkPattern(p.parameter, scope, walk, walkTaken);
      return;
    case 'Identifier':
    case undefined:
      return;
    default:
      walk(p, scope);
      return;
  }
}

/** A name, then each member read off it in turn: `['Parts', 'Menu', 'Item']` for `Parts.Menu.Item`. */
export type Path = readonly [string, ...string[]];

/** `a`, `a.b`, `a['b'].c` or `<a.b>`, through parentheses and type-only syntax; null where any member is computed. */
export function pathOf(node: t.Node | null | undefined): Path | null {
  const n = uncast(node ?? undefined);
  if (n?.type === 'Identifier' || n?.type === 'JSXIdentifier') return [n.name];
  if (n?.type === 'JSXMemberExpression') return longer(pathOf(n.object), n.property.name);
  if (n?.type !== 'MemberExpression' && n?.type !== 'OptionalMemberExpression') return null;
  return longer(pathOf(n.object), memberOf(n));
}

/** The member `node` reads, as `.name` or `['name']`; null for any other computed one. */
export const memberOf = ({ property, computed }: t.MemberExpression | t.OptionalMemberExpression): string | null =>
  computed ? (stringLiteral(property) ?? null) : property.type === 'Identifier' ? property.name : null;

const longer = (path: Path | null, member: string | null): Path | null => (path && member !== null ? [...path, member] : null);

/** The member a destructured property names: a plain or quoted key, or a computed one that is a literal; else null. */
export function keyName({ key, computed }: { key: t.ObjectProperty['key']; computed: boolean }): string | null {
  if (key.type === 'NumericLiteral') return String(key.value);
  return key.type === 'Identifier' && !computed ? key.name : (stringLiteral(key) ?? null);
}

/**
 * What `pattern` takes out of the object it destructures, each as the members to it and the target it is bound to.
 * A rest or a computed key may take anything: its target is the element itself, and its members stop at its object.
 */
export function membersTaken(pattern: t.ObjectPattern): { members: string[]; target: t.Node }[] {
  return pattern.properties.flatMap((p) => {
    if (p.type === 'RestElement') return [{ members: [], target: p }];
    const key = keyName(p);
    if (key === null) return [{ members: [], target: p }];
    const target = p.value.type === 'AssignmentPattern' ? p.value.left : p.value;
    if (target.type !== 'ObjectPattern') return [{ members: [key], target: p.value }];
    return membersTaken(target).map((taken) => ({ ...taken, members: [key, ...taken.members] }));
  });
}

/**
 * Every name `node` refers to as a value and does not declare itself, JSX tags included: a parameter, an inner
 * `const` or a catch binding shadows a top-level name of the same spelling. Types and property names are left out.
 * Each use of such a name goes into `uses`, where given, as the longest path it reads, keyed by its JSON: `['Parts',
 * 'Item']` for `Parts.Item` or `const { Item } = Parts`, and `['Parts']` where the name is used whole.
 */
export function freeNames(node: t.Node, uses?: Map<string, Path>): Set<string> {
  const out = new Set<string>();
  const record = (path: Path): void => {
    out.add(path[0]);
    uses?.set(JSON.stringify(path), path);
  };

  /** Walks `value`, which `pattern` destructures or binds. */
  const walkTaken = (pattern: t.Node, value: t.Node | null | undefined, scope: Names): void => {
    const path = pattern.type === 'ObjectPattern' ? pathOf(value) : null;
    if (pattern.type !== 'ObjectPattern' || !path) return walk(value, scope);
    if (scope.has(path[0])) return;
    const taken = membersTaken(pattern);
    for (const { members } of taken.length > 0 ? taken : [{ members: [] }]) record([...path, ...members]);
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
    if (n.type.startsWith('TS') && !('expression' in n)) {
      tsValues(n, scope, walk);
      return;
    }
    if (n.type === 'MemberExpression' || n.type === 'OptionalMemberExpression' || n.type === 'JSXMemberExpression') {
      const path = pathOf(n);
      if (path) {
        if (!scope.has(path[0])) record(path);
        return;
      }
    }
    if (isFunction(n)) {
      if ((n.type === 'ObjectMethod' || n.type === 'ClassMethod') && n.computed) walk(n.key, scope);
      if (n.type === 'ClassMethod' || n.type === 'ClassPrivateMethod') walk(n.decorators, scope);
      for (const p of n.params) walk('decorators' in p ? p.decorators : undefined, scope);
      const own = n.type === 'FunctionExpression' && n.id ? [n.id.name] : [];
      // Parameter defaults have a scope of their own, which the body's `var`s do not reach.
      const params = plus(scope, [...own, ...n.params.flatMap((p) => patternNames(p.type === 'TSParameterProperty' ? p.parameter : p))]);
      for (const p of n.params) walkPattern(p, params, walk, walkTaken);
      walk(n.body, plus(params, varNames(n.body)));
      return;
    }
    switch (n.type) {
      case 'Identifier':
      case 'JSXIdentifier':
        if (!scope.has(n.name)) record([n.name]);
        return;
      case 'BlockStatement':
        walk(n.body, plus(scope, lexicalNames(n.body)));
        return;
      case 'StaticBlock':
        walk(n.body, plus(scope, [...lexicalNames(n.body), ...varNames(n.body)]));
        return;
      case 'SwitchStatement': {
        walk(n.discriminant, scope);
        walk(n.cases, plus(scope, lexicalNames(n.cases.flatMap((c) => c.consequent))));
        return;
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const head = n.type === 'ForStatement' ? n.init : n.left;
        children(n, head?.type === 'VariableDeclaration' && head.kind !== 'var' ? plus(scope, lexicalNames([head])) : scope);
        return;
      }
      case 'CatchClause': {
        const inner = plus(scope, patternNames(n.param));
        walkPattern(n.param, inner, walk, walkTaken);
        walk(n.body, inner);
        return;
      }
      case 'ClassExpression':
        children(n, n.id ? plus(scope, [n.id.name]) : scope);
        return;
      case 'VariableDeclarator':
        walkPattern(n.id, scope, walk, walkTaken);
        walkTaken(n.id, n.init, scope);
        return;
      case 'AssignmentExpression':
        walk(n.left, scope);
        walkTaken(n.left, n.right, scope);
        return;
      case 'LabeledStatement':
        walk(n.body, scope);
        return;
      case 'JSXNamespacedName':
      case 'BreakStatement':
      case 'ContinueStatement':
      case 'PrivateName':
      case 'MetaProperty':
        return;
      default:
        children(n, scope);
        return;
    }
  };

  walk(node, new Set());
  return out;
}
