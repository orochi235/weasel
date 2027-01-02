import { recordImports, recordInitializer } from './bindingHistory.ts';
import type * as t from '@babel/types';
import { type Bindings, isTransparent, isUndefined, keyOf, objectOf, prop, targetOf, valueOf, type Wrappers } from './ast.ts';

/** The local a default export that names no binding of its own is declared as. */
export const DEFAULT_LOCAL = '*default*';

/**
 * `program`'s bindings, exported or not, a default export's under its own name or `DEFAULT_LOCAL`. `wrappers` are
 * its callees that are forge's, whose object a name may be destructured from.
 */
export function bindingsOf(program: t.Program, wrappers: Wrappers = new Map()): Bindings {
  const bindings: Bindings = new Map();
  const destructured: t.VariableDeclarator[] = [];
  const imports = new Set<string>();
  let reassigned: ReadonlySet<string> | undefined;
  for (const stmt of program.body) {
    if (stmt.type === 'ImportDeclaration' && stmt.importKind !== 'type') {
      for (const spec of stmt.specifiers) {
        if (spec.type !== 'ImportSpecifier' || spec.importKind !== 'type') imports.add(spec.local.name);
      }
    }
    if (stmt.type === 'ExportDefaultDeclaration') {
      const decl = stmt.declaration;
      if ((decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') && decl.id) bindings.set(decl.id.name, decl);
      else if (decl.type !== 'Identifier') bindings.set(DEFAULT_LOCAL, decl);
      continue;
    }
    const decl = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt;
    if (decl?.type === 'VariableDeclaration') {
      for (const d of decl.declarations) {
        // `var x;` again changes nothing at runtime, so it keeps what an earlier declaration bound.
        if (decl.kind === 'var' && !d.init && d.id.type === 'Identifier' && bindings.has(d.id.name)) continue;
        if (decl.kind !== 'const') reassigned ??= assignedNames(program);
        const fixed = decl.kind === 'const' || !reassigned?.has(d.id.type === 'Identifier' ? d.id.name : '');
        if (d.id.type === 'Identifier' && d.init && fixed) {
          bindings.set(d.id.name, d.init);
          if (decl.kind === 'var' && d.end != null) recordInitializer(bindings, d.id.name, d.init, d.end);
        }
        // A destructured, uninitialized or reassigned local is still a local, though nothing here can read its value.
        else {
          const names = patternNames(d.id);
          for (const name of names) bindings.set(name, d);
          if (d.id.type !== 'Identifier' && (decl.kind === 'const' || !names.some((name) => reassigned?.has(name)))) destructured.push(d);
        }
      }
    } else if ((decl?.type === 'FunctionDeclaration' || decl?.type === 'ClassDeclaration') && decl.id) {
      bindings.set(decl.id.name, decl);
    } else if (decl?.type === 'TSEnumDeclaration') {
      bindings.set(decl.id.name, decl);
    } else if (decl?.type === 'TSModuleDeclaration' && !decl.declare && decl.id.type === 'Identifier') {
      // One merged with a function, a class, or an enum adds to that object.
      if (!bindings.has(decl.id.name)) bindings.set(decl.id.name, decl);
    }
  }
  recordImports(bindings, imports);
  for (const d of destructured) {
    const taken = [...takenOut(d.id, d.init ?? undefined, bindings, wrappers), ...membersTakenOut(d, bindings)];
    for (const [name, value] of taken) {
      // A `var` declared again since is bound to that.
      if (bindings.get(name) === d) bindings.set(name, value);
    }
  }
  return bindings;
}

/** Each name `d` takes off a name the file does not bind itself, such as a namespace import, as the member it reads. */
function membersTakenOut(d: t.VariableDeclarator, bindings: Bindings): [string, t.Node][] {
  const from = targetOf(d.init ?? undefined, bindings);
  if (from.name === undefined || from.node?.type !== 'Identifier' || d.id.type !== 'ObjectPattern') return [];
  const object = from.node;
  return d.id.properties.flatMap((p): [string, t.Node][] => {
    if (p.type !== 'ObjectProperty' || p.value.type !== 'Identifier') return [];
    return [[p.value.name, { type: 'MemberExpression', object, property: p.key, computed: p.computed || p.key.type !== 'Identifier' } as t.MemberExpression]];
  });
}

/** Each name `pattern` binds out of `value`, with the expression written for it, where the object or array is written out. */
function takenOut(pattern: t.Node, value: t.Node | undefined, bindings: Bindings, wrappers: Wrappers): [string, t.Node][] {
  if (pattern.type === 'AssignmentPattern') {
    return takenOut(pattern.left, !value || isUndefined(value, bindings) ? pattern.right : value, bindings, wrappers);
  }
  if (!value) return [];
  switch (pattern.type) {
    case 'Identifier':
      return [[pattern.name, value]];
    case 'ObjectPattern': {
      const object = objectOf(value, bindings, wrappers);
      return pattern.properties.flatMap((p) => {
        const key = p.type === 'ObjectProperty' ? keyOf(p) : undefined;
        const held = key === undefined ? undefined : prop(object, key, bindings, wrappers);
        // A getter's value is not the function that answers it.
        const readable = held?.type !== 'ObjectMethod' || held.kind === 'method';
        return p.type === 'ObjectProperty' && readable && (held || (object && object.properties.every((member) => member.type !== 'SpreadElement' && keyOf(member) !== undefined))) ? takenOut(p.value, held, bindings, wrappers) : [];
      });
    }
    case 'ArrayPattern': {
      const array = valueOf(value, bindings);
      const items = array?.type === 'ArrayExpression' ? array.elements : [];
      const spread = items.findIndex((item) => item?.type === 'SpreadElement');
      const known = spread === -1 ? items : items.slice(0, spread);
      return pattern.elements.flatMap((e, i) => (e && array?.type === 'ArrayExpression' && (spread === -1 || i < spread) ? takenOut(e, known[i] ?? undefined, bindings, wrappers) : []));
    }
    default:
      return [];
  }
}

const FUNCTIONS: ReadonlySet<string> = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  'ObjectMethod',
  'ClassMethod',
  'ClassPrivateMethod',
]);

