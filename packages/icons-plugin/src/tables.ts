import { existsSync, globSync, lstatSync, readdirSync, readFileSync, realpathSync, type Dirent } from 'node:fs';
import { basename, dirname, join, parse, resolve } from 'node:path';
import type { IconTable } from '@weasel-js/icons';
import { parse as parseYaml } from 'yaml';

/** A JSON file's value, less the byte-order mark some editors write and npm tolerates. */
export const readJson = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
/**
 * Hears a table or package manifest that would not read, such as one caught mid-rewrite, which is then
 * skipped. Without one, the error throws.
 */
export type Unreadable = (file: string, error: Error) => void;

/** A table and the file it was read from. */
export interface TableFile {
  readonly file: string;
  readonly table: IconTable;
}

function readOr<T>(file: string, unreadable?: Unreadable): T | undefined {
  if (!unreadable) return readJson(file) as T;
  try {
    return readJson(file) as T;
  } catch (error) {
    unreadable(file, error as Error);
    return undefined;
  }
}

function read(file: string, unreadable?: Unreadable): TableFile | undefined {
  const table = readOr<IconTable>(file, unreadable);
  return table && { file, table };
}

/** `path`, or while it is missing the nearest directory above it, no farther up than `top`. */
export function nearestExisting(path: string, top?: string): string {
  let at = path;
  while (!existsSync(at) && at !== top && dirname(at) !== at) at = dirname(at);
  return at;
}

/** Whether a file name, not a path, is a generated icons.gen module's. */
export const isGenFileName = (name: string): boolean => /^icons\.gen\.[cm]?[jt]sx?$/.test(name);

/** Where the table beside a generated icons.gen module sits. */
export const tableFileBeside = (genFile: string) => join(dirname(genFile), 'icons.table.json');

/** The table beside a generated icons.gen module. */
export function tableBeside(genFile: string, unreadable?: Unreadable): TableFile | undefined {
  const file = tableFileBeside(genFile);
  return existsSync(file) ? read(file, unreadable) : undefined;
}

/** The tables in `files`, less any that will not read. */
export const readTables = (files: readonly string[], unreadable?: Unreadable) => files.flatMap((f) => read(f, unreadable) ?? []);

/** Every source table file beside an icons.gen under a package's `src`, or under the package itself when it has none. */
const packageSourceTableFiles = (pkgDir: string, unreadable?: Unreadable) =>
  sourceTableFilesUnder(existsSync(join(pkgDir, 'src')) ? join(pkgDir, 'src') : pkgDir, unreadable);

/** The table files a package directory declares through its `weaselIcons` field. */
export interface DeclaredTables {
  /** The path its `weaselIcons.table` names, built or not. */
  readonly built: string | undefined;
  /** What to read now: the built table, or, while there is none, every source table file the package holds. */
  readonly files: readonly string[];
}

export function declaredTables(pkgDir: string, unreadable?: Unreadable): DeclaredTables {
  const pkgFile = join(pkgDir, 'package.json');
  const field = existsSync(pkgFile) ? readOr<{ weaselIcons?: { table?: string } }>(pkgFile, unreadable)?.weaselIcons : undefined;
  if (!field) return { built: undefined, files: [] };
  const built = field.table ? join(pkgDir, field.table) : undefined;
  return { built, files: built && existsSync(built) ? [built] : packageSourceTableFiles(pkgDir, unreadable) };
}

// A manifest with no name, such as a `dist/package.json` holding only `type`, does not root a package. One that will
// not read may hold a name, so its directory counts, and no package farther up is taken for the owner.
function roots(file: string, unreadable?: Unreadable): boolean {
  if (!existsSync(file)) return false;
  const manifest = readOr<{ name?: unknown }>(file, unreadable);
  return !manifest || typeof manifest.name === 'string';
}

/** Finds the package directory a file belongs to, caching by directory: one finder is good for as long as no manifest changes. */
export function packageDirFinder(unreadable?: Unreadable) {
  const cache = new Map<string, string | undefined>();
  const find = (dir: string): string | undefined => {
    if (cache.has(dir)) return cache.get(dir);
    const parent = dirname(dir);
    const out = roots(join(dir, 'package.json'), unreadable) ? dir : parent === dir ? undefined : find(parent);
    cache.set(dir, out);
    return out;
  };
  return (file: string) => find(dirname(file));
}

const SKIP = new Set(['node_modules', 'dist']);
const OWN_FIXTURES = join(import.meta.dirname, 'fixtures');

/**
 * `dir`'s entries, or none when it will not list: `unreadable` hears why, and without one the error throws, unless
 * the directory is gone, as one removed during a walk is.
 */
function listing(dir: string, unreadable?: Unreadable): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    if (unreadable) unreadable(dir, error as Error);
    else if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return [];
  }
}

