import { readFileSync } from 'node:fs';
import type { ParseResult, Program } from 'oxc-parser';
import { literalArg, nameOf, type Node } from './gens.ts';
import { parseChunk } from './parse.ts';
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

/** The namespace the `scopedIcon` call behind the exported `icon` names, or the first call to name one when none is. */
function calledNamespace({ program }: ParseResult): string | undefined {
  const aliases = scopedAliases(program);
  const exported = new Set<string>();
  for (const node of program.body) {
    if (node.type !== 'ExportNamedDeclaration' || node.source) continue;
    for (const e of node.specifiers) if (nameOf(e.exported) === 'icon') exported.add(nameOf(e.local) ?? '');
  }
  if (exported.size === 0) exported.add('icon');
  const calls: Node[] = [];
  let bound: Node | undefined;
  walk(program, {
    CallExpression(node) {
      const call = scopedCall(node as unknown as Node, aliases);
      if (call) calls.push(call);
    },
    VariableDeclarator(node) {
      if (node.id.type === 'Identifier' && exported.has(node.id.name)) bound ??= scopedCall(node.init as unknown as Node | null, aliases);
    },
    AssignmentExpression(node) {
      if (node.left.type === 'MemberExpression' && calledName(node.left as unknown as Node) === 'icon') bound ??= scopedCall(node.right as unknown as Node, aliases);
    },
  });
  if (bound) return literalArg(bound.arguments as Node[]);
  return calls.map((c) => literalArg(c.arguments as Node[])).find((ns) => ns !== undefined);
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
    const parsed = parseChunk(code, genFile);
    last = { code, called: 'error' in parsed ? undefined : calledNamespace(parsed) };
    parses.set(genFile, last);
  }
  if (last.called !== undefined) return { namespace: last.called, from: [genFile] };
  return { namespace: tableBeside(genFile, unreadable)?.table.namespace, from: [genFile, tableFileBeside(genFile)] };
}