const childrenOf = (n: t.Node): unknown[] =>
  Object.entries(n).flatMap(([key, child]) => (key === 'loc' || key.endsWith('Comments') ? [] : [child]));

const isNode = (value: unknown): value is t.Node =>
  !!value && typeof value === 'object' && typeof (value as t.Node).type === 'string';

/** The `var`s a function body or static block declares, outside any function or static block nested in it. */
function varNames(body: t.Node | readonly t.Node[]): string[] {
  const out: string[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (!isNode(value) || FUNCTIONS.has(value.type) || value.type === 'StaticBlock') return;
    if (value.type === 'VariableDeclaration' && value.kind === 'var') out.push(...value.declarations.flatMap((d) => patternNames(d.id)));
    childrenOf(value).forEach(visit);
  };
  visit(body);
  return out;
}

/** The names a block-like `n` declares for its own scope, which hide a top-level binding of the same name inside it. */
function scopeNames(n: t.Node): string[] {
  if (n.type === 'CatchClause') return patternNames(n.param);
  if (n.type === 'ClassExpression' && n.id) return [n.id.name];
  const vars = n.type === 'StaticBlock' || n.type === 'TSModuleBlock' ? varNames(n.body) : [];
  const statements =
    n.type === 'BlockStatement' || n.type === 'StaticBlock'
      ? n.body
      : n.type === 'TSModuleBlock'
        ? n.body.map((stmt) => (stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt))
      : n.type === 'SwitchStatement'
        ? n.cases.flatMap((c) => c.consequent)
        : n.type === 'ForStatement'
          ? [n.init]
          : n.type === 'ForInStatement' || n.type === 'ForOfStatement'
            ? [n.left]
            : [];
  return [...vars, ...statements.flatMap((stmt) => {
    if (stmt?.type === 'VariableDeclaration' && stmt.kind !== 'var') return stmt.declarations.flatMap((d) => patternNames(d.id));
    if ((stmt?.type === 'FunctionDeclaration' || stmt?.type === 'ClassDeclaration' || stmt?.type === 'TSEnumDeclaration') && stmt.id) return [stmt.id.name];
    return stmt?.type === 'TSModuleDeclaration' && stmt.id.type === 'Identifier' ? [stmt.id.name] : [];
  })];
}

