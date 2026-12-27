import { basename, relative, sep } from 'node:path';
import type ts from 'typescript';
import type { ApiInherited, ApiProp, ApiRef, ApiTable } from '../story/api.ts';
import { type ApiReading, docOf, filesOf, holds, nullishArms, tagText, unionText } from './apiReading.ts';
import { refOf } from './apiRef.ts';
import { propsOf } from './componentProps.ts';
import { packageNameOf, packageRootOf } from './packageName.ts';
import { addTypeDef, addTypeDefs, createTypeDefs, withTypeRefs } from './typeDefs.ts';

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
  for (const { symbol: representative, symbols, shared } of props ? propsOf(checker, props) : []) {
    const name = representative.getName();
    if (name === 'ref') ref = refOf(reading, symbols, record, define, (symbol) => addTypeDef(reading, symbol, defs));
    if (RESERVED.has(name)) continue;
    const prop = symbols.find((symbol) => {
      const files = filesOf(symbol);
      return files.length === 0 || !files.every(reading.skipped);
    });
    if (!prop) {
      for (const symbol of symbols) record(symbol);
      const files = filesOf(representative);
      const container = containerOf(reading, representative);
      const [first = ''] = files;
      const pkg = packageOf(first);
      const key = container?.symbol ?? pkg;
      const held = inherited.get(key) ?? { container: container?.name, file: container?.file ?? first, pkg, count: 0 };
      inherited.set(key, { ...held, count: held.count + 1 });
      continue;
    }
    const entry = propEntry(reading, prop, defaults.get(name));
    if (!shared) entry.required = false;
    if (symbols.length > 1) entry.type = unionText(reading.tsm, symbols.map((symbol) => writtenType(reading, symbol)));
    listed.push(entry);
    for (const symbol of symbols) {
      define(symbol, writtenType(reading, symbol));
      record(symbol);
    }
  }
  return {
    ...withTypeRefs(reading.tsm, { props: listed, ref }, new Set(defs.defs.keys())),
    inherited: inheritedRows([...inherited.values()]),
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
  const nullish = nullishArms(reading, symbol);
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

const isNullishNode = (tsm: typeof ts, node: ts.TypeNode): boolean =>
  node.kind === tsm.SyntaxKind.UndefinedKeyword || (tsm.isLiteralTypeNode(node) && node.literal.kind === tsm.SyntaxKind.NullKeyword);

/** `texts` joined as a union, with `null` and `undefined` added where `nullish` wants them and none of `types` holds them. */
function withNullish({ tsm }: ApiReading, texts: string[], types: ts.Type[], nullish: string[]): string {
  const missing = nullish.filter((arm) => !types.some((type) => holds(type, arm === 'null' ? tsm.TypeFlags.Null : tsm.TypeFlags.Undefined)));
  return unionText(tsm, [...texts, ...missing]);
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

/**
 * The defaults the component's own function gives its destructured props, as source text, by prop name, and the files
 * read to find that function: through React wrappers and `Object.assign`, which preserve the wrapped component’s defaults.
 */
function destructuredDefaults(reading: ApiReading, declaration: ts.Declaration): { defaults: Map<string, string>; files: string[] } {
  const { tsm, checker } = reading;
  const defaults = new Map<string, string>();
  const files = new Set([declaration.getSourceFile().fileName]);
  let node: ts.Node | undefined = declaration;
  for (let depth = 0; node && depth < 32; depth++) {
    if (tsm.isVariableDeclaration(node)) node = node.initializer;
    else if (tsm.isExportAssignment(node)) node = node.expression;
    else if (tsm.isCallExpression(node)) node = preservesDefaults(reading, node.expression) ? node.arguments[0] : undefined;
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
    const name = propKeyOf(tsm, element.propertyName ?? element.name);
    if (element.initializer && name !== undefined) defaults.set(name, element.initializer.getText());
  }
  return { defaults, files: [...files] };
}

function preservesDefaults({ tsm, checker }: ApiReading, callee: ts.Expression): boolean {
  const name = tsm.isPropertyAccessExpression(callee) ? callee.name : callee;
  const local = checker.getSymbolAtLocation(name);
  if (!local) return false;
  const symbol = local.flags & tsm.SymbolFlags.Alias ? checker.getAliasedSymbol(local) : local;
  return (symbol.getDeclarations() ?? []).some((declaration) => {
    const file = declaration.getSourceFile().fileName;
    if (symbol.name === 'assign') {
      return tsm.isPropertyAccessExpression(callee) && tsm.isIdentifier(callee.expression) && callee.expression.text === 'Object'
        && /[/\\]typescript[/\\]lib[/\\]lib\..*\.d\.ts$/.test(file);
    }
    return (symbol.name === 'memo' || symbol.name === 'forwardRef')
      && /(?:[/\\](?:@types[/\\])?react[/\\]|[/\\]react\.[cm]?tsx?$)/.test(file);
  });
}

/** The prop a binding element names: a plain or quoted key, or a computed one that is a literal; else undefined. */
function propKeyOf(tsm: typeof ts, key: ts.PropertyName | ts.BindingName): string | undefined {
  const named = tsm.isComputedPropertyName(key) ? key.expression : key;
  if (tsm.isStringLiteralLike(named) || tsm.isNumericLiteral(named)) return named.text;
  return tsm.isIdentifier(named) && named === key ? named.text : undefined;
}
