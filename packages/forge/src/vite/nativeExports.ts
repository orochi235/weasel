import type * as t from '@babel/types';
import type { StoryFields } from './specReader.ts';
import { getOwn } from './ownKeys.ts';
import { type Bindings, isLiteralValue, isTransparent, prop, stringLiteral, type Target, targetOf, uncast, type Wrappers } from './ast.ts';
import { patternNames } from './topLevel.ts';

type Fn = t.ArrowFunctionExpression | t.FunctionExpression | t.FunctionDeclaration | t.ObjectMethod;

export const isFn = (node: t.Node | undefined): node is Fn =>
  node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression' || node?.type === 'FunctionDeclaration';

/** What following one import found it to be. */
export interface ForeignAnswer {
  /** Whether it is a story, or, called, returns one. */
  story: boolean;
  /** Which of forge's functions it is, where it was asked about as one that is called. */
  wraps?: 'meta' | 'story';
  /** What its declaration sets on it, or on what it returns. */
  fields?: StoryFields;
}

/** What following a file's imports found, by local name, or `ns.member`; a name it could not decide is absent. */
export interface ForeignStories {
  /** Each import read as a value. */
  values: Record<string, ForeignAnswer>;
  /** Each import called. */
  calls: Record<string, ForeignAnswer>;
  /** Each name re-exported from another module, by exported name. */
  reexports: Record<string, ForeignAnswer>;
}

/** `ForeignStories` as it is asked; `undefined` is "not known". */
export interface Foreign {
  value(name: string): ForeignAnswer | undefined;
  call(name: string): ForeignAnswer | undefined;
  reexport(name: string): ForeignAnswer | undefined;
}

export const foreignFrom = (known: ForeignStories): Foreign => ({
  value: (name) => getOwn(known.values, name),
  call: (name) => getOwn(known.calls, name),
  reexport: (name) => getOwn(known.reexports, name),
});

/** What a file is read against: its top-level bindings, its callees that are forge's, its imports, and what they are. */
export interface Scope {
  bindings: Bindings;
  wrappers: Wrappers;
  imports: ReadonlySet<string>;
  /** The properties assigned after declaration, `Primary.storyName = '…'`, in source order, by what they are set on: an
   *  import's name, or the expression or declaration a name leads to, so every alias of a story finds them. */
  assigned: ReadonlyMap<string | t.Node, t.ObjectProperty[]>;
  foreign?: Foreign;
  /** Set in a CSF file, where any object or function is a story. */
  csf?: boolean;
  /** Names a function being read binds itself, which shadow the file's and read as unknown. */
  locals?: ReadonlySet<string>;
  /** The file's own scope, where a top-level binding is read wherever it is reached from; absent in that scope. */
  file?: Scope;
}

/** The scope `scope`'s file reads its top-level bindings in. */
const fileScope = (scope: Scope): Scope => scope.file ?? scope;

/** Where `node` leads from `scope`, and the scope that is read in. */
export function reach(node: t.Node | undefined, scope: Scope): Target & { at: Scope } {
  const file = fileScope(scope);
  const target = targetOf(node, scope.bindings, file.bindings);
  return { ...target, at: target.followed ? file : scope };
}

export const rootOf = (name: string): string => name.split('.')[0] ?? name;

/** Which of forge's functions `name`, a callee's `Target` read in `at`, is. */
export function wrapperNamed({ name, at }: { name?: string; at: Scope }): 'meta' | 'story' | undefined {
  if (name === undefined || at.locals?.has(rootOf(name))) return undefined;
  return at.wrappers.get(name) ?? (at.imports.has(rootOf(name)) ? at.foreign?.call(name)?.wraps : undefined);
}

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
  const wrappers = new Map([...scope.wrappers].filter(([name]) => !locals.has(rootOf(name))));
  return { ...scope, bindings, wrappers, locals, file: fileScope(scope) };
}

/** An expression a function may hand back, and the scope it is written in. */
export interface Returned {
  node: t.Node;
  scope: Scope;
}

/**
 * What each `return` of `statements` hands back, through every block they run, but for a bare one. Each block's own
 * declarations hide outer names only inside it.
 */
function returnsIn(statements: readonly t.Statement[], outer: Scope): Returned[] {
  const scope = shadowed(outer, lexicalIn(statements));
  return statements.flatMap((stmt) => {
    if (stmt.type === 'ReturnStatement') return stmt.argument ? [{ node: stmt.argument, scope }] : [];
    return blocksIn(stmt).flatMap((block) => returnsIn(block.statements, shadowed(scope, block.names ?? [])));
  });
}

/** What calling `fn` may hand back; nothing for an async function's promise or a generator's iterator, which are no story. */
export function returnedBy(fn: Fn, outer: Scope): Returned[] {
  if (fn.async || fn.generator) return [];
  const scope = shadowed(outer, namesBoundBy(fn));
  return fn.body.type === 'BlockStatement' ? returnsIn(fn.body.body, scope) : [{ node: fn.body, scope }];
}

