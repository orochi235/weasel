import { basename, relative, sep } from 'node:path';
import type ts from 'typescript';
import type { ApiInherited, ApiMember, ApiProp, ApiRef, ApiTable } from '../story/api.ts';
import { propsOf } from './componentProps.ts';
import { packageNameOf, packageRootOf } from './packageName.ts';
import { addTypeDef, addTypeDefs, createTypeDefs } from './typeDefs.ts';

/** What reading one story file's component API needs. */
export interface ApiReading {
  tsm: typeof ts;
  checker: ts.TypeChecker;
  at: ts.SourceFile;
  /** True for a file whose declarations are inherited rather than listed: the platform's, or a skipped package's. */
  skipped: (file: string) => boolean;
  /** True for a file of the platform's own: React's types or TypeScript's libraries. */
  platform: (file: string) => boolean;
}

/** An API as read, with the project files it is declared in, which the plugin watches and the page never sees. */
export type ReadApi = ApiTable & {
  sources: string[];
  /** The component's declared name and the file it is declared in, by which TypeDoc's output is searched. */
  component?: { name: string; file: string };
};

const RESERVED = new Set(['ref', 'key']);
const IN_PACKAGES = /[\\/]node_modules[\\/]/;

/** Every prop of `props`, the props it inherits counted per declaring type, and what its `ref` exposes. */
export function apiTable(reading: ApiReading, declaration: ts.Declaration | undefined, props: ts.Type | null): ReadApi {
  const { checker } = reading;
  const sources = new Set<string>();
  const record = (symbol: ts.Symbol) => {
    for (const file of filesOf(symbol)) if (!IN_PACKAGES.test(file)) sources.add(file);
  };
  const { defaults, files: read } = declaration ? destructuredDefaults(reading, declaration) : { defaults: new Map<string, string>(), files: [] };
  for (const file of read) if (!IN_PACKAGES.test(file)) sources.add(file);
  const listed: ApiProp[] = [];
  const inherited = new Map<ts.Symbol | ts.Node | string, InheritedGroup>();
  let ref: ApiRef | null = null;
  const defs = createTypeDefs();
  const define = (symbol: ts.Symbol, text: string) =>
    addTypeDefs(reading, symbol.getDeclarations()?.[0] ?? reading.at, text, defs);
  for (const { symbol: prop, symbols, shared } of props ? propsOf(checker, props) : []) {
    const name = prop.getName();
    if (name === 'ref') ref = refOf(reading, prop, record, define, (symbol) => addTypeDef(reading, symbol, defs));
    if (RESERVED.has(name)) continue;
    const files = filesOf(prop);
    if (files.length > 0 && files.every(reading.skipped)) {
      record(prop);
      const container = containerOf(reading, prop);
      const pkg = packageOf(files[0]!);
      const key = container?.symbol ?? pkg;
      const held = inherited.get(key) ?? { container: container?.name, file: container?.file ?? files[0]!, pkg, count: 0 };
      inherited.set(key, { ...held, count: held.count + 1 });
      continue;
    }
    const entry = propEntry(reading, prop, defaults.get(name));
    if (!shared) entry.required = false;
    if (symbols.length > 1) entry.type = [...new Set(symbols.map((symbol) => writtenType(reading, symbol)))].join(' | ');
    listed.push(entry);
    for (const symbol of symbols) {
      define(symbol, writtenType(reading, symbol));
      record(symbol);
    }
  }
  return {
    props: listed,
    inherited: inheritedRows([...inherited.values()]),
    ref,
    ...(defs.defs.size === 0 ? {} : { types: Object.fromEntries(defs.defs) }),
    sources: [...new Set([...sources, ...defs.files])],
    ...componentOf(reading.tsm, declaration),
  };
}

/** Props inherited from one declaring type, or from one package's unnamed types. */
interface InheritedGroup {
  container: string | undefined;
  /** The file declaring the type, or the first prop. */
  file: string;
  pkg: string;
  count: number;
}

