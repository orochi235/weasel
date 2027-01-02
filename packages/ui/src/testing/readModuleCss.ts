import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

/** Where the comment or string opening at `at` ends, or `at + 1` when none opens there. */
function skip(text: string, at: number): number {
  const c = text[at];
  if (c === '/' && text[at + 1] === '*') {
    const end = text.indexOf('*/', at + 2);
    return end < 0 ? text.length : end + 2;
  }
  if (c !== '"' && c !== "'") return at + 1;
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === c || text[i] === '\n') return i + 1;
  }
  return text.length;
}

/** What the parentheses opening at `open` hold, nested ones included, and where they close. */
function group(text: string, open: number): [inner: string, end: number] | null {
  let depth = 0;
  for (let i = open; i < text.length; i = skip(text, i)) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return [text.slice(open + 1, i), i + 1];
    }
  }
  return null;
}

/** Where the statement running from `from` ends: its first `;` outside a string, a comment, or parentheses. */
function statementEnd(text: string, from: number): number {
  let depth = 0;
  for (let i = from; i < text.length; i = skip(text, i)) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') depth = Math.max(0, depth - 1);
    else if (text[i] === ';' && depth === 0) return i;
  }
  return text.length;
}

/** `text` with each comment outside a string turned into a space. */
function withoutComments(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; ) {
    const end = skip(text, i);
    out += text.startsWith('/*', i) ? ' ' : text.slice(i, end);
    i = end;
  }
  return out;
}

/** An import's prelude, comments gone, as the sheet it names and its conditions; null when it names none. */
function importTarget(prelude: string): [href: string, conditions: string] | null {
  const url = /^url\(\s*/i.exec(prelude);
  let at = url ? url[0].length : 0;
  let href: string;
  if (prelude[at] === '"' || prelude[at] === "'") {
    const end = skip(prelude, at);
    href = prelude.slice(at + 1, end - 1);
    at = end;
  } else if (url) {
    const close = prelude.indexOf(')', at);
    if (close < 0) return null;
    href = prelude.slice(at, close).trim();
    at = close;
  } else return null;
  if (url) {
    const close = /^\s*\)/.exec(prelude.slice(at));
    if (!close) return null;
    at += close[0].length;
  }
  return [href, prelude.slice(at).trim()];
}

/** An import's conditions as the blocks a bundler wraps its sheet in: `layer(…)`, then `supports(…)`, then media. */
function wrap(css: string, conditions: string): string {
  let rest = conditions;
  let layer: string | undefined;
  if (/^layer(?![\w-])/i.test(rest)) {
    const named = rest[5] === '(' ? group(rest, 5) : null;
    layer = named?.[0].trim() ?? '';
    rest = rest.slice(named?.[1] ?? 5).trimStart();
  }
  let supports: string | undefined;
  const inner = /^supports\(/i.test(rest) ? group(rest, 8) : null;
  if (inner) [supports, rest] = [inner[0], rest.slice(inner[1]).trimStart()];
  const media = rest.trim();
  const block = (head: string, body: string) => `${head} {\n${body.endsWith('\n') ? body : `${body}\n`}}\n`;
  let out = css;
  if (layer !== undefined) out = block(layer ? `@layer ${layer}` : '@layer', out);
  if (supports) out = block(`@supports (${supports})`, out);
  if (media) out = block(`@media ${media}`, out);
  return out;
}

/** Keep relative assets attached to their original sheet when moving its rules. */
function rebaseUrls(text: string, source: string, entry: string): string {
  if (source === entry) return text;
  let out = '';
  let copied = 0;
  const url = /url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|((?:[^"'()\\\s]|\\.)*))\s*\)/iy;
  for (let i = 0; i < text.length; i = skip(text, i)) {
    if (/[\w\\@#-]/.test(text[i - 1] ?? '') || text.slice(i, i + 4).toLowerCase() !== 'url(') continue;
    url.lastIndex = i;
    const match = url.exec(text);
    if (!match) continue;
    const href = match[1] ?? match[2] ?? match[3]!;
    if (href && !/^(?:[a-z][a-z+0-9.-]*:|[\/#])/i.test(href)) {
      const split = href.search(/[?#]/);
      const path = split < 0 ? href : href.slice(0, split);
      const suffix = split < 0 ? '' : href.slice(split);
      const rebased = relative(entry, resolve(source, path));
      const quote = match[1] !== undefined ? '"' : match[2] !== undefined ? "'" : '';
      out += text.slice(copied, i) + `url(${quote}${rebased.startsWith('.') ? '' : './'}${rebased}${suffix}${quote})`;
      copied = url.lastIndex;
    }
    i = url.lastIndex - 1;
  }
  return out + text.slice(copied);
}

/**
 * A stylesheet's text as the bundler assembles it: each relative `@import`
 * replaced by the sheet it names, and a sheet already inlined under the same
 * conditions left out. For a test that reads rules off disk because jsdom
 * computes nothing; a module assembled from imports holds none itself.
 */
export function readModuleCss(file: string): string {
  return assemble(resolve(file), [], [], { sheets: new Map(), anonymous: 0 });
}

/** The conditions each sheet was inlined under, and how many anonymous layers were opened, each a layer apart. */
interface Seen {
  readonly sheets: Map<string, Set<string>>;
  anonymous: number;
}

/** `file` inlined under `chain`, the conditions of the imports around it, skipping what `seen` holds. */
function assemble(file: string, importers: string[], chain: string[], seen: Seen): string {
  if (importers.includes(file)) throw new Error(`readModuleCss: ${[...importers, file].join(' → ')} imports itself`);
  const text = readFileSync(file, 'utf8');
  const source = dirname(file);
  const entry = dirname(importers[0] ?? file);
  let out = '';
  let copied = 0;
  for (let i = 0; i < text.length; ) {
    if (text[i] !== '@' || !/^@import(?![\w-])/i.test(text.slice(i, i + 8))) {
      i = skip(text, i);
      continue;
    }
    const start = i;
    const end = statementEnd(text, start + 7);
    i = end === text.length ? end : text[end + 1] === '\n' ? end + 2 : end + 1;
    const target = importTarget(withoutComments(text.slice(start + 7, end)).trim());
    if (!target || !/^\.\.?\//.test(target[0])) continue;
    const [rel, conditions] = target;
    const path = resolve(dirname(file), rel);
    const anonymous = /^layer(?![\w(-])/i.test(conditions);
    if (anonymous) seen.anonymous += 1;
    const own = anonymous ? `${conditions}#${seen.anonymous}` : conditions;
    const within = own ? [...chain, own] : chain;
    const key = within.join('\n');
    const keys = seen.sheets.get(path) ?? new Set<string>();
    seen.sheets.set(path, keys);
    out += rebaseUrls(text.slice(copied, start), source, entry);
    copied = i;
    if (keys.has(key)) continue;
    keys.add(key);
    out += wrap(assemble(path, [...importers, file], within, seen), conditions);
  }
  return out + rebaseUrls(text.slice(copied), source, entry);
}
