import type { GlslScan, GlslToken } from './glslSource';

interface Edit { start: number; end: number; text: string }

const LAYOUT = 'layout(location = 0) ';
const SPLICE = /\\(?:\r\n|\r|\n)/g;

function expansion(
  source: string, words: readonly GlslToken[], entries: ReadonlySet<GlslToken>, main: string, qualifier?: GlslToken,
): string {
  let expanded = ' ';
  let previous: GlslToken | undefined;
  for (const word of words) {
    const joined = previous && previous.end >= 0 && word.start >= previous.end
      && source.slice(previous.end, word.start).replace(SPLICE, '') === '';
    if (previous && !joined) expanded += ' ';
    if (word === qualifier) expanded += LAYOUT;
    expanded += entries.has(word) ? main : word.text;
    previous = word;
  }
  return expanded + ' ';
}

function residual(source: string, start: number, end: number): string {
  return (source.slice(start, end).match(/\/\*[^]*?\*\/|\/\/(?:\\(?:\r\n|\r|\n)|[^\r\n])*|\\(?:\r\n|\r|\n)|\r\n|\r|\n/g) ?? []).join('');
}

function layoutEdit(source: string, scan: GlslScan, token: GlslToken, start: number, text: string): string | null {
  const shadowed = ['layout', 'location'].filter((name) => token.macros.has(name));
  if (!shadowed.length) return text;
  if (scan.hasLineDirective) return null;
  const newline = source.match(/\r\n|\r|\n/)?.[0] ?? '\n';
  const line = (source.slice(0, start).match(/\r\n|\r|\n/g)?.length ?? 0) + 1;
  if (token.call && !text.trimStart().startsWith(LAYOUT)) return null;
  const before = shadowed.map((name) => `#undef ${name}`);
  const after = shadowed.map((name) => `#define ${token.macros.get(name)?.definition}`);
  return ['', ...before, LAYOUT.trimEnd(), ...after, `#line ${line}`, text.trimStart().slice(LAYOUT.length)].join(newline);
}

/** Edit the entry points and output qualifier, leaving the driver to preprocess the remaining source. */
export function rewriteFragment(
  source: string, scan: GlslScan, entries: ReadonlySet<GlslToken>, main: string, qualifier?: GlslToken,
): string | null {
  const edits: Edit[] = [];
  const editedCalls = new Map<NonNullable<GlslToken['call']>, GlslToken[]>();
  for (const token of qualifier ? [...entries, qualifier] : entries) {
    if (token.call) editedCalls.set(token.call, []);
  }
  for (const token of scan.tokens) {
    if (token.call) {
      editedCalls.get(token.call)?.push(token);
    } else if (entries.has(token)) {
      const { start, end } = token;
      edits.push({ start, end, text: main + (source.slice(start, end).match(SPLICE) ?? []).join('') });
    } else if (token === qualifier) {
      const text = layoutEdit(source, scan, token, token.start, LAYOUT);
      if (text === null) return null;
      edits.push({ start: token.start, end: token.start, text });
    }
  }
  for (const [{ start, end }, words] of editedCalls) {
    if (words.some((word) => !entries.has(word) && (word.positionDependent || word.macros.has(word.text)))) return null;
    let text = expansion(source, words, entries, main, qualifier);
    if (qualifier && words.includes(qualifier)) {
      const layout = layoutEdit(source, scan, qualifier, start, text);
      if (layout === null) return null;
      text = layout;
    }
    edits.push({ start, end, text: text + residual(source, start, end) });
  }
  let from = 0;
  const chunks: string[] = [];
  for (const { start, end, text } of edits.sort((a, b) => a.start - b.start)) {
    chunks.push(source.slice(from, start), text);
    from = end;
  }
  chunks.push(source.slice(from));
  return chunks.join('');
}