/** One row per declaring type the inherited props come from, named by the type, by its package too when another
 *  package declares a type of that name, and by its file in the package when the package declares two. */
function inheritedRows(groups: readonly InheritedGroup[]): ApiInherited[] {
  return groups.map(({ container, file, pkg, count }) => {
    if (container === undefined) return { from: pkg, count };
    const named = groups.filter((g) => g.container === container);
    if (named.length === 1) return { from: container, count };
    const inPackage = named.filter((g) => g.pkg === pkg).length > 1;
    return { from: inPackage ? `${container} (${pkg}, ${fileInPackage(file)})` : `${container} (${pkg})`, count };
  });
}

/** `file`'s path from the root of the package holding it, else its own name. */
function fileInPackage(file: string): string {
  const root = packageRootOf(file);
  return root ? relative(root.dir, file).split(sep).join('/') : basename(file);
}

function componentOf(tsm: typeof ts, declaration: ts.Declaration | undefined): Pick<ReadApi, 'component'> {
  if (!declaration) return {};
  const file = declaration.getSourceFile().fileName;
  // `export default memo(…)` and `export default function () {}` have no name of their own; TypeDoc documents them as `default`.
  if (tsm.isExportAssignment(declaration)) return { component: { name: 'default', file } };
  const name = tsm.getNameOfDeclaration(declaration);
  if (name && tsm.isIdentifier(name)) return { component: { name: name.text, file } };
  const anonymous = (tsm.isFunctionDeclaration(declaration) || tsm.isClassDeclaration(declaration)) &&
    (tsm.getCombinedModifierFlags(declaration) & tsm.ModifierFlags.Default) !== 0;
  return anonymous ? { component: { name: 'default', file } } : {};
}

const filesOf = (symbol: ts.Symbol): string[] =>
  (symbol.getDeclarations() ?? []).map((declaration) => declaration.getSourceFile().fileName);

const docOf = ({ tsm, checker }: ApiReading, symbol: ts.Symbol): string =>
  tsm.displayPartsToString(symbol.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim();

function tagText({ tsm, checker }: ApiReading, symbol: ts.Symbol, names: readonly string[]): string | undefined {
  const tag = symbol.getJsDocTags(checker).find((t) => names.includes(t.name));
  return tag ? tsm.displayPartsToString(tag.text).trim() : undefined;
}

function propEntry(reading: ApiReading, prop: ts.Symbol, destructured: string | undefined): ApiProp {
  const entry: ApiProp = {
    name: prop.getName(),
    type: writtenType(reading, prop),
    required: !(prop.flags & reading.tsm.SymbolFlags.Optional),
  };
  const fallback = destructured ?? tagText(reading, prop, ['default', 'defaultValue']);
  if (fallback) entry.default = fallback;
  const description = docOf(reading, prop);
  if (description) entry.description = description;
  const deprecated = tagText(reading, prop, ['deprecated']);
  if (deprecated !== undefined) entry.deprecated = deprecated;
  return entry;
}

/**
 * The type as its one declaration spells it, when that is the type the prop has here; otherwise, as for a prop
 * inherited through a generic base or a method-shorthand one, as the checker prints it, untruncated. Either way it
 * holds `null` when the prop's type does, and `undefined` only where the prop is required: an optional prop's is
 * implied.
 */
function writtenType(reading: ApiReading, symbol: ts.Symbol): string {
  const { tsm, checker, at } = reading;
  const full = checker.getTypeOfSymbolAtLocation(symbol, at);
  const type = checker.getNonNullableType(full);
  const nullish = {
    null: holds(full, tsm.TypeFlags.Null),
    undefined: !(symbol.flags & tsm.SymbolFlags.Optional) && holds(full, tsm.TypeFlags.Undefined),
  };
  const [declaration, ...others] = symbol.getDeclarations() ?? [];
  const node = declaration && others.length === 0 && tsm.isPropertySignature(declaration) ? declaration.type : undefined;
  if (node && checker.getNonNullableType(checker.getTypeFromTypeNode(node)) === type) {
    const arms = tsm.isUnionTypeNode(node) ? node.types : [node];
    const kept = arms.filter((arm) => !isNullishNode(tsm, arm));
    const shown = kept.length === arms.length ? [node] : kept;
    return withNullish(reading, shown.map(spaced), shown.map((arm) => checker.getTypeFromTypeNode(arm)), nullish) || spaced(node);
  }
  if (type.flags & tsm.TypeFlags.Never) return checker.typeToString(full, undefined, tsm.TypeFormatFlags.NoTruncation);
  return withNullish(reading, [checker.typeToString(type, undefined, tsm.TypeFormatFlags.NoTruncation)], [type], nullish);
}

/** A string literal, or a run of whitespace and comments. */
const LITERAL_OR_GAP = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)+/g;

