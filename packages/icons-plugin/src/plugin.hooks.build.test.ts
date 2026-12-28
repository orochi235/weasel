import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { weaselIcons, type WeaselIconsOptions } from './index';

const src = fileURLToPath(new URL('./fixtures/app/src', import.meta.url));

type Hook = (this: object, ...args: unknown[]) => unknown;
const handler = (hook: unknown): Hook => (typeof hook === 'function' ? hook : (hook as { handler: Hook }).handler) as Hook;

/** The rollup plugin's own hooks, called with a stand-in context. */
function rollupHooks(options: WeaselIconsOptions = { mode: 'app' }) {
  const [main] = weaselIcons.rollup(options) as unknown as Record<string, unknown>[];
  const watched: string[] = [];
  const ctx = (ids: string[] = []) => ({
    getModuleIds: () => ids,
    warn: () => {},
    error: (message: string) => {
      throw new Error(message);
    },
    addWatchFile: (file: string) => void watched.push(file),
  });
  return {
    ctx,
    watched,
    transform: (code: string, id: string, c: object = ctx()) => handler(main!.transform).call(c, code, id),
    buildEnd: (error?: unknown, c: object = ctx()) => handler(main!.buildEnd).call(c, error),
    /** A chunk holding `code` beside the default variant's module, once rendered. */
    render: (code = '', c = ctx()) => {
      const variant = (handler(main!.load).call(c, '\0virtual:weasel-icons') as { code: string }).code;
      return String((handler(main!.renderChunk).call(c, `${code}\n${variant}`, { fileName: 'a.js' }) as { code: string }).code);
    },
  };
}

const naming = (ref: string) => `import { icon } from './icons.gen';\nexport const a = /* @icon */ '${ref}';\n`;

