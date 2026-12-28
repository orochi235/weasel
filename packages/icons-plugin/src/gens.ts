import type { ImportDeclaration, ParseResult } from 'oxc-parser';
import { unescape } from './literal.ts';
import { parseModule, type Lang } from './parse.ts';
import { unshadowedUses, unwrapped } from './scope.ts';
import { walk } from './walk.ts';

export const SOURCE = /\.[cm]?[jt]sx?$/;
/** A specifier whose last segment is `icons.gen`, with or without a source extension, behind an alias mark such as `#` or `~` or not. */
const ICONS_GEN = /(?:^|\/)[#~]?icons\.gen(?:\.[cm]?[jt]sx?)?$/;

export interface Node {
  readonly type: string;
  readonly start: number;
  readonly end: number;
  readonly [key: string]: unknown;
}

/** The string a call's lone argument spells, when it is a literal, asserted to a type or not. */
export function literalArg(args: readonly Node[]): string | undefined {
  if (args.length !== 1) return undefined;
  const arg = unwrapped(args[0]!);
  if (arg.type === 'Literal' && typeof arg.value === 'string') return arg.value;
  const quasis = arg.quasis as { value: { cooked: string | null } }[] | undefined;
  if (arg.type === 'TemplateLiteral' && quasis?.length === 1) return quasis[0]!.value.cooked ?? undefined;
  return undefined;
}

/** The name an import or export specifier's side gives, quoted or not. */
export const nameOf = (n: { type: string; name?: string; value?: unknown }) => (n.type === 'Identifier' ? n.name : String(n.value));

/** How a module is loaded, in the bundlers' own words. */
export type LoadKind = 'import-statement' | 'dynamic-import' | 'require-call';

/** One place a module loads an icons.gen module: an import, or another form, named where it takes `icon` out of reach. */
export type GenUse =
  | { readonly spec: string; readonly kind: 'import-statement'; readonly node: ImportDeclaration }
  | { readonly spec: string; readonly kind: LoadKind; readonly node?: undefined; readonly unfollowed: string | undefined };

/** Every place `parsed` loads an icons.gen module. A type-only import or re-export loads nothing. */
function genUses(parsed: ParseResult): GenUse[] {
  const uses: GenUse[] = [];
  const add = (kind: LoadKind, spec: string | undefined, unfollowed: string | undefined) => {
    if (spec !== undefined && ICONS_GEN.test(spec)) uses.push({ spec, kind, unfollowed });
  };
  const typeOnly = (kinds: (string | null | undefined)[]) => kinds.length > 0 && kinds.every((k) => k === 'type');
  for (const node of parsed.program.body) {
    if (node.type === 'ExportAllDeclaration' && node.exportKind !== 'type') add('import-statement', node.source.value, 're-export');
    if (node.type === 'ExportNamedDeclaration' && node.source && node.exportKind !== 'type' && !typeOnly(node.specifiers.map((e) => e.exportKind))) {
      const icon = node.specifiers.some((e) => e.exportKind !== 'type' && nameOf(e.local) === 'icon');
      add('import-statement', node.source.value, icon ? 're-export' : undefined);
    }
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type' || !ICONS_GEN.test(node.source.value)) continue;
    if (typeOnly(node.specifiers.map((e) => (e.type === 'ImportSpecifier' ? e.importKind : undefined)))) continue;
    uses.push({ spec: node.source.value, kind: 'import-statement', node });
  }
  walk(parsed.program, {
    ImportExpression: (node) => add('dynamic-import', literalArg([node.source as unknown as Node]), 'dynamic import'),
    // `import gen = require('./icons.gen')`, exported or not; `import type gen = require(…)` loads nothing.
    TSImportEqualsDeclaration(node) {
      const ref = node.moduleReference;
      if (node.importKind !== 'type' && ref.type === 'TSExternalModuleReference') add('require-call', ref.expression.value, 'require');
    },
  });
  unshadowedUses(parsed.program, new Set(['require']), (node) => add('require-call', literalArg(node.arguments as Node[]), 'require'), () => {}, true);
  return uses;
}

/** A module that may load an icons.gen module, parsed. */
export type GenSource = { readonly parsed: ParseResult; readonly uses: readonly GenUse[] } | { readonly error: string };

/** `code` parsed, with its uses of icons.gen modules, or `undefined` when it spells no such name. */
export function readGens(code: string, id: string, lang?: Lang): GenSource | undefined {
  if (!code.includes('icons.gen') && !(code.includes('\\') && unescape(code).includes('icons.gen'))) return undefined;
  const parsed = parseModule(code, id, lang);
  return 'error' in parsed ? parsed : { parsed, uses: genUses(parsed) };
}
