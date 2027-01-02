// Which of the files a schema imports are CommonJS, and their evaluation in Node, which the module runner cannot do.

import { readFile } from 'node:fs/promises';
import { createRequire, findPackageJSON } from 'node:module';
import { pathToFileURL } from 'node:url';
import { parseAst } from 'vite';

/** Whether an installed package's file is CommonJS: as its extension or its package's `type` says, else, where neither
 *  makes it a module, by whether it has a module's syntax, as bundlers read one. */
export async function isCommonJs(file: string, code: string): Promise<boolean> {
  const explicit = file.endsWith('.cjs');
  if (!explicit && (!file.endsWith('.js') || !file.includes('/node_modules/') || (await packageType(file)) === 'module')) return false;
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

/** Node still resolves require calls under its own conditions. */
function requiredFiles(file: string, code: string): string[] {
  const require = createRequire(file);
  const files = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (node === null || typeof node !== 'object') return;
    const call = node as { type?: string; callee?: { type: string; name?: string }; arguments?: { type: string; value?: unknown }[] };
    const specifier = call.arguments?.[0];
    if (call.type === 'CallExpression' && call.callee?.type === 'Identifier' && call.callee.name === 'require'
      && specifier?.type === 'Literal' && typeof specifier.value === 'string') {
      try {
        const resolved = require.resolve(specifier.value);
        if (resolved.startsWith('/') && /\.c?js$/.test(resolved)) files.add(resolved);
      } catch {
        // Optional dependencies can be absent.
      }
    }
    Object.values(node).forEach(visit);
  };
  // A CommonJS file may return from its top level.
  visit(parseAst(`function commonJS() {\n${code.replace(/^#![^\n]*/, '')}\n}`));
  return [...files];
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

  private readonly prepared = new Map<string, string>();
  private preparing: Promise<void> = Promise.resolve();

  constructor(private readonly read: Set<string>) {}

  prepare(file: string, code: string, load: (file: string) => Promise<string | undefined>): Promise<void> {
    const next = this.preparing.then(() => this.prepareBranch(file, code, load));
    this.preparing = next.catch(() => {});
    return next;
  }

  private async prepareBranch(file: string, code: string, load: (file: string) => Promise<string | undefined>): Promise<void> {
    if (this.prepared.has(file)) return;
    this.prepared.set(file, code);
    try {
      for (const dependency of requiredFiles(file, code)) {
        if (this.prepared.has(dependency)) continue;
        this.read.add(dependency);
        const source = await load(dependency);
        if (source !== undefined) await this.prepareBranch(dependency, source, load);
      }
    } catch (error) {
      this.prepared.delete(file);
      throw error;
    }
  }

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
        const code = this.prepared.get(filename);
        if (code === undefined) return load!(module, filename);
        return (module as NodeJS.Module & { _compile(text: string, file: string): void })._compile(code, filename);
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
