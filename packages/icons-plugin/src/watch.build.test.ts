import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { watch as rolldownWatch } from 'rolldown';
import { watch as rollupWatch } from 'rollup';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { weaselIcons } from './index';

const undo: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of undo.splice(0).reverse()) await f();
});

interface Watcher {
  on(event: 'event', listener: (e: { code: string; error?: Error; result?: { close(): unknown } | null }) => void): unknown;
  close(): unknown;
}

/** Runs a watch build, giving each finished build's error or nothing. */
function builds(watcher: Watcher) {
  undo.push(() => watcher.close());
  const ended: (Error | undefined)[] = [];
  let wake = () => {};
  watcher.on('event', (e) => {
    if (e.code === 'BUNDLE_END') void e.result?.close();
    if (e.code !== 'BUNDLE_END' && e.code !== 'ERROR') return;
    ended.push(e.code === 'ERROR' ? e.error : undefined);
    wake();
  });
  return async () => {
    while (ended.length === 0) await new Promise<void>((r) => (wake = r));
    const error = ended.shift();
    if (error) throw error;
  };
}

const gen = (ns: string) => `const scopedIcon = (ns) => (n) => ns + ':' + n;\nexport const icon = scopedIcon('${ns}');\n`;

/** Lets a watcher finish its first look at a directory, before which it reports nothing that appears there. */
const settled = () => new Promise((r) => setTimeout(r, 300));

type Mode = 'library' | 'app';
const aside = { chokidar: { useFsEvents: false } };
interface Output {
  dir?: string;
  file?: string;
  entryFileNames?: string;
}

