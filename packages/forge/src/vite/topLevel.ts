import type * as t from '@babel/types';
import type { Bindings } from './ast.ts';

/** The local a default export that names no binding of its own is declared as. */
export const DEFAULT_LOCAL = '*default*';

/** `program`'s bindings, exported or not, a default export's under its own name or `DEFAULT_LOCAL`. */
export function bindingsOf(program: t.Program): Bindings {
  const bindings: Bindings = new Map();
  let reassigned: ReadonlySet<string> | undefined;
  for (const stmt of program.body) {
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
        const fixed = decl.kind === 'const' || !(reassigned ??= assignedNames(program)).has(d.id.type === 'Identifier' ? d.id.name : '');
        if (d.id.type === 'Identifier' && d.init && fixed) bindings.set(d.id.name, d.init);
        // A destructured, uninitialized or reassigned local is still a local, though nothing here can read its value.
        else for (const name of patternNames(d.id)) bindings.set(name, d);
      }
    } else if ((decl?.type === 'FunctionDeclaration' || decl?.type === 'ClassDeclaration') && decl.id) {
      bindings.set(decl.id.name, decl);
    } else if (decl?.type === 'TSEnumDeclaration') {
      bindings.set(decl.id.name, decl);
    }
  }
  return bindings;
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
    if (Array.isArray(value)) return value.forEach(visit);
    if (!isNode(value) || FUNCTIONS.has(value.type) || value.type === 'StaticBlock') return;
    if (value.type === 'VariableDeclaration' && value.kind === 'var') out.push(...value.declarations.flatMap((d) => patternNames(d.id)));
    childrenOf(value).forEach(visit);
  };
  visit(body);
  return out;
}

/** The names `n` declares for its own scope, which hide a top-level binding of the same name inside it. */
function scopeNames(n: t.Node): string[] {
  if (FUNCTIONS.has(n.type)) {
    const fn = n as t.Function;
    const own = fn.type === 'FunctionExpression' && fn.id ? [fn.id.name] : [];
    return [...own, ...fn.params.flatMap((p) => patternNames(p.type === 'TSParameterProperty' ? p.parameter : p)), ...varNames(fn.body)];
  }
  if (n.type === 'CatchClause') return patternNames(n.param);
  if (n.type === 'ClassExpression' && n.id) return [n.id.name];
  const vars = n.type === 'StaticBlock' ? varNames(n.body) : [];
  const statements =
    n.type === 'BlockStatement' || n.type === 'StaticBlock'
      ? n.body
      : n.type === 'SwitchStatement'
        ? n.cases.flatMap((c) => c.consequent)
        : n.type === 'ForStatement'
          ? [n.init]
          : n.type === 'ForInStatement' || n.type === 'ForOfStatement'
            ? [n.left]
            : [];
  return [...vars, ...statements.flatMap((stmt) => {
    if (stmt?.type === 'VariableDeclaration' && stmt.kind !== 'var') return stmt.declarations.flatMap((d) => patternNames(d.id));
    if ((stmt?.type === 'FunctionDeclaration' || stmt?.type === 'ClassDeclaration') && stmt.id) return [stmt.id.name];
    return [];
  })];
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
  const visit = (value: unknown, hidden: ReadonlySet<string>): void => {
    if (Array.isArray(value)) return value.forEach((v) => visit(v, hidden));
    if (!isNode(value)) return;
    const n = value;
    const inner = scopeNames(n);
    const scope = inner.length === 0 ? hidden : new Set([...hidden, ...inner]);
    const add = (names: string[]) => names.forEach((name) => scope.has(name) || out.add(name));
    if (n.type === 'AssignmentExpression') add(patternNames(n.left as t.LVal));
    else if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') add([n.argument.name]);
    else if (n.type === 'ForInStatement' || n.type === 'ForOfStatement') {
      add(n.left.type !== 'VariableDeclaration' ? patternNames(n.left) : n.left.kind === 'var' ? n.left.declarations.flatMap((d) => patternNames(d.id)) : []);
    } else if (n.type === 'VariableDeclaration' && n.kind === 'var') {
      add(n.declarations.filter((d) => d.init && !top.has(d)).flatMap((d) => patternNames(d.id)));
    }
    for (const child of childrenOf(n)) visit(child, scope);
  };
  visit(program, new Set());
  return out;
}

export function patternNames(node: t.LVal | t.ObjectProperty['value'] | null | undefined): string[] {
  switch (node?.type) {
    case 'Identifier':
      return [node.name];
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSTypeAssertion':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      return patternNames(node.expression as t.LVal);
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
