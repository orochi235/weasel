/** WGSL types and expressions as a tree. A type is an expression: a name, and the template list it takes. */
import { WgslLexer, WgslSyntaxError } from './wgslLexer';

/** A stretch of the source. */
export interface WgslSpan {
  readonly start: number;
  readonly end: number;
}

/** A name with its template list, `args` empty where it has none: `vec4f`, `array<vec4f, N>`, `COUNT`. */
export interface WgslName extends WgslSpan {
  readonly kind: 'name';
  readonly name: string;
  readonly args: readonly WgslExpression[];
}

export type WgslExpression =
  | WgslName
  | { readonly kind: 'number'; readonly text: string }
  | { readonly kind: 'call'; readonly callee: WgslName; readonly args: readonly WgslExpression[] }
  | { readonly kind: 'unary'; readonly op: string; readonly operand: WgslExpression }
  | { readonly kind: 'binary'; readonly op: string; readonly left: WgslExpression; readonly right: WgslExpression }
  /** A member or an element of a value. */
  | { readonly kind: 'part' };

const PRECEDENCE = new Map<string, number>([
  ['||', 1], ['&&', 2], ['|', 3], ['^', 4], ['&', 5], ['==', 6], ['!=', 6], ['<', 7], ['>', 7], ['<=', 7], ['>=', 7],
  ['<<', 8], ['>>', 8], ['+', 9], ['-', 9], ['*', 10], ['/', 10], ['%', 10],
]);
const NONE: readonly WgslExpression[] = [];
const UNARY = new Set(['-', '!', '~', '&', '*']);

/** The binary operator at `lex`, or undefined. Inside a template list a `>` closes the list, whatever follows it. */
function operatorAt(lex: WgslLexer, inTemplate: boolean): string | undefined {
  if (lex.text === '' || (inTemplate && lex.text === '>')) return undefined;
  const two = lex.source.slice(lex.start, lex.start + 2);
  return PRECEDENCE.has(two) ? two : PRECEDENCE.has(lex.text) ? lex.text : undefined;
}

/** Whether the `<` at `at`, after an identifier, opens a template list rather than compares: WGSL's template list
 *  discovery, followed until that one `<` is settled. */
function opensTemplate(source: string, at: number): boolean {
  const lex = new WgslLexer(source, at);
  // Each undecided `<`, by the bracket depth it sits at.
  const open: number[] = [];
  let depth = 0;
  let afterName = true;
  while (lex.text !== '') {
    const { text: c, word } = lex;
    const following = source[lex.end];
    if (c === '<' && afterName) {
      if (following === '<' || following === '=') lex.next();
      else open.push(depth);
    } else if (c === '>') {
      if (open.at(-1) === depth) open.pop();
      else if (following === '=') lex.next();
      if (open.length === 0) return true;
    } else if (c === '(' || c === '[') {
      depth++;
    } else if (c === ')' || c === ']' || ((c === '&' || c === '|') && following === c)) {
      while (open.length > 0 && open.at(-1)! >= depth) open.pop();
      if (c === ')' || c === ']') depth--;
      else lex.next();
    } else if ((c === '!' || c === '=') && following === '=') {
      lex.next();
    } else if (c === '=' || c === ';' || c === '{' || c === ':') {
      return false;
    }
    if (open.length === 0) return false;
    afterName = word;
    lex.next();
  }
  return false;
}

/** From the token after an opening bracket, each expression up to `close`, and past it. */
function parseList(lex: WgslLexer, close: string): WgslExpression[] {
  const out: WgslExpression[] = [];
  while (!lex.take(close)) {
    out.push(parseExpression(lex, close === '>'));
    if (!lex.take(',')) {
      lex.expect(close);
      break;
    }
  }
  return out;
}

export function parseArguments(lex: WgslLexer): WgslExpression[] {
  lex.expect('(');
  return parseList(lex, ')');
}

export function parseTemplateList(lex: WgslLexer): readonly WgslExpression[] {
  return lex.take('<') ? parseList(lex, '>') : NONE;
}

/** A name where only a type can stand, so a `<` after it opens its template list. */
export function parseType(lex: WgslLexer): WgslName {
  const { start } = lex;
  const name = lex.identifier();
  const args = parseTemplateList(lex);
  return { kind: 'name', name, args, start, end: lex.lastEnd };
}

function parsePrimary(lex: WgslLexer): WgslExpression {
  if (lex.take('(')) {
    const inner = parseExpression(lex);
    lex.expect(')');
    return inner;
  }
  if (lex.word) {
    const { text, start } = lex;
    lex.next();
    const args = lex.text === '<' && opensTemplate(lex.source, lex.start) ? parseTemplateList(lex) : NONE;
    const name: WgslName = { kind: 'name', name: text, args, start, end: lex.lastEnd };
    return lex.text === '(' ? { kind: 'call', callee: name, args: parseArguments(lex) } : name;
  }
  const { text } = lex;
  if (!/^\.?\d/.test(text)) throw new WgslSyntaxError(`WGSL: expected an expression at ${lex.start}`);
  lex.next();
  return { kind: 'number', text };
}

function parseUnary(lex: WgslLexer): WgslExpression {
  const op = lex.text;
  if (UNARY.has(op)) {
    lex.next();
    return { kind: 'unary', op, operand: parseUnary(lex) };
  }
  let value = parsePrimary(lex);
  for (;;) {
    if (lex.take('.')) lex.identifier();
    else if (lex.take('[')) {
      parseExpression(lex);
      lex.expect(']');
    } else return value;
    value = { kind: 'part' };
  }
}

/** The expression at `lex`, and past it. WGSL wants parentheses where some operators mix, which this does not ask
 *  for: an expression it accepts and WGSL does not is the compiler's to refuse. */
export function parseExpression(lex: WgslLexer, inTemplate = false, above = 0): WgslExpression {
  let left = parseUnary(lex);
  for (;;) {
    const op = operatorAt(lex, inTemplate);
    const precedence = op === undefined ? 0 : PRECEDENCE.get(op)!;
    if (precedence <= above) return left;
    lex.seek(lex.start + op!.length);
    left = { kind: 'binary', op: op!, left, right: parseExpression(lex, inTemplate, precedence) };
  }
}