export const isGlobal = (node: t.Node, scope: Scope): boolean =>
  node.type === 'Identifier' && !scope.bindings.has(node.name) && !scope.imports.has(node.name) && !scope.locals?.has(node.name);

/** `Object`'s methods that hand back the object they are given first. */
const PASS_THROUGH = new Set(['freeze', 'seal', 'preventExtensions', 'defineProperty', 'defineProperties', 'setPrototypeOf']);

/** The name a member expression reads, written as `.name` or `['name']`. */
const memberName = (node: t.MemberExpression): string | undefined =>
  node.computed ? stringLiteral(node.property) : node.property.type === 'Identifier' ? node.property.name : undefined;

/** What an `Object.assign` call copies from, or what a pass-through `Object` call hands back; else null. */
export function objectCallSources(node: t.CallExpression, scope: Scope): readonly t.Node[] | null {
  const callee = uncast(node.callee);
  if (callee?.type !== 'MemberExpression') return null;
  const object = uncast(callee.object);
  if (object?.type !== 'Identifier' || object.name !== 'Object' || !isGlobal(object, scope)) return null;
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
    const { node, at } = reach(source, scope);
    if (node?.type === 'CallExpression' && wrapperNamed(reach(node.callee, at)) === 'meta') return false;
    if (mayBeStory(source, scope, depth + 1)) return true;
  }
  return false;
}

/** Whether calling `fn` may hand back a story. */
const mayReturnStory = (fn: Fn, outer: Scope, depth: number): boolean =>
  returnedBy(fn, outer).some(({ node, scope }) => mayBeStory(node, scope, depth + 1));

/** What the object literal `callee` is a member of holds there, and the scope it is written in. */
export function literalMember(callee: t.MemberExpression, scope: Scope): { held: t.Node; at: Scope } | undefined {
  const { node: object, at } = reach(callee.object, scope);
  const name = memberName(callee);
  if (object?.type !== 'ObjectExpression' || name === undefined) return undefined;
  const held = prop(object, name, at.bindings, at.wrappers);
  return held && { held, at };
}

/**
 * Whether calling `callee`, a member access, may hand back a story. A method an object literal declares is read by what
 * it returns; any other method of a literal or a global's never; anything else may.
 */
function methodMayCallStory(callee: t.MemberExpression, scope: Scope, depth: number): boolean {
  const own = literalMember(callee, scope);
  if (own?.held.type === 'ObjectMethod') return own.held.kind !== 'method' || mayReturnStory(own.held, own.at, depth);
  if (own) return mayCallStory(own.held, own.at, depth + 1);
  return !isLiteralValue(callee.object, scope.bindings) && !isGlobal(callee.object, scope);
}

/**
 * Whether calling `callee` may hand back a story: a function by what it returns, an import by what following it found,
 * and anything else unless it is written out as a value.
 */
export function mayCallStory(callee: t.Node | undefined, scope: Scope, depth = 0): boolean {
  if (depth > 16) return true;
  const target = reach(callee, scope);
  const { name, node, at } = target;
  const wrapper = wrapperNamed(target);
  if (wrapper) return wrapper === 'story';
  if (name !== undefined) {
    if (at.locals?.has(rootOf(name))) return true;
    if (at.imports.has(rootOf(name))) return at.foreign?.call(name)?.story ?? true;
    return !name.includes('.');
  }
  if (isFn(node)) return mayReturnStory(node, at, depth);
  return node?.type === 'MemberExpression' ? methodMayCallStory(node, at, depth) : !isLiteralValue(node, at.bindings);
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
  if (isTransparent(node)) return mayBeStory(node.expression, scope, depth + 1);
  switch (node.type) {
    case 'Identifier':
      if (scope.locals?.has(node.name)) return true;
      if (scope.bindings.has(node.name)) return mayBeStory(scope.bindings.get(node.name), fileScope(scope), depth + 1);
      return scope.imports.has(node.name) && (scope.foreign?.value(node.name)?.story ?? true);
    case 'MemberExpression': {
      const { name, node: held, at } = reach(node, scope);
      if (name === undefined) return held === node || mayBeStory(held, at, depth + 1);
      if (at.locals?.has(rootOf(name))) return true;
      return at.imports.has(rootOf(name)) && (at.foreign?.value(name)?.story ?? true);
    }
    case 'NewExpression': {
      // A constructor can hand back an object of its own, and no global one hands back a story but a `Proxy`, which
      // forwards every read, the brand among them, to its target.
      const callee = uncast(node.callee) ?? node.callee;
      if (!isGlobal(callee, scope)) return true;
      return callee.type === 'Identifier' && callee.name === 'Proxy' && mayBeStory(node.arguments[0], scope, depth + 1);
    }
    case 'CallExpression': {
      const sources = objectCallSources(node, scope);
      return sources ? copyMayBeStory(sources, scope, depth) : mayCallStory(node.callee, scope, depth);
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
