/**
 * The route grammar's one escape: a backslash before a character makes it part
 * of the value rather than a delimiter. Each slot names the characters it lets a
 * backslash escape; before any other character, a backslash is itself.
 *
 *   - an arg: `\)` and `\\`; a drop, carry, or paste arg also `\|` and `\"`
 *   - a target: whitespace, `\+ \? \! \@ \# \$ \% \^ \&`, and `\\`
 *
 * In a drop, carry, or paste arg a balanced double-quoted run, as a MIME
 * parameter writes one (`name="draft (1)|notes.txt"`), is opaque to both the
 * closing paren and the `|` split.
 *
 * Writers escape only where the raw text would not read back, so a route that
 * needed no escape is spelled as it always was.
 */

const ARG_ESCAPES: ReadonlySet<string> = new Set(['\\', ')']);
const MIME_ESCAPES: ReadonlySet<string> = new Set(['\\', ')', '|', '"']);
const TARGET_DELIMITER = /[\s+?!@#$%^&]/;

function isTargetEscape(c: string | undefined): boolean {
  return c !== undefined && (c === '\\' || TARGET_DELIMITER.test(c));
}

/** The index of the `"` closing the quoted run that opens at `open`, or -1 when none does. With `escapes` set, a
 *  backslash before an escapable character takes it out of play; without, a backslash is itself. */
function quoteEnd(text: string, open: number, escapes: boolean): number {
  for (let i = open + 1; i < text.length; i++) {
    if (escapes && text[i] === '\\' && MIME_ESCAPES.has(text[i + 1]!)) { i++; continue; }
    if (text[i] === '"') return i;
  }
  return -1;
}

/** The arg slot that opens `rest` (its first character is the `(`): `end` is the index of its closing `)`, `text` the
 *  source between the parens, and `literal` set when the slot only closes with its backslashes read as themselves
 *  (`keyDown(\)` is the backslash key). The slot closes at the first unescaped `)`, outside a quoted run in a MIME
 *  arg, that a target, a sigil, or the end follows, so an unescaped `)` inside is the arg's own: `carry(A (B) C)` is the
 *  type `A (B) C`. An empty slot is never valid, so a `)` straight after the `(` closes it only when no later one could:
 *  `keyDown()?shift)` is the `)` key, optional Shift. Returns undefined when no `)` closes it. */
export function readArgSlot(rest: string, mime: boolean): { end: number; text: string; literal: boolean } | undefined {
  const escaped = scanArgSlot(rest, mime, true);
  if (escaped !== undefined) return { end: escaped, text: rest.slice(1, escaped), literal: false };
  // No escape-aware close: read every backslash as itself, as the grammar did before it had an escape. Only the
  // backslash changes meaning; a quoted run in a MIME arg stays opaque.
  const literal = scanArgSlot(rest, mime, false);
  return literal === undefined ? undefined : { end: literal, text: rest.slice(1, literal), literal: true };
}

/** The index of the `)` closing the arg slot that opens `rest`, read with or without backslash escapes, or undefined. */
function scanArgSlot(rest: string, mime: boolean, escapes: boolean): number | undefined {
  const escapable = mime ? MIME_ESCAPES : ARG_ESCAPES;
  // What may follow the slot: a target's whole `=>`, a sigil, or the end. A bare `=` is the arg's own.
  const closes = (i: number): boolean => /^\s*(?:[+?]|=>|$)/.test(rest.slice(i + 1));
  let first = -1;
  for (let i = 1; i < rest.length; i++) {
    const c = rest[i]!;
    if (escapes && c === '\\' && escapable.has(rest[i + 1]!)) { i++; continue; }
    if (mime && c === '"') {
      const q = quoteEnd(rest, i, escapes);
      if (q > 0) { i = q; continue; }
    }
    if (c === ')' && closes(i)) {
      if (i > 1) return i;
      first = i;
    }
  }
  return first > 0 ? first : undefined;
}

/** The value of a key or other non-MIME arg slot's source text: `\)` and `\\` unescaped. */
export function decodeArg(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && ARG_ESCAPES.has(text[i + 1]!)) i++;
    out += text[i];
  }
  return out;
}

