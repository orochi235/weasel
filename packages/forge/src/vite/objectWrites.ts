import type * as t from '@babel/types';
import { type Bindings, uncast } from './ast.ts';
import { memberOf, membersTaken } from './freeNames.ts';
import { type Scope, shadowed } from './nativeExports.ts';
import { insideOf, literalSteps, objectCall, type ObjectWrites, reach, type Step, UNREAD, type Write } from './objectParts.ts';
import { bindingsOf, patternNames, walkScoped } from './topLevel.ts';

export const noWrites = (): ObjectWrites => ({ made: new Map(), later: new Map(), recorded: new Set() });

/** `object`'s member `value`, read as `from` runs. */
const memberAt = (object: t.Node, value: string, { start }: t.Node): t.Node =>
  ({ type: 'MemberExpression', object, property: { type: 'StringLiteral', value }, computed: true, start }) as t.MemberExpression;

/** Each name `program`'s top-level `const`s destructure off an object, as the member it takes. */
export function takenMembers(program: t.Program): Map<string, t.Node> {
  const taken = new Map<string, t.Node>();
  for (const stmt of program.body) {
    const decl = declarationOf(stmt);
    for (const d of decl?.type === 'VariableDeclaration' && decl.kind === 'const' ? decl.declarations : []) {
      if (d.id.type !== 'ObjectPattern' || !d.init) continue;
      for (const { members, target } of membersTaken(d.id)) {
        if (target.type !== 'Identifier' || members.length === 0) continue;
        taken.set(target.name, members.reduce((object, value) => memberAt(object, value, d), d.init as t.Node));
      }
    }
  }
  return taken;
}

/** The declaration `stmt` makes, exported or not. */
const declarationOf = (stmt: t.Statement): t.Node | null | undefined => (stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt);

/** The step assigning `value` to `left` makes. */
const assignedStep = (left: t.MemberExpression, value: t.Node): Step => {
  const key = memberOf(left) ?? undefined;
  return { kind: key === '__proto__' && !left.computed ? 'proto' : 'member', key, node: value };
};

/** The names `decl` declares. */
function namesOf(decl: t.Node): string[] {
  if (decl.type === 'VariableDeclaration') return decl.declarations.flatMap((d) => patternNames(d.id));
  return 'id' in decl && decl.id?.type === 'Identifier' ? [decl.id.name] : [];
}

/** What `step` may set when nothing can say whether it has run, or with what. */
const mayMake = (step: Step): Step[] => {
  if (step.kind === 'member') return [{ ...step, node: UNREAD }];
  const source = step.kind === 'spread' ? uncast(step.node) : undefined;
  return source?.type === 'ObjectExpression' ? literalSteps(source).flatMap(mayMake) : [{ kind: 'member', key: undefined, node: UNREAD }];
};

/** Whether `node` names an object rather than making one, which nothing else then holds. */
const names = (node: t.Node): boolean => ['Identifier', 'MemberExpression'].includes(uncast(node)?.type ?? '');

/** Fills `file.writes` with what `program`, whose top level `file` reads, does to its objects after they are made. */
export function recordWrites(program: t.Program, file: Scope): void {
  const { made, later, recorded } = file.writes;
  /** The assignments whose steps are in `made`. */
  const assigned = new Set<t.Node>();
  const add = (on: string | t.Node | undefined, write: Write) => {
    if (on !== undefined) made.set(on, [...(made.get(on) ?? []), write]);
  };

  /** Records what evaluating `expr` at the top level does, in order. */
  const record = (expr: t.Node | null | undefined, scope: Scope, inside?: Bindings): void => {
    const node = uncast(expr ?? undefined);
    const put = (target: t.Node, steps: readonly Step[], from: t.Node) => {
      const { name, node: held } = reach(target, scope);
      for (const step of steps) add(name ?? held, { step, start: from.start ?? 0, end: from.end ?? 0, ...(inside && { inside }) });
    };
    if (node?.type === 'AssignmentExpression' && node.operator === '=') {
      record(node.right, scope, inside);
      const left = uncast(node.left);
      if (left?.type !== 'MemberExpression') return;
      put(left.object, [assignedStep(left, node.right)], node);
      assigned.add(node);
    }
    const call = node?.type === 'CallExpression' ? objectCall(node, scope) : undefined;
    if (!node || !call || call.creates || call.target === UNREAD) return;
    record(call.target, scope, inside);
    put(call.target, call.steps, node);
    recorded.add(node);
  };

  /** Records each name `ns` exports as a member of `on`, the binding of its name, and what its own statements do. */
  const recordNamespace = (ns: t.TSModuleDeclaration, on: t.Node | undefined, outer?: Bindings): void => {
    const { body } = ns;
    if (!body) return;
    // `namespace A.B {}` is a `B` that `A` exports.
    const dotted = { type: 'ExportNamedDeclaration', declaration: body, specifiers: [] } as unknown as t.Statement;
    const statements = body.type === 'TSModuleBlock' ? body.body : [dotted];
    const own = bindingsOf({ type: 'Program', body: statements } as t.Program, file.wrappers);
    const inside: Bindings = new Map([...(outer ?? []), ...own]);
    const at = { start: ns.start ?? 0, end: ns.end ?? 0, inside };
    for (const stmt of statements) {
      const decl = declarationOf(stmt);
      if (stmt.type !== 'ExportNamedDeclaration' || !decl || ('declare' in decl && decl.declare)) continue;
      for (const name of namesOf(decl)) if (own.has(name)) add(on, { step: { kind: 'member', key: name, node: own.get(name) as t.Node }, ...at });
    }
    recordBlock(statements, insideOf(file, inside), inside);
  };

  const recordBlock = (statements: readonly t.Statement[], scope: Scope, inside?: Bindings): void => {
    for (const stmt of statements) {
      const decl = declarationOf(stmt);
      if (decl?.type === 'ExpressionStatement') record(decl.expression, scope, inside);
      else if (decl?.type === 'VariableDeclaration' && !decl.declare) for (const d of decl.declarations) record(d.init, scope, inside);
      else if (stmt.type === 'ExportDefaultDeclaration') record(stmt.declaration, scope, inside);
      else if (decl?.type === 'TSModuleDeclaration' && !decl.declare && decl.id.type === 'Identifier') recordNamespace(decl, scope.bindings.get(decl.id.name), inside);
    }
  };
  recordBlock(program.body, file);

  /** The object `node` changes other than by a step already recorded, and what it may do to it. */
  const changeIn = (node: t.Node, scope: Scope): { target: t.Node; steps: Step[] } | undefined => {
    const deleted = node.type === 'UnaryExpression' && node.operator === 'delete' ? node.argument : undefined;
    const left = uncast(node.type === 'AssignmentExpression' ? node.left : deleted);
    if (left?.type === 'MemberExpression' && !assigned.has(node)) return { target: left.object, steps: [assignedStep(left, UNREAD)] };
    return node.type === 'CallExpression' && !recorded.has(node) ? objectCall(node, scope) : undefined;
  };
  walkScoped(program, (node, hidden) => {
    if (node.type !== 'AssignmentExpression' && node.type !== 'UnaryExpression' && node.type !== 'CallExpression') return;
    const scope = shadowed(file, [...hidden]);
    const change = changeIn(node, scope);
    if (!change || !names(change.target)) return;
    const { name, node: held } = reach(change.target, scope);
    if (name === undefined && held) later.set(held, [...(later.get(held) ?? []), ...change.steps.flatMap(mayMake)]);
  });
}
