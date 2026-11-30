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
    transform: (code: string, id: string, c = ctx()) => handler(main!.transform).call(c, code, id),
    buildEnd: (error?: unknown, c = ctx()) => handler(main!.buildEnd).call(c, error),
    /** A chunk holding `code` beside the default variant's module, once rendered. */
    render: (code = '', c = ctx()) => {
      const variant = String(handler(main!.load).call(c, '\0virtual:weasel-icons'));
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
});
