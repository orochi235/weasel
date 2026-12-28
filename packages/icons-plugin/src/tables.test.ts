import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { tablesFrom } from './catalog';
import { namespaceIn } from './namespace';
import { declaredTables, genFile, packageDirFinder, reachableTables, readTables, sourceTableFilesUnder, workspacePackageDirs } from './tables';

const temps: string[] = [];
afterAll(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'weasel-icons-tables-'));
  temps.push(dir);
  return dir;
};

const declared = (dir: string) => readTables(declaredTables(dir).files).map(({ table }) => table.namespace);

it("leaves the plugin's own test fixtures out of the tables a dev server serves", () => {
  expect(sourceTableFilesUnder(import.meta.dirname)).toEqual([]);
});

it("finds a table in a consumer's own directory named fixtures", () => {
  const root = temp();
  mkdirSync(join(root, 'fixtures'));
  writeFileSync(join(root, 'fixtures', 'icons.gen.ts'), `export const icon = scopedIcon<never>('fx');\n`);
  writeFileSync(join(root, 'fixtures', 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'app', icons: {} }));
  expect(sourceTableFilesUnder(root)).toEqual([join(root, 'fixtures', 'icons.table.json')]);
});

it("reads an unbuilt package's source table where its declared one is missing", () => {
  const root = temp();
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: './dist/icons.table.json' } }));
  writeFileSync(join(root, 'src', 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('fx');\n`);
  writeFileSync(join(root, 'src', 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: {} }));
  expect(declared(root)).toEqual(['fx']);
});

it('reads the root source tables of a package that declares weaselIcons with no built table and no src', () => {
  for (const weaselIcons of [{}, { table: './dist/icons.table.json' }]) {
    const root = temp();
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons }));
    writeFileSync(join(root, 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('fx');\n`);
    writeFileSync(join(root, 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: {} }));
    expect(declared(root)).toEqual(['fx']);
  }
});

it('walks past a package.json with no name to the package root', () => {
  const root = temp();
  mkdirSync(join(root, 'dist'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'pkg' }));
  writeFileSync(join(root, 'dist', 'package.json'), JSON.stringify({ type: 'module' }));
  expect(packageDirFinder()(join(root, 'dist', 'index.js'))).toBe(root);
});

