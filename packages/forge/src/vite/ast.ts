import { bindingAt, isUnbound } from './bindingHistory.ts';
import { type ParserPlugin, parse } from '@babel/parser';
import type * as t from '@babel/types';
import { patternNames } from './topLevel.ts';

/**
 * A program's top-level locals by name: a variable's initializer, a function, class, enum, or namespace declaration, the
 * expression a destructured name takes out of an object or array written out, and, for a variable with no initializer,
 * a `let` or `var` assigned anywhere, or a destructured name nothing here can read, its declarator.
 */
export type Bindings = Map<string, t.Node>;

/** A file's callees that are forge's `meta` or `story`, and which, keyed as `Target` names them. */
export type Wrappers = ReadonlyMap<string, 'meta' | 'story'>;

/** The syntax babel reads `file` with: JSX in any JavaScript file and in `.tsx`, TypeScript in any but JavaScript. */
export function parserPluginsFor(file: string): ParserPlugin[] {
  const js = /\.[cm]?jsx?$/.test(file);
  return [...(js ? [] : (['typescript'] as const)), 'decorators-legacy', ...(js || /\.[cm]?tsx$/.test(file) ? (['jsx'] as const) : [])];
}

export function parseFile(code: string, file: string): t.Program {
  return parse(code, { sourceType: 'module', plugins: parserPluginsFor(file) }).program;
}

function memberName(node: t.MemberExpression): string | undefined {
  if (!node.computed) return node.property.type === 'Identifier' ? node.property.name : undefined;
  const key = stringLiteral(node.property);
  return key && /^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u.test(key) ? key : undefined;
}

/** The dotted name of a chain of statically named member accesses, through casts. */
export function dottedName(expr: t.Node): string | undefined {
  const node = uncast(expr);
  if (node?.type === 'Identifier') return node.name;
  if (node?.type !== 'MemberExpression') return undefined;
  const member = memberName(node);
  const object = dottedName(node.object);
  return object === undefined || member === undefined ? undefined : `${object}.${member}`;
}

/** An expression that hands back the one it holds as it is: parentheses, or type-only syntax (a cast, `satisfies`, a
 *  non-null assertion, or type arguments on a reference, as in `Button<Props>`). */
export type Transparent =
  | t.TSSatisfiesExpression
  | t.TSAsExpression
  | t.TSTypeAssertion
  | t.TSNonNullExpression
  | t.TSInstantiationExpression
  | t.ParenthesizedExpression;

const TRANSPARENT: ReadonlySet<string> = new Set([
  'TSSatisfiesExpression',
  'TSAsExpression',
  'TSTypeAssertion',
  'TSNonNullExpression',
  'TSInstantiationExpression',
  'ParenthesizedExpression',
]);

/** Whether `node` is `Transparent`: its value is the expression it holds. */
export const isTransparent = (node: t.Node | null | undefined): node is Transparent => node != null && TRANSPARENT.has(node.type);

/** `node` with its parentheses and type-only syntax taken off. */
export function uncast(node: t.Node | undefined): t.Node | undefined {
  let at = node;
  while (isTransparent(at)) at = at.expression;
  return at;
}

/** Where a reference leads. */
export interface Target {
  /** The name it ends at where the file binds no such name itself: an import's local, a global, or `ns.member` of one. */
  name?: string;
  /** The expression or declaration it ends at; undefined past the depth followed. */
  node: t.Node | undefined;
  /** Whether it went through a top-level binding, so `name` and `node` are read in the file's own scope. */
  followed: boolean;
}

/**
 * Where `node` leads through casts, top-level `const`s, and the members of an object literal. `bindings` is what names
 * mean where `node` is written, and `file` what they mean at the top level, where a binding's own value is written.
 */
export function targetOf(node: t.Node | undefined, bindings: Bindings, file = bindings, followed = false, depth = 0): Target {
  const bare = uncast(node);
  if (!bare || depth > 16) return { node: undefined, followed };
  if (bare.type === 'Identifier') {
    const bound = bindingAt(bindings, bare.name, bare.start ?? Infinity);
    return bound ? targetOf(bound, file, file, true, depth + 1) : { name: bare.name, node: bare, followed };
  }
  const member = bare.type === 'MemberExpression' ? memberName(bare) : undefined;
  if (bare.type !== 'MemberExpression' || member === undefined) return { node: bare, followed };
  const object = targetOf(bare.object, bindings, file, followed, depth + 1);
  if (object.name !== undefined && !object.name.includes('.')) return { name: `${object.name}.${member}`, node: bare, followed: object.followed };
  if (object.node?.type === 'ObjectExpression') {
    const within = object.followed ? file : bindings;
    const held = prop(object.node, member, within);
    if (held && held.type !== 'ObjectMethod') return targetOf(held, within, file, object.followed, depth + 1);
  }
  return { node: bare, followed };
}

