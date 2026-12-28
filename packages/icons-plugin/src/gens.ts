import type { ImportDeclaration, ImportSpecifier, ParseResult } from 'oxc-parser';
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
export type GenUse = (
    | { readonly spec: string; readonly kind: 'import-statement'; readonly node: ImportDeclaration }
    | { readonly spec: string; readonly kind: LoadKind; readonly node?: undefined; readonly unfollowed: string | undefined }
) & {
  /** Whether only the file the specifier resolves to can say it is an icons.gen module: it takes `icon` from another spelling. */
  readonly probe?: boolean;
};

/** Whether an import's specifier binds the module's export named `icon` as a value. */
export const takesIcon = (e: ImportDeclaration['specifiers'][number]): e is ImportSpecifier =>
  e.type === 'ImportSpecifier' && e.importKind !== 'type' && nameOf(e.imported) === 'icon';

/** Every place `parsed` loads an icons.gen module, or takes `icon` from one it may be. A type-only import or re-export loads nothing. */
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
      if (icon && !ICONS_GEN.test(node.source.value)) uses.push({ spec: node.source.value, kind: 'import-statement', unfollowed: 're-export', probe: true });
    }
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type') continue;
    if (typeOnly(node.specifiers.map((e) => (e.type === 'ImportSpecifier' ? e.importKind : undefined)))) continue;
    const probe = !ICONS_GEN.test(node.source.value);
    if (probe && !node.specifiers.some(takesIcon)) continue;
    uses.push({ spec: node.source.value, kind: 'import-statement', node, probe });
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

const spellsGen = (text: string) => text.includes('icons.gen');
/** `icon` as an import or export list ends a name: before a comma, a brace, an `as`, or a comment. Most modules saying "icon" never do. */
const listsIcon = (text: string) => /\bicon["']?\s*(?:[,}/]|as\b)/.test(text) && text.includes('from');

/** `code` parsed, with its uses of icons.gen modules, or `undefined` when its text has no import that could be one. */
export function readGens(code: string, id: string, lang?: Lang | readonly Lang[]): GenSource | undefined {
  // A specifier or a name can be spelled with escapes.
  const escaped = code.includes('\\') ? unescape(code) : code;
  const spelled = spellsGen(code) || spellsGen(escaped);
  if (!spelled && !listsIcon(code) && !listsIcon(escaped)) return undefined;
  const parsed = parseModule(code, id, lang);
  // A module that will not parse and names no icons.gen is most likely none of this plugin's business.
  if ('error' in parsed) return spelled ? parsed : undefined;
  const uses = genUses(parsed);
  return uses.length > 0 ? { parsed, uses } : undefined;
}
