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
const BLOCK_KEYWORDS = new Set(['else', 'try', 'do', 'finally']);

interface Item {
  owner: Stream;
  at: number;
  text: string;
  type: string;
}

type Kind = 'block' | 'object' | 'paren' | 'expr';

/**
 * Marks each name that is an object key, an interface's or a class's member, as a `literal-property` token aliased
 * `property`, and returns the stream. A key is a name that directly follows an object's `{` or one of its own
 * separators and is followed by `:`; whether a `{` opens an object or a block is read from the token before it, over
 * the tokens Prism already produced, so a string, a comment or a regex never counts.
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
  const out = explode(stream, items, regions);
  classify(items);
  for (const region of regions) region.content = walk(region.content as Stream);
  return merged(out);
}

/** Splits plain text into names and gaps, lists the significant ones in order, and returns the new stream. */
function explode(stream: Stream, items: Item[], regions: Prism.Token[]): Stream {
  const out: Stream = [];
  for (const part of stream) {
    if (typeof part === 'string') {
      for (const piece of part.match(PIECES) ?? []) {
        if (!/^\s+$/.test(piece)) items.push({ owner: out, at: out.length, text: piece, type: 'plain' });
        out.push(piece);
      }
      continue;
    }
    if (Array.isArray(part.content) && INLINE_TYPES.has(part.type)) {
      part.content = explode(part.content, items, regions);
    } else {
      if (!SKIPPED_TYPES.has(part.type)) items.push({ owner: out, at: out.length, text: textOf(part), type: part.type });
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

function classify(items: readonly Item[]): void {
  const stack: { kind: Kind; at: number }[] = [];
  // What each `{` opened, and which colons end a label or a `case`, so a `{` after one opens a block.
  const opened = new Map<number, Kind>();
  const statementColons = new Set<number>();
  let caseDepth = -1;
  const isName = (item: Item) => (item.type === 'plain' || NAME_TYPES.has(item.type)) && NAME.test(item.text);

  for (let k = 0; k < items.length; k++) {
    const item = items[k]!;
    const prev = items[k - 1];
    const top = stack[stack.length - 1];
    const text = item.type === 'plain' || isPunctuation(item) ? item.text : '';

    if (text === '{' || text === '${') {
      const kind = text === '${' ? 'expr' : openedBy(prev, k - 1);
      opened.set(k, kind);
      stack.push({ kind, at: k });
    } else if (text === '(' || text === '[') {
      stack.push({ kind: 'paren', at: k });
    } else if (text === '}' || text === ')' || text === ']') {
      stack.pop();
    } else if (text === ':') {
      if (caseDepth === stack.length) {
        statementColons.add(k);
        caseDepth = -1;
      }
    } else if (item.type === 'keyword' && item.text === 'case') {
      caseDepth = stack.length;
    } else if (isName(item) && nextIsColon(items, k)) {
      if (top?.kind === 'object') {
        const afterSeparator = prev !== undefined && (prev.text === ',' || prev.text === ';') && isPunctuation(prev);
        if (prev && (k - 1 === top.at || afterSeparator)) markProperty(item);
      } else if ((!top || top.kind === 'block') && atStatement(prev, k - 1)) {
        statementColons.add(k + 1);
      }
    }
  }

  function atStatement(prev: Item | undefined, at: number): boolean {
    if (!prev) return true;
    if (isPunctuation(prev) && (prev.text === ';' || prev.text === '}')) return true;
    if (isPunctuation(prev) && prev.text === '{') return opened.get(at) === 'block';
    if (isPunctuation(prev) && prev.text === ':') return statementColons.has(at);
    return prev.type === 'keyword' && (prev.text === 'else' || prev.text === 'do');
  }

  function openedBy(prev: Item | undefined, at: number): Kind {
    // A snippet that opens with `{` is a fragment of a type or an object, as a type's definition shows.
    if (!prev) return 'object';
    if (prev.type === 'tag' || prev.type === 'plain-text' || prev.type === 'script-punctuation') return 'expr';
    if (prev.type === 'keyword') return BLOCK_KEYWORDS.has(prev.text) ? 'block' : 'object';
    if (!isPunctuation(prev) && prev.type !== 'plain') return 'object';
    switch (prev.text) {
      case ')': case '=>': case ';': case '}': return 'block';
      case '{': return opened.get(at) === 'block' ? 'block' : 'object';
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

function nextIsColon(items: readonly Item[], k: number): boolean {
  const next = items[k + 1];
  if (next?.text === ':') return true;
  return next?.text === '?' && items[k + 2]?.text === ':';
}

function markProperty(item: Item): void {
  item.owner[item.at] = new Prism.Token('literal-property', item.text, 'property', item.text);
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