/** The name `node` calls, as `Target` writes it, where it is a call through casts and top-level `const`s. */
export function calleeOf(node: t.Node | undefined, bindings: Bindings): string | undefined {
  const call = targetOf(node, bindings).node;
  return call?.type === 'CallExpression' ? targetOf(call.callee, bindings).name : undefined;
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
  'TSModuleDeclaration',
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
  if (isTransparent(node)) return isLiteralValue(node.expression, bindings, depth + 1);
  switch (node.type) {
    case 'Identifier':
      return isLiteralValue(bindingAt(bindings, node.name, node.start ?? Infinity), bindings, depth + 1);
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
  if (isTransparent(node)) return valueOf(node.expression, bindings, depth + 1);
  switch (node.type) {
    case 'Identifier':
      return valueOf(bindingAt(bindings, node.name, node.start ?? Infinity), bindings, depth + 1);
    default:
      return node;
  }
}

/** Whether `node` is written as `undefined` or a `void` expression, through casts and top-level `const`s. */
export function isUndefined(node: t.Node | undefined, bindings: Bindings, depth = 0): boolean {
  if (!node || depth > 16) return false;
  if (isTransparent(node)) return isUndefined(node.expression, bindings, depth + 1);
  switch (node.type) {
    case 'Identifier': {
      const bound = bindingAt(bindings, node.name, node.start ?? Infinity);
      return bound ? isUndefined(bound, bindings, depth + 1) : node.name === 'undefined';
    }
    case 'UnaryExpression':
      return node.operator === 'void';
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

/** Declarations a default export can name that are types alone, leaving the module no default value. */
const TYPE_DECLARATIONS: ReadonlySet<string> = new Set(['TSInterfaceDeclaration', 'TSDeclareFunction', 'TSTypeAliasDeclaration']);

/** The specifier of `stmt` exporting a value as the default, `x as default`; undefined for a type-only one. */
function defaultSpecifierOf(stmt: t.Statement): t.ExportSpecifier | undefined {
  if (stmt.type !== 'ExportNamedDeclaration' || stmt.exportKind === 'type') return undefined;
  return stmt.specifiers.find(
    (s): s is t.ExportSpecifier => s.type === 'ExportSpecifier' && s.exportKind !== 'type' && exportedName(s.exported) === 'default',
  );
}

/** Whether `decl` declares a type or an ambient value, leaving the module no binding at runtime. */
export const isErased = (decl: t.Node): boolean =>
  TYPE_DECLARATIONS.has(decl.type)
  || ('declare' in decl && decl.declare === true)
  || (decl.type === 'TSImportEqualsDeclaration' && decl.importKind === 'type');

/** The top-level names of `program` that are types or ambient alone, so an export of one is not there at runtime. */
export function erasedNames(program: t.Program): Set<string> {
  const erased = new Set<string>();
  const values = new Set<string>();
  for (const stmt of program.body) {
    if (stmt.type === 'ImportDeclaration') {
      for (const spec of stmt.specifiers) {
        const typeOnly = stmt.importKind === 'type' || (spec.type === 'ImportSpecifier' && spec.importKind === 'type');
        (typeOnly ? erased : values).add(spec.local.name);
      }
      continue;
    }
    const decl = stmt.type === 'ExportNamedDeclaration' || stmt.type === 'ExportDefaultDeclaration' ? stmt.declaration : stmt;
    if (!decl) continue;
    const names = isErased(decl) ? erased : values;
    if ('id' in decl && decl.id?.type === 'Identifier') names.add(decl.id.name);
    if (decl.type === 'VariableDeclaration') {
      for (const item of decl.declarations) for (const name of patternNames(item.id)) names.add(name);
    }
  }
  return new Set([...erased].filter((name) => !values.has(name)));
}

/** The runtime default export, including one supplied by another module. */
export function runtimeDefault(program: t.Program, erased = erasedNames(program)): t.Statement | undefined {
  return program.body.find((stmt) => {
    if (stmt.type === 'ExportDefaultDeclaration') {
      return !TYPE_DECLARATIONS.has(stmt.declaration.type)
        && (stmt.declaration.type !== 'Identifier' || !erased.has(stmt.declaration.name));
    }
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.exportKind === 'type') return false;
    if (stmt.source && stmt.specifiers.some((spec) => spec.type === 'ExportNamespaceSpecifier' && exportedName(spec.exported) === 'default')) return true;
    const spec = defaultSpecifierOf(stmt);
    return !!spec && (!!stmt.source || !erased.has(exportedName(spec.local)));
  });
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

/** The node `program`'s default export is, through `export { x as default }`; undefined when it re-exports one. An import is the name it is exported by. */
export function defaultExportOf(program: t.Program, bindings: Bindings, stmt = runtimeDefault(program)): t.Node | undefined {
  if (stmt?.type === 'ExportDefaultDeclaration') return stmt.declaration;
  if (stmt?.type === 'ExportNamedDeclaration' && !stmt.source) {
    const spec = defaultSpecifierOf(stmt);
    if (spec) return bindings.get(exportedName(spec.local)) ?? spec.local;
  }
  return undefined;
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
  if (isTransparent(node)) return objectOf(node.expression, bindings, wrappers, depth + 1);
  switch (node.type) {
    case 'ObjectExpression':
      return node;
    case 'CallExpression': {
      const name = targetOf(node.callee, bindings).name ?? '';
      const identity = name.startsWith('Object.') && isUnbound(bindings, 'Object') && IDENTITY_OBJECT_METHODS.has(name.slice('Object.'.length));
      return wrappers.has(name) || identity ? objectOf(node.arguments[0], bindings, wrappers, depth + 1) : null;
    }
    case 'Identifier':
      return objectOf(bindingAt(bindings, node.name, node.start ?? Infinity), bindings, wrappers, depth + 1);
    default:
      return null;
  }
}

/** The key a property is written under, where it is a name or a literal string. */
export const keyOf = ({ key, computed }: t.ObjectProperty | t.ObjectMethod): string | undefined =>
  !computed && key.type === 'Identifier' ? key.name : stringLiteral(key);

const IDENTITY_OBJECT_METHODS: ReadonlySet<string> = new Set(['freeze', 'seal', 'preventExtensions']);

/** `Object`'s methods that hand back the object they are given first. */
export const HANDS_BACK_FIRST: ReadonlySet<string> = new Set([
  'assign',
  ...IDENTITY_OBJECT_METHODS,
  'defineProperty',
  'defineProperties',
  'setPrototypeOf',
]);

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
    if (keyOf(p) === key) return p.type === 'ObjectProperty' ? p.value : p;
  }
  return ABSENT;
}
