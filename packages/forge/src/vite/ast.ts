import { type ParserPlugin, parse } from '@babel/parser';
import type * as t from '@babel/types';

/**
 * A program's top-level locals by name: a variable's initializer, a function, class or enum declaration, and the
 * declarator of a variable with no initializer, a destructured one, or a `let` or `var` assigned anywhere.
 */
export type Bindings = Map<string, t.Node>;

/** A file's callees that are forge's `meta` or `story`, and which, keyed as `calleeName` writes them. */
export type Wrappers = ReadonlyMap<string, 'meta' | 'story'>;

/** The syntax babel reads `file` with: JSX in any JavaScript file and in `.tsx`, TypeScript in any but JavaScript. */
export function parserPluginsFor(file: string): ParserPlugin[] {
  const js = /\.[cm]?jsx?$/.test(file);
  return [...(js ? [] : (['typescript'] as const)), 'decorators-legacy', ...(js || /\.[cm]?tsx$/.test(file) ? (['jsx'] as const) : [])];
}

export function parseFile(code: string, file: string): t.Program {
  return parse(code, { sourceType: 'module', plugins: parserPluginsFor(file) }).program;
}

/** The name a call's callee is written as: `meta`, or `forge.meta` off a namespace import. */
export function calleeName(callee: t.Node): string | undefined {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type !== 'MemberExpression' || callee.computed) return undefined;
  return callee.object.type === 'Identifier' && callee.property.type === 'Identifier' ? `${callee.object.name}.${callee.property.name}` : undefined;
}

/** The name an identifier or a chain of plain member accesses off one is written as: `Tabs` or `Tabs.Panel`. */
export function dottedName(node: t.Node): string | undefined {
  if (node.type === 'Identifier') return node.name;
  if (node.type !== 'MemberExpression' || node.computed || node.property.type !== 'Identifier') return undefined;
  const object = dottedName(node.object);
  return object === undefined ? undefined : `${object}.${node.property.name}`;
}

/** `node` with its casts, non-null assertions and parentheses taken off. */
export function uncast(node: t.Node | undefined): t.Node | undefined {
  let at = node;
  while (
    at?.type === 'TSSatisfiesExpression' ||
    at?.type === 'TSAsExpression' ||
    at?.type === 'TSTypeAssertion' ||
    at?.type === 'TSNonNullExpression' ||
    at?.type === 'ParenthesizedExpression'
  ) at = at.expression;
  return at;
}

/** The name `node` calls, as `calleeName` writes it, through casts and top-level `const`s. */
export function calleeOf(node: t.Node | undefined, bindings: Bindings, depth = 0): string | undefined {
  if (!node || depth > 16) return undefined;
  switch (node.type) {
    case 'TSSatisfiesExpression':
    case 'TSAsExpression':
    case 'TSTypeAssertion':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      return calleeOf(node.expression, bindings, depth + 1);
    case 'CallExpression':
      return calleeName(node.callee);
    case 'Identifier':
      return calleeOf(bindings.get(node.name), bindings, depth + 1);
    default:
      return undefined;
  }
}

const LITERALS: ReadonlySet<string> = new Set([
  'StringLiteral',
  'NumericLiteral',
  'BooleanLiteral',
  'NullLiteral',
  'BigIntLiteral',
  'RegExpLiteral',
  'TemplateLiteral',
  'ArrayExpression',
  'ArrowFunctionExpression',
  'FunctionExpression',
  'FunctionDeclaration',
  'ClassExpression',
  'ClassDeclaration',
  'TSEnumDeclaration',
  'JSXElement',
  'JSXFragment',
  // An operator's result is a primitive, never an object a call returned.
  'UnaryExpression',
  'BinaryExpression',
  'UpdateExpression',
]);

