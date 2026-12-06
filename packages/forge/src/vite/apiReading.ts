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
