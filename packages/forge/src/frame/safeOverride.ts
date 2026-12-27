const NAME_CHAR = String.raw`[\w\u0080-\uffff-]`;
const ESCAPE = String.raw`\\(?:[\da-fA-F]{1,6}(?:\r\n|[ \t\n\r\f])?|[^\da-fA-F\n\r\f])`;
const stringIn = (quote: string) => String.raw`${quote}(?:[^${quote}\\\n\r\f]|\\(?:\r\n|[\s\S]))*${quote}`;

/** The source of a pattern matching a custom property's name, written without escapes. */
export const CUSTOM_PROPERTY = `--${NAME_CHAR}+`;

const PROPERTY = new RegExp(`^${CUSTOM_PROPERTY}$`);
/** A string, a comment, a word, or one other character. An unclosed string or comment, or a brace, matches nothing. */
const TOKEN = new RegExp(
  String.raw`${stringIn('"')}|${stringIn("'")}|/\*[\s\S]*?\*/|[#@]?(?:${NAME_CHAR}|${ESCAPE})+|/(?!\*)|[^"'\\{}/]`,
  'y',
);
/** The rest of a `url(` whose address is unquoted: quotes and comments mean nothing in it, so it is one token. */
const URL_REST = new RegExp(String.raw`\([ \t\n\r\f]*(?:[^"'(){}\\\s\x00-\x1f\x7f]|${ESCAPE})*[ \t\n\r\f]*\)`, 'y');
const QUOTED_URL = /\([ \t\n\r\f]*["']/y;

function matchAt(pattern: RegExp, text: string, at: number): string | undefined {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0];
}

/** Whether `word` spells `url` once its escapes are read, as CSS compares a function's name. */
function spellsUrl(word: string): boolean {
  const read = word.replace(/\\(?:([\da-f]{1,6})\s*|(.))/gi, (_, hex: string | undefined, char: string) =>
    hex === undefined ? char : String.fromCharCode(Math.min(parseInt(hex, 16), 0xffff)),
  );
  return read.toLowerCase() === 'url';
}

/**
 * Whether a CSS variable override can be declared as given: a custom property name, and a value that cannot close
 * the declaration or the rule around it, nor reach past its own end. A value that could would let whoever sets it
 * write rules of their own, and one with an open bracket, string or comment would swallow the declarations after it.
 * A `!` outside brackets is refused too: a priority is no part of a value, and the browser drops one holding it.
 * The frame declares only what passes, so this is also whether an override is in force.
 */
export function isSafeOverride(name: string, value: string): boolean {
  if (!PROPERTY.test(name)) return false;
  const open: string[] = [];
  for (let at = 0; at < value.length; ) {
    const token = matchAt(TOKEN, value, at);
    if (token === undefined) return false;
    at += token.length;
    if (token === '(' || token === '[') {
      open.push(token);
    } else if (token === ')' || token === ']') {
      if (open.pop() !== (token === ')' ? '(' : '[')) return false;
    } else if (token === ';' || token === '!') {
      if (open.length === 0) return false;
    } else if (value[at] === '(' && spellsUrl(token) && matchAt(QUOTED_URL, value, at) === undefined) {
      const rest = matchAt(URL_REST, value, at);
      if (rest === undefined) return false;
      at += rest.length;
    }
  }
  return open.length === 0;
}
