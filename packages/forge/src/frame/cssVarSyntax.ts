import { closeOf, closerOf, cssTokens, isDelim, tokenAt, type CssToken } from '@weasel-js/svg';

const significant = (text: string) => Array.from(cssTokens(text)).filter((token) => token.kind !== 'space' && token.kind !== 'comment');

function customName(token: CssToken | undefined): string | undefined {
  return token?.kind === 'ident' && token.value.startsWith('--') && token.value.length > 2 ? token.value : undefined;
}

export function varRefs(text: string, into: Set<string> = new Set()): Set<string> {
  const tokens = significant(text);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token.kind !== 'function' || token.value.toLowerCase() !== 'var') continue;
    const name = customName(tokens[i + 1]);
    if (name) into.add(name);
  }
  return into;
}

/** A `var()` in a value that stands in no other one's fallback. */
export interface VarUse {
  /** The custom property's name, with its `--`. */
  readonly name: string;
  /** What stands in where that property is not set; null where it writes none. */
  readonly fallback: string | null;
  readonly start: number;
  readonly end: number;
}

export function outerVars(text: string): VarUse[] {
  const uses: VarUse[] = [];
  for (let token = tokenAt(text, 0); token;) {
    let next = token.end;
    if (token.kind === 'function' && token.value.toLowerCase() === 'var') {
      next = closeOf(text, token.start) ?? text.length;
      const inner = text.slice(token.end, text[next - 1] === ')' ? next - 1 : next);
      const [name, comma] = significant(inner);
      const custom = customName(name);
      if (custom) uses.push({ name: custom, fallback: isDelim(comma, ',') ? inner.slice(comma!.end) : null, start: token.start, end: next });
    }
    token = tokenAt(text, next);
  }
  return uses;
}

function* declarations(block: string): Iterable<string> {
  let start = 0;
  for (let token = tokenAt(block, 0); token;) {
    if (isDelim(token, ';')) {
      yield block.slice(start, token.start);
      start = token.end;
    }
    const end = closerOf(token) ? (closeOf(block, token.start) ?? block.length) : token.end;
    token = tokenAt(block, end);
  }
  yield block.slice(start);
}

export function readBlock(block: string, defs: Map<string, Set<string>>, seeds: Set<string> | null): void {
  for (const declaration of declarations(block)) {
    const [property, separator] = significant(declaration);
    const name = isDelim(separator, ':') ? customName(property) : undefined;
    if (name) {
      const refs = defs.get(name) ?? new Set<string>();
      varRefs(declaration.slice(separator!.end), refs);
      defs.set(name, refs);
    } else if (seeds) varRefs(declaration, seeds);
  }
}

const STATES = new Set([
  'hover', 'active', 'focus-visible', 'focus-within', 'focus', 'visited', 'target',
  'before', 'after', 'first-line', 'first-letter',
]);

export function possibleSelector(selector: string): string {
  const tokens = significant(selector);
  let out = '';
  let from = 0;
  let inAttribute = false;
  for (let i = 0; i < tokens.length; i++) {
    const colon = tokens[i]!;
    if (colon.start < from) continue;
    if (isDelim(colon, '[')) inAttribute = true;
    if (isDelim(colon, ']')) inAttribute = false;
    if (inAttribute || !isDelim(colon, ':')) continue;
    const doubled = isDelim(tokens[i + 1], ':');
    const pseudo = tokens[i + (doubled ? 2 : 1)];
    if (!pseudo || (pseudo.kind !== 'ident' && pseudo.kind !== 'function')) continue;
    const name = pseudo.value.toLowerCase();
    const end = pseudo.kind === 'function' ? closeOf(selector, pseudo.start) : pseudo.end;
    if (end === null) continue;
    const inside = selector.slice(pseudo.end, end - 1);
    if (!doubled && !STATES.has(name) && !(name === 'not' && pseudo.kind === 'function' && possibleSelector(inside) !== inside)) continue;
    out += selector.slice(from, colon.start) + ':is(*)';
    from = end;
  }
  return out + selector.slice(from);
}
