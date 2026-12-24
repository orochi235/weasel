import { existsSync, globSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, join, parse, resolve } from 'node:path';
import type { IconTable } from '@weasel-js/icons';
import { literalValue } from './literal.ts';

/** A JSON file's value, less the byte-order mark some editors write and npm tolerates. */
export const readJson = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
/**
 * Hears a table that would not read, such as one caught mid-rewrite, which is then skipped. Without
 * one, the error throws.
 */
export type Unreadable = (file: string, error: Error) => void;

function read(file: string, unreadable?: Unreadable): IconTable | undefined {
  if (!unreadable) return readJson(file) as IconTable;
  try {
    return readJson(file) as IconTable;
  } catch (error) {
    unreadable(file, error as Error);
    return undefined;
  }
}

/** Where the table beside a generated icons.gen module sits. */
export const tableFileBeside = (genFile: string) => join(dirname(genFile), 'icons.table.json');

/** The table beside a generated icons.gen module. */
export function tableBeside(genFile: string, unreadable?: Unreadable): IconTable | undefined {
  const file = tableFileBeside(genFile);
  return existsSync(file) ? read(file, unreadable) : undefined;
}

/**
 * The namespace a generated icons.gen module binds, read from its scopedIcon call, however a compiler
 * spelled it (`(0, icons_1.scopedIcon)('fx')`, `scopedIcon$1('fx')`), else from the table beside it.
 * `from` is every file that decided it.
 */