describe.each([
  // chokidar without fsevents, as on Linux, says nothing of a path that does not exist; with it, macOS's does.
  ['rollup', (mode: Mode) => {
    const plugins = [weaselIcons.rollup({ mode })];
    return (input: string, output: Output | Output[]) => rollupWatch({ input, plugins, watch: aside, output }) as Watcher;
  }],
  ['rolldown', (mode: Mode) => {
    const plugins = [weaselIcons.rolldown({ mode })];
    return (input: string, output: Output | Output[]) => rolldownWatch({
      input, plugins, output: [output].flat().map((options) => ({ ...options, minify: false })),
    }) as unknown as Watcher;
  }],
])('a %s watch build', (_name, factory) => {
  const start = (input: string, mode: Mode, out = '../out') => factory(mode)(input, { dir: join(input, out), entryFileNames: 'a.js' });
  it('qualifies a call again when the namespace its icons.gen declares changes', async () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-watch-')));
    undo.push(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'out'));
    writeFileSync(join(root, 'icons.gen.js'), gen('old'));
    writeFileSync(join(root, 'main.js'), `import { icon } from './icons.gen.js';\nexport const a = icon('a');\n`);
    const next = builds(start(join(root, 'main.js'), 'library'));
    await next();
    expect(readFileSync(join(root, 'out/a.js'), 'utf8')).toMatch(/['"]old:a['"]/);
    writeFileSync(join(root, 'icons.gen.js'), gen('new'));
    await next();
    expect(readFileSync(join(root, 'out/a.js'), 'utf8')).toMatch(/['"]new:a['"]/);
  });

  /** An app beside a linked package that declares a table it has not built, with a source one to fall back on. */
  const declared = () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-watch-')));
    undo.push(() => rmSync(root, { recursive: true, force: true }));
    const table = (body: string) => JSON.stringify({ namespace: 'pkg', owner: 'pkg', icons: { a: { body, group: 'G', tags: [] } } });
    mkdirSync(join(root, 'pkg/src'), { recursive: true });
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'app' }));
    writeFileSync(join(root, 'pkg/package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: './dist/t.json' } }));
    writeFileSync(join(root, 'pkg/src/icons.gen.js'), gen('pkg'));
    writeFileSync(join(root, 'pkg/src/icons.table.json'), table('from-source'));
    writeFileSync(join(root, 'pkg/index.js'), `export const a = /* @icon */ 'pkg:a';\n`);
    writeFileSync(join(root, 'main.js'), `export { a } from './pkg/index.js';\nexport { default } from 'virtual:weasel-icons';\n`);
    const build = () => {
      mkdirSync(join(root, 'pkg/dist'), { recursive: true });
      writeFileSync(join(root, 'pkg/dist/t.json'), table('from-dist'));
    };
    return { root, build, read: (out: string) => readFileSync(join(root, out, 'a.js'), 'utf8') };
  };

  it('reruns when the table a package declares is built, with its directory', async () => {
    const { root, build, read } = declared();
    const next = builds(start(join(root, 'main.js'), 'app'));
    await next();
    expect(read('out')).toContain('from-source');
    await settled();
    build();
    await vi.waitFor(() => expect(read('out')).toContain('from-dist'), { timeout: 5000, interval: 50 });
  });

  it('watches table directories again after closing a watcher that wrote there', async () => {
    const { root, build, read } = declared();
    const start = factory('app');
    const input = join(root, 'main.js');
    const first = start(input, { dir: join(root, 'pkg/out'), entryFileNames: 'a.js' });
    await builds(first)();
    undo.pop();
    await first.close();

    await builds(start(input, { dir: join(root, 'out'), entryFileNames: 'a.js' }))();
    expect(read('out')).toContain('from-source');
    await settled();
    build();
    await vi.waitFor(() => expect(read('out')).toContain('from-dist'), { timeout: 5000, interval: 50 });
  });

  it('does not rerun on its own output, written into that package', async () => {
    const { root } = declared();
    const watcher = start(join(root, 'main.js'), 'app', '../pkg/out');
    let ended = 0;
    watcher.on('event', (e) => void (e.code === 'BUNDLE_END' && ended++));
    await builds(watcher)();
    await new Promise((r) => setTimeout(r, 1000));
    // A watcher can report the files just written before it started once.
    expect(ended).toBeLessThan(3);
  });

  it('reruns a build that failed on a glyph its table lacked', async () => {
    const { root, read } = declared();
    writeFileSync(join(root, 'pkg/src/icons.table.json'), JSON.stringify({ namespace: 'pkg', owner: 'pkg', icons: {} }));
    const next = builds(start(join(root, 'main.js'), 'app'));
    await expect(next()).rejects.toThrow(/pkg:a/);
    await settled();
    const icons = { a: { body: 'added', group: 'G', tags: [] } };
    writeFileSync(join(root, 'pkg/src/icons.table.json'), JSON.stringify({ namespace: 'pkg', owner: 'pkg', icons }));
    await vi.waitFor(() => expect(read('out')).toContain('added'), { timeout: 5000, interval: 50 });
  });

  it('reruns when a package that failed for want of any table gets its first source one', async () => {
    const { root, read } = declared();
    rmSync(join(root, 'pkg/src'), { recursive: true });
    mkdirSync(join(root, 'pkg/src'));
    mkdirSync(join(root, 'pkg/dist'));
    const next = builds(start(join(root, 'main.js'), 'app'));
    await expect(next()).rejects.toThrow(/icon namespace "pkg"/);
    await settled();
    mkdirSync(join(root, 'pkg/src/icons'));
    writeFileSync(join(root, 'pkg/src/icons/icons.gen.js'), gen('pkg'));
    const icons = { a: { body: 'generated', group: 'G', tags: [] } };
    writeFileSync(join(root, 'pkg/src/icons/icons.table.json'), JSON.stringify({ namespace: 'pkg', owner: 'pkg', icons }));
    await vi.waitFor(() => expect(read('out')).toContain('generated'), { timeout: 5000, interval: 50 });
  });

  it('reruns when the table beside an icons.gen is written for the first time', async () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-watch-')));
    undo.push(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'out'));
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'app' }));
    writeFileSync(join(root, 'src/icons.gen.js'), gen('fresh'));
    writeFileSync(join(root, 'src/main.js'), `import { icon } from './icons.gen.js';\nexport const a = icon('a');\nexport { default } from 'virtual:weasel-icons';\n`);
    const output = [{ file: join(root, 'bundle.js') }, { dir: join(root, 'out'), entryFileNames: 'a.js' }];
    const next = builds(factory('app')(join(root, 'src/main.js'), output));
    await expect(next()).rejects.toThrow(/icon namespace "fresh"/);
    await settled();
    const icons = { a: { body: 'first-written', group: 'G', tags: [] } };
    writeFileSync(join(root, 'src/icons.table.json'), JSON.stringify({ namespace: 'fresh', owner: 'app', icons }));
    await vi.waitFor(() => {
      for (const file of ['bundle.js', 'out/a.js']) expect(readFileSync(join(root, file), 'utf8')).toContain('first-written');
    }, { timeout: 5000, interval: 50 });
  });
});