it("serves a linked workspace package's source table over a stale built one", () => {
  const root = temp();
  const pkg = join(root, 'packages', 'pkg');
  mkdirSync(join(pkg, 'src'), { recursive: true });
  mkdirSync(join(pkg, 'dist'));
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: './dist/icons.table.json' } }));
  writeFileSync(join(pkg, 'src', 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('fx');\n`);
  writeFileSync(join(pkg, 'src', 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: { added: { body: '' } } }));
  writeFileSync(join(pkg, 'dist', 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: {} }));
  mkdirSync(join(root, 'app', 'node_modules'), { recursive: true });
  symlinkSync(pkg, join(root, 'app', 'node_modules', 'pkg'));
  const fx = reachableTables(join(root, 'app')).tables.filter(({ table: t }) => t.namespace === 'fx');
  expect(fx.map(({ table: t }) => Object.keys(t.icons))).toEqual([['added']]);
});

describe('the dependencies of an installed package', () => {
  const manifest = (dir: string, name: string, extra: object = {}) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, ...extra }));
  };
  /** A package shipping a built table of namespace `ns`. */
  const withTable = (dir: string, name: string, ns: string, extra: object = {}) => {
    manifest(dir, name, { weaselIcons: { table: './dist/icons.table.json' }, ...extra });
    mkdirSync(join(dir, 'dist'));
    writeFileSync(join(dir, 'dist', 'icons.table.json'), JSON.stringify({ namespace: ns, owner: name, icons: {} }));
  };
  const namespaces = (root: string) => reachableTables(root).tables.map(({ table: t }) => t.namespace);

  it('finds a table pnpm keeps beside its dependent in .pnpm, read as installed', () => {
    const root = temp();
    mkdirSync(join(root, '.git'));
    const store = join(root, 'node_modules', '.pnpm');
    manifest(join(store, 'lib@1', 'node_modules', 'lib'), 'lib', { dependencies: { ui: '1' } });
    withTable(join(store, 'ui@1', 'node_modules', 'ui'), 'ui', 'ui', { optionalDependencies: { gone: '1' } });
    // A stale source table an installed package happens to ship stays unread.
    mkdirSync(join(store, 'ui@1', 'node_modules', 'ui', 'src'));
    writeFileSync(join(store, 'ui@1', 'node_modules', 'ui', 'src', 'icons.gen.ts'), `export const icon = scopedIcon<never>('ui');\n`);
    writeFileSync(join(store, 'ui@1', 'node_modules', 'ui', 'src', 'icons.table.json'), JSON.stringify({ namespace: 'ui', owner: 'ui', icons: { stale: { body: '' } } }));
    symlinkSync(join(store, 'ui@1', 'node_modules', 'ui'), join(store, 'lib@1', 'node_modules', 'ui'));
    symlinkSync(join(store, 'lib@1', 'node_modules', 'lib'), join(root, 'node_modules', 'lib'));
    const ui = reachableTables(root).tables.filter(({ table: t }) => t.namespace === 'ui');
    expect(ui.map(({ table: t }) => Object.keys(t.icons))).toEqual([[]]);
  });

  it('finds a copy npm nests in its dependent, a peer, and a dependency of a dependency, each once, after the direct entries', () => {
    const root = temp();
    mkdirSync(join(root, '.git'));
    manifest(join(root, 'node_modules', 'lib'), 'lib', { dependencies: { mid: '1' }, peerDependencies: { peer: '1' } });
    manifest(join(root, 'node_modules', 'lib', 'node_modules', 'mid'), 'mid', { dependencies: { deep: '1', lib: '1' } });
    withTable(join(root, 'node_modules', 'lib', 'node_modules', 'mid', 'node_modules', 'deep'), 'deep', 'deep');
    withTable(join(root, 'node_modules', 'peer'), 'peer', 'peer');
    withTable(join(root, 'node_modules', 'zed'), 'zed', 'zed');
    const found = namespaces(root);
    expect(found.at(-1)).toBe('deep');
    expect([...found].sort()).toEqual(['deep', 'peer', 'zed']);
  });

  it('does not climb past the repository holding the dependent', () => {
    const outer = temp();
    withTable(join(outer, 'node_modules', 'ui'), 'ui', 'ui');
    const inner = join(outer, 'worktree');
    mkdirSync(inner);
    writeFileSync(join(inner, '.git'), 'gitdir: elsewhere\n');
    manifest(join(inner, 'node_modules', 'lib'), 'lib', { dependencies: { ui: '1' } });
    expect(namespaces(inner)).not.toContain('ui');
  });
});

it("serves a worktree's own workspace tables, not the enclosing checkout's", () => {
  const outer = temp();
  const table = (icons: Record<string, { body: string }>) => JSON.stringify({ namespace: 'fx', owner: 'pkg', icons });
  const workspace = (root: string, icons: Record<string, { body: string }>) => {
    const pkg = join(root, 'packages', 'pkg');
    mkdirSync(join(pkg, 'src'), { recursive: true });
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'repo', workspaces: ['packages/*'] }));
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: './dist/icons.table.json' } }));
    writeFileSync(join(pkg, 'src', 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('fx');\n`);
    writeFileSync(join(pkg, 'src', 'icons.table.json'), table(icons));
    mkdirSync(join(root, 'apps', 'app'), { recursive: true });
  };
  // The main checkout, installed, with the glyph drawn its old way and no glyph added since.
  workspace(outer, { kept: { body: 'old' } });
  mkdirSync(join(outer, 'node_modules'));
  symlinkSync(join(outer, 'packages', 'pkg'), join(outer, 'node_modules', 'pkg'));
  // A worktree nested in it, with no node_modules of its own.
  const inner = join(outer, '.claude', 'worktrees', 'branch');
  workspace(inner, { kept: { body: 'new' }, added: { body: '' } });
  const fx = reachableTables(join(inner, 'apps', 'app')).tables.filter(({ table: t }) => t.namespace === 'fx');
  expect(fx.map(({ table: t }) => t.icons)).toEqual([{ kept: { body: 'new' }, added: { body: '' } }]);
});