describe('weaselIcons hooks', () => {
  it('leaves a failed build its own error, and keeps what the modules it never reached named', async () => {
    const hooks = rollupHooks();
    const id = `${src}/hooks-a.ts`;
    await hooks.transform(naming('fx:dot'), id);
    await hooks.transform(naming('nope:x'), `${src}/hooks-b.ts`);
    expect(() => hooks.buildEnd(new Error('a syntax error elsewhere'), hooks.ctx([`${src}/hooks-b.ts`]))).not.toThrow();
    await hooks.transform(naming('fx:dot'), `${src}/hooks-b.ts`);
    hooks.buildEnd(undefined, hooks.ctx([id, `${src}/hooks-b.ts`]));
    expect(hooks.render()).toContain('fx-dot-body');
  });

  it('keeps a glyph named __proto__ in the variant a dev server serves', () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      writeFileSync(join(root, 'icons.gen.ts'), `export const icon = scopedIcon('px');\n`);
      const icons = JSON.parse('{"__proto__": {"body": "<path/>", "group": "G", "tags": []}}') as object;
      writeFileSync(join(root, 'icons.table.json'), JSON.stringify({ namespace: 'px', owner: 'px', icons }));
      const [main] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
      const vite = main!.vite as Record<string, unknown>;
      handler(vite.configResolved).call({}, { command: 'serve', root });
      const code = String(handler(main!.load).call({}, '\0virtual:weasel-icons'));
      const tables = new Function(`return ${code.replace(/^export default /, '').replace(/;$/, '')}`)() as { icons: object }[];
      expect(Object.hasOwn(tables[0]!.icons, '__proto__')).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("leaves an app's own string spelled like a variant marker as written", async () => {
    const hooks = rollupHooks();
    const id = `${src}/hooks-a.ts`;
    await hooks.transform(naming('fx:dot'), id);
    hooks.buildEnd(undefined, hooks.ctx([id]));
    const own = `console.log("__WEASEL_ICONS__:", '__WEASEL_ICONS__:nope');`;
    const out = hooks.render(own);
    expect(out).toContain(own);
    expect(out).toContain('fx-dot-body');
  });

  it('resolves a bare icons.gen specifier through the bundler, not as a path beside the importer', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      for (const [dir, ns] of [['src/@ui', 'near'], ['ui', 'aliased']] as const) {
        mkdirSync(join(root, dir), { recursive: true });
        writeFileSync(join(root, dir, 'icons.gen.ts'), `export const icon = scopedIcon('${ns}');\n`);
      }
      const hooks = rollupHooks({ mode: 'library' });
      const resolve = async (spec: string) => (spec === '@ui/icons.gen' ? { id: join(root, 'ui', 'icons.gen.ts') } : null);
      const code = `import { icon } from '@ui/icons.gen';\nexport const a = icon('a');\n`;
      const out = (await hooks.transform(code, join(root, 'src', 'app.ts'), { ...hooks.ctx(), resolve })) as { code: string };
      expect(out.code).toContain("'aliased:a'");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('never reads a local icons.gen for an import the bundler makes external, only the file the external names', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      writeFileSync(join(root, 'icons.gen.js'), `export const icon = scopedIcon('local');\n`);
      writeFileSync(join(root, 'runtime.js'), `export const icon = scopedIcon('deployed');\n`);
      const code = `import { icon } from './icons.gen.js';\nexport const a = icon('a');\n`;
      const under = async (id: string) => {
        const hooks = rollupHooks({ mode: 'library' });
        const out = await hooks.transform(code, join(root, 'app.js'), { ...hooks.ctx(), resolve: async () => ({ id, external: true }) });
        return (out as { code: string }).code;
      };
      expect(await under('./generated/icons.gen.js')).toContain("icon('a')");
      expect(await under(join(root, 'runtime.js'))).toContain("'deployed:a'");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('skips a table caught mid-rewrite when a dev transform reads it, and reads it once finished', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      mkdirSync(join(root, 'app'));
      mkdirSync(join(root, 'lib'));
      writeFileSync(join(root, 'lib', 'icons.gen.ts'), `export const icon = scopedIcon('half');\n`);
      writeFileSync(join(root, 'lib', 'icons.table.json'), '{"namespace": "half", "own');
      const [main] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
      handler((main!.vite as Record<string, unknown>).configResolved).call({}, { command: 'serve', root: join(root, 'app') });
      const warnings: string[] = [];
      const ctx = { addWatchFile: () => {}, warn: (m: string) => void warnings.push(m), error: (m: string) => { throw new Error(m); } };
      const code = `import { icon } from '../lib/icons.gen';\nexport const a = icon('a');\n`;
      await handler(main!.transform).call(ctx, code, join(root, 'app', 'main.ts'));
      expect(warnings.some((w) => w.includes('icons.table.json was not read'))).toBe(true);
      const table = { namespace: 'half', owner: 'lib', icons: { a: { body: '<path/>', group: 'G', tags: [] } } };
      writeFileSync(join(root, 'lib', 'icons.table.json'), JSON.stringify(table));
      await handler(main!.transform).call(ctx, code, join(root, 'app', 'main.ts'));
      const served = String(handler(main!.load).call({}, '\0virtual:weasel-icons'));
      expect(served).toContain('half');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('takes a module for the package of a package.json added nearer it, in a rebuild or while serving', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      const file = join(root, 'feature', 'a.ts');
      mkdirSync(join(root, 'feature'));
      writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'app' }));
      const icons = { a: { body: 'feature-body', group: 'G', tags: [] } };
      writeFileSync(join(root, 'feature', 't.json'), JSON.stringify({ namespace: 'feature', owner: 'feature', icons }));
      const hooks = rollupHooks();
      await hooks.transform('export {};', file);
      hooks.buildEnd(undefined, hooks.ctx([file]));
      const [dev] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
      handler((dev!.vite as Record<string, unknown>).configResolved).call({}, { command: 'serve', root: join(root, 'feature') });
      const serve = () => handler(dev!.transform).call(hooks.ctx(), 'export {};', file);
      await serve();
      const manifest = join(root, 'feature', 'package.json');
      writeFileSync(manifest, JSON.stringify({ name: 'feature', weaselIcons: { table: './t.json' } }));
      hooks.buildEnd(undefined, hooks.ctx([file]));
      expect(hooks.watched).toContain(join(root, 'feature', 't.json'));
      await serve();
      expect(String(handler(dev!.load).call({}, '\0virtual:weasel-icons'))).toContain('feature-body');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('skips a package.json caught mid-rewrite at a server start or a dev transform, and fails a build on it', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      const manifest = join(root, 'package.json');
      const file = join(root, 'src', 'a.ts');
      mkdirSync(join(root, 'src'));
      writeFileSync(manifest, '');
      const icons = { a: { body: 'whole-body', group: 'G', tags: [] } };
      writeFileSync(join(root, 't.json'), JSON.stringify({ namespace: 'whole', owner: 'whole', icons }));
      const [dev] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
      const warnings: string[] = [];
      const warn = (m: string) => void warnings.push(m);
      handler((dev!.vite as Record<string, unknown>).configResolved).call({}, { command: 'serve', root: join(root, 'src'), logger: { warn } });
      const unread = () => warnings.splice(0).filter((w) => w.includes('package.json was not read')).length;
      expect(unread()).toBe(1);
      const ctx = { ...rollupHooks().ctx(), warn };
      await handler(dev!.transform).call(ctx, 'export {};', file);
      expect(unread()).toBe(1);
      const hooks = rollupHooks();
      await hooks.transform('export {};', file);
      expect(() => hooks.buildEnd(undefined, hooks.ctx([file]))).toThrow(/JSON/);
      writeFileSync(manifest, JSON.stringify({ name: 'whole', weaselIcons: { table: './t.json' } }));
      await handler(dev!.transform).call(ctx, 'export {};', file);
      expect(String(handler(dev!.load).call({}, '\0virtual:weasel-icons'))).toContain('whole-body');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('takes in a regenerated table only for a namespace it holds or an icons.gen it saw', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      const table = (ns: string) => JSON.stringify({ namespace: ns, owner: ns, icons: { a: { body: `<path id="${ns}"/>`, group: 'G', tags: [] } } });
      for (const dir of ['app', 'other', 'seen']) {
        mkdirSync(join(root, dir));
        writeFileSync(join(root, dir, 'icons.gen.ts'), `export const icon = scopedIcon('${dir}');\n`);
      }
      const [main] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
      const vite = main!.vite as Record<string, unknown>;
      handler(vite.configResolved).call({}, { command: 'serve', root: join(root, 'app') });
      const watcher = Object.assign(new EventEmitter(), { add: () => {} });
      const server = { watcher, environments: {}, config: { logger: { warn: () => {} } } };
      handler(vite.configureServer).call({}, server);
      const ctx = { addWatchFile: () => {}, warn: () => {}, error: (m: string) => { throw new Error(m); } };
      await handler(main!.transform).call(ctx, `import { icon } from '../seen/icons.gen';\n`, join(root, 'app', 'main.ts'));
      for (const dir of ['other', 'seen']) {
        writeFileSync(join(root, dir, 'icons.table.json'), table(dir));
        watcher.emit('change', join(root, dir, 'icons.table.json'));
      }
      const served = String(handler(main!.load).call({}, '\0virtual:weasel-icons'));
      expect(served).toContain('seen');
      expect(served).not.toContain('other');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('takes in no table for an import that loads only types', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      writeFileSync(join(root, 'icons.gen.ts'), `export const icon = scopedIcon('gone');\n`);
      writeFileSync(join(root, 'icons.table.json'), JSON.stringify({ namespace: 'gone', owner: 'o', icons: {} }));
      const hooks = rollupHooks();
      const id = join(root, 'a.ts');
      await hooks.transform(`import { type GoneName } from './icons.gen';\nexport { type Other } from './icons.gen';\n`, id);
      hooks.buildEnd(undefined, hooks.ctx([id]));
      expect(hooks.watched).not.toContain(join(root, 'icons.table.json'));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('watches every table a build read, so a watch build reruns when one changes', async () => {
    const hooks = rollupHooks();
    const id = `${src}/hooks-a.ts`;
    await hooks.transform(naming('fx:dot'), id);
    hooks.buildEnd(undefined, hooks.ctx([id]));
    expect(hooks.watched).toContain(join(src, 'icons.table.json'));
  });

  it("serves the glyphs of the package copy nearest the app when an outer node_modules holds another", () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      for (const [at, body] of [['node_modules/pkg', 'v1'], ['app/node_modules/pkg', 'v2']] as const) {
        mkdirSync(join(root, at), { recursive: true });
        writeFileSync(join(root, at, 'package.json'), JSON.stringify({ name: 'pkg', weaselIcons: { table: './t.json' } }));
        const icons = { a: { body: `<path id="${body}"/>`, group: 'G', tags: [] } };
        writeFileSync(join(root, at, 't.json'), JSON.stringify({ namespace: 'pkg', owner: 'pkg', icons }));
      }
      writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'root', workspaces: [] }));
      const [main] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
      handler((main!.vite as Record<string, unknown>).configResolved).call({}, { command: 'serve', root: join(root, 'app') });
      const served = String(handler(main!.load).call({}, '\0virtual:weasel-icons'));
      expect(served).toContain('v2');
      expect(served).not.toContain('v1');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('keeps the glyphs of the nearest copy as copies of a table are regenerated', async () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-icons-hooks-'));
    try {
      const file = (dir: string) => join(root, dir, 'icons.table.json');
      const write = (dir: string, icons: Record<string, string>) => {
        mkdirSync(join(root, dir), { recursive: true });
        writeFileSync(join(root, dir, 'icons.gen.ts'), `export const icon = scopedIcon('pkg');\n`);
        const glyphs = Object.entries(icons).map(([n, body]) => [n, { body, group: 'G', tags: [] }]);
        writeFileSync(file(dir), JSON.stringify({ namespace: 'pkg', owner: 'pkg', icons: Object.fromEntries(glyphs) }));
      };
      writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'root', workspaces: ['far'] }));
      write('app/near', { a: 'near-1', dropped: 'near-dropped' });
      write('far', { a: 'far-1' });
      writeFileSync(join(root, 'far', 'package.json'), JSON.stringify({ name: 'pkg' }));
      write('stray', { a: 'stray-1' });
      const [main] = weaselIcons.vite({ mode: 'app' }) as unknown as Record<string, unknown>[];
      const vite = main!.vite as Record<string, unknown>;
      handler(vite.configResolved).call({}, { command: 'serve', root: join(root, 'app') });
      const watcher = Object.assign(new EventEmitter(), { add: () => {} });
      handler(vite.configureServer).call({}, { watcher, environments: {}, config: { logger: { warn: () => {} } } });
      const served = () => {
        const code = String(handler(main!.load).call({}, '\0virtual:weasel-icons'));
        const [table] = new Function(`return ${code.replace(/^export default /, '').replace(/;$/, '')}`)() as { icons: Record<string, { body: string }> }[];
        return Object.fromEntries(Object.entries(table!.icons).map(([n, g]) => [n, g.body]));
      };
      const regenerate = (dir: string, icons: Record<string, string>) => {
        write(dir, icons);
        watcher.emit('change', file(dir));
      };
      regenerate('far', { a: 'far-2', b: 'far-b' });
      expect(served()).toEqual({ a: 'near-1', b: 'far-b', dropped: 'near-dropped' });
      regenerate('stray', { a: 'stray-2', b: 'stray-b', c: 'stray-c' });
      expect(served()).toEqual({ a: 'near-1', b: 'far-b', c: 'stray-c', dropped: 'near-dropped' });
      regenerate('app/near', { a: 'near-2' });
      expect(served()).toEqual({ a: 'near-2', b: 'far-b', c: 'stray-c', dropped: 'near-dropped' });
      const ctx = { addWatchFile: () => {}, warn: () => {}, error: (m: string) => { throw new Error(m); } };
      await handler(main!.transform).call(ctx, `import { icon } from '../far/icons.gen';\n`, join(root, 'app', 'main.ts'));
      expect(served().a).toBe('far-2');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
