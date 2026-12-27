import type * as t from '@babel/types';
import type { StoryFields } from './specReader.ts';
import { getOwn } from './ownKeys.ts';
import type { Bindings, Wrappers } from './ast.ts';
import type { ObjectWrites } from './objectParts.ts';
import type { Brand } from './storyBrand.ts';
import { patternNames } from './topLevel.ts';

/** A method or accessor an object literal or a class declares. */
export type Method = t.ObjectMethod | t.ClassMethod;
type Fn = t.ArrowFunctionExpression | t.FunctionExpression | t.FunctionDeclaration | Method;

export const isFn = (node: t.Node | undefined): node is Fn =>
  node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression' || node?.type === 'FunctionDeclaration';

/** What following one import found it to be. */
export interface ForeignAnswer {
  /** Forge's brand on it, or, called, on what it returns. */
  brand: Brand;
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
  /** Each name a top-level `const` destructures, as the member it takes, where `bindings` holds what is written there. */
  taken: ReadonlyMap<string, t.Node>;
  /** What the file does to its objects after they are made, such as `Primary.storyName = '…'`. */
  writes: ObjectWrites;
  /** Where in the file the reading stands, past which its top-level statements have not run; absent once all have. */
  until?: number | undefined;
  foreign?: Foreign;
  /** Set in a CSF file, where any object or function is a story. */
  csf?: boolean;
  /** Names a function being read binds itself, which shadow the file's and read as unknown. */
  locals?: ReadonlySet<string>;
  /** The file's own scope, where a top-level binding is read wherever it is reached from; absent in that scope. */
  file?: Scope;
}

/** The scope `scope`'s file reads its top-level bindings in. */
export const fileScope = (scope: Scope): Scope => (scope.file ? { ...scope.file, until: scope.until } : scope);

export const rootOf = (name: string): string => name.split('.')[0] ?? name;

/** Which of forge's functions `name`, a callee's as `reach` found it in `at`, is. */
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
  const params = fn.params.flatMap((p) => patternNames(p.type === 'TSParameterProperty' ? p.parameter : p));
  return [...own, ...params, ...(fn.body.type === 'BlockStatement' ? varsIn(fn.body.body) : [])];
}

/** `scope` where each of `names` hides the file's binding, forge callee, or import of that name. */
export function shadowed(scope: Scope, names: readonly string[]): Scope {
  if (names.length === 0) return scope;
  const locals = new Set([...(scope.locals ?? []), ...names]);
  const bindings: Bindings = new Map([...scope.bindings].filter(([name]) => !locals.has(name)));
  const wrappers = new Map([...scope.wrappers].filter(([name]) => !locals.has(rootOf(name))));
  return { ...scope, bindings, wrappers, locals, file: scope.file ?? scope };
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
  const scope: Scope = { ...shadowed(outer, namesBoundBy(fn)), file: outer.file ?? outer };
  return fn.body.type === 'BlockStatement' ? returnsIn(fn.body.body, scope) : [{ node: fn.body, scope }];
}

/** The global `name`, as `reach` found it in `at`, is, or a member of one, `Object.assign`; undefined for any other name. */
export function globalName({ name, at }: { name?: string; at: Scope }): string | undefined {
  const root = name === undefined ? undefined : rootOf(name);
  return root === undefined || at.bindings.has(root) || at.imports.has(root) || at.locals?.has(root) ? undefined : name;
}