it('reads every workspace glob, a pnpm workspace file, and negated patterns', () => {
  const root = temp();
  const pkg = (...path: string[]) => {
    mkdirSync(join(root, ...path), { recursive: true });
    writeFileSync(join(root, ...path, 'package.json'), '{}');
    return join(root, ...path);
  };
  const deep = pkg('packages', 'group', 'deep');
  const app = pkg('apps', 'app');
  pkg('packages', 'group', 'deep', 'node_modules', 'dep');
  pkg('packages', 'skipped');
  writeFileSync(join(root, 'package.json'), JSON.stringify({ workspaces: ['packages/**', 'apps/*/', '!packages/skipped'] }));
  expect(workspacePackageDirs(root)?.sort()).toEqual([app, deep].sort());

  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'repo' }));
  writeFileSync(join(root, 'pnpm-workspace.yaml'), `packages:\n  - 'packages/**'\n  - "apps/*" # apps\n  - '!packages/skipped'\ncatalog:\n  x: 1\n`);
  expect(workspacePackageDirs(root)?.sort()).toEqual([app, deep].sort());
});

it.each([
  ['a nested declaration', `function helper() { const icon = scopedIcon<never>('old'); } export const icon = scopedIcon<never>('fx');`],
  ['an unrelated assignment', `preview.icon = scopedIcon('old'); export const icon = scopedIcon('fx');`],
  ['a nested alias', `function helper() { const local = scopedIcon('old'); } const local = scopedIcon('fx'); export { local as icon };`],
  ['a CommonJS assignment before an ES export', `exports.icon = scopedIcon('old'); export const icon = scopedIcon('fx');`],
  ['a CommonJS export inside a wrapper', `const icon = scopedIcon('old'); (() => { module['exports']['icon'] = scopedIcon('fx'); })();`],
  ['a bundled binding after an unrelated assignment', `preview.icon = scopedIcon('old'); const icon = scopedIcon('fx');`],
])('resolves the icon namespace past %s', (_description, code) => {
  const file = join(temp(), 'icons.gen.ts');
  writeFileSync(file, code);
  expect(namespaceIn(file).namespace).toBe('fx');
});

it('stops its upward walk at a pnpm workspace root', () => {
  const outer = temp();
  mkdirSync(join(outer, 'node_modules', 'stray'), { recursive: true });
  writeFileSync(join(outer, 'node_modules', 'stray', 'package.json'), JSON.stringify({ name: 'stray', weaselIcons: { table: './t.json' } }));
  writeFileSync(join(outer, 'node_modules', 'stray', 't.json'), JSON.stringify({ namespace: 'stray', owner: 'stray', icons: {} }));
  const root = join(outer, 'repo');
  mkdirSync(join(root, 'apps', 'app'), { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'repo' }));
  writeFileSync(join(root, 'pnpm-workspace.yaml'), 'packages:\n  - apps/*\n');
  expect(reachableTables(join(root, 'apps', 'app')).tables.map(({ table: t }) => t.namespace)).not.toContain('stray');
});

it('finds the icons.gen source a .js specifier names, as a TypeScript importer writes it', () => {
  const root = temp();
  writeFileSync(join(root, 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('fx');\n`);
  const importer = join(root, 'main.ts');
  expect(genFile('./icons.gen.js', importer)).toBe(join(root, 'icons.gen.ts'));
  expect(genFile('./icons.gen', importer)).toBe(join(root, 'icons.gen.ts'));
});

it('reads the namespace of an icons.gen compiled to JavaScript, its type argument erased', () => {
  const root = temp();
  writeFileSync(join(root, 'icons.gen.js'), `export const icon = scopedIcon('fx');\n`);
  expect(genFile('./icons.gen.js', join(root, 'main.js'))).toBe(join(root, 'icons.gen.js'));
  expect(namespaceIn(join(root, 'icons.gen.js')).namespace).toBe('fx');
});

it("reads every source table of an unbuilt package, not the first one found", () => {
  const root = temp();
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: './dist/icons.table.json' } }));
  for (const ns of ['fa', 'fb']) {
    mkdirSync(join(root, 'src', ns), { recursive: true });
    writeFileSync(join(root, 'src', ns, 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('${ns}');\n`);
    writeFileSync(join(root, 'src', ns, 'icons.table.json'), JSON.stringify({ namespace: ns, owner: 'pkg', icons: {} }));
  }
  expect(declared(root).sort()).toEqual(['fa', 'fb']);
});