/** Whether `node` is written out as a value or made by an operator, through casts and top-level `const`s, so no call returned it. */
export function isLiteralValue(node: t.Node | undefined, bindings: Bindings, depth = 0): boolean {
  if (!node || depth > 16) return false;
  switch (node.type) {
    case 'TSSatisfiesExpression':
    case 'TSAsExpression':
    case 'TSTypeAssertion':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      return isLiteralValue(node.expression, bindings, depth + 1);
    case 'Identifier':
      return isLiteralValue(bindings.get(node.name), bindings, depth + 1);
    case 'ObjectExpression':
      // A spread can carry a story's brand into the copy.
      return node.properties.every((p) => p.type !== 'SpreadElement');
    default:
      return LITERALS.has(node.type);
  }
}

const PRIMITIVES: ReadonlySet<string> = new Set([
  'StringLiteral',
  'NumericLiteral',
  'BooleanLiteral',
  'NullLiteral',
  'BigIntLiteral',
  'TemplateLiteral',
  'UnaryExpression',
  'BinaryExpression',
  'UpdateExpression',
]);

/** Whether `node` is a primitive, written out or made by an operator, through casts and top-level `const`s. */
export function isPrimitiveValue(node: t.Node | undefined, bindings: Bindings): boolean {
  if (isUndefined(node, bindings)) return true;
  const value = valueOf(node, bindings);
  return value !== undefined && PRIMITIVES.has(value.type);
}

/** The value of a plain string literal or an expression-free template literal. */
export function stringLiteral(node: t.Node): string | undefined {
  if (node.type === 'StringLiteral') return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis.map((q) => q.value.cooked ?? q.value.raw).join('');
  return undefined;
}

/** The expression `node` stands for, through casts and top-level `const`s. */
export function valueOf(node: t.Node | undefined, bindings: Bindings, depth = 0): t.Node | undefined {
  if (!node || depth > 16) return undefined;
  switch (node.type) {
    case 'TSSatisfiesExpression':
    case 'TSAsExpression':
    case 'TSTypeAssertion':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      return valueOf(node.expression, bindings, depth + 1);
    case 'Identifier':
      return valueOf(bindings.get(node.name), bindings, depth + 1);
    default:
      return node;
  }
}

/** Whether `node` is written as `undefined` or `void 0`, through casts and top-level `const`s. */
export function isUndefined(node: t.Node | undefined, bindings: Bindings, depth = 0): boolean {
  if (!node || depth > 16) return false;
  switch (node.type) {
    case 'TSSatisfiesExpression':
    case 'TSAsExpression':
    case 'TSTypeAssertion':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      return isUndefined(node.expression, bindings, depth + 1);
    case 'Identifier': {
      const bound = bindings.get(node.name);
      return bound ? isUndefined(bound, bindings, depth + 1) : node.name === 'undefined';
    }
    case 'UnaryExpression':
      return node.operator === 'void' && LITERALS.has(node.argument.type);
    default:
      return false;
  }
}

/**
 * The strings an array literal holds, its spreads of top-level `const` arrays expanded, `undefined` for an element
 * that is not one; `undefined` for a node that is not an array literal.
 */
export function stringsOf(node: t.Node | undefined, bindings: Bindings, depth = 0): (string | undefined)[] | undefined {
  if (node?.type !== 'ArrayExpression' || depth > 16) return undefined;
  return node.elements.flatMap((e) => {
    if (e?.type !== 'SpreadElement') return [e ? stringOf(e, bindings) : undefined];
    return stringsOf(valueOf(e.argument, bindings), bindings, depth + 1) ?? [undefined];
  });
}

/** The string `node` is written as: a literal, through casts and top-level `const`s. */
export function stringOf(node: t.Node | undefined, bindings: Bindings): string | undefined {
  const value = valueOf(node, bindings);
  return value && stringLiteral(value);
}

export function isDefaultExport(stmt: t.Statement): boolean {
  if (stmt.type === 'ExportDefaultDeclaration') return true;
  return (
    stmt.type === 'ExportNamedDeclaration' &&
    stmt.specifiers.some((s) => s.type === 'ExportSpecifier' && exportedName(s.exported) === 'default')
  );
}

