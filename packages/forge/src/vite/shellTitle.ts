import { readFileSync } from 'node:fs';
import type { Logger } from 'vite';
import type * as t from '@babel/types';
import { type Bindings, calleeOf, exportedName, objectOf, parseFile, prop, stringOf } from './ast.ts';
import { bindingsOf } from './topLevel.ts';
import { warnNew } from './warnNew.ts';

/** A shell config module's default export as the object literal its source writes, with the file's top-level `const`s. */
function configOf(code: string, file: string): { config: t.ObjectExpression | null; bindings: Bindings; wrappers: Set<string> } | null {
  let program: t.Program;
  try {
    program = parseFile(code, file);
  } catch {
    return null;
  }
  const bindings = bindingsOf(program);
  let config: t.Node | undefined;
  for (const stmt of program.body) {
    if (stmt.type === 'ExportDefaultDeclaration') config = stmt.declaration;
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.source) continue;
    for (const spec of stmt.specifiers) {
      if (spec.type === 'ExportSpecifier' && exportedName(spec.exported) === 'default') config = spec.local;
    }
  }
  // Whatever wraps the object, `defineShellConfig` or a project's own helper, is taken to hand it back.
  const wrapper = calleeOf(config, bindings);
  const wrappers = new Set(wrapper ? [wrapper] : []);
  return { config: objectOf(config, bindings, wrappers), bindings, wrappers };
}

/**
 * The `title` a shell config module's default export names, read from its source: the served document carries it
 * before any script runs. Undefined when the module names none, or builds it in a way that only running it tells.
 */
export function shellTitle(code: string, file: string): string | undefined {
  const read = configOf(code, file);
  return read ? stringOf(prop(read.config, 'title', read.bindings, read.wrappers), read.bindings) : undefined;
}

/** The array literal `node` is written as, through casts and top-level `const`s. */
function arrayOf(node: t.Node | undefined, bindings: Bindings, depth = 0): t.ArrayExpression | null {
  if (!node || depth > 16) return null;
  if (node.type === 'ArrayExpression') return node;
  if (node.type === 'Identifier') return arrayOf(bindings.get(node.name), bindings, depth + 1);
  if ('expression' in node && (node.type.startsWith('TS') || node.type === 'ParenthesizedExpression')) {
    return arrayOf(node.expression as t.Node, bindings, depth + 1);
  }
  return null;
}

const originOf = (url: string | undefined): string[] => {
  if (url === undefined) return [];
  try {
    const { origin } = new URL(url);
    return origin === 'null' ? [] : [origin];
  } catch {
    return [];
  }
};

/**
 * The origins a shell config's `capture.allowOrigins` lists, read from its source as the title is: the dev server
 * reads it without running the module, through spreads of lists it can read. An entry that is not a string written
 * out, or not a URL, is left out and handed to `dropped` as its source text; a list it cannot read, whole or spread,
 * is handed over with `list` true.
 */
export function shellAllowOrigins(code: string, file: string, dropped?: (text: string, list: boolean) => void): string[] {
  const read = configOf(code, file);
  if (!read) return [];
  const capture = objectOf(prop(read.config, 'capture', read.bindings, read.wrappers), read.bindings, new Set());
  const value = prop(capture, 'allowOrigins', read.bindings);
  const text = (node: t.Node) => code.slice(node.start ?? 0, node.end ?? 0);
  const entries = (node: t.Node, depth: number): string[] => {
    const list = arrayOf(node, read.bindings, depth);
    if (!list) {
      dropped?.(text(node), true);
      return [];
    }
    return list.elements.flatMap((el) => {
      if (!el) return [];
      if (el.type === 'SpreadElement') return entries(el.argument, depth + 1);
      const origins = originOf(stringOf(el, read.bindings));
      if (origins.length === 0) dropped?.(text(el), false);
      return origins;
    });
  };
  return value ? entries(value, 0) : [];
}

/** What the dev server reads from a shell config module's source. */
export interface ShellFields {
  title: string | undefined;
  allowOrigins: readonly string[];
}

/** Reads `file`'s shell fields; none when there is no file or it cannot be read. Warns through `logger` of each
 *  `allowOrigins` entry left out that was not left out the last time. */
export function readShellFields(file: string | undefined, logger?: Logger): ShellFields {
  let code: string;
  try {
    if (file === undefined) throw new Error('no shell config');
    code = readFileSync(file, 'utf8');
  } catch {
    warnNew(logger, 'allowOrigins', []);
    return { title: undefined, allowOrigins: [] };
  }
  const dropped: string[] = [];
  const allowOrigins = shellAllowOrigins(code, file, (text, list) => dropped.push(list ? unreadListText(text) : droppedOriginText(text)));
  warnNew(logger, 'allowOrigins', dropped);
  return { title: shellTitle(code, file), allowOrigins };
}

const droppedOriginText = (entry: string) =>
  `[forge] capture.allowOrigins entry ${entry} is not a URL written out as a string, so captures will not load from it. Write it with its scheme, as 'https://fonts.gstatic.com'.`;

const unreadListText = (list: string) =>
  `[forge] capture.allowOrigins reads ${list}, which forge cannot read without running the config, so captures will not load from its origins. Write it as a list of strings, or a const holding one, as ['https://fonts.gstatic.com'].`;