it("builds a package's source table over its stale built one", () => {
  const root = temp();
  mkdirSync(join(root, 'src'));
  mkdirSync(join(root, 'dist'));
  const glyph = (body: string) => ({ body, group: 'G', tags: [] });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: './dist/icons.table.json' } }));
  writeFileSync(join(root, 'src', 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('fx');\n`);
  writeFileSync(join(root, 'src', 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: { a: glyph('new') } }));
  writeFileSync(join(root, 'dist', 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: { a: glyph('old'), gone: glyph('x') } }));
  const { source, declared } = tablesFrom([join(root, 'src', 'icons.gen.ts')], [root]);
  expect([...source, ...declared].map(({ table: t }) => t.icons)).toEqual([{ a: glyph('new') }]);
});

it('follows an extensionless specifier to any icons.gen source extension', () => {
  const root = temp();
  for (const ext of ['tsx', 'jsx', 'mts', 'mjs', 'cts', 'cjs']) {
    mkdirSync(join(root, ext));
    writeFileSync(join(root, ext, `icons.gen.${ext}`), '');
    expect(genFile('./icons.gen', join(root, ext, 'a.ts'))).toBe(join(root, ext, `icons.gen.${ext}`));
  }
});

it('reads a package.json and a table that start with a byte-order mark', () => {
  const root = temp();
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'package.json'), '\uFEFF' + JSON.stringify({ name: 'pkg', workspaces: [], weaselIcons: {} }));
  writeFileSync(join(root, 'src', 'icons.gen.ts'), `export const icon = scopedIcon<'a'>('fx');\n`);
  writeFileSync(join(root, 'src', 'icons.table.json'), '\uFEFF' + JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: {} }));
  expect(declared(root)).toEqual(['fx']);
  expect(packageDirFinder()(join(root, 'src', 'a.ts'))).toBe(root);
  expect(reachableTables(root).tables.map(({ table: t }) => t.namespace)).toContain('fx');
});

it('reads a pnpm packages list at column 0, around comments, or as a flow sequence', () => {
  const root = temp();
  for (const d of ['a', 'b']) {
    mkdirSync(join(root, d));
    writeFileSync(join(root, d, 'package.json'), '{}');
  }
  for (const yaml of [
    'packages:\n- a\n# between\n\n- "b"\ncatalog:\n  x: 1\n',
    "packages: ['a', b] # both\n",
    "packages: [\n  'a',\n  b,\n]\n",
    'packages: ["{a,b}"]\n',
    '\uFEFFpackages:\n  - "{a,b}"\n',
  ]) {
    writeFileSync(join(root, 'pnpm-workspace.yaml'), yaml);
    expect(workspacePackageDirs(root)?.sort()).toEqual([join(root, 'a'), join(root, 'b')]);
  }
});

it('skips a directory under the app root that will not list, and reports it, or throws without a hearer', () => {
  const root = temp();
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'src', 'icons.gen.ts'), `export const icon = scopedIcon<never>('fx');\n`);
  writeFileSync(join(root, 'src', 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'app', icons: {} }));
  const locked = join(root, 'volume');
  mkdirSync(join(locked, 'inner'), { recursive: true });
  mkdirSync(join(root, 'node_modules', '@locked'), { recursive: true });
  chmodSync(locked, 0o000);
  chmodSync(join(root, 'node_modules', '@locked'), 0o000);
  try {
    // A superuser lists anything, so there is nothing to skip.
    if (process.getuid?.() === 0) return;
    const heard: string[] = [];
    const reach = reachableTables(root, (file) => heard.push(file));
    expect(reach.tables.map(({ table: t }) => t.namespace)).toEqual(['fx']);
    expect(heard.sort()).toEqual([join(root, 'node_modules', '@locked'), locked].sort());
    expect(() => sourceTableFilesUnder(root)).toThrow(/EACCES|EPERM/);
  } finally {
    chmodSync(locked, 0o755);
    chmodSync(join(root, 'node_modules', '@locked'), 0o755);
  }
});

it('hears a pnpm workspace file that will not parse, and still stops there', () => {
  const root = temp();
  writeFileSync(join(root, 'pnpm-workspace.yaml'), 'packages: [a\n  - b: {\n');
  const heard: string[] = [];
  expect(workspacePackageDirs(root, (file) => heard.push(file))).toEqual([]);
  expect(heard).toEqual([join(root, 'pnpm-workspace.yaml')]);
  expect(() => workspacePackageDirs(root)).toThrow();
});

it('reads the namespace of a compiled icons.gen whatever its compiler named the call', () => {
  const root = temp();
  for (const code of [`exports.icon = (0, icons_1.scopedIcon)('fx');\n`, `const icon = scopedIcon$1('fx');\n`]) {
    writeFileSync(join(root, 'icons.gen.js'), code);
    expect(namespaceIn(join(root, 'icons.gen.js')).namespace).toBe('fx');
  }
  for (const literal of [`"it's"`, `'it\\'s'`, '`it\\u0027s`']) {
    writeFileSync(join(root, 'icons.gen.js'), `const icon = scopedIcon(${literal});\n`);
    expect(namespaceIn(join(root, 'icons.gen.js')).namespace).toBe("it's");
  }
  writeFileSync(join(root, 'icons.gen.js'), `const icon = a('fx');\n`);
  writeFileSync(join(root, 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'pkg', icons: {} }));
  expect(namespaceIn(join(root, 'icons.gen.js')).namespace).toBe('fx');
});

