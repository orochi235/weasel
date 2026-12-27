import { parse } from '@babel/parser';
import type * as t from '@babel/types';
import { parserPluginsFor, uncast } from './ast.ts';
import { DEFAULT_LOCAL, patternNames } from './topLevel.ts';
import { freeNames, keyName, membersTaken, type Path, pathOf } from './freeNames.ts';

export interface Import {
  spec: string;
  /** `*` for a namespace import or re-export. */
  imported: string;
}

type Export = { kind: 'local'; local: string } | { kind: 'from'; spec: string; imported: string };

export interface ModuleInfo {
  imports: Map<string, Import>;
  exports: Map<string, Export>;
  stars: string[];
  /** Per top-level binding, the names its declaration refers to and does not declare itself. */
  refs: Map<string, Set<string>>;
  /** Per top-level binding, each use its declaration makes of a name it does not declare, as `freeNames` records it. */
  uses: Map<string, Map<string, Path>>;
  /** `const a = b`: each top-level const bound to nothing but another name, to that name. */
  aliases: Map<string, string>;
  /** `const a = b.c` or `const { c: a } = b`: each top-level const bound to a member of a name, to that path. */
  picks: Map<string, Path>;
  /** Per top-level binding, the members `Object.assign(x, { a: b })` or `x.a = b` give it, to the names they are. */
  members: Map<string, Map<string, string>>;
}

type MemberBindings = { aliases: ModuleInfo['aliases']; refs: ModuleInfo['refs']; imports: ModuleInfo['imports'] };

/** `local` in `mod` through `const a = b` aliases, to the top-level binding or import it stands for. */
export function unaliased(mod: MemberBindings, local: string): string {
  let name = local;
  for (let depth = 0; depth < 32; depth++) {
    const next = mod.aliases.get(name);
    if (next === undefined || next === local || !(mod.refs.has(next) || mod.imports.has(next))) break;
    name = next;
  }
  return name;
}

/** The import `local` in `mod` comes from, through const aliases and the members a const picks; none for a local. */
export function importBehind(mod: ModuleInfo, local: string): Import | undefined {
  let name = unaliased(mod, local);
  for (let depth = 0; depth < 32 && !mod.imports.has(name); depth++) {
    const from = mod.picks.get(name)?.[0];
    if (from === undefined) return undefined;
    name = unaliased(mod, from);
  }
  return mod.imports.get(name);
}

/** What a top-level declaration records about the bindings it declares. */
interface Declarer {
  declare(name: string, node: t.Node | null | undefined): void;
  /** Records the members `expr` assigns, to its target and to `owner`, the binding `expr` is the value of. */
  assign(expr: t.Node | null | undefined, owner?: string): void;
  aliases: Map<string, string>;
  picks: Map<string, Path>;
}

/** Declares the names one top-level `var`, `let` or `const` binds, and answers them. */
function declareVariables(decl: t.VariableDeclaration, to: Declarer): string[] {
  return decl.declarations.flatMap((d) => {
    if (d.id.type === 'Identifier') {
      to.declare(d.id.name, d.init);
      to.assign(d.init, d.id.name);
      const path = decl.kind === 'const' ? pathOf(d.init) : null;
      if (path?.length === 1) to.aliases.set(d.id.name, path[0]);
      else if (path) to.picks.set(d.id.name, path);
      return [d.id.name];
    }
    const names = patternNames(d.id);
    for (const name of names) to.declare(name, d);
    // Never a `let` or `var`, which a later assignment may rebind.
    const from = decl.kind === 'const' && d.id.type === 'ObjectPattern' ? pathOf(d.init) : null;
    if (from && d.id.type === 'ObjectPattern') {
      for (const { members, target } of membersTaken(d.id)) {
        if (target.type === 'Identifier' && members.length > 0) to.picks.set(target.name, [...from, ...members]);
      }
    }
    return names;
  });
}

/** Records the value bindings an import declaration makes. */
function recordImport(stmt: t.ImportDeclaration, imports: Map<string, Import>): void {
  if (stmt.importKind === 'type') return;
  for (const spec of stmt.specifiers) {
    if (spec.type === 'ImportSpecifier' && spec.importKind === 'type') continue;
    const imported =
      spec.type === 'ImportNamespaceSpecifier' ? '*' : spec.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(spec.imported);
    imports.set(spec.local.name, { spec: stmt.source.value, imported });
  }
}

