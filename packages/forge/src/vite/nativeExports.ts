import type * as t from '@babel/types';
import type { StoryViewport } from '../protocol/messages.ts';
import { getOwn } from './ownKeys.ts';
import { type Bindings, calleeName, calleeOf, isLiteralValue, prop, stringLiteral, uncast, valueOf, type Wrappers } from './ast.ts';
import { patternNames } from './topLevel.ts';

type Fn = t.ArrowFunctionExpression | t.FunctionExpression | t.FunctionDeclaration | t.ObjectMethod;

export const isFn = (node: t.Node | undefined): node is Fn =>
  node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression' || node?.type === 'FunctionDeclaration';

/** What following a file's imports found, by local name; a name it could not decide is absent. */
export interface ForeignStories {
  /** Whether the import is a story. */
  values: Record<string, boolean>;
  /** Whether calling the import returns a story. */
  calls: Record<string, boolean>;
  /** Whether a name re-exported from another module is a story, by exported name. */
  reexports: Record<string, boolean>;
  /** What the declaration of an imported or re-exported story sets, by the name `values` or `reexports` asks it by. */
  specs: Record<string, ForeignSpec>;
}

/** The fields the index reads off a story's own spec, as its declaration in another module sets them. */
export interface ForeignSpec {
  isolate?: string;
  viewport?: StoryViewport;
  tags?: string[];
}

/** `ForeignStories` as it is asked; `undefined` is "not known". */
export interface Foreign {
  value(name: string): boolean | undefined;
  call(name: string): boolean | undefined;
  reexport(name: string): boolean | undefined;
  spec(name: string): ForeignSpec | undefined;
}

export const foreignFrom = (known: ForeignStories): Foreign => ({
  value: (name) => getOwn(known.values, name),
  call: (name) => getOwn(known.calls, name),
  reexport: (name) => getOwn(known.reexports, name),
  spec: (name) => getOwn(known.specs, name),
});

/** What a file is read against: its top-level bindings, its callees that are forge's, its imports, and what they are. */
export interface Scope {
  bindings: Bindings;
  wrappers: Wrappers;
  imports: ReadonlySet<string>;
  foreign?: Foreign;
  /** Names a function being read binds itself, which shadow the file's and read as unknown. */
  locals?: ReadonlySet<string>;
  /** The file's own scope, where a top-level binding is read wherever it is reached from; absent in that scope. */
  file?: Scope;
}

/** The scope `scope`'s file reads its top-level bindings in. */
const fileScope = (scope: Scope): Scope => scope.file ?? scope;

/** A block a statement runs, as the statements it holds, a loop's head declaration among them, and the names its
 *  `catch` binds. */
interface Block {
  statements: readonly t.Statement[];
  names?: readonly string[];
}

/** The blocks `stmt` runs inside it, whose `return`s are its function's. */
function blocksIn(stmt: t.Statement): Block[] {
  switch (stmt.type) {
    case 'BlockStatement':
      return [{ statements: stmt.body }];
    case 'IfStatement':
      return [{ statements: [stmt.consequent] }, ...(stmt.alternate ? [{ statements: [stmt.alternate] }] : [])];
    case 'TryStatement':
      return [
        { statements: stmt.block.body },
        ...(stmt.handler ? [{ statements: stmt.handler.body.body, names: patternNames(stmt.handler.param) }] : []),
        ...(stmt.finalizer ? [{ statements: stmt.finalizer.body }] : []),
      ];
    case 'SwitchStatement':
      return [{ statements: stmt.cases.flatMap((c) => c.consequent) }];
    case 'ForStatement':
      return [{ statements: [...(stmt.init?.type === 'VariableDeclaration' ? [stmt.init] : []), stmt.body] }];
    case 'ForInStatement':
    case 'ForOfStatement':
      return [{ statements: [...(stmt.left.type === 'VariableDeclaration' ? [stmt.left] : []), stmt.body] }];
    case 'WhileStatement':
    case 'DoWhileStatement':
    case 'LabeledStatement':
    case 'WithStatement':
      return [{ statements: [stmt.body] }];
    default:
      return [];
  }
}

/** The names `stmts` declare for their block alone: `let`, `const`, a class, and, in a module, a function. */
function lexicalIn(stmts: readonly t.Statement[]): string[] {
  return stmts.flatMap((stmt): string[] => {
    if (stmt.type === 'VariableDeclaration') return stmt.kind === 'var' ? [] : stmt.declarations.flatMap((d) => patternNames(d.id));
    return (stmt.type === 'FunctionDeclaration' || stmt.type === 'ClassDeclaration') && stmt.id ? [stmt.id.name] : [];
  });
}

