import { parse } from '@babel/parser';
import type * as t from '@babel/types';
import { parserPluginsFor, uncast } from './ast.ts';
import { DEFAULT_LOCAL, patternNames } from './topLevel.ts';
import { freeNames } from './freeNames.ts';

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
  /** Per top-level binding, the members its declaration reads off a name it does not declare, as `Parts.Item`. */
  memberRefs: Map<string, Set<string>>;
  /** `const a = b`: each top-level const bound to nothing but another name, to that name. */
  aliases: Map<string, string>;
  /** Per top-level binding, the members `Object.assign(x, { a: b })` or `x.a = b` give it, to the names they are. */
  members: Map<string, Map<string, string>>;
}

/** `const { a: b } = ns`: a name destructured off a top-level identifier, which may be a namespace import; never a
 *  `let` or `var`, which a later assignment may rebind. */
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

interface Pick {
  local: string;
  from: string;
  imported: string;
}

/** What a top-level declaration records about the bindings it declares. */
interface Declarer {
  declare(name: string, node: t.Node | null | undefined): void;
  /** Records the members `expr` assigns, to its target and to `owner`, the binding `expr` is the value of. */
  assign(expr: t.Node | null | undefined, owner?: string): void;
  aliases: Map<string, string>;
  picked: Pick[];
}

/** Declares the names one top-level `var`, `let` or `const` binds, and answers them. */
function declareVariables(decl: t.VariableDeclaration, to: Declarer): string[] {
  return decl.declarations.flatMap((d) => {
    if (d.id.type === 'Identifier') {
      to.declare(d.id.name, d.init);
      to.assign(d.init, d.id.name);
      const target = decl.kind === 'const' && d.init ? bareName(d.init) : null;
      if (target) to.aliases.set(d.id.name, target);
      const read = decl.kind === 'const' && d.init ? memberRead(d.init) : null;
      if (read) to.picked.push({ local: d.id.name, ...read });
      return [d.id.name];
    }
    const names = patternNames(d.id);
    for (const name of names) to.declare(name, d);
    if (decl.kind === 'const' && d.id.type === 'ObjectPattern' && d.init?.type === 'Identifier') {
      for (const p of d.id.properties) {
        if (p.type !== 'ObjectProperty' || p.value.type !== 'Identifier') continue;
        const imported = keyName(p);
        if (imported !== null) to.picked.push({ local: p.value.name, from: d.init.name, imported });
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
  const picked: Pick[] = [];
  /** A merged enum or namespace, or a repeated `var`, refers to what each of its declarations does. */
  const memberRefs = new Map<string, Set<string>>();
  const declare = (name: string, node: t.Node | null | undefined) => {
    const held = refs.get(name) ?? new Set<string>();
    const read = memberRefs.get(name) ?? new Set<string>();
    for (const ref of node ? freeNames(node, read) : []) held.add(ref);
    refs.set(name, held);
    memberRefs.set(name, read);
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
        return decl.declare ? [] : declareVariables(decl, { declare, assign, aliases, picked });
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
  // Destructuring a namespace import binds what a named import of the same members would.
  for (const { local, from, imported } of picked) {
    const ns = imports.get(from);
    if (ns?.imported === '*' && !imports.has(local)) imports.set(local, { spec: ns.spec, imported });
  }
  const members = canonicalMembers({ aliases, imports, refs }, assignments);
  return { imports, exports, stars, refs, memberRefs, aliases, members };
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

/** `ns.a` or `ns['a']`, through parentheses and type-only wrappers: the identifier read and the member; else null. */
function memberRead(expr: t.Node): { from: string; imported: string } | null {
  const node = uncast(expr) ?? expr;
  if (node.type !== 'MemberExpression' || node.object.type !== 'Identifier') return null;
  const key = node.property;
  const imported = !node.computed && key.type === 'Identifier' ? key.name : key.type === 'StringLiteral' ? key.value : null;
  return imported === null ? null : { from: node.object.name, imported };
}

/** The member a destructured property names: a plain or quoted key, or a computed one that is a literal; else null. */
function keyName({ key, computed }: t.ObjectProperty): string | null {
  if (key.type === 'StringLiteral' || key.type === 'NumericLiteral') return String(key.value);
  if (key.type === 'TemplateLiteral' && key.expressions.length === 0) return key.quasis[0]?.value.cooked ?? null;
  return key.type === 'Identifier' && !computed ? key.name : null;
}

function nameOf(node: t.Identifier | t.StringLiteral): string {
  return node.type === 'Identifier' ? node.name : node.value;
}
