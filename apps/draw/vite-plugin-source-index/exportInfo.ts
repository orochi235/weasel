import { parseSync } from 'oxc-parser';
import type { SourceIndex, SourceMatch } from '../src/dev/sourceIndex.types.ts';

function readJsdoc(value: string): string | null {
  return value.slice(1).split('\n').map((line) => line.replace(/^\s*\*\s?/, '').trimEnd()).join('\n').trim() || null;
}

function parseFile(path: string, source: string): ReturnType<typeof parseSync> | undefined {
  try {
    const parsed = parseSync(path, source);
    if (parsed.errors.length === 0) return parsed;
  } catch {
    // An incomplete source file should not prevent the other exports from being served.
  }
}

/** Declarations take precedence over export lists, then the first path in sort order wins. */
export function indexExports(files: Readonly<Record<string, string>>): SourceIndex {
  const declared = new Map<string, SourceMatch>();
  const listed = new Map<string, SourceMatch>();
  const sorted = Object.entries(files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  for (const [path, source] of sorted) {
    const parsed = parseFile(path, source);
    if (!parsed) continue;
    const declarations = new Set(parsed.program.body.flatMap((node) =>
      (node.type === 'ExportNamedDeclaration' && node.declaration) || node.type === 'ExportDefaultDeclaration'
        ? [node.start] : []));
    const comments = parsed.comments.values();
    let next = comments.next();
    let previousOffset = 0;
    let line = 1;
    for (const { start, entries } of parsed.module.staticExports) {
      line += source.slice(previousOffset, start).split('\n').length - 1;
      previousOffset = start;
      let comment;
      while (!next.done && next.value.end <= start) {
        comment = next.value;
        next = comments.next();
      }
      const jsdoc = comment?.type === 'Block' && comment.value.startsWith('*') && !source.slice(comment.end, start).trim()
        ? readJsdoc(comment.value) : null;
      const target = declarations.has(start) ? declared : listed;
      for (const { exportName } of entries) {
        const name = exportName.kind === 'Default' ? 'default' : exportName.name;
        if (name !== null && !target.has(name)) target.set(name, { path, line, jsdoc });
      }
    }
  }
  for (const [name, match] of listed) if (!declared.has(name)) declared.set(name, match);
  return Object.fromEntries(declared);
}
