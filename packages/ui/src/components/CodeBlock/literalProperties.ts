import { Prism } from 'prism-react-renderer';

type Stream = Array<string | Prism.Token>;

/** The languages whose object keys this pass marks. */
const LANGUAGES = ['javascript', 'typescript', 'jsx', 'tsx'] as const;

const NAME = /^[_$a-zA-Z\xA0-\uFFFF][$\w\xA0-\uFFFF]*$/;
const PIECES = /[_$a-zA-Z\xA0-\uFFFF][$\w\xA0-\uFFFF]*|\s+|[^\s_$a-zA-Z\xA0-\uFFFF]+/g;

/** Tokens whose text a key can be, besides plain text: `default`, `type` and `string` are keys too. */
const NAME_TYPES = new Set(['keyword', 'builtin', 'boolean', 'maybe-class-name', 'known-class-name']);
/** Tokens that wrap code which sits in the enclosing brackets: a parameter list, a JSX attribute's `={…}`. */
const INLINE_TYPES = new Set(['parameter', 'script']);
/** Tokens that hold code with brackets of its own: a JSX tag, a template's `${…}`. */
const REGION_TYPES = new Set(['tag', 'interpolation']);
const SKIPPED_TYPES = new Set(['comment', 'doc-comment', 'hashbang', 'prolog']);
/** After these keywords a `{` opens a block; after any other, an expression is expected. */
const BLOCK_KEYWORDS = new Set(['else', 'try', 'catch', 'do', 'finally', 'static']);
/** Keywords whose declaration's next `{` opens its body: members for a class, an interface or an enum. */
const HEADERS = new Map<string, Kind>([
  ['class', 'object'], ['interface', 'object'], ['enum', 'object'], ['namespace', 'block'],
]);
/** Words that may stand before a class's or a type's member name. */
const MODIFIERS = new Set([
  'public', 'private', 'protected', 'static', 'readonly', 'declare', 'abstract', 'override', 'accessor', 'async',
  'get', 'set',
]);
/** What may come right before a `{` that still belongs to a return annotation's type, not the function's body. */
const TYPE_CONTINUES = new Set(['=>', ':', '|', '&', '<', ',', '(', '[', '?', 'keyof', 'typeof', 'readonly', 'infer', 'extends', 'is']);
const CONTROL_HEADERS = new Set(['if', 'for', 'while', 'with']);
const RESTRICTED = new Set(['return', 'break', 'continue', 'throw']);
const EXPRESSION_KEYWORDS = new Set(['await', 'case', 'delete', 'in', 'instanceof', 'new', 'of', 'typeof', 'void', 'yield']);
const STRING_TYPES = new Set(['string', 'string-property']);

interface Item {
  owner: Stream;
  at: number;
  text: string;
  type: string;
  /** A line break stands between this item and the one before it. */
  nl: boolean;
}

/**
 * What a bracket opened. `block` holds statements (a snippet's top level, a function's body, a switch's); `object` holds
 * members (an object literal, a type literal, an interface's, a class's or an enum's body); `paren` and `expr` hold an
 * expression.
 */
type Kind = 'block' | 'object' | 'paren' | 'expr';

interface Frame {
  kind: Kind;
  /** At a statement's start in a block, or a member's start in an object. */
  start: boolean;
  /** Ternary `?`s open at this depth, each waiting for its `:`. */
  ternary: number;
  /** A `case` or `default` clause is open, waiting for its colon. */
  clause: boolean;
  /** A type alias is pending its `=`, or a return annotation or alias type is being read. */
  type: 'alias-head' | 'alias' | 'return' | undefined;
  /** This parenthesis surrounds a control statement's condition. */
  control: boolean;
  /** The kind the next `{` at this depth opens, after a declaration's keyword. */
  header: Kind | undefined;
  /** The item this frame's own `(` closed at, so a `:` after it starts a return annotation. */
  closedParen: number;
}

