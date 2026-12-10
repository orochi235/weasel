import type ts from 'typescript';
import type { ApiTypeDef } from '../story/api.ts';

/** What reading a type's definition needs. */
export interface TypeDefReading {
  tsm: typeof ts;
  checker: ts.TypeChecker;
  /** True for a file whose declarations are not the project's own: the platform's, or a skipped package's. */
  skipped: (file: string) => boolean;
}

const IN_PACKAGES = /[\\/]node_modules[\\/]/;

type Defined = ts.InterfaceDeclaration | ts.TypeAliasDeclaration | ts.EnumDeclaration;

const definedBy = (tsm: typeof ts, node: ts.Declaration | undefined): node is Defined =>
  !!node && (tsm.isInterfaceDeclaration(node) || tsm.isTypeAliasDeclaration(node) || tsm.isEnumDeclaration(node));

/**
 * The definitions found so far by name, and the declaration each name was found as: null once a name has meant two
 * types, which then gets no definition, since a reader sees only the name.
 */
export interface TypeDefs {
  defs: Map<string, ApiTypeDef>;
  seen: Map<string, Defined | null>;
  /** The files the definitions were printed from. */
  files: Set<string>;
}

export const createTypeDefs = (): TypeDefs => ({ defs: new Map(), seen: new Map(), files: new Set() });

/**
 * Adds to `into` the definition of each type `text` refers to that, seen from `from`, is an interface, type alias or
 * enum the project declares: the declaration as written, comments and `export` dropped, and its doc summary.
 */
export function addTypeDefs(reading: TypeDefReading, from: ts.Node, text: string, into: TypeDefs): void {
  const { tsm, checker } = reading;
  const names = [...referencedNames(tsm, text)].filter((name) => into.seen.get(name) !== null);
  if (names.length === 0) return;
  const scope = checker.getSymbolsInScope(from, tsm.SymbolFlags.Type | tsm.SymbolFlags.Alias | tsm.SymbolFlags.Namespace);
  for (const name of names) {
    const symbol = symbolNamed(reading, scope, name);
    if (symbol) addTypeDef(reading, symbol, into, name);
  }
}

/** The symbol a written type name means in `scope`: its head found there, then each further segment of a dotted name
 *  (`Models.Options`) among the exports of the namespace or module before it, every import alias followed. */
function symbolNamed({ tsm, checker }: TypeDefReading, scope: readonly ts.Symbol[], name: string): ts.Symbol | undefined {
  const unaliased = (symbol: ts.Symbol | undefined) => (symbol && symbol.flags & tsm.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
  const [head = '', ...rest] = name.split('.');
  let symbol = unaliased(scope.find((s) => s.getName() === head));
  for (const segment of rest) {
    if (!symbol) return undefined;
    const exports = symbol.flags & tsm.SymbolFlags.Module ? checker.getExportsOfModule(symbol) : [...(symbol.exports?.values() ?? [])];
    symbol = unaliased(exports.find((s) => s.getName() === segment));
  }
  return symbol;
}

/**
 * The names a type's text refers to as types, a qualified one whole (`Models.Options`): never a property key, a string, or a type
 * parameter the text itself binds (`<T>(value: T) => T`, `{ [K in Keys]: … }`, `infer U`).
 */
function referencedNames(tsm: typeof ts, text: string): Set<string> {
  const file = tsm.createSourceFile('type.ts', `type T = ${text};`, tsm.ScriptTarget.Latest, false, tsm.ScriptKind.TS);
  const names = new Set<string>();
  const add = (name: ts.EntityName | ts.Expression, bound: ReadonlySet<string>) => {
    const segments: string[] = [];
    while (tsm.isQualifiedName(name) || tsm.isPropertyAccessExpression(name)) {
      segments.unshift(tsm.isQualifiedName(name) ? name.right.text : name.name.text);
      name = tsm.isQualifiedName(name) ? name.left : name.expression;
    }
    if (tsm.isIdentifier(name) && !bound.has(name.text)) names.add([name.text, ...segments].join('.'));
  };
  const visit = (node: ts.Node, outer: ReadonlySet<string>): void => {
    const binds = boundBy(tsm, node);
    const bound = binds.length === 0 ? outer : new Set([...outer, ...binds]);
    if (tsm.isTypeReferenceNode(node)) add(node.typeName, bound);
    else if (tsm.isExpressionWithTypeArguments(node)) add(node.expression, bound);
    if (tsm.isConditionalTypeNode(node)) {
      const inferred = new Set([...bound, ...inferredBy(tsm, node.extendsType)]);
      visit(node.checkType, bound);
      visit(node.extendsType, bound);
      visit(node.trueType, inferred);
      visit(node.falseType, bound);
      return;
    }
    tsm.forEachChild(node, (child) => visit(child, bound));
  };
  // The alias `T` wrapping the text binds nothing the text can see.
  tsm.forEachChild(file, (statement) => {
    if (tsm.isTypeAliasDeclaration(statement)) visit(statement.type, new Set());
  });
  return names;
}

/** The type parameters `node` declares for the types inside it: a signature's, or a mapped type's key. */
function boundBy(tsm: typeof ts, node: ts.Node): string[] {
  if (tsm.isMappedTypeNode(node)) return [node.typeParameter.name.text];
  if (tsm.isFunctionTypeNode(node) || tsm.isConstructorTypeNode(node) || tsm.isMethodSignature(node) || tsm.isCallSignatureDeclaration(node) || tsm.isConstructSignatureDeclaration(node)) {
    return (node.typeParameters ?? []).map((parameter) => parameter.name.text);
  }
  return [];
}

/** The names `infer` declares in a conditional type's `extends` clause, which its true branch sees. */
function inferredBy(tsm: typeof ts, node: ts.Node): string[] {
  const names: string[] = [];
  const visit = (at: ts.Node): void => {
    if (tsm.isInferTypeNode(at)) names.push(at.typeParameter.name.text);
    tsm.forEachChild(at, visit);
  };
  visit(node);
  return names;
}

/**
 * Adds `symbol`'s definition to `into` under `name`, where it is a type the project declares: the name the text
 * writes, which an aliased import makes differ from the symbol's own.
 */
export function addTypeDef(reading: TypeDefReading, symbol: ts.Symbol, into: TypeDefs, name = symbol.getName()): void {
  const { tsm, checker } = reading;
  const declarations = (symbol.getDeclarations() ?? []).filter((d) => definedBy(tsm, d));
  const declaration = declarations[0];
  if (!declaration) return;
  const seen = into.seen.get(name);
  if (seen !== undefined) {
    if (seen !== declaration) {
      into.seen.set(name, null);
      into.defs.delete(name);
    }
    return;
  }
  into.seen.set(name, declaration);
  const files = declarations.map((d) => d.getSourceFile());
  if (files.some(({ fileName }) => reading.skipped(fileName) || IN_PACKAGES.test(fileName))) return;
  const printer = tsm.createPrinter({ removeComments: true });
  const printed = declarations.map((d) =>
    printer.printNode(tsm.EmitHint.Unspecified, d, d.getSourceFile()).replace(/^(export\s+)?(default\s+)?(declare\s+)?/, ''),
  );
  const def: ApiTypeDef = { text: printed.join('\n') };
  const description = tsm.displayPartsToString(symbol.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim();
  if (description) def.description = description;
  into.defs.set(name, def);
  for (const { fileName } of files) into.files.add(fileName);
}
