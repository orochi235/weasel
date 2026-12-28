import { existsSync, globSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync, type Dirent } from 'node:fs';
import { basename, dirname, join, parse, resolve, sep } from 'node:path';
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

/** What a search for tables turned on, found or not: a change to any of it can change the answer. */
export interface Watched {
  readonly files: readonly string[];
  /** Directories searched, where a file added anywhere inside counts. */
  readonly dirs: readonly string[];
}

/** The table files a package directory declares through its `weaselIcons` field. */
export interface DeclaredTables {
  /** The path its `weaselIcons.table` names, built or not. */
  readonly built: string | undefined;
  /** What to read now: the built table, or, while there is none, every source table file the package holds. */
  readonly files: readonly string[];
  readonly watch: Watched;
}

export function declaredTables(pkgDir: string, unreadable?: Unreadable): DeclaredTables {
  const pkgFile = join(pkgDir, 'package.json');
  const field = existsSync(pkgFile) ? readOr<{ weaselIcons?: { table?: string } }>(pkgFile, unreadable)?.weaselIcons : undefined;
  if (!field) return { built: undefined, files: [], watch: { files: [pkgFile], dirs: [] } };
  const built = field.table ? join(pkgDir, field.table) : undefined;
  if (built && existsSync(built)) return { built, files: [built], watch: { files: [pkgFile, built], dirs: [] } };
  const files = sourceTableFilesUnder(pkgDir, unreadable);
  return { built, files, watch: { files: [pkgFile, ...(built ? [built] : []), ...files], dirs: [pkgDir] } };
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

/**
 * Whether `t`, read from package directory `pkg`, is that package's own table of a namespace one of `source` holds: its
 * stale built copy, or the very file, met again as the package's source fallback.
 */
export function staleBeside(source: readonly TableFile[]): (pkg: string, t: TableFile) => boolean {
  const packageDir = packageDirFinder(() => {});
  const own = new Set(source.map((s) => `${packageDir(s.file) ?? ''}\0${s.table.namespace}`));
  return (pkg, t) => own.has(`${pkg}\0${t.table.namespace}`);
}

const SKIP = new Set(['node_modules', 'dist']);
const OWN_FIXTURES = join(import.meta.dirname, 'fixtures');

/** A scan probe skips paths that disappear and reports errors when the caller supplies a listener. */
function probePath<T>(path: string, probe: (path: string) => T, unreadable?: Unreadable): T | undefined {
  try {
    return probe(path);
  } catch (error) {
    if (unreadable) unreadable(path, error as Error);
    else if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return undefined;
  }
}

function realPath(path: string, unreadable?: Unreadable): string | undefined {
  return probePath(path, (file) => realpathSync(file), unreadable);
}

function listing(dir: string, unreadable?: Unreadable): Dirent[] {
  return probePath(dir, (path) => readdirSync(path, { withFileTypes: true }), unreadable) ?? [];
}

/** Source tables beside an icons.gen in this package, excluding nested packages, output, dependencies, and dot directories. */
export function sourceTableFilesUnder(dir: string, unreadable?: Unreadable): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    const entries = listing(d, unreadable);
    const hasGenerator = entries.some((e) =>
      isGenFileName(e.name) && (e.isFile() || (e.isSymbolicLink() && probePath(join(d, e.name), statSync, unreadable)?.isFile())),
    );
    if (hasGenerator && existsSync(join(d, 'icons.table.json'))) out.push(join(d, 'icons.table.json'));
    for (const e of entries) {
      const path = join(d, e.name);
      if (e.isDirectory() && !SKIP.has(e.name) && !e.name.startsWith('.') && path !== OWN_FIXTURES && !roots(join(path, 'package.json'), unreadable)) {
        walk(path);
      }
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
 * The tables a package directory ships, or, when its code is `served` from source or its declared table is not built,
 * its source tables. Its files list the source ones ahead of the built one, which gives way to them.
 */
export function packageReach(dir: string, served: boolean, unreadable?: Unreadable): Reach & { readonly watch: Watched } {
  const { built, files, watch } = declaredTables(dir, unreadable);
  // Code served from source can be ahead of its built table, which can lag a glyph just added.
  const hasBuiltTable = built !== undefined && files.includes(built);
  const own = served && (hasBuiltTable || files.length === 0) ? sourceTableFilesUnder(dir, unreadable) : [];
  const fromSource = readTables(own, unreadable);
  const stale = staleBeside(fromSource);
  const declared = readTables(files, unreadable).filter((table) => !stale(dir, table));
  return {
    files: [...new Set([...own, ...files, ...(built ? [built] : [])])],
    tables: [...fromSource, ...declared],
    watch,
  };
}

/** Whether a package at real path `dir` is served from source: one out of every `node_modules`. */
const servedFromSource = (dir: string) => !dir.split(sep).includes('node_modules');

/**
 * The tables a package ships, or, when it is a linked workspace package or its declared table
 * is not built, its source tables.
 */
function packageTables(pkg: string, unreadable?: Unreadable): Reach | undefined {
  // By its real path, as a bundler and a file watcher name a linked package's files. A link into a `node_modules`, as
  // pnpm makes for every dependency, is an installed package; only one out of every `node_modules` is a workspace's.
  const stat = probePath(pkg, lstatSync, unreadable);
  if (!stat) return undefined;
  const symlink = stat.isSymbolicLink();
  const dir = symlink ? realPath(pkg, unreadable) : pkg;
  return dir === undefined ? undefined : packageReach(dir, symlink && servedFromSource(dir), unreadable);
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
 * each package in a `node_modules` at `root` or above it and of every package those depend on, however
 * deep it is installed (pnpm keeps none of them hoisted), and the tables of the workspace
 * packages of the nearest workspace root above it and their dependencies. Dev and vitest use this, since vite pre-bundles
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
  const direct: string[] = [];
  takeFiles(sourceTableFilesUnder(root, unreadable));
  for (let dir = root; ; dir = dirname(dir)) {
    const workspace = workspacePackageDirs(dir, unreadable);
    for (const pkg of workspace ?? []) take(packageReach(pkg, true, unreadable));
    const nm = join(dir, 'node_modules');
    if (existsSync(nm)) {
      const names = (d: string) => listing(d, unreadable).map((e) => e.name);
      const dirs = names(nm).flatMap((d) =>
        d.startsWith('@') ? names(join(nm, d)).map((s) => join(nm, d, s)) : d.startsWith('.') ? [] : [join(nm, d)],
      );
      for (const pkg of dirs) {
        if (!existsSync(join(pkg, 'package.json'))) continue;
        const found = packageTables(pkg, unreadable);
        if (!found) continue;
        direct.push(pkg);
        take(found);
      }
    }
    // A worktree's `.git` is a file, a main checkout's a directory.
    if (workspace || dir === parse(dir).root || existsSync(join(dir, '.git'))) {
      // After every direct entry, so the nearest copy of a package still wins.
      for (const pkg of dependenciesOf([...direct, ...(workspace ?? [])], unreadable)) {
        const found = packageTables(pkg, unreadable);
        if (found) take(found);
      }
      return { files: [...new Set(files)], tables: [...new Map(tables.map((t) => [t.file, t])).values()] };
    }
  }
}

/** Whether `dir` ends a climb: a workspace root, or a repository's root, past which lies another checkout. */
const isTop = (dir: string, unreadable?: Unreadable) =>
  existsSync(join(dir, '.git')) || dir === parse(dir).root || workspacePatterns(dir, unreadable) !== undefined;

/**
 * Every package the packages in `from` depend on, directly or not, that none of them is: each name in a manifest's
 * `dependencies`, `optionalDependencies` and `peerDependencies`, resolved as node does, from the package's real path up
 * through each `node_modules`, no farther than the workspace or repository root above it. That finds a package pnpm
 * keeps beside its dependent in `.pnpm`, and one npm nests in another's `node_modules`. Each real directory once.
 */
function dependenciesOf(from: readonly string[], unreadable?: Unreadable): string[] {
  const seen = new Set(from.flatMap((p) => realPath(p, unreadable) ?? []));
  const tops = new Map<string, boolean>();
  const top = (dir: string) => {
    if (!tops.has(dir)) tops.set(dir, isTop(dir, unreadable));
    return tops.get(dir)!;
  };
  const resolveFrom = (start: string, name: string): string | undefined => {
    for (let dir = start; ; dir = dirname(dir)) {
      const hit = join(dir, 'node_modules', name);
      // As node: a directory that is itself a `node_modules` holds no `node_modules/<name>` to look in.
      if (basename(dir) !== 'node_modules' && existsSync(join(hit, 'package.json'))) return hit;
      if (top(dir) || dirname(dir) === dir) return undefined;
    }
  };
  const out: string[] = [];
  const queue = [...seen];
  for (let real = queue.shift(); real !== undefined; real = queue.shift()) {
    type Deps = Record<string, unknown> | undefined;
    const manifest = probePath(join(real, 'package.json'), readJson, unreadable) as
      | { dependencies?: Deps; optionalDependencies?: Deps; peerDependencies?: Deps }
      | undefined;
    const names = new Set([manifest?.dependencies, manifest?.optionalDependencies, manifest?.peerDependencies].flatMap((d) => (d ? Object.keys(d) : [])));
    for (const name of names) {
      const hit = resolveFrom(real, name);
      const at = hit && realPath(hit, unreadable);
      if (!at || seen.has(at)) continue;
      seen.add(at);
      queue.push(at);
      out.push(hit);
    }
  }
  return out;
}

const EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

/** The on-disk generator a relative or absolute specifier can name without a bundler resolution. */
export function genFile(specifier: string, importer: string): string | undefined {
  const base = resolve(dirname(importer), specifier);
  const source = base.replace(/\.([cm]?)js(x?)$/, '.$1ts$2');
  const tsx = base.replace(/\.js$/, '.tsx');
  return [base, source, tsx, ...EXTENSIONS.map((e) => base + e)].find((f) => /\.[cm]?[jt]sx?$/.test(f) && existsSync(f));
}