it('reads the namespace through scopedIcon imported or required under another name, but not through any other call', () => {
  const root = temp();
  const file = join(root, 'icons.gen.ts');
  for (const code of [
    `import { scopedIcon as scope } from '@weasel-js/icons';\nexport const icon = scope<never>('my-app');\n`,
    `import { other, "scopedIcon" as s } from '@weasel-js/icons';\nexport const icon = s('my-app');\n`,
    `const { scopedIcon: scope } = require('@weasel-js/icons');\nexports.icon = scope('my-app');\n`,
  ]) {
    writeFileSync(file, code);
    expect(namespaceIn(file).namespace, code).toBe('my-app');
  }
  writeFileSync(file, `import { scopedIcon } from '@weasel-js/icons';\nconst wrap = (ns: string) => scopedIcon<never>(ns);\nexport const icon = wrap('mine');\n`);
  expect(namespaceIn(file).namespace).toBeUndefined();
});

it('reads the namespace of the call behind the exported icon, past a comment, a string and another call', () => {
  const root = temp();
  const file = join(root, 'icons.gen.ts');
  for (const code of [
    `// scopedIcon<never>('old')\n/* scopedIcon('old') */\nexport const icon = scopedIcon<never>('fx');\n`,
    `const doc = "scopedIcon('old')";\nexport const icon = scopedIcon<'a' | '>'>('fx' as const);\n`,
    `export const other = scopedIcon('old');\nexport const icon = scopedIcon('fx');\n`,
    `const icon = scopedIcon('old'), i = scopedIcon$1('fx');\nexport { i as icon };\n`,
    `exports.other = (0, icons_1.scopedIcon)('old');\nexports.icon = (0, icons_1.scopedIcon)('fx');\n`,
    `const own = scopedIcon('fx');\nexport const icon = (name: string) => own(name);\n`,
  ]) {
    writeFileSync(file, code);
    expect(namespaceIn(file).namespace, code).toBe('fx');
  }
});

