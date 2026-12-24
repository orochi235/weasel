import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { watch as rolldownWatch } from 'rolldown';
import { watch as rollupWatch } from 'rollup';
import { afterEach, describe, expect, it } from 'vitest';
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

describe.each([
  ['rollup', (input: string, mode: 'library') => rollupWatch({ input, plugins: [weaselIcons.rollup({ mode })], output: { file: join(input, '../out/a.js') } }) as Watcher],
  ['rolldown', (input: string, mode: 'library') => rolldownWatch({ input, plugins: [weaselIcons.rolldown({ mode })], output: { file: join(input, '../out/a.js'), minify: false } }) as unknown as Watcher],
])('a %s watch build', (_name, start) => {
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
});