/** `node`'s text on one line: each gap between tokens one space, string literals as written, no leading `|` or `&`. */
const spaced = (node: ts.Node): string =>
  node
    .getText()
    .replace(LITERAL_OR_GAP, (match) => (/^['"`]/.test(match) ? match : ' '))
    .trim()
    .replace(/^[|&] /, '');

const holds = (type: ts.Type, flag: ts.TypeFlags): boolean =>
  type.isUnion() ? type.types.some((part) => (part.flags & flag) !== 0) : (type.flags & flag) !== 0;

const isNullishNode = (tsm: typeof ts, node: ts.TypeNode): boolean =>
  node.kind === tsm.SyntaxKind.UndefinedKeyword || (tsm.isLiteralTypeNode(node) && node.literal.kind === tsm.SyntaxKind.NullKeyword);

/** `texts` joined as a union, with `null` and `undefined` added where `nullish` wants them and none of `types` holds them. */
function withNullish({ tsm }: ApiReading, texts: string[], types: ts.Type[], nullish: { null: boolean; undefined: boolean }): string {
  const out = [...texts];
  if (nullish.null && !types.some((t) => holds(t, tsm.TypeFlags.Null))) out.push('null');
  if (nullish.undefined && !types.some((t) => holds(t, tsm.TypeFlags.Undefined))) out.push('undefined');
  return out.join(' | ');
}

/** The package a file is in, `@scope/name` or `name`: under `node_modules` by its path, elsewhere by its nearest
 *  manifest, else the file's own name. */
function packageOf(file: string): string {
  const parts = file.split(/[\\/]/);
  const at = parts.lastIndexOf('node_modules');
  if (at < 0 || at + 1 >= parts.length) return packageNameOf(file) ?? parts.at(-1) ?? file;
  const name = parts[at + 1]!;
  return name.startsWith('@') && parts[at + 2] ? `${name}/${parts[at + 2]}` : name;
}

/** The interface, type alias or class a property is declared in: its name, its symbol, which a merged interface's
 *  declarations share, and its file. */
function containerOf({ tsm, checker }: ApiReading, prop: ts.Symbol): { name: string; symbol: ts.Symbol | ts.Node; file: string } | undefined {
  const parent = prop.getDeclarations()?.[0]?.parent;
  const owner =
    parent && (tsm.isInterfaceDeclaration(parent) || tsm.isClassDeclaration(parent))
      ? parent
      : parent && tsm.isTypeLiteralNode(parent) && tsm.isTypeAliasDeclaration(parent.parent)
        ? parent.parent
        : undefined;
  if (!owner?.name) return undefined;
  return { name: owner.name.text, symbol: checker.getSymbolAtLocation(owner.name) ?? owner, file: owner.getSourceFile().fileName };
}

/** What `ref` holds: the type of `current` on the ref object it accepts, and its members but the platform's own. */
function refOf(
  reading: ApiReading,
  prop: ts.Symbol,
  record: (symbol: ts.Symbol) => void,
  define: (symbol: ts.Symbol, text: string) => void,
  defineType: (symbol: ts.Symbol) => void,
): ApiRef | null {
  const { tsm, checker, at } = reading;
  const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(prop, at));
  for (const part of type.isUnion() ? type.types : [type]) {
    const current = part.getProperty('current');
    if (!current) continue;
    const held = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(current, at));
    const name = checker.typeToString(held, undefined, tsm.TypeFormatFlags.NoTruncation);
    const named = held.aliasSymbol ?? held.getSymbol();
    if (named) defineType(named);
    const declared = (held.getSymbol() ?? held.aliasSymbol)?.getDeclarations() ?? [];
    if (declared.length > 0 && declared.every((d) => reading.platform(d.getSourceFile().fileName))) {
      return { type: name, members: [] };
    }
    const own = (member: ts.Symbol) => {
      const files = filesOf(member);
      return files.length === 0 || !files.every(reading.platform);
    };
    const members = checker.getPropertiesOfType(held).filter(own).map((member) => {
      record(member);
      const entry = memberEntry(reading, member);
      define(member, entry.signature);
      return entry;
    });
    return { type: name, members };
  }
  return null;
}

function memberEntry(reading: ApiReading, member: ts.Symbol): ApiMember {
  const { tsm, checker, at } = reading;
  const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(member, at));
  const [call] = type.getCallSignatures();
  const declarations = member.getDeclarations() ?? [];
  const entry: ApiMember = {
    name: member.getName(),
    kind: call ? 'method' : 'property',
    signature: call
      ? checker.signatureToString(call, undefined, tsm.TypeFormatFlags.WriteArrowStyleSignature | tsm.TypeFormatFlags.NoTruncation)
      : checker.typeToString(type, undefined, tsm.TypeFormatFlags.NoTruncation),
    readonly: declarations.some((d) => (tsm.getCombinedModifierFlags(d) & tsm.ModifierFlags.Readonly) !== 0),
  };
  const description = docOf(reading, member);
  if (description) entry.description = description;
  return entry;
}