/** The `var`s `stmts` declare, which belong to their whole function: through every block, but no nested function. */
function varsIn(stmts: readonly t.Statement[]): string[] {
  return stmts.flatMap((stmt): string[] => {
    if (stmt.type === 'VariableDeclaration') return stmt.kind === 'var' ? stmt.declarations.flatMap((d) => patternNames(d.id)) : [];
    return blocksIn(stmt).flatMap((block) => varsIn(block.statements));
  });
}

/** The names `fn` binds for its whole body: its own name, its parameters, and its `var`s. */
function namesBoundBy(fn: Fn): string[] {
  const own = (fn.type === 'FunctionExpression' || fn.type === 'FunctionDeclaration') && fn.id ? [fn.id.name] : [];
  const params = fn.params.flatMap((p) => patternNames(p));
  return [...own, ...params, ...(fn.body.type === 'BlockStatement' ? varsIn(fn.body.body) : [])];
}

/** `scope` where each of `names` hides the file's binding, forge callee, or import of that name. */
function shadowed(scope: Scope, names: readonly string[]): Scope {
  if (names.length === 0) return scope;
  const locals = new Set([...(scope.locals ?? []), ...names]);
  const bindings: Bindings = new Map([...scope.bindings].filter(([name]) => !locals.has(name)));
  const wrappers = new Map([...scope.wrappers].filter(([name]) => !locals.has(name.split('.')[0] ?? name)));
  return { ...scope, bindings, wrappers, locals, file: fileScope(scope) };
}

/**
 * Whether any `return` of `statements`, through every block they run, may hand back a story; a bare `return` cannot.
 * Each block's own declarations hide outer names only inside it.
 */
function returnsStory(statements: readonly t.Statement[], outer: Scope, depth: number): boolean {
  const scope = shadowed(outer, lexicalIn(statements));
  return statements.some((stmt) =>
    stmt.type === 'ReturnStatement'
      ? stmt.argument != null && mayBeStory(stmt.argument, scope, depth)
      : blocksIn(stmt).some((block) => returnsStory(block.statements, shadowed(scope, block.names ?? []), depth)),
  );
}

const isGlobal = (node: t.Node, scope: Scope): boolean =>
  node.type === 'Identifier' && !scope.bindings.has(node.name) && !scope.imports.has(node.name) && !scope.locals?.has(node.name);

/** `Object`'s methods that hand back the object they are given first. */
const PASS_THROUGH = new Set(['freeze', 'seal', 'preventExtensions', 'defineProperty', 'defineProperties', 'setPrototypeOf']);

/** The name a member expression reads, written as `.name` or `['name']`. */
const memberName = (node: t.MemberExpression): string | undefined =>
  node.computed ? stringLiteral(node.property) : node.property.type === 'Identifier' ? node.property.name : undefined;

/** What an `Object.assign` call copies from, or what a pass-through `Object` call hands back; else null. */
function objectCallSources(node: t.CallExpression, scope: Scope): readonly t.Node[] | null {
  const { callee } = node;
  if (callee.type !== 'MemberExpression') return null;
  if (callee.object.type !== 'Identifier' || callee.object.name !== 'Object' || !isGlobal(callee.object, scope)) return null;
  const name = memberName(callee);
  if (name === 'assign') return node.arguments;
  return name !== undefined && PASS_THROUGH.has(name) ? node.arguments.slice(0, 1) : null;
}

/**
 * Whether an object copied from `sources` in order, each over those before it, may be a story: the last that may set
 * forge's brand decides, and a `meta(…)` call sets it to meta's, over any story before it.
 */
function copyMayBeStory(sources: readonly t.Node[], scope: Scope, depth: number): boolean {
  for (const source of [...sources].reverse()) {
    if (scope.wrappers.get(calleeOf(source, scope.bindings) ?? '') === 'meta') return false;
    if (mayBeStory(source, scope, depth + 1)) return true;
  }
  return false;
}

/** Whether calling `fn` may hand back a story: an async function hands back a promise, and a generator an iterator. */
export function mayReturnStory(fn: Fn, outer: Scope, depth = 0): boolean {
  if (fn.async || fn.generator) return false;
  const scope = shadowed(outer, namesBoundBy(fn));
  return fn.body.type === 'BlockStatement' ? returnsStory(fn.body.body, scope, depth + 1) : mayBeStory(fn.body, scope, depth + 1);
}

