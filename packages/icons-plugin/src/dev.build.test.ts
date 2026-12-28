import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { weaselIcons } from './index';

type Hook = (this: object, ...args: unknown[]) => unknown;
const handler = (hook: unknown): Hook => (typeof hook === 'function' ? hook : (hook as { handler: Hook }).handler) as Hook;

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
/** A directory of its own, by its real path, as a watcher and a bundler name files. */
function temp(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-dev-')));
  temps.push(dir);
  // A repository's root, so the startup scan stops here rather than reading the machine's.
  mkdirSync(join(dir, '.git'));
  return dir;
}

function write(file: string, content: unknown): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
}

const table = (namespace: string, owner: string, icons: Record<string, string>) => ({
  namespace,
  owner,
  icons: Object.fromEntries(Object.entries(icons).map(([n, body]) => [n, { body, group: 'G', tags: [] }])),
});

/** A dev server's plugin rooted at `root`, with a stand-in watcher that records what it is given. */
function devServer(root: string) {
  const [main] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
  const vite = main!.vite as Record<string, unknown>;
  const warnings: string[] = [];
  const warn = (m: string) => void warnings.push(m);
  handler(vite.configResolved).call({}, { command: 'serve', root, logger: { warn } });
  const watched: string[] = [];
  const watcher = Object.assign(new EventEmitter(), { add: (f: string) => void watched.push(f) });
  handler(vite.configureServer).call({}, { watcher, environments: {}, config: { logger: { warn } } });
  const ctx = { addWatchFile: () => {}, warn, error: (m: string) => { throw new Error(m); } };
  return {
    watched,
    warnings,
    transform: (code: string, id: string) => handler(main!.transform).call(ctx, code, id) as Promise<unknown>,
    changed: (file: string, event: 'change' | 'add' = 'change') => void watcher.emit(event, file),
    /** Each glyph the default variant serves in `namespace`, by name, as its body. */
    served(namespace: string): Record<string, string> {
      const code = String(handler(main!.load).call({}, '\0virtual:weasel-icons'));
      const tables = new Function(`return ${code.replace(/^export default /, '').replace(/;$/, '')}`)() as { namespace: string; icons: Record<string, { body: string }> }[];
      const t = tables.find((x) => x.namespace === namespace);
      return t ? Object.fromEntries(Object.entries(t.icons).map(([n, g]) => [n, g.body])) : {};
    },
  };
}

describe('a package a transform reveals while serving', () => {
  it('follows its source table and ranks it ahead of its built table, built later', async () => {
    const root = temp();
    const pkg = join(root, 'outside');
    write(join(pkg, 'package.json'), { name: 'pkg', weaselIcons: { table: './dist/icons.table.json' } });
    write(join(pkg, 'src', 'icons.gen.ts'), `export const icon = scopedIcon<never>('pkg');\n`);
    const source = join(pkg, 'src', 'icons.table.json');
    write(source, table('pkg', 'pkg', { a: 'src-1' }));
    mkdirSync(join(root, 'app'));
    const dev = devServer(join(root, 'app'));
    await dev.transform('export {};\n', join(pkg, 'src', 'a.ts'));
    expect(dev.served('pkg')).toEqual({ a: 'src-1' });
    expect(dev.watched).toContain(source);
    write(source, table('pkg', 'pkg', { a: 'src-2' }));
    dev.changed(source);
    expect(dev.served('pkg')).toEqual({ a: 'src-2' });
    const built = join(pkg, 'dist', 'icons.table.json');
    write(built, table('pkg', 'pkg', { a: 'built', b: 'built-b' }));
    dev.changed(built, 'add');
    expect(dev.served('pkg')).toEqual({ a: 'src-2', b: 'built-b' });
  });

  it('errors on every transform while its table claims a held namespace, and watches the table to fix it', async () => {
    const root = temp();
    const app = join(root, 'app');
    write(join(app, 'icons.gen.ts'), `export const icon = scopedIcon<never>('x');\n`);
    write(join(app, 'icons.table.json'), table('x', 'app', { a: 'app-a' }));
    const pkg = join(root, 'outside');
    write(join(pkg, 'package.json'), { name: 'pkg', weaselIcons: { table: './t.json' } });
    write(join(pkg, 't.json'), table('x', 'pkg', { b: 'pkg-b' }));
    const dev = devServer(app);
    const file = join(pkg, 'index.ts');
    await expect(dev.transform('export {};\n', file)).rejects.toThrow(/claimed by both app and pkg/);
    expect(dev.watched).toContain(join(pkg, 't.json'));
    await expect(dev.transform('export {};\n', file)).rejects.toThrow(/claimed by both app and pkg/);
    write(join(pkg, 't.json'), table('y', 'pkg', { b: 'pkg-b' }));
    await dev.transform('export {};\n', file);
    expect(dev.served('y')).toEqual({ b: 'pkg-b' });
  });
});