/**
 * The JSDoc block immediately above `node`, as prose. A `//` comment is not
 * one: a line comment above an export is as often a note to the author as a
 * description of the story, and printing it in the dossier would be guessing.
 */
export function docOf(node: t.Node): string | undefined {
  const comments = node.leadingComments;
  const last = comments?.[comments.length - 1];
  if (last?.type !== 'CommentBlock' || !last.value.startsWith('*')) return undefined;
  const text = last.value
    .slice(1)
    .split('\n')
    .map((line) => line.replace(/^\s*\*/, '').trim())
    .join('\n')
    .trim();
  return text || undefined;
}

/** The node `program`'s default export is, through `export { x as default }`; undefined when it re-exports one. */
export function defaultExportOf(program: t.Program, bindings: Bindings): t.Node | undefined {
  let found: t.Node | undefined;
  for (const stmt of program.body) {
    if (stmt.type === 'ExportDefaultDeclaration') found = stmt.declaration;
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.exportKind === 'type') continue;
    for (const spec of stmt.specifiers) {
      if (spec.type !== 'ExportSpecifier' || spec.exportKind === 'type' || exportedName(spec.exported) !== 'default') continue;
      found = stmt.source ? undefined : bindings.get(exportedName(spec.local));
    }
  }
  return found;
}

export function exportedName(node: t.Identifier | t.StringLiteral): string {
  return node.type === 'Identifier' ? node.name : node.value;
}

/** The object literal `node` evaluates to, through casts, `meta(…)`/`story(…)` and top-level `const`s. */
export function objectOf(
  node: t.Node | undefined,
  bindings: Bindings,
  wrappers: { has(name: string): boolean },
  depth = 0,
): t.ObjectExpression | null {
  if (!node || depth > 16) return null;
  switch (node.type) {
    case 'ObjectExpression':
      return node;
    case 'TSSatisfiesExpression':
    case 'TSAsExpression':
    case 'TSTypeAssertion':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      return objectOf(node.expression, bindings, wrappers, depth + 1);
    case 'CallExpression':
      return wrappers.has(calleeName(node.callee) ?? '')
        ? objectOf(node.arguments[0], bindings, wrappers, depth + 1)
        : null;
    case 'Identifier':
      return objectOf(bindings.get(node.name), bindings, wrappers, depth + 1);
    default:
      return null;
  }
}

const ABSENT = Symbol('absent');

/**
 * The value `obj` holds at `key`, as an object literal evaluates: the last property naming it (a method or accessor
 * answers itself, which reads as no literal), or what a spread after it carries, read through `bindings` and
 * `wrappers`. A computed key reads as its string when it is a literal one. A spread or a computed key it cannot read
 * is taken to set nothing.
 */
export function prop(
  obj: t.ObjectExpression | null,
  key: string,
  bindings: Bindings = new Map(),
  wrappers: { has(name: string): boolean } = new Set(),
): t.Node | undefined {
  const found = lookup(obj, key, bindings, wrappers, 0);
  return found === ABSENT ? undefined : found;
}

function lookup(
  obj: t.ObjectExpression | null,
  key: string,
  bindings: Bindings,
  wrappers: { has(name: string): boolean },
  depth: number,
): t.Node | typeof ABSENT {
  if (depth > 16) return ABSENT;
  for (const p of [...(obj?.properties ?? [])].reverse()) {
    if (p.type === 'SpreadElement') {
      const found = lookup(objectOf(p.argument, bindings, wrappers), key, bindings, wrappers, depth + 1);
      if (found !== ABSENT) return found;
      continue;
    }
    const name = p.computed ? stringLiteral(p.key) : p.key.type === 'Identifier' ? p.key.name : p.key.type === 'StringLiteral' ? p.key.value : null;
    if (name === key) return p.type === 'ObjectProperty' ? p.value : p;
  }
  return ABSENT;
}