/**
 * Marks each name that is an object key, an interface's or a class's member, as a `literal-property` token aliased
 * `property`, and each quoted key as a `string-property`, and returns the stream. Each bracket keeps what it opened and
 * where in it the walk stands (at a statement's or a member's start, in a value with its open ternaries, in a return
 * annotation), over the tokens Prism already produced, so a string, a comment or a regex never counts as code.
 */
export function markLiteralProperties(stream: Stream): Stream {
  return walk(stream);
}

let installed = new Set<Prism.Grammar>();
let hooked = false;

/** Removes the grammars' own guess at keys and runs {@link markLiteralProperties} after each tokenize in their place. */
export function installLiteralProperties(): void {
  const grammars = new Set<Prism.Grammar>();
  for (const lang of LANGUAGES) {
    const grammar = Prism.languages[lang];
    if (!grammar) continue;
    delete (grammar as Record<string, unknown>)['literal-property'];
    grammars.add(grammar);
  }
  installed = grammars;
  if (hooked) return;
  hooked = true;
  Prism.hooks.add('after-tokenize', afterTokenize);
}

function afterTokenize(env: Prism.Environment): void {
  if (!installed.has(env.grammar as Prism.Grammar) || !Array.isArray(env.tokens)) return;
  env.tokens = markLiteralProperties(env.tokens as Stream);
}

/** One run of code with brackets of its own: the whole snippet, or a region inside it. */
function walk(stream: Stream): Stream {
  const regions: Prism.Token[] = [];
  const items: Item[] = [];
  const out = explode(stream, items, regions, { nl: false });
  classify(items);
  for (const region of regions) region.content = walk(region.content as Stream);
  return merged(out);
}

/**
 * Splits plain text into names and gaps, lists the significant ones in order with whether a line break precedes each,
 * and returns the new stream.
 */
function explode(stream: Stream, items: Item[], regions: Prism.Token[], gap: { nl: boolean }): Stream {
  const out: Stream = [];
  const add = (text: string, type: string) => {
    items.push({ owner: out, at: out.length, text, type, nl: gap.nl });
    gap.nl = false;
  };
  for (const part of stream) {
    if (typeof part === 'string') {
      for (const piece of part.match(PIECES) ?? []) {
        if (/^\s+$/.test(piece)) gap.nl ||= piece.includes('\n');
        else add(piece, 'plain');
        out.push(piece);
      }
      continue;
    }
    if (Array.isArray(part.content) && INLINE_TYPES.has(part.type)) {
      part.content = explode(part.content, items, regions, gap);
    } else {
      const text = textOf(part);
      if (SKIPPED_TYPES.has(part.type)) gap.nl ||= text.includes('\n');
      else add(text, part.type);
      if (REGION_TYPES.has(part.type)) regions.push(part);
      else if (Array.isArray(part.content)) collectRegions(part.content, regions);
    }
    out.push(part);
  }
  return out;
}

function collectRegions(stream: Stream, regions: Prism.Token[]): void {
  for (const part of stream) {
    if (typeof part === 'string') continue;
    if (REGION_TYPES.has(part.type)) regions.push(part);
    else if (Array.isArray(part.content)) collectRegions(part.content, regions);
  }
}

function textOf(token: string | Prism.Token): string {
  if (typeof token === 'string') return token;
  if (typeof token.content === 'string') return token.content;
  return Array.isArray(token.content) ? token.content.map(textOf).join('') : textOf(token.content);
}

function frame(kind: Kind, control = false): Frame {
  return { kind, start: true, ternary: 0, clause: false, type: undefined, control, header: undefined, closedParen: -1 };
}

function canEndLine(item: Item | undefined, type: Frame['type']): boolean {
  if (!item) return false;
  if (type && TYPE_CONTINUES.has(item.text)) return false;
  if (item.type === 'keyword') {
    return type !== undefined || RESTRICTED.has(item.text) || !EXPRESSION_KEYWORDS.has(item.text);
  }
  if (!isPunctuation(item)) return true;
  return item.text === ')' || item.text === ']' || item.text === '}' || item.text === '>' && type !== undefined ||
    item.text === '++' || item.text === '--' || item.text === '!';
}