it('stops its upward walk at the root of the repository holding a project with no workspace', () => {
  const outer = temp();
  mkdirSync(join(outer, '.git'));
  mkdirSync(join(outer, 'node_modules', 'stray'), { recursive: true });
  writeFileSync(join(outer, 'node_modules', 'stray', 'package.json'), JSON.stringify({ name: 'stray', weaselIcons: { table: './t.json' } }));
  writeFileSync(join(outer, 'node_modules', 'stray', 't.json'), JSON.stringify({ namespace: 'stray', owner: 'stray', icons: {} }));
  const worktree = join(outer, 'worktrees', 'branch');
  mkdirSync(worktree, { recursive: true });
  writeFileSync(join(worktree, '.git'), 'gitdir: ../../.git/worktrees/branch\n');
  writeFileSync(join(worktree, 'package.json'), JSON.stringify({ name: 'app' }));
  expect(reachableTables(worktree).tables.map(({ table: t }) => t.namespace)).not.toContain('stray');
  expect(reachableTables(outer).tables.map(({ table: t }) => t.namespace)).toContain('stray');
});

it('discovers package-root icons alongside src and leaves excluded nested packages out', () => {
  const root = realpathSync(temp());
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'app', workspaces: ['packages/*', '!packages/archive'] }));
  for (const name of ['current', 'archive']) {
    const pkg = join(root, 'packages', name);
    mkdirSync(join(pkg, 'src'), { recursive: true });
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name }));
    writeFileSync(join(pkg, 'icons.gen.ts'), '');
    writeFileSync(join(pkg, 'icons.table.json'), JSON.stringify({ namespace: 'ui', owner: name, icons: {} }));
  }
  const app = join(root, 'app');
  mkdirSync(join(app, 'node_modules'), { recursive: true });
  symlinkSync(join(root, 'packages', 'current'), join(app, 'node_modules', 'current'));
  expect.soft(reachableTables(app).tables.map(({ table }) => table.owner)).toEqual(['current']);
  expect(reachableTables(root).tables.map(({ table }) => table.owner)).toEqual(['current']);
});

it('reads a source table beside a generator symlink', () => {
  const root = temp();
  const pkg = join(root, 'pkg');
  mkdirSync(pkg);
  writeFileSync(join(root, 'shared.ts'), '');
  writeFileSync(join(pkg, 'icons.table.json'), '{}');
  symlinkSync(join(root, 'missing.ts'), join(pkg, 'icons.gen.js'));
  symlinkSync(root, join(pkg, 'icons.gen.jsx'));
  expect(sourceTableFilesUnder(pkg)).toEqual([]);
  symlinkSync(join(root, 'shared.ts'), join(pkg, 'icons.gen.ts'));
  expect(sourceTableFilesUnder(pkg)).toEqual([join(pkg, 'icons.table.json')]);
});

it("discovers a workspace member's built namespace alongside its unrelated source namespace", () => {
  const root = temp();
  const pkg = join(root, 'pkg');
  mkdirSync(join(pkg, 'src'), { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ workspaces: ['pkg'] }));
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: 'built.json' } }));
  writeFileSync(join(pkg, 'built.json'), JSON.stringify({ namespace: 'tools', owner: 'pkg', icons: {} }));
  writeFileSync(join(pkg, 'src', 'icons.gen.ts'), '');
  writeFileSync(join(pkg, 'src', 'icons.table.json'), JSON.stringify({ namespace: 'ui', owner: 'pkg', icons: {} }));
  expect(reachableTables(root).tables.map(({ table }) => table.namespace)).toEqual(['ui', 'tools']);
});

it("discovers an unlinked workspace member's installed icon dependency", () => {
  const root = temp();
  const member = join(root, 'pkg');
  const dep = join(member, 'node_modules', 'icons');
  mkdirSync(dep, { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ workspaces: ['pkg'] }));
  writeFileSync(join(member, 'package.json'), JSON.stringify({ name: 'pkg', dependencies: { icons: '*' } }));
  writeFileSync(join(dep, 'package.json'), JSON.stringify({ name: 'icons', weaselIcons: { table: 'built.json' } }));
  writeFileSync(join(dep, 'built.json'), JSON.stringify({ namespace: 'ui', owner: 'icons', icons: {} }));
  expect(reachableTables(root).tables.map(({ table }) => table.namespace)).toEqual(['ui']);
});

it('finds a TSX generator for a JavaScript specifier when the bundler has no answer', () => {
  const root = temp();
  const gen = join(root, 'icons.gen.tsx');
  writeFileSync(gen, '');
  expect(genFile('./icons.gen.js', join(root, 'main.ts'))).toBe(gen);
});