const widened = (hidden: ReadonlySet<string>, names: string[]): ReadonlySet<string> =>
  names.length === 0 ? hidden : new Set([...hidden, ...names]);

/**
 * `n`'s children, each with the names hidden where it is evaluated: `scope` for a block's, and for a function, its
 * computed key and decorators outside it, its parameters beside its own name, and its body beside its `var`s too.
 * A switch's discriminant is evaluated outside its cases' scope.
 */
function scopedChildren(n: t.Node, hidden: ReadonlySet<string>, scope: ReadonlySet<string>): [unknown, ReadonlySet<string>][] {
  if (FUNCTIONS.has(n.type)) {
    const fn = n as t.Function;
    const own = fn.type === 'FunctionExpression' && fn.id ? [fn.id.name] : [];
    const params = widened(hidden, [...own, ...fn.params.flatMap((p) => patternNames(p.type === 'TSParameterProperty' ? p.parameter : p))]);
    const key = 'computed' in fn && fn.computed ? fn.key : undefined;
    const decorators = 'decorators' in fn ? fn.decorators : undefined;
    return [[key, hidden], [decorators, hidden], [fn.params, params], [fn.body, widened(params, varNames(fn.body))]];
  }
  if (n.type === 'SwitchStatement') return [[n.discriminant, hidden], [n.cases, scope]];
  return childrenOf(n).map((child) => [child, scope]);
}

/**
 * Every top-level name `program` assigns to, `=`, `+=`, `++`, a `for…in`/`for…of` head or a `var` declared again with
 * a value below the top level, at any depth, leaving out an assignment to an inner scope's own variable of that name.
 */
function assignedNames(program: t.Program): Set<string> {
  const out = new Set<string>();
  const top = new Set(program.body.flatMap((stmt) => {
    const decl = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt;
    return decl?.type === 'VariableDeclaration' ? decl.declarations : [];
  }));
  walkScoped(program, (n, hidden) => {
    const add = (names: string[]) => {
      for (const name of names) if (!hidden.has(name)) out.add(name);
    };
    if (n.type === 'AssignmentExpression') add(patternNames(n.left as t.LVal));
    else if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') add([n.argument.name]);
    else if (n.type === 'ForInStatement' || n.type === 'ForOfStatement') {
      add(n.left.type !== 'VariableDeclaration' ? patternNames(n.left) : n.left.kind === 'var' ? n.left.declarations.flatMap((d) => patternNames(d.id)) : []);
    } else if (n.type === 'VariableDeclaration' && n.kind === 'var') {
      add(n.declarations.filter((d) => d.init && !top.has(d)).flatMap((d) => patternNames(d.id)));
    }
  });
  return out;
}

/** Calls `visit` with every node of `program`, each with the names inner scopes bind there, which hide the top level's. */
export function walkScoped(program: t.Program, visit: (node: t.Node, hidden: ReadonlySet<string>) => void): void {
  const walk = (value: unknown, hidden: ReadonlySet<string>): void => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item, hidden);
      return;
    }
    if (!isNode(value)) return;
    const scope = widened(hidden, scopeNames(value));
    visit(value, scope);
    for (const [child, within] of scopedChildren(value, hidden, scope)) walk(child, within);
  };
  walk(program, new Set());
}

export function patternNames(node: t.LVal | t.ObjectProperty['value'] | null | undefined): string[] {
  if (isTransparent(node)) return patternNames(node.expression as t.LVal);
  switch (node?.type) {
    case 'Identifier':
      return [node.name];
    case 'ObjectPattern':
      return node.properties.flatMap((p) => patternNames(p.type === 'RestElement' ? p.argument : p.value));
    case 'ArrayPattern':
      return node.elements.flatMap((e) => patternNames(e));
    case 'RestElement':
      return patternNames(node.argument);
    case 'AssignmentPattern':
      return patternNames(node.left);
    default:
      return [];
  }
}