function classify(items: readonly Item[]): void {
  // The snippet's top level holds statements, unless it opens with `{`: then it is a fragment of a type or an object.
  const stack: Frame[] = [frame('block')];
  // Which colons end a label or a clause, so a `{` after one opens a block.
  const statementColons = new Set<number>();
  const isName = (item: Item) => (item.type === 'plain' || NAME_TYPES.has(item.type)) && NAME.test(item.text);

  for (let k = 0; k < items.length; k++) {
    const item = items[k]!;
    const prev = items[k - 1];
    const top = stack[stack.length - 1]!;
    const text = item.type === 'plain' || isPunctuation(item) ? item.text : '';
    if (item.nl && top.ternary === 0 && canEndLine(prev, top.type) &&
        (top.kind === 'block' || top.kind === 'object')) {
      if (top.type === 'alias' && !TYPE_CONTINUES.has(item.text)) top.type = undefined;
      top.start = top.type === undefined || top.type === 'return' && top.kind === 'object' && nextIsColon(items, k);
    }
    const atStart = top.start;
    top.start = false;

    if (text === '{' || text === '${') {
      const kind = text === '${' ? 'expr' : openedBy(top, prev, k - 1, atStart);
      stack.push(frame(kind));
    } else if (text === '(' || text === '[') {
      stack.push(frame('paren', text === '(' && prev?.type === 'keyword' && CONTROL_HEADERS.has(prev.text)));
    } else if (text === '}' || text === ')' || text === ']') {
      const closed = stack.length > 1 ? stack.pop()! : undefined;
      const parent = stack[stack.length - 1]!;
      if (text === ')') {
        if (closed?.control) parent.start = true;
        else parent.closedParen = k;
      }
      // After a block, the next statement or member starts; after a value, its separator is still to come.
      if (text === '}' && closed?.kind === 'block') parent.start = true;

    } else if (text === ':') {
      colon(top, k, prev);
    } else if (text === '?' && !optionalMark(items[k + 1])) {
      top.ternary++;
    } else if (text === ';' || text === ',') {
      if (text === ';' || top.kind === 'object') top.start = true;
      if (text === ';') top.type = undefined;
      top.header = undefined;
    } else if (text === '=') {
      top.type = top.type === 'alias-head' ? 'alias' : undefined;
      top.header = undefined;
    } else if (text === '=>') {
      if (top.type === 'return' && prev?.text !== ')') top.type = undefined;
      top.header = undefined;
    } else if (top.kind === 'block' && item.type === 'keyword' && (item.text === 'else' || item.text === 'do')) {
      top.start = true;
    } else if (top.kind === 'object' && atStart && (isName(item) || STRING_TYPES.has(item.type))) {
      member(top, item, k);
    } else if (top.kind === 'block' && atStart && isName(item)) {
      statement(top, item, k);
    } else if (item.type === 'string-property') {
      markString(item, 'string');
    }
    if (item.type === 'keyword' && HEADERS.has(item.text) && !nextIsColon(items, k)) top.header = HEADERS.get(item.text);
  }

  /** A name or a string at a member's start: its key if a colon follows, else a modifier keeps the start open. */
  function member(top: Frame, item: Item, k: number): void {
    if (nextIsColon(items, k)) {
      if (STRING_TYPES.has(item.type)) markString(item, 'string-property');
      else markProperty(item);
      top.type = undefined;
    } else {
      if (item.type === 'string-property') markString(item, 'string');
      if (MODIFIERS.has(item.text) && isName(item)) top.start = true;
    }
  }

  /** A name at a statement's start: `case` and `default` open a clause, and a name before a colon is a label. */
  function statement(top: Frame, item: Item, k: number): void {
    if (item.type === 'keyword' && item.text === 'type' && NAME.test(items[k + 1]?.text ?? '')) top.type = 'alias-head';
    else if (item.type === 'keyword' && (item.text === 'export' || item.text === 'declare')) top.start = true;
    if (item.type === 'keyword' && item.text === 'case') top.clause = true;
    else if (item.type === 'keyword' && item.text === 'default') top.clause = items[k + 1]?.text === ':';
    else if (items[k + 1]?.text === ':') statementColons.add(k + 1);
  }

  function colon(top: Frame, k: number, prev: Item | undefined): void {
    if (top.ternary > 0) {
      top.ternary--;
    } else if (top.clause) {
      top.clause = false;
      statementColons.add(k);
    } else if (statementColons.has(k)) {
      // A label's colon.
    } else if (prev && top.closedParen === k - 1) {
      top.type = 'return';
    }
    if (statementColons.has(k)) top.start = true;
  }

  function openedBy(top: Frame, prev: Item | undefined, at: number, atStart: boolean): Kind {
    if (!prev) return 'object';
    if (prev.type === 'tag' || prev.type === 'plain-text' || prev.type === 'script-punctuation') return 'expr';
    const header = top.header;
    if (header && !(isPunctuation(prev) && TYPE_CONTINUES.has(prev.text))) {
      top.header = undefined;
      return header;
    }
    if (top.type === 'alias') return 'object';
    if (top.type === 'return') {
      // A `{` where the annotation's type still expects more is a type literal; anywhere else, it is the body.
      if (TYPE_CONTINUES.has(prev.text) && (isPunctuation(prev) || prev.type === 'keyword')) return 'object';
      top.type = undefined;
      return 'block';
    }
    if (top.kind === 'block' && atStart) return 'block';
    if (prev.type === 'keyword') return BLOCK_KEYWORDS.has(prev.text) ? 'block' : 'object';
    if (!isPunctuation(prev) && prev.type !== 'plain') return 'object';
    switch (prev.text) {
      case ')': case '=>': case ';': case '}': return 'block';
      case '{': return top.kind === 'block' && atStart ? 'block' : 'object';
      case ':': return statementColons.has(at) ? 'block' : 'object';
      default: return 'object';
    }
  }
}

