// Which of the files a schema imports are CommonJS, and their evaluation in Node, which the module runner cannot do.

import { readFile } from 'node:fs/promises';
import { createRequire, findPackageJSON } from 'node:module';
import { pathToFileURL } from 'node:url';
import { parseAst } from 'vite';

/** Whether an installed package's file is CommonJS: as its extension or its package's `type` says, else, where neither
 *  makes it a module, by whether it has a module's syntax, as bundlers read one. */
export async function isCommonJs(file: string): Promise<boolean> {
  if (file.endsWith('.cjs')) return true;
  if (!file.endsWith('.js') || !file.includes('/node_modules/')) return false;
  const code = await readFile(file, 'utf8').catch(() => undefined);
  // One a plugin serves from no file is a module, as all a plugin gives is.
  if (code === undefined || (await packageType(file)) === 'module') return false;
  try {
    const { body } = parseAst(code);
    return !body.some((node) => /^(Import|Export)/.test(node.type)) && !(/\bimport\s*\.\s*meta\b|\bawait\b/.test(code) && hasModuleExpression(body));
  } catch {
    // CommonJS may hold what a module may not, such as a top-level `return`.
    return true;
  }
}

async function packageType(file: string): Promise<unknown> {
  const manifest = findPackageJSON(pathToFileURL(file));
  if (manifest === undefined) return undefined;
  return (JSON.parse(await readFile(manifest, 'utf8')) as { type?: unknown }).type;
}

/** Whether `node` holds an `import.meta`, or an `await` outside every function. */
function hasModuleExpression(node: unknown, inFunction = false): boolean {
  if (Array.isArray(node)) return node.some((each) => hasModuleExpression(each, inFunction));
  if (typeof node !== 'object' || node === null) return false;
  const { type, meta, await: waits, kind } = node as { type?: string; meta?: { name?: string }; await?: boolean; kind?: string };
  if (type === 'MetaProperty') return meta?.name === 'import';
  if (!inFunction && (type === 'AwaitExpression' ||
    (type === 'ForOfStatement' && waits) ||
    (type === 'VariableDeclaration' && kind === 'await using'))) return true;
  const inside = inFunction || (type !== undefined && type.includes('Function'));
  return Object.values(node).some((child) => hasModuleExpression(child, inside));
}

type ModuleCache = NodeJS.Dict<NodeJS.Module>;

/** `cache` without its native addons, which a process loads once. */
const scriptsOf = (cache: ModuleCache): ModuleCache =>
  Object.fromEntries(Object.entries(cache).filter(([file]) => !file.endsWith('.node')));

function putScripts(cache: ModuleCache, scripts: ModuleCache): void {
  for (const file of Object.keys(scriptsOf(cache))) Reflect.deleteProperty(cache, file);
  Object.assign(cache, scripts);
}

/** The CommonJS modules one schema import reaches: each evaluated once for it, and afresh for the next, apart from the
 *  modules the process itself has loaded. Adds each file loaded to `read`. */
export class CommonJsGraph {
  private modules: ModuleCache = {};

  constructor(private readonly read: Set<string>) {}

  /** What importing `file` gives a module: its exports by name, and whole as the default. */
  evaluate(file: string): Record<string, unknown> {
    const require = createRequire(file);
    const { cache, extensions } = require;
    const processModules = scriptsOf(cache);
    const loaders = { ...extensions };
    putScripts(cache, this.modules);
    // Heard as each starts to load, so one that throws, which Node then drops from its cache, is read too.
    Object.assign(extensions, Object.fromEntries(Object.entries(loaders).map(([extension, load]) => [
      extension,
      (module: NodeJS.Module, filename: string): unknown => {
        this.read.add(filename);
        return load!(module, filename);
      },
    ])));
    try {
      const exports: unknown = require(file);
      return { ...(typeof exports === 'object' || typeof exports === 'function' ? exports : {}), default: exports };
    } finally {
      this.modules = scriptsOf(cache);
      putScripts(cache, processModules);
      for (const extension of Object.keys(extensions)) {
        if (!Object.hasOwn(loaders, extension)) Reflect.deleteProperty(extensions, extension);
      }
      Object.assign(extensions, loaders);
    }
  }
}