/**
 * Whether calling `callee`, a member access, may hand back a story. A method an object literal declares is read by what
 * it returns; any other method of a literal or a global's never; anything else may.
 */
function methodMayCallStory(callee: t.MemberExpression, scope: Scope, depth: number): boolean {
  const own = uncast(callee.object);
  const object = own?.type === 'ObjectExpression' ? own : valueOf(own, scope.bindings);
  const name = memberName(callee);
  if (object?.type === 'ObjectExpression' && name !== undefined) {
    // A literal a binding holds is written at the top level.
    const at = object === own ? scope : fileScope(scope);
    const method = prop(object, name, at.bindings, at.wrappers);
    if (method?.type === 'ObjectMethod') return method.kind !== 'method' || mayReturnStory(method, at, depth);
    if (method) return mayCallStory(method, at, depth + 1);
  }
  return !isLiteralValue(callee.object, scope.bindings) && !isGlobal(callee.object, scope);
}

/** Whether calling `node`, the value a callee is bound to, may hand back a story: a function by what it returns, else by whether a call made it. */
export function mayCallStory(node: t.Node | undefined, scope: Scope, depth = 0): boolean {
  const bare = uncast(node);
  if (bare?.type === 'Identifier' && scope.bindings.has(bare.name)) {
    return depth > 16 || mayCallStory(scope.bindings.get(bare.name), fileScope(scope), depth + 1);
  }
  return isFn(bare) ? mayReturnStory(bare, scope, depth) : !isLiteralValue(bare, scope.bindings);
}

/**
 * Whether a native file's export may be what forge's `story` returned, which is all the loader takes. A call is one
 * when it calls `story` or a function that returns such a call. A value written out, made by an operator, read from a
 * global, or built by a global's constructor (`undefined`, `-1`, `new Map()`) is not, but a `Proxy` is one when its
 * target is. A copy (a spread, `Object.assign`, or an `Object` method like `freeze` that hands back its first argument)
 * or a choice is one when something it copies or chooses from is. What cannot be read stays in: an import nothing resolved, a method of
 * anything but a literal or a global, a function a call made, a chain longer than it follows.
 */
export function mayBeStory(node: t.Node | undefined, scope: Scope, depth = 0): boolean {
  if (!node || depth > 16) return true;
  switch (node.type) {
    case 'TSSatisfiesExpression':
    case 'TSAsExpression':
    case 'TSTypeAssertion':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      return mayBeStory(node.expression, scope, depth + 1);
    case 'Identifier':
      if (scope.locals?.has(node.name)) return true;
      if (scope.bindings.has(node.name)) return mayBeStory(scope.bindings.get(node.name), fileScope(scope), depth + 1);
      return scope.imports.has(node.name) && (scope.foreign?.value(node.name) ?? true);
    case 'NewExpression':
      // A constructor can hand back an object of its own, and no global one hands back a story but a `Proxy`, which
      // forwards every read, the brand among them, to its target.
      if (!isGlobal(node.callee, scope)) return true;
      return node.callee.type === 'Identifier' && node.callee.name === 'Proxy' && mayBeStory(node.arguments[0], scope, depth + 1);
    case 'CallExpression': {
      const callee = uncast(node.callee) ?? node.callee;
      const sources = objectCallSources(node, scope);
      if (sources) return copyMayBeStory(sources, scope, depth);
      const wrapper = scope.wrappers.get(calleeName(callee) ?? '');
      if (wrapper) return wrapper === 'story';
      if (callee.type === 'MemberExpression') return methodMayCallStory(callee, scope, depth);
      if (callee.type !== 'Identifier' || scope.bindings.has(callee.name)) return mayCallStory(callee, scope, depth);
      return scope.locals?.has(callee.name) || (scope.foreign?.call(callee.name) ?? true);
    }
    case 'ConditionalExpression':
      return mayBeStory(node.consequent, scope, depth + 1) || mayBeStory(node.alternate, scope, depth + 1);
    case 'LogicalExpression':
      // `&&` hands back its left side only when it is falsy, which a story never is.
      if (node.operator === '&&') return mayBeStory(node.right, scope, depth + 1);
      return mayBeStory(node.left, scope, depth + 1) || mayBeStory(node.right, scope, depth + 1);
    case 'ObjectExpression':
      // A spread carries a story's brand into the copy.
      return copyMayBeStory(node.properties.flatMap((p) => (p.type === 'SpreadElement' ? [p.argument] : [])), scope, depth);
    default:
      return !isLiteralValue(node, scope.bindings);
  }
}