it('reads the table a package outside the app comes to declare once its manifest changes', async () => {
  const root = temp();
  const pkg = join(root, 'outside');
  const manifest = join(pkg, 'package.json');
  write(manifest, { name: 'pkg', weaselIcons: { table: './one.json' } });
  write(join(pkg, 'one.json'), table('one', 'pkg', { a: 'one-a' }));
  write(join(pkg, 'two.json'), table('two', 'pkg', { a: 'two-a' }));
  const app = join(root, 'app');
  mkdirSync(app);
  const dev = devServer(app);
  await dev.transform('export {};\n', join(pkg, 'a.ts'));
  expect(dev.watched).toContain(manifest);
  write(manifest, { name: 'pkg', weaselIcons: { table: './two.json' } });
  dev.changed(manifest);
  expect(dev.warnings).toEqual([]);
  await dev.transform('export {};\n', join(pkg, 'a.ts'));
  expect(dev.served('two')).toEqual({ a: 'two-a' });
});

describe('two copies of one package', () => {
  /** Copy A in reach of the app, served from source; copy B outside it, installed, with a glyph A lacks. */
  function copies(builtFirst: boolean) {
    const root = temp();
    const app = join(root, 'app');
    write(join(app, 'a', 'icons.gen.ts'), `export const icon = scopedIcon<never>('pkg');\n`);
    write(join(app, 'a', 'icons.table.json'), table('pkg', 'pkg', { a: 'A' }));
    const b = join(root, 'b');
    write(join(b, 'package.json'), { name: 'pkg', weaselIcons: { table: './t.json' } });
    const built = () => write(join(b, 't.json'), table('pkg', 'pkg', { a: 'B', extra: 'B-extra' }));
    if (builtFirst) built();
    return { app, b, built };
  }

  it('in dev, takes in the far copy beneath the near one, its table built before the transform', async () => {
    const { app, b } = copies(true);
    const dev = devServer(app);
    await dev.transform('export {};\n', join(b, 'index.ts'));
    expect(dev.served('pkg')).toEqual({ a: 'A', extra: 'B-extra' });
  });

  it('in dev, takes in the far copy beneath the near one, its table built after the transform', async () => {
    const { app, b, built } = copies(false);
    const dev = devServer(app);
    await dev.transform('export {};\n', join(b, 'index.ts'));
    built();
    dev.changed(join(b, 't.json'), 'add');
    expect(dev.served('pkg')).toEqual({ a: 'A', extra: 'B-extra' });
  });

  it('in a build, merges the far copy beneath the source table, so a ref only it holds builds', async () => {
    const { app, b } = copies(true);
    const [main] = weaselIcons.rollup({ mode: 'app' }) as unknown as Record<string, unknown>[];
    const ids = [join(app, 'main.ts'), join(b, 'index.ts')];
    const ctx = {
      getModuleIds: () => ids,
      warn: () => {},
      addWatchFile: () => {},
      error: (m: string) => { throw new Error(m); },
    };
    await handler(main!.transform).call(ctx, `import { icon } from './a/icons.gen';\nexport const x = icon('a');\n`, ids[0]);
    await handler(main!.transform).call(ctx, `export const y = /* @icon */ 'pkg:extra';\n`, ids[1]);
    handler(main!.buildEnd).call(ctx);
    const variant = (handler(main!.load).call(ctx, '\0virtual:weasel-icons') as { code: string }).code;
    const out = String((handler(main!.renderChunk).call(ctx, variant, { fileName: 'a.js' }) as { code: string }).code);
    expect(out).toContain('B-extra');
    expect(out).toMatch(/\\"a\\":\{\\"body\\":\\"A\\"/);
  });
});