/** A non-MIME arg written so it reads back: every `\` and `)` escaped. */
export function escapeArg(value: string): string {
  return value.replace(/[\\)]/g, (c) => `\\${c}`);
}

/**
 * Split a drop, carry, or paste arg into its MIME globs: at each `|` that is
 * neither escaped nor inside a balanced double-quoted run, each glob then
 * unescaped (`\|`, `\"`, `\)`, `\\`). `text/plain; name="a|b"` is one glob.
 */
export function decodeMimeList(arg: string): string[] {
  return splitMimeList(arg, true);
}

/** A MIME arg's globs, split at each `|` outside a balanced double-quoted run. With `escapes` set, an escaped `|`
 *  does not split and each glob is unescaped, as {@link decodeMimeList}; without, as an arg slot that closes only with
 *  its backslashes read as themselves holds one, a backslash is itself. */
export function splitMimeList(arg: string, escapes: boolean): string[] {
  const globs: string[] = [];
  let cur = '';
  for (let i = 0; i < arg.length; i++) {
    const c = arg[i]!;
    if (escapes && c === '\\' && MIME_ESCAPES.has(arg[i + 1]!)) { cur += arg[++i]; continue; }
    if (c === '"') {
      const q = quoteEnd(arg, i, escapes);
      if (q > 0) {
        const run = arg.slice(i, q + 1);
        cur += escapes ? decodeQuoted(run) : run;
        i = q;
        continue;
      }
    }
    if (c === '|') { globs.push(cur); cur = ''; continue; }
    cur += c;
  }
  globs.push(cur);
  return globs;
}

function decodeQuoted(run: string): string {
  let out = '';
  for (let i = 0; i < run.length; i++) {
    if (run[i] === '\\' && MIME_ESCAPES.has(run[i + 1]!)) i++;
    out += run[i];
  }
  return out;
}

/**
 * Join MIME globs into the `|` list a drop, carry, or paste arg holds, escaping
 * only what would not read back through {@link decodeMimeList}: a `|` outside
 * a quoted run, every `"` of a glob whose quotes do not pair, and a `\` before
 * an escapable character or at a glob's end. `decodeMimeList(encodeMimeList(g))`
 * is `g`.
 */
export function encodeMimeList(globs: readonly string[]): string {
  return globs.map(encodeGlob).join('|');
}

function encodeGlob(glob: string): string {
  const quotesPair = (glob.split('"').length - 1) % 2 === 0;
  let out = '';
  let quoted = false;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    const next = glob[i + 1];
    if (c === '\\') out += next === undefined || MIME_ESCAPES.has(next) ? '\\\\' : '\\';
    else if (c === '"') { if (quotesPair) { quoted = !quoted; out += c; } else out += '\\"'; }
    else if (c === '|') out += quoted ? c : '\\|';
    else out += c;
  }
  return out;
}

/** A MIME arg written so it reads back from a route: its `)` escaped too. */
export function escapeMimeArg(list: string): string {
  return list.replace(/\)/g, '\\)');
}

/** The target that opens `rest`: `end` is the index just past it, `value` its unescaped text. It stops at the first
 *  unescaped whitespace or sigil. */
export function readTarget(rest: string): { end: number; value: string } {
  let value = '';
  let i = 0;
  while (i < rest.length) {
    const c = rest[i]!;
    if (c === '\\' && isTargetEscape(rest[i + 1])) { value += rest[i + 1]; i += 2; continue; }
    if (TARGET_DELIMITER.test(c)) break;
    value += c;
    i++;
  }
  return { end: i, value };
}

/** A target written so it reads back: every whitespace character, sigil, and `\` escaped. */
export function escapeTarget(value: string): string {
  return [...value].map((c) => (isTargetEscape(c) ? `\\${c}` : c)).join('');
}