/** Punctuation and operators, by the token types Prism gives them, which a name's text never is. */
function isPunctuation(item: Item): boolean {
  if (item.type === 'plain') return !NAME.test(item.text);
  return item.type === 'punctuation' || item.type === 'operator' || item.type === 'arrow'
    || item.type === 'interpolation-punctuation';
}

/** A colon follows, after an optional `?` or a definite-assignment `!`. */
function nextIsColon(items: readonly Item[], k: number): boolean {
  const next = items[k + 1];
  if (next?.text === ':') return true;
  return (next?.text === '?' || next?.text === '!') && items[k + 2]?.text === ':';
}

/** A `?` followed by these marks an optional member or parameter, not a ternary. */
function optionalMark(next: Item | undefined): boolean {
  return next !== undefined && (next.text === ':' || next.text === ')' || next.text === ',' || next.text === '=');
}

function markProperty(item: Item): void {
  item.owner[item.at] = new Prism.Token('literal-property', item.text, 'property', item.text);
}

/** A quoted key is a `string-property` aliased `property`; a string Prism guessed was a key and isn't is a `string`. */
function markString(item: Item, type: 'string' | 'string-property'): void {
  item.owner[item.at] = new Prism.Token(type, item.text, type === 'string' ? undefined : 'property', item.text);
}

/** The stream with adjacent text joined again, as Prism leaves it. */
function merged(stream: Stream): Stream {
  const out: Stream = [];
  for (const part of stream) {
    const last = out[out.length - 1];
    if (typeof part === 'string' && typeof last === 'string') out[out.length - 1] = last + part;
    else out.push(part);
  }
  for (const part of out) {
    if (typeof part !== 'string' && Array.isArray(part.content) && INLINE_TYPES.has(part.type)) {
      part.content = merged(part.content);
    }
  }
  return out;
}
