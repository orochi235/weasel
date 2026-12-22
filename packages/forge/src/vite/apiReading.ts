import type ts from 'typescript';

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

export const filesOf = (symbol: ts.Symbol): string[] =>
  (symbol.getDeclarations() ?? []).map((declaration) => declaration.getSourceFile().fileName);

export const docOf = ({ tsm, checker }: ApiReading, symbol: ts.Symbol): string =>
  tsm.displayPartsToString(symbol.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim();

/** The text of `symbol`'s first JSDoc tag among `names`, empty for a bare tag; undefined where it has none. */
export function tagText({ tsm, checker }: ApiReading, symbol: ts.Symbol, names: readonly string[]): string | undefined {
  const tag = symbol.getJsDocTags(checker).find((t) => names.includes(t.name));
  return tag ? tsm.displayPartsToString(tag.text).trim() : undefined;
}

export function unionText(tsm: typeof ts, texts: readonly string[]): string {
  const arms = [...new Set(texts)];
  if (arms.length < 2) return arms.join('');
  return arms.map((text) => {
    if (!text.includes('=>') && !text.includes('extends')) return text;
    const source = tsm.createSourceFile('type.ts', `type Arm = ${text};`, tsm.ScriptTarget.Latest);
    const declaration = source.statements[0];
    const node = declaration && tsm.isTypeAliasDeclaration(declaration) ? declaration.type : undefined;
    return node && (tsm.isFunctionTypeNode(node) || tsm.isConstructorTypeNode(node) || tsm.isConditionalTypeNode(node))
      ? `(${text})` : text;
  }).join(' | ');
}

export const holds = (type: ts.Type, flag: ts.TypeFlags): boolean =>
  type.isUnion() ? type.types.some((part) => (part.flags & flag) !== 0) : (type.flags & flag) !== 0;

export function nullishArms({ tsm, checker, at }: ApiReading, symbol: ts.Symbol): string[] {
  const type = checker.getTypeOfSymbolAtLocation(symbol, at);
  const arms: string[] = [];
  if (holds(type, tsm.TypeFlags.Null)) arms.push('null');
  if (!(symbol.flags & tsm.SymbolFlags.Optional) && holds(type, tsm.TypeFlags.Undefined)) arms.push('undefined');
  return arms;
}
