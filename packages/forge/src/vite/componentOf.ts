import type ts from 'typescript';
import { defaultExportOf, dottedName, objectOf, parseFile, prop, uncast } from './ast.ts';
import { foreignCalleesOf, scan } from './indexFile.ts';

/** The local name standing in for a component a meta does not name: its title's last segment, spaces dropped. */
export const titleStandIn = (title: string): string | undefined => title.split('/').pop()?.replace(/\s+/g, '');

/** A story file's component: its props type, null when it takes none, and the declaration its symbol names. */
export interface FoundComponent {
  props: ts.Type | null;
  declaration: ts.Declaration | undefined;
  /** What its props type is written in: the parameter or field holding them, the component itself, and its type arguments. */
  written: { props: readonly ts.Declaration[]; component: readonly ts.Node[] };
}

/**
 * The component a story file's default export names as `component`, wherever it is declared: what its args feed.
 * `forge` is the module `@weasel-js/forge` resolves to from the story file, where it resolves.
 */
export function metaComponentOf(
  tsm: typeof ts,
  checker: ts.TypeChecker,
  source: ts.SourceFile,
  forge?: ts.Symbol,
): FoundComponent | null {
  const exported = defaultOf(checker, source);
  if (!exported) return null;
  const meta = checker.getTypeOfSymbolAtLocation(resolved(tsm, checker, exported), source);
  const named = assigned(tsm, checker, source, forge);
  const symbol = named?.symbol ?? meta.getProperty('component');
  return symbol ? found(checker, source, symbol, named?.specialized) : null;
}

/**
 * The component a story file documents, as the dependency graph picks it: the one its default export names as
 * `component`, else the import named `fallback`. A native `meta()` names none, and neither a wrapper the story file
 * declares nor a dependency's component is one the graph can key, so the title's last segment stands in for either.
 * Null when neither names a component the project declares. `forge` is as `metaComponentOf` takes it.
 */
export function componentOf(
  tsm: typeof ts,
  checker: ts.TypeChecker,
  source: ts.SourceFile,
  fallback: string | undefined,
  forge?: ts.Symbol,
): FoundComponent | null {
  const exported = defaultOf(checker, source);
  if (!exported) return null;
  const outside = (symbol: ts.Symbol | undefined): boolean =>
    !symbol ||
    (symbol.getDeclarations() ?? []).some((declaration) => {
      const file = declaration.getSourceFile();
      return file === source || file.fileName.split(/[\\/]/).includes('node_modules');
    });
  let { symbol, specialized } = assigned(tsm, checker, source, forge) ?? {};
  // `const Demo = Button` in the story file names the component it aliases, as the graph reads it.
  for (let depth = 0; symbol && depth < 16 && symbol.getDeclarations()?.some((d) => d.getSourceFile() === source); depth++) {
    const aliased = constAliasOf(tsm, checker, symbol);
    if (!aliased) break;
    symbol = resolved(tsm, checker, aliased.symbol);
    specialized ??= aliased.specialized;
  }
  if (outside(symbol)) {
    symbol = fallback ? importNamed(tsm, checker, source, fallback) : undefined;
    specialized = undefined;
  }
  return symbol && !outside(symbol) ? found(checker, source, symbol, specialized) : null;
}

const defaultOf = (checker: ts.TypeChecker, source: ts.SourceFile): ts.Symbol | undefined => {
  const module = checker.getSymbolAtLocation(source);
  return module && checker.tryGetMemberInModuleExports('default', module);
};

/** The component `symbol` declares, its props as `specialized`, where given, fills in its type arguments. */
function found(checker: ts.TypeChecker, source: ts.SourceFile, symbol: ts.Symbol, specialized?: ts.Expression): FoundComponent | null {
  // The value's own type: a meta typed `Meta` alone would otherwise give a props type of `any`.
  const type = checker.getNonNullableType(
    specialized ? checker.getTypeAtLocation(specialized) : checker.getTypeOfSymbolAtLocation(symbol, source),
  );
  const declarations = symbol.getDeclarations() ?? [];
  const [declaration] = declarations;
  const component = [...declarations, ...(specialized ? [specialized] : [])];
  const holding = (props: ts.Symbol | undefined): FoundComponent => ({
    props: props ? checker.getTypeOfSymbolAtLocation(props, source) : null,
    declaration,
    written: { props: props?.getDeclarations() ?? [], component },
  });
  const called = (signatures: readonly ts.Signature[]): FoundComponent =>
    holding(signatures.find((call) => call.getParameters().length > 0)?.getParameters()[0]);
  // A union's own signature takes what every member accepts, the intersection of their props.
  const whole = type.isUnion() ? type.getCallSignatures() : [];
  if (whole.length > 0) return called(whole);
  for (const part of type.isUnion() ? type.types : [type]) {
    const calls = part.getCallSignatures();
    if (calls.length > 0) return called(calls);
    const instance = part.getConstructSignatures()[0]?.getReturnType();
    const held = instance?.getProperty('props');
    if (held) return holding(held);
  }
  return null;
}