export function namespaceIn(genFile: string): { readonly namespace: string | undefined; readonly from: readonly string[] } {
  const call = /scopedIcon[\w$]*(?:<[^>]*>)?\)?\(\s*(['"`])((?:\\[^]|(?!\1)[^\\])+)\1\s*\)/.exec(readFileSync(genFile, 'utf8'));
  const called = call ? literalValue(call[1]!, call[2]!) : undefined;
  if (called !== undefined) return { namespace: called, from: [genFile] };
  return { namespace: tableBeside(genFile)?.namespace, from: [genFile, tableFileBeside(genFile)] };
}

const readAll = (files: string[], unreadable?: Unreadable) => files.flatMap((f) => read(f, unreadable) ?? []);

/** Every source table file beside an icons.gen under a package's `src`, or under the package itself when it has none. */
const packageSourceTableFiles = (pkgDir: string) => sourceTableFilesUnder(existsSync(join(pkgDir, 'src')) ? join(pkgDir, 'src') : pkgDir);
const packageSourceTables = (pkgDir: string, unreadable?: Unreadable) => readAll(packageSourceTableFiles(pkgDir), unreadable);

/**
 * The table file a package directory declares through its `weaselIcons.table` field, or, for a package
 * with a `weaselIcons` field and no built table, every source table file it holds.
 */
export function declaredTableFiles(pkgDir: string): string[] {
  const pkgFile = join(pkgDir, 'package.json');
  if (!existsSync(pkgFile)) return [];
  const field = (readJson(pkgFile) as { weaselIcons?: { table?: string } }).weaselIcons;
  if (!field) return [];
  if (field.table && existsSync(join(pkgDir, field.table))) return [join(pkgDir, field.table)];
  return packageSourceTableFiles(pkgDir);
}

/** The tables of {@link declaredTableFiles}. */
export const declaredTables = (pkgDir: string, unreadable?: Unreadable): IconTable[] => readAll(declaredTableFiles(pkgDir), unreadable);

// A manifest with no name, such as a `dist/package.json` holding only `type`, does not root a package.
const named = (file: string) => existsSync(file) && typeof (readJson(file) as { name?: unknown }).name === 'string';

/** Finds the package directory a file belongs to, caching by directory. */
export function packageDirFinder() {
  const cache = new Map<string, string | undefined>();
  const find = (dir: string): string | undefined => {
    if (cache.has(dir)) return cache.get(dir);
    const parent = dirname(dir);
    const out = named(join(dir, 'package.json')) ? dir : parent === dir ? undefined : find(parent);
    cache.set(dir, out);
    return out;
  };
  return (file: string) => find(dirname(file));
}

const GEN = /^icons\.gen\.[cm]?[jt]sx?$/;
const SKIP = new Set(['node_modules', 'dist']);
const OWN_FIXTURES = join(import.meta.dirname, 'fixtures');

/** The tables of {@link sourceTableFilesUnder}. */
export const sourceTablesUnder = (dir: string, unreadable?: Unreadable): IconTable[] => readAll(sourceTableFilesUnder(dir), unreadable);

/** Every table file sitting beside a generated icons.gen anywhere under `dir`, outside `node_modules`, `dist` and this plugin's test fixtures. */
export function sourceTableFilesUnder(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    const entries = readdirSync(d, { withFileTypes: true });
    if (entries.some((e) => e.isFile() && GEN.test(e.name)) && existsSync(join(d, 'icons.table.json'))) out.push(join(d, 'icons.table.json'));
    for (const e of entries) {
      const path = join(d, e.name);
      if (e.isDirectory() && !SKIP.has(e.name) && !e.name.startsWith('.') && path !== OWN_FIXTURES) walk(path);
    }
  };
  if (existsSync(dir)) walk(dir);
  return out;
}

/**
 * The tables a package ships, or, when it is a linked workspace package or its declared table
 * is not built, the source tables under its `src`.
 */
function packageTables(pkg: string, unreadable?: Unreadable): IconTable[] {
  // A linked package's code is served from source, so its built table can lag a glyph just added.
  if (lstatSync(pkg).isSymbolicLink()) {
    const fromSource = packageSourceTables(realpathSync(pkg), unreadable);
    if (fromSource.length > 0) return fromSource;
  }
  return declaredTables(pkg, unreadable);
}

/** The workspace patterns a `pnpm-workspace.yaml` lists under `packages:`, as a block or a flow sequence. */
function pnpmWorkspacePatterns(file: string): string[] {
  const out: string[] = [];
  const unquote = (item: string) => item.trim().replace(/^(['"])(.*)\1$/, '$2');
  let inPackages = false;
  for (const line of readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (/^\s*(?:#.*)?$/.test(line)) continue;
    // A block sequence may sit at the key's own indentation, column 0 included.
    if (!inPackages || !/^\s*-/.test(line)) {
      if (/^\S/.test(line)) inPackages = /^packages\s*:/.test(line);
      const flow = /^packages\s*:\s*\[(.*)\]\s*(?:#.*)?$/.exec(line);
      if (flow) out.push(...flow[1]!.split(',').map(unquote).filter(Boolean));
      continue;
    }
    const item = /^\s*-\s*(['"]?)(.*?)\1\s*(?:#.*)?$/.exec(line);
    if (item?.[2]) out.push(item[2]);
  }
  return out;
}

/** The workspace patterns a root declares: its `package.json` `workspaces` field, else its `pnpm-workspace.yaml`. */
function workspacePatterns(rootDir: string): string[] | undefined {
  const file = join(rootDir, 'package.json');
  if (existsSync(file)) {
    const field = (readJson(file) as { workspaces?: string[] | { packages?: string[] } }).workspaces;
    const patterns = Array.isArray(field) ? field : field?.packages;
    if (patterns) return patterns;
  }
  const pnpm = join(rootDir, 'pnpm-workspace.yaml');
  return existsSync(pnpm) ? pnpmWorkspacePatterns(pnpm) : undefined;
}

/** The package directories a workspace root declares, by any glob, less those a `!` pattern excludes. */
export function workspacePackageDirs(rootDir: string): string[] | undefined {
  const patterns = workspacePatterns(rootDir);
  if (!patterns) return undefined;
  const expand = (pattern: string) =>
    globSync(pattern.replace(/\/+$/, ''), { cwd: rootDir, exclude: (p) => basename(p) === 'node_modules' }).map((d) =>
      join(rootDir, d),
    );
  const excluded = new Set(patterns.filter((p) => p.startsWith('!')).flatMap((p) => expand(p.slice(1))));
  const dirs = patterns.filter((p) => !p.startsWith('!')).flatMap(expand);
  return [...new Set(dirs)].filter((d) => !excluded.has(d) && existsSync(join(d, 'package.json')));
}

/**
 * Every table the app at `root` can reach without a transform: its own source tables, those of
 * each package in a `node_modules` at `root` or above it, and the source tables of the workspace
 * packages of the nearest workspace root above it. Dev and vitest use this, since vite pre-bundles
 * dependencies with esbuild, skipping the plugin, and a virtual module can load before the modules
 * that would reveal a table are transformed.
 *
 * Nearest first: where two tables share a namespace and owner, the earlier is the copy the app
 * resolves, and a workspace's source tables come before its root's `node_modules`.
 *
 * The walk stops at that workspace root, or at the root of the repository holding `root` when that
 * comes first. Past either lies another checkout's `node_modules` (a git worktree nests inside its
 * main checkout), whose packages are not the ones the app is served from.
 */
export function reachableTables(root: string, unreadable?: Unreadable): IconTable[] {
  const out = sourceTablesUnder(root, unreadable);
  for (let dir = root; ; dir = dirname(dir)) {
    const workspace = workspacePackageDirs(dir);
    for (const pkg of workspace ?? []) out.push(...packageSourceTables(pkg, unreadable));
    const nm = join(dir, 'node_modules');
    if (existsSync(nm)) {
      const dirs = readdirSync(nm).flatMap((d) =>
        d.startsWith('@') ? readdirSync(join(nm, d)).map((s) => join(nm, d, s)) : d.startsWith('.') ? [] : [join(nm, d)],
      );
      for (const pkg of dirs) if (existsSync(join(pkg, 'package.json'))) out.push(...packageTables(pkg, unreadable));
    }
    // A worktree's `.git` is a file, a main checkout's a directory.
    if (workspace || dir === parse(dir).root || existsSync(join(dir, '.git'))) return out;
  }
}

const EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

/** The icons.gen source file an import specifier names, relative to its importer: a `.js`
 *  specifier names its `.ts` source too, as a TypeScript importer writes one. */
export function genFile(specifier: string, importer: string): string | undefined {
  const base = resolve(dirname(importer), specifier);
  const source = base.replace(/\.([cm]?)js(x?)$/, '.$1ts$2');
  return [...EXTENSIONS.map((e) => base + e), base, source].find((f) => existsSync(f) && /\.[cm]?[jt]sx?$/.test(f));
}