/** Every table file sitting beside a generated icons.gen anywhere under `dir`, outside `node_modules`, `dist` and this plugin's test fixtures. */
export function sourceTableFilesUnder(dir: string, unreadable?: Unreadable): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    const entries = listing(d, unreadable);
    if (entries.some((e) => e.isFile() && isGenFileName(e.name)) && existsSync(join(d, 'icons.table.json'))) out.push(join(d, 'icons.table.json'));
    for (const e of entries) {
      const path = join(d, e.name);
      if (e.isDirectory() && !SKIP.has(e.name) && !e.name.startsWith('.') && path !== OWN_FIXTURES) walk(path);
    }
  };
  if (existsSync(dir)) walk(dir);
  return out;
}

/** Table files and the tables read from them, each nearest the app first. */
export interface Reach {
  /** Every file that is, or once written would be, one of the app's tables. */
  readonly files: readonly string[];
  readonly tables: readonly TableFile[];
}

/**
 * The tables a package ships, or, when it is a linked workspace package or its declared table
 * is not built, the source tables under its `src`.
 */
function packageTables(pkg: string, unreadable?: Unreadable): Reach {
  // By its real path, as a bundler and a file watcher name a linked package's files.
  const linked = lstatSync(pkg).isSymbolicLink();
  const dir = linked ? realpathSync(pkg) : pkg;
  const { built, files } = declaredTables(dir, unreadable);
  // A linked package's code is served from source, so its built table can lag a glyph just added.
  const own = linked ? packageSourceTableFiles(dir, unreadable) : [];
  const fromSource = readTables(own, unreadable);
  return { files: [...own, ...files, ...(built ? [built] : [])], tables: fromSource.length > 0 ? fromSource : readTables(files, unreadable) };
}

/**
 * The workspace patterns a `pnpm-workspace.yaml` lists under `packages:`. One that will not parse, heard by `unreadable`,
 * lists none: it still marks a workspace root.
 */
function pnpmWorkspacePatterns(file: string, unreadable?: Unreadable): string[] {
  const read = () => parseYaml(readFileSync(file, 'utf8'), { logLevel: 'error' }) as { packages?: unknown } | null;
  let doc: { packages?: unknown } | null;
  if (!unreadable) doc = read();
  else {
    try {
      doc = read();
    } catch (error) {
      unreadable(file, error as Error);
      return [];
    }
  }
  const packages = doc?.packages;
  return Array.isArray(packages) ? packages.filter((p): p is string => typeof p === 'string') : [];
}

/** The workspace patterns a root declares: its `package.json` `workspaces` field, else its `pnpm-workspace.yaml`. */
function workspacePatterns(rootDir: string, unreadable?: Unreadable): string[] | undefined {
  const file = join(rootDir, 'package.json');
  if (existsSync(file)) {
    const field = readOr<{ workspaces?: string[] | { packages?: string[] } }>(file, unreadable)?.workspaces;
    const patterns = Array.isArray(field) ? field : field?.packages;
    if (patterns) return patterns;
  }
  const pnpm = join(rootDir, 'pnpm-workspace.yaml');
  return existsSync(pnpm) ? pnpmWorkspacePatterns(pnpm, unreadable) : undefined;
}

/** The package directories a workspace root declares, by any glob, less those a `!` pattern excludes. */
export function workspacePackageDirs(rootDir: string, unreadable?: Unreadable): string[] | undefined {
  const patterns = workspacePatterns(rootDir, unreadable);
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
export function reachableTables(root: string, unreadable?: Unreadable): Reach {
  const files: string[] = [];
  const tables: TableFile[] = [];
  const take = (found: Reach) => {
    files.push(...found.files);
    tables.push(...found.tables);
  };
  const takeFiles = (found: readonly string[]) => take({ files: found, tables: readTables(found, unreadable) });
  takeFiles(sourceTableFilesUnder(root, unreadable));
  for (let dir = root; ; dir = dirname(dir)) {
    const workspace = workspacePackageDirs(dir, unreadable);
    for (const pkg of workspace ?? []) takeFiles(packageSourceTableFiles(pkg, unreadable));
    const nm = join(dir, 'node_modules');
    if (existsSync(nm)) {
      const names = (d: string) => listing(d, unreadable).map((e) => e.name);
      const dirs = names(nm).flatMap((d) =>
        d.startsWith('@') ? names(join(nm, d)).map((s) => join(nm, d, s)) : d.startsWith('.') ? [] : [join(nm, d)],
      );
      for (const pkg of dirs) if (existsSync(join(pkg, 'package.json'))) take(packageTables(pkg, unreadable));
    }
    // A worktree's `.git` is a file, a main checkout's a directory.
    if (workspace || dir === parse(dir).root || existsSync(join(dir, '.git'))) {
      return { files: [...new Set(files)], tables: [...new Map(tables.map((t) => [t.file, t])).values()] };
    }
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