const resolved = (tsm: typeof ts, checker: ts.TypeChecker, symbol: ts.Symbol): ts.Symbol =>
  symbol.flags & tsm.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;

/** The symbol an expression names, and the part of it that gives the symbol type arguments (`Select<Item>`), if any. */
interface Named {
  symbol: ts.Symbol;
  specialized?: ts.Expression;
}

/**
 * The symbol a story file's meta assigns `component`, followed through imports. The story indexer's own reader finds
 * the node, so the two name one component; TypeScript only decides which imported callees are forge's.
 */
function assigned(tsm: typeof ts, checker: ts.TypeChecker, source: ts.SourceFile, forge: ts.Symbol | undefined): Named | undefined {
  const program = parseFile(source.text, source.fileName);
  const own = new Map<ts.Symbol, 'meta' | 'story'>();
  for (const name of WRAPPERS) {
    const exported = forge && checker.tryGetMemberInModuleExports(name, forge);
    if (exported) own.set(resolved(tsm, checker, exported), name);
  }
  const extra = new Map<string, 'meta' | 'story'>();
  for (const callee of foreignCalleesOf(program)) {
    const kind = calleeKind(tsm, checker, source, callee.local, own);
    if (kind) extra.set(callee.local, kind);
  }
  const { bindings, wrappers } = scan(program, extra);
  const node = prop(objectOf(defaultExportOf(program, bindings), bindings, wrappers), 'component', bindings, wrappers);
  const name = uncast(node);
  if (!node || !name || dottedName(name) === undefined || node.start == null || node.end == null) return undefined;
  const at = expressionAt(tsm, source, node.start, node.end);
  const named = at && namedBy(tsm, checker, at);
  return named && { ...named, symbol: resolved(tsm, checker, named.symbol) };
}

/** What `expr` names through parentheses, casts, and type arguments: an identifier, `a.b`, or `a['b']`. */
function namedBy(tsm: typeof ts, checker: ts.TypeChecker, expr: ts.Expression): Named | undefined {
  let at = expr;
  let specialized: ts.Expression | undefined;
  while (
    tsm.isParenthesizedExpression(at) || tsm.isAsExpression(at) || tsm.isSatisfiesExpression(at) || tsm.isNonNullExpression(at) ||
    tsm.isTypeAssertionExpression(at) || tsm.isExpressionWithTypeArguments(at)
  ) {
    if (tsm.isExpressionWithTypeArguments(at)) specialized ??= at;
    at = at.expression;
  }
  const symbol = symbolAt(tsm, checker, at);
  return symbol && { symbol, specialized };
}

function symbolAt(tsm: typeof ts, checker: ts.TypeChecker, at: ts.Expression): ts.Symbol | undefined {
  if (tsm.isIdentifier(at)) {
    return tsm.isShorthandPropertyAssignment(at.parent) && at.parent.name === at
      ? checker.getShorthandAssignmentValueSymbol(at.parent)
      : checker.getSymbolAtLocation(at);
  }
  if (tsm.isPropertyAccessExpression(at)) return checker.getSymbolAtLocation(at.name);
  return tsm.isElementAccessExpression(at) && tsm.isStringLiteralLike(at.argumentExpression)
    ? checker.getPropertyOfType(checker.getTypeAtLocation(at.expression), at.argumentExpression.text)
    : undefined;
}

