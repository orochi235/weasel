import { readFileSync } from 'node:fs';
import type { ParseResult, Program } from 'oxc-parser';
import { literalArg, nameOf, type Node } from './gens.ts';
import { parseModule } from './parse.ts';
import { unwrapped } from './scopeNodes.ts';
import { tableBeside, tableFileBeside, type Unreadable } from './tables.ts';
import { walk } from './walk.ts';

/** The name a callee ends in, however a compiler spelled it: `scopedIcon`, `icons_1.scopedIcon`, `(0, icons_1.scopedIcon)`. */
function calledName(callee: Node): string | undefined {
  const n = unwrapped(callee);
  if (n.type === 'SequenceExpression') return calledName((n.expressions as Node[]).at(-1)!);
  if (n.type === 'MemberExpression') return n.computed ? literalArg([n.property as Node]) : (n.property as { name?: string }).name;
  return n.type === 'Identifier' ? (n.name as string) : undefined;
}

/**
 * The local names `scopedIcon` is bound to under another spelling: `import { scopedIcon as scope }`, or
 * `const { scopedIcon: scope } = require(…)`.
 */
function scopedAliases(program: Program): Set<string> {
  const out = new Set<string>();
  for (const node of program.body) {
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type') continue;
    for (const e of node.specifiers) if (e.type === 'ImportSpecifier' && e.importKind !== 'type' && nameOf(e.imported) === 'scopedIcon') out.add(e.local.name);
  }
  walk(program, {
    VariableDeclarator(node) {
      const init = node.init ? unwrapped(node.init as unknown as Node) : undefined;
      if (node.id.type !== 'ObjectPattern' || init?.type !== 'CallExpression' || calledName(init.callee as Node) !== 'require') return;
      for (const p of node.id.properties) {
        if (p.type !== 'Property' || p.computed || p.value.type !== 'Identifier') continue;
        if (nameOf(p.key as { type: string; name?: string; value?: unknown }) === 'scopedIcon') out.add(p.value.name);
      }
    },
  });
  return out;
}

/** `node` as a `scopedIcon(…)` call, which a bundler can have renamed `scopedIcon$1`, or through a local `aliases` holds. */
function scopedCall(node: Node | null | undefined, aliases: ReadonlySet<string>): Node | undefined {
  const call = node ? unwrapped(node) : undefined;
  if (call?.type !== 'CallExpression') return undefined;
  const name = calledName(call.callee as Node) ?? '';
  return /^scopedIcon[\w$]*$/.test(name) || (unwrapped(call.callee as Node).type === 'Identifier' && aliases.has(name)) ? call : undefined;
}

function moduleBindings(program: Program) {
  const initializers = new Map<string, Node>();
  let exportedIcon: string | undefined;
  for (const statement of program.body) {
    const named = statement.type === 'ExportNamedDeclaration' && statement.exportKind !== 'type' ? statement : undefined;
    for (const specifier of named?.specifiers ?? []) {
      if (specifier.exportKind !== 'type' && nameOf(specifier.exported) === 'icon') {
        exportedIcon = named?.source ? '' : nameOf(specifier.local);
      }
    }
    const declaration = named ? named.declaration : statement;
    if (declaration?.type !== 'VariableDeclaration') continue;
    for (const { id, init } of declaration.declarations) {
      if (id.type !== 'Identifier') continue;
      if (named && id.name === 'icon') exportedIcon = id.name;
      if (init) initializers.set(id.name, init as unknown as Node);
    }
  }
  return { initializers, exportedIcon };
}

function isExports(node: Node): boolean {
  const object = unwrapped(node);
  if (object.type === 'Identifier') return object.name === 'exports';
  if (object.type !== 'MemberExpression' || calledName(object) !== 'exports') return false;
  const base = unwrapped(object.object as Node);
  return base.type === 'Identifier' && base.name === 'module';
}

/** The namespace the exported `icon` binds, or the first call to name one when the binding is indirect. */
function calledNamespace({ program }: ParseResult): string | undefined {
  const aliases = scopedAliases(program);
  const { initializers, exportedIcon } = moduleBindings(program);
  let commonJS: Node | undefined;
  let fallback: string | undefined;
  walk(program, {
    CallExpression(node) {
      if (fallback !== undefined) return;
      const call = scopedCall(node as unknown as Node, aliases);
      if (call) fallback = literalArg(call.arguments as Node[]);
    },
    AssignmentExpression(node) {
      if (exportedIcon !== undefined || node.operator !== '=' || node.left.type !== 'MemberExpression') return;
      if (calledName(node.left as unknown as Node) === 'icon' && isExports(node.left.object as unknown as Node)) {
        commonJS ??= scopedCall(node.right as unknown as Node, aliases);
      }
    },
  });
  const local = scopedCall(initializers.get(exportedIcon ?? 'icon'), aliases);
  const bound = commonJS ?? local;
  return bound ? literalArg(bound.arguments as Node[]) : fallback;
}

/** Each generated module's namespace as last parsed, with the source it was parsed from. */
const parses = new Map<string, { readonly code: string; readonly called: string | undefined }>();

/**
 * The namespace a generated icons.gen module binds, read from its scopedIcon call, else from the table beside it.
 * `from` is every file that decided it.
 */
export function namespaceIn(genFile: string, unreadable?: Unreadable): { readonly namespace: string | undefined; readonly from: readonly string[] } {
  const code = readFileSync(genFile, 'utf8');
  let last = parses.get(genFile);
  if (last?.code !== code) {
    const parsed = parseModule(code, genFile);
    last = { code, called: 'error' in parsed ? undefined : calledNamespace(parsed) };
    parses.set(genFile, last);
  }
  if (last.called !== undefined) return { namespace: last.called, from: [genFile] };
  return { namespace: tableBeside(genFile, unreadable)?.table.namespace, from: [genFile, tableFileBeside(genFile)] };
}