/**
 * The defaults the component's own function gives its destructured props, as source text, by prop name, and the files
 * read to find that function: through wrapping calls such as `memo(forwardRef(fn))` and the locals or imports they name.
 */
function destructuredDefaults(reading: ApiReading, declaration: ts.Declaration): { defaults: Map<string, string>; files: string[] } {
  const { tsm, checker } = reading;
  const defaults = new Map<string, string>();
  const files = new Set([declaration.getSourceFile().fileName]);
  let node: ts.Node | undefined = declaration;
  for (let depth = 0; node && depth < 32; depth++) {
    if (tsm.isVariableDeclaration(node)) node = node.initializer;
    else if (tsm.isExportAssignment(node)) node = node.expression;
    else if (tsm.isCallExpression(node)) node = node.arguments[0];
    else if (tsm.isParenthesizedExpression(node) || tsm.isAsExpression(node) || tsm.isSatisfiesExpression(node)) node = node.expression;
    else if (tsm.isIdentifier(node)) {
      let symbol = checker.getSymbolAtLocation(node);
      if (symbol && symbol.flags & tsm.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
      node = symbol?.valueDeclaration;
      if (node) files.add(node.getSourceFile().fileName);
    } else break;
  }
  if (!node || !(tsm.isArrowFunction(node) || tsm.isFunctionExpression(node) || tsm.isFunctionDeclaration(node))) {
    return { defaults, files: [...files] };
  }
  const pattern = node.parameters[0]?.name;
  if (!pattern || !tsm.isObjectBindingPattern(pattern)) return { defaults, files: [...files] };
  for (const element of pattern.elements) {
    const key = element.propertyName ?? element.name;
    if (element.initializer && (tsm.isIdentifier(key) || tsm.isStringLiteral(key) || tsm.isNumericLiteral(key))) {
      defaults.set(key.text, element.initializer.getText());
    }
  }
  return { defaults, files: [...files] };
}