/** What `code`, the source of `file`, imports, exports and declares at its top level. */
export function moduleInfo(code: string, file: string): ModuleInfo {
  const program = parse(code, { sourceType: 'module', plugins: parserPluginsFor(file) }).program;
  const imports = new Map<string, Import>();
  const exports = new Map<string, Export>();
  const stars: string[] = [];
  const refs = new Map<string, Set<string>>();
  const aliases = new Map<string, string>();
  const picks = new Map<string, Path>();
  /** A merged enum or namespace, or a repeated `var`, refers to what each of its declarations does. */
  const uses = new Map<string, Map<string, Path>>();
  const declare = (name: string, node: t.Node | null | undefined) => {
    const held = refs.get(name) ?? new Set<string>();
    const read = uses.get(name) ?? new Map<string, Path>();
    for (const ref of node ? freeNames(node, read) : []) held.add(ref);
    refs.set(name, held);
    uses.set(name, read);
  };
  const assignments: { owner: string; members: [string, string][] }[] = [];
  const assign = (expr: t.Node | null | undefined, owner?: string) => {
    const found = expr ? assignedMembers(expr) : null;
    if (!found) return;
    for (const name of new Set([found.target, owner])) {
      if (!name) continue;
      assignments.push({ owner: name, members: found.members });
    }
  };

  const declareStatement = (decl: t.Node | null | undefined): string[] => {
    if (!decl) return [];
    switch (decl.type) {
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
        if (!decl.id || decl.declare) return [];
        declare(decl.id.name, decl);
        return [decl.id.name];
      case 'VariableDeclaration':
        return decl.declare ? [] : declareVariables(decl, { declare, assign, aliases, picks });
      case 'TSEnumDeclaration':
      case 'TSModuleDeclaration':
        if (decl.declare || decl.id.type !== 'Identifier') return [];
        declare(decl.id.name, decl);
        return [decl.id.name];
      default:
        return [];
    }
  };

  for (const stmt of program.body) {
    switch (stmt.type) {
      case 'ImportDeclaration':
        recordImport(stmt, imports);
        break;
      case 'ExportNamedDeclaration':
        if (stmt.exportKind === 'type') break;
        for (const name of declareStatement(stmt.declaration)) exports.set(name, { kind: 'local', local: name });
        for (const spec of stmt.specifiers) {
          if (spec.type === 'ExportNamespaceSpecifier' && stmt.source) {
            exports.set(nameOf(spec.exported), { kind: 'from', spec: stmt.source.value, imported: '*' });
          }
          if (spec.type === 'ExportSpecifier' && spec.exportKind === 'type') continue;
          if (spec.type !== 'ExportSpecifier') continue;
          const exported = nameOf(spec.exported);
          const local = nameOf(spec.local);
          exports.set(exported, stmt.source ? { kind: 'from', spec: stmt.source.value, imported: local } : { kind: 'local', local });
        }
        break;
      case 'ExportAllDeclaration':
        if (stmt.exportKind !== 'type') stars.push(stmt.source.value);
        break;
      case 'ExportDefaultDeclaration': {
        const decl = stmt.declaration as t.ExportDefaultDeclaration['declaration'] | t.TSInterfaceDeclaration;
        if (decl.type === 'TSInterfaceDeclaration' || decl.type === 'TSDeclareFunction') break;
        const named = (decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') && decl.id ? decl.id.name : null;
        const bare = named ? null : bareName(decl);
        if (named) declare(named, decl);
        else if (bare) {
          exports.set('default', { kind: 'local', local: bare });
          break;
        } else {
          declare(DEFAULT_LOCAL, decl);
          assign(decl, DEFAULT_LOCAL);
        }
        exports.set('default', { kind: 'local', local: named ?? DEFAULT_LOCAL });
        break;
      }
      case 'ExpressionStatement':
        assign(stmt.expression);
        break;
      default:
        declareStatement(stmt);
    }
  }
  // A const holding a member of a namespace import, taken through any alias, binds what a named import of it would.
  for (const [local, [from, imported, ...deeper]] of picks) {
    const ns = imports.get(unaliased({ aliases, imports, refs }, from));
    if (ns?.imported !== '*' || imported === undefined || deeper.length > 0 || imports.has(local)) continue;
    imports.set(local, { spec: ns.spec, imported });
  }
  const members = canonicalMembers({ aliases, imports, refs }, assignments);
  return { imports, exports, stars, refs, uses, aliases, picks, members };
}

function canonicalMembers(bindings: MemberBindings, assignments: { owner: string; members: [string, string][] }[]) {
  const byOwner = new Map<string, Map<string, string>>();
  for (const assignment of assignments) {
    const owner = unaliased(bindings, assignment.owner);
    const members = byOwner.get(owner) ?? new Map<string, string>();
    for (const [member, local] of assignment.members) members.set(member, local);
    byOwner.set(owner, members);
  }
  return byOwner;
}

/**
 * The binding `expr` gives members, and each member to the name it is: `Object.assign(x, { a: b, c })` or `x.a = b`.
 * Null for anything else; a member whose value is not a bare name is left out.
 */
function assignedMembers(expr: t.Node): { target: string | null; members: [string, string][] } | null {
  if (expr.type === 'AssignmentExpression') {
    const { left, right, operator } = expr;
    if (operator !== '=' || left.type !== 'MemberExpression' || left.object.type !== 'Identifier') return null;
    const key = left.property;
    const member = key.type === 'Identifier' && !left.computed ? key.name : key.type === 'StringLiteral' ? key.value : null;
    const local = bareName(right);
    return member !== null && local ? { target: left.object.name, members: [[member, local]] } : null;
  }
  if (expr.type !== 'CallExpression' || !isObjectAssign(expr.callee)) return null;
  const [target, ...sources] = expr.arguments;
  if (!target || target.type === 'SpreadElement' || target.type === 'ArgumentPlaceholder') return null;
  const found: [string, string][] = [];
  for (const source of sources) {
    if (source.type !== 'ObjectExpression') continue;
    for (const p of source.properties) {
      if (p.type !== 'ObjectProperty' || !isExpression(p.value)) continue;
      const member = keyName(p);
      const local = bareName(p.value);
      if (member !== null && local) found.push([member, local]);
    }
  }
  return { target: bareName(target), members: found };
}

const isObjectAssign = (callee: t.Node): boolean =>
  callee.type === 'MemberExpression' &&
  !callee.computed &&
  callee.object.type === 'Identifier' &&
  callee.object.name === 'Object' &&
  callee.property.type === 'Identifier' &&
  callee.property.name === 'assign';

const isExpression = (node: t.Node): node is t.Expression => !node.type.endsWith('Pattern') && node.type !== 'RestElement';

/** The name `expr` is, through parentheses and type-only wrappers, or null when it is anything else. */
function bareName(expr: t.Node): string | null {
  const node = uncast(expr) ?? expr;
  return node.type === 'Identifier' ? node.name : null;
}

function nameOf(node: t.Identifier | t.StringLiteral): string {
  return node.type === 'Identifier' ? node.name : node.value;
}