/** The outermost expression spanning exactly `start` to `end` in `source`. */
function expressionAt(tsm: typeof ts, source: ts.SourceFile, start: number, end: number): ts.Expression | undefined {
  let found: ts.Expression | undefined;
  const visit = (node: ts.Node): void => {
    if (found || node.pos > start || node.end < end) return;
    if (node.end === end && node.getStart(source) === start && tsm.isExpression(node)) found = node;
    else tsm.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

const FORGE = '@weasel-js/forge';
const WRAPPERS = ['meta', 'story'] as const;

/**
 * Whether the import `local` names, `ns.name` for a namespace import's member, is forge's `meta` or `story`: the same
 * function as forge's own export, or re-exported from forge by name on the way to it.
 */
function calleeKind(
  tsm: typeof ts,
  checker: ts.TypeChecker,
  source: ts.SourceFile,
  local: string,
  own: ReadonlyMap<ts.Symbol, 'meta' | 'story'>,
): 'meta' | 'story' | undefined {
  const [root = '', member] = local.split('.');
  const id = importedLocal(tsm, source, root);
  let symbol = id && checker.getSymbolAtLocation(id);
  if (symbol && member !== undefined) {
    const module = resolved(tsm, checker, symbol);
    symbol = module.flags & tsm.SymbolFlags.Module ? checker.tryGetMemberInModuleExports(member, module) : undefined;
  }
  const fromForge = (declaration: ts.Node): boolean => {
    let node: ts.Node | undefined = declaration;
    while (node && !tsm.isImportDeclaration(node) && !tsm.isExportDeclaration(node)) node = node.parent;
    const specifier = node && (node as ts.ImportDeclaration | ts.ExportDeclaration).moduleSpecifier;
    return !!specifier && tsm.isStringLiteral(specifier) && specifier.text === FORGE;
  };
  for (let depth = 0; symbol && depth < 16; depth++) {
    const kind = own.get(resolved(tsm, checker, symbol));
    if (kind) return kind;
    if (!(symbol.flags & tsm.SymbolFlags.Alias)) {
      symbol = constAliasOf(tsm, checker, resolved(tsm, checker, symbol))?.symbol;
      continue;
    }
    const declaration = symbol.getDeclarations()?.[0];
    if (declaration && (tsm.isImportSpecifier(declaration) || tsm.isExportSpecifier(declaration)) && fromForge(declaration)) {
      const name = (declaration.propertyName ?? declaration.name).text;
      return WRAPPERS.find((wrapper) => wrapper === name);
    }
    symbol = checker.getImmediateAliasedSymbol(symbol);
  }
  return undefined;
}

/** What a `const x = y` names as `y`, or a `const { y: x } = ns` takes off `ns`; else undefined. */
function constAliasOf(tsm: typeof ts, checker: ts.TypeChecker, symbol: ts.Symbol): Named | undefined {
  const declaration = symbol.valueDeclaration;
  if (!declaration || !(tsm.getCombinedNodeFlags(declaration) & tsm.NodeFlags.Const)) return undefined;
  if (tsm.isVariableDeclaration(declaration)) return declaration.initializer && namedBy(tsm, checker, declaration.initializer);
  if (!tsm.isBindingElement(declaration) || declaration.initializer || declaration.dotDotDotToken) return undefined;
  const from = declaration.parent.parent;
  const key = declaration.propertyName ?? declaration.name;
  if (!tsm.isVariableDeclaration(from) || !from.initializer || !(tsm.isIdentifier(key) || tsm.isStringLiteral(key))) return undefined;
  const picked = checker.getPropertyOfType(checker.getTypeAtLocation(from.initializer), key.text);
  return picked && { symbol: picked };
}

/** The identifier an import in `source` binds `name` to. */
function importedLocal(tsm: typeof ts, source: ts.SourceFile, name: string): ts.Identifier | undefined {
  for (const statement of source.statements) {
    if (!tsm.isImportDeclaration(statement)) continue;
    const clause = statement.importClause;
    const bindings = clause?.namedBindings;
    const names = [
      ...(clause?.name ? [clause.name] : []),
      ...(bindings && tsm.isNamespaceImport(bindings) ? [bindings.name] : []),
      ...(bindings && tsm.isNamedImports(bindings) ? bindings.elements.map((element) => element.name) : []),
    ];
    const found = names.find((id) => id.text === name);
    if (found) return found;
  }
  return undefined;
}

function importNamed(tsm: typeof ts, checker: ts.TypeChecker, source: ts.SourceFile, name: string): ts.Symbol | undefined {
  const id = importedLocal(tsm, source, name);
  const symbol = id && checker.getSymbolAtLocation(id);
  return symbol && resolved(tsm, checker, symbol);
}
