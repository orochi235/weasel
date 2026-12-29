/**
 * Dev-only Vite plugin. Walks every transformed module's AST and, for any
 * function-valued property of an object literal (e.g. `{ onStart: (e) => …,
 * onMove: (e) => … }`), wraps the function with
 *
 *   /*#__PURE__\*\/ Object.assign(<fn>, { __source: { file, line, col } })
 *
 * so the dev inspector can render an "open in editor" link pointing at the
 * authoring site of each callback.
 */
import { parseAst, type Plugin } from 'vite';
import MagicString from 'magic-string';
import { walk } from 'estree-walker';
import type { FunctionExpression, Node, Property } from 'estree';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

interface Options {
  /** Absolute directory paths whose modules are rewritten. */
  includeDirs: readonly string[];
}

export function callbackSourcePlugin(opts: Options): Plugin {
  return {
    name: 'weasel:callback-source',
    apply: 'serve',
    enforce: 'pre',
    transform(code, id) {
      if (!shouldTransform(id, opts.includeDirs)) return null;
      if (!code.includes('(') && !code.includes('=>')) return null;

      const lang = id.endsWith('.tsx') ? 'tsx'
        : id.endsWith('.ts') ? 'ts'
        : id.endsWith('.jsx') ? 'jsx' : 'js';
      let ast: Node;
      try {
        ast = parseAst(code, {
          sourceType: 'module',
          lang,
        } as Parameters<typeof parseAst>[1]) as unknown as Node;
      } catch {
        return null;
      }

      const ms = new MagicString(code);
      let mutated = false;
      const lineOffsets = buildLineOffsets(code);

      const tag = (fn: Node, start = offsetOf(fn), prefix = '', origin = start): void => {
        const end = offsetOf(fn, 'end');
        const { line, col } = offsetToLineCol(lineOffsets, origin);
        const meta = JSON.stringify({ file: id, line, col });
        ms.appendLeft(start, `${prefix}/*#__PURE__*/Object.assign(`);
        ms.appendLeft(end, `,{__source:${meta}})`);
        mutated = true;
      };

      walk(ast, {
        enter(node) {
          if (node.type === 'Property') {
            if (node.shorthand) return;
            const v = node.value;
            if (v.type !== 'FunctionExpression' && v.type !== 'ArrowFunctionExpression') return;
            if (node.kind !== 'init') return;
            if (node.method && v.type === 'FunctionExpression') {
              if (usesSuper(v)) return;
              rewriteMethodKey(ms, node, v);
              const keyword = `${v.async ? 'async ' : ''}function${v.generator ? '*' : ''}`;
              tag(v, offsetOf(v), ': ', offsetOf(node.key));
              ms.appendLeft(offsetOf(v), keyword);
            } else tag(v);
            return;
          }
          // Named handler consts (`const collapseDeferredClick = (ctx) => …`)
          // referenced from a route table by identifier, where the property
          // rule above sees an Identifier, not a function.
          if (node.type === 'VariableDeclarator') {
            const init = node.init;
            if (!init) return;
            if (init.type !== 'FunctionExpression' && init.type !== 'ArrowFunctionExpression') return;
            if (node.id.type !== 'Identifier') return;
            // Capitalized names are React components by convention. Wrapping one
            // in `Object.assign(...)` hides the declaration from Fast Refresh
            // and downgrades the module to a full reload.
            if (!/^[a-z_$]/.test(node.id.name)) return;
            tag(init);
          }
        },
      });

      if (!mutated) return null;
      return { code: ms.toString(), map: ms.generateMap({ hires: 'boundary' }) };
    },
  };
}

function offsetOf(node: Node, edge: 'start' | 'end' = 'start'): number {
  const range = node as Node & { start: number; end: number };
  return edge === 'start' ? range.start : range.end;
}

function usesSuper(fn: FunctionExpression): boolean {
  let found = false;
  walk(fn, {
    enter(node) {
      if (node.type === 'Super') found = true;
      if (found) this.skip();
    },
  });
  return found;
}

function rewriteMethodKey(ms: MagicString, method: Property, fn: FunctionExpression): void {
  const start = offsetOf(method);
  const keyStart = offsetOf(method.key);
  const keyEnd = offsetOf(method.key, 'end');
  const params = offsetOf(fn);
  ms.remove(start, keyStart);
  ms.remove(keyEnd, params);
  const key = method.key;
  // A colon after a bare __proto__ key would change the object's prototype.
  const special = key.type === 'Identifier' ? key.name === '__proto__' : key.type === 'Literal' && key.value === '__proto__';
  if (method.computed) {
    ms.appendRight(keyStart, '[(');
    ms.appendLeft(keyEnd, ')]');
  } else if (special) ms.overwrite(keyStart, keyEnd, '["__proto__"]');
}

function buildLineOffsets(code: string): readonly number[] {
  const offsets: number[] = [0];
  for (let i = 0; i < code.length; i++) {
    if (code.charCodeAt(i) === 10) offsets.push(i + 1);
  }
  return offsets;
}

function offsetToLineCol(
  lineOffsets: readonly number[],
  offset: number,
): { line: number; col: number } {
  // Binary search for the greatest lineOffset <= offset.
  let lo = 0;
  let hi = lineOffsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (lineOffsets[mid]! <= offset) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, col: offset - lineOffsets[lo]! };
}

/** Every workspace package's `src` directory: tools and actions are declared across
 *  the packages, not in one or two of them. */
export function packageSourceDirs(repoRoot: string): readonly string[] {
  const packages = resolve(repoRoot, 'packages');
  return readdirSync(packages, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => resolve(packages, d.name, 'src'))
    .filter((dir) => existsSync(dir));
}

export function shouldTransform(id: string, includeDirs: readonly string[]): boolean {
  if (id.includes('node_modules')) return false;
  if (id.includes('?')) return false;
  if (!/\.(t|j)sx?$/.test(id)) return false;
  // Skip test files — irrelevant and adds noise.
  if (/\.(test|spec|stories)\.[tj]sx?$/.test(id)) return false;
  const path = id.replace(/\\/g, '/');
  return includeDirs.some((dir) => path.startsWith(`${dir.replace(/\\/g, '/').replace(/\/$/, '')}/`));
}
