/** A WGSL module's declarations as a tree: every alias, struct, constant, variable, and function signature at module
 *  scope, in order. Function bodies are left as spans of the source. */
import { parseArguments, parseTemplateList, parseType, type WgslExpression, type WgslName, type WgslSpan } from './wgslExpression';
import { WgslLexer, WgslSyntaxError } from './wgslLexer';

export interface WgslAttribute extends WgslSpan {
  readonly name: string;
  readonly args: readonly WgslExpression[];
}

/** A struct member or a function parameter. */
export interface WgslTyped {
  readonly name: string;
  readonly type: WgslName;
  readonly attributes: readonly WgslAttribute[];
}

export interface WgslStructDeclaration {
  readonly kind: 'struct';
  readonly name: string;
  readonly members: readonly WgslTyped[];
}

export interface WgslConstDeclaration {
  readonly kind: 'const';
  readonly name: string;
  readonly type?: WgslName;
  /** Where its initializer starts in the source, parsed only once something reads it. */
  readonly value: number;
}

export interface WgslVariableDeclaration {
  readonly kind: 'var';
  readonly name: string;
  /** Its address space, `''` where it names none, as a texture or sampler does. */
  readonly space: string;
  readonly type?: WgslName;
  readonly attributes: readonly WgslAttribute[];
}

export interface WgslFunctionDeclaration {
  readonly kind: 'function';
  readonly name: string;
  readonly attributes: readonly WgslAttribute[];
  readonly params: readonly WgslTyped[];
  readonly result?: Pick<WgslTyped, 'type' | 'attributes'>;
  /** Its `{…}` in the source; unset where its signature does not parse, and `params` and `result` may then lack some. */
  readonly body?: WgslSpan;
}

export type WgslDeclaration =
  | WgslStructDeclaration | WgslConstDeclaration | WgslVariableDeclaration | WgslFunctionDeclaration
  | { readonly kind: 'alias'; readonly name: string; readonly type: WgslName }
  | { readonly kind: 'override'; readonly name: string };

export interface WgslModule {
  readonly source: string;
  readonly declarations: readonly WgslDeclaration[];
  readonly byName: ReadonlyMap<string, WgslDeclaration>;
}

const DIRECTIVES = new Set(['enable', 'requires', 'diagnostic']);

/** Step `lex` past the directives opening its source, and give where the last of them ends, 0 where there is none. */
function skipDirectives(lex: WgslLexer): number {
  let end = 0;
  while (DIRECTIVES.has(lex.text)) {
    const { start } = lex;
    while (lex.text !== ';') {
      if (lex.text === '' || lex.text === '{' || lex.text === '@') {
        lex.seek(start);
        return end;
      }
      lex.next();
    }
    end = lex.end;
    lex.next();
  }
  return end;
}

/** Where the directives opening `source` end, 0 where it opens with none. */
export function directivesEnd(source: string): number {
  return skipDirectives(new WgslLexer(source));
}

const NONE: readonly WgslAttribute[] = [];

function parseAttributes(lex: WgslLexer): readonly WgslAttribute[] {
  let out: WgslAttribute[] | undefined;
  let { start } = lex;
  while (lex.take('@')) {
    const name = lex.identifier();
    const args = lex.text === '(' ? parseArguments(lex) : [];
    (out ??= []).push({ name, args, start, end: lex.lastEnd });
    start = lex.start;
  }
  return out ?? NONE;
}

/** From the token after an opening bracket, each `@… name: type` up to `close`, into `out`, and past it. */
function parseTyped(lex: WgslLexer, close: string, out: WgslTyped[]): void {
  while (!lex.take(close)) {
    const attributes = parseAttributes(lex);
    const name = lex.identifier();
    lex.expect(':');
    out.push({ name, type: parseType(lex), attributes });
    if (!lex.take(',')) {
      lex.expect(close);
      return;
    }
  }
}

function parseFunction(lex: WgslLexer, attributes: readonly WgslAttribute[]): WgslFunctionDeclaration {
  const name = lex.identifier();
  const params: WgslTyped[] = [];
  let result: WgslFunctionDeclaration['result'];
  try {
    lex.expect('(');
    parseTyped(lex, ')', params);
    if (lex.take('-')) {
      lex.expect('>');
      result = { attributes: parseAttributes(lex), type: parseType(lex) };
    }
    if (lex.text !== '{') throw new WgslSyntaxError(`WGSL: expected the body of ${name} at ${lex.start}`);
  } catch (e) {
    // Kept, so a module with a slip in an entry point's signature is refused by the compiler, which says where.
    if (!(e instanceof WgslSyntaxError)) throw e;
    lex.skipDeclaration();
    return { kind: 'function', name, attributes, params, result };
  }
  const { start } = lex;
  return { kind: 'function', name, attributes, params, result, body: { start, end: lex.skipBlock() } };
}

function parseVariable(lex: WgslLexer, attributes: readonly WgslAttribute[]): WgslVariableDeclaration {
  const [space] = parseTemplateList(lex);
  const name = lex.identifier();
  const type = lex.take(':') ? parseType(lex) : undefined;
  lex.skipDeclaration();
  return { kind: 'var', name, space: space?.kind === 'name' ? space.name : '', type, attributes };
}

/** The declaration at `lex`, and past it; undefined for one that names nothing, as `const_assert` does. */
function parseDeclaration(lex: WgslLexer): WgslDeclaration | undefined {
  const attributes = parseAttributes(lex);
  if (lex.take('fn')) return parseFunction(lex, attributes);
  if (lex.take('var')) return parseVariable(lex, attributes);
  if (lex.take('struct')) {
    const name = lex.identifier();
    const members: WgslTyped[] = [];
    lex.expect('{');
    parseTyped(lex, '}', members);
    return { kind: 'struct', name, members };
  }
  if (lex.take('const')) {
    const name = lex.identifier();
    const type = lex.take(':') ? parseType(lex) : undefined;
    lex.expect('=');
    const value = lex.start;
    lex.skipDeclaration();
    return { kind: 'const', name, type, value };
  }
  if (lex.take('alias')) {
    const name = lex.identifier();
    lex.expect('=');
    const type = parseType(lex);
    lex.expect(';');
    return { kind: 'alias', name, type };
  }
  if (lex.take('override')) {
    const name = lex.identifier();
    lex.skipDeclaration();
    return { kind: 'override', name };
  }
  lex.skipDeclaration();
  return undefined;
}

function parseModule(source: string): WgslModule {
  const lex = new WgslLexer(source);
  const declarations: WgslDeclaration[] = [];
  const byName = new Map<string, WgslDeclaration>();
  skipDirectives(lex);
  while (lex.text !== '') {
    const { start } = lex;
    try {
      const declaration = parseDeclaration(lex);
      if (!declaration) continue;
      declarations.push(declaration);
      byName.set(declaration.name, declaration);
    } catch (e) {
      // A declaration outside the grammar is the compiler's to report, with its line.
      if (!(e instanceof WgslSyntaxError)) throw e;
      lex.seek(start);
      lex.skipDeclaration();
    }
  }
  return { source, declarations, byName };
}

let last: WgslModule | undefined;

/** The declarations of `source`. The module parsed last is kept, since making a program reads one source several
 *  times over. */
export function parseWgsl(source: string): WgslModule {
  if (last?.source !== source) last = parseModule(source);
  return last;
}
