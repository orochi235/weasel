import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import { build as tsup } from 'tsup';
import { build, type Rollup } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import { weaselIcons } from './index';

const lib = fileURLToPath(new URL('./fixtures/lib', import.meta.url));
const app = fileURLToPath(new URL('./fixtures/app', import.meta.url));
const iconsSrc = fileURLToPath(new URL('../../icons/src/index.ts', import.meta.url));
const ANNOTATED = /\/\* @icon \*\/\s*['"]lib:star['"]/g;
const annotations = (out: string) => out.match(ANNOTATED)?.length ?? 0;

const outDirs: string[] = [];
afterAll(() => outDirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

async function viteLibrary(minify: boolean, format: 'es' | 'iife' = 'es') {
  const out = await build({
    root: lib,
    logLevel: 'silent',
    configFile: false,
    plugins: [weaselIcons.vite({ mode: 'library' })],
    build: {
      write: false,
      minify,
      lib: { entry: `${lib}/src/index.ts`, formats: [format], fileName: 'index', name: 'lib' },
      rollupOptions: { external: ['@weasel-js/icons'], output: { minify } },
    },
  });
  const result = Array.isArray(out) ? out[0]! : (out as Rollup.RollupOutput);
  return result.output.filter((o): o is Rollup.OutputChunk => o.type === 'chunk').map((c) => c.code).join('\n');
}

describe('weaselIcons library mode', () => {
  it('ships annotated, qualified literals in dist and no icon() call', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'weasel-icons-lib-'));
    outDirs.push(outDir);
    await tsup({
      entry: { index: `${lib}/src/index.ts` },
      outDir,
      format: ['esm'],
      silent: true,
      config: false,
      external: ['@weasel-js/icons'],
      esbuildPlugins: [weaselIcons.esbuild({ mode: 'library' })],
    });
    const out = readFileSync(join(outDir, 'index.js'), 'utf8');
    expect(annotations(out)).toBe(3);
    expect(out).not.toMatch(/\bicon\(/);
  });

  it('keeps the annotation through an unminified vite library build', async () => {
    const out = await viteLibrary(false);
    expect(annotations(out)).toBe(3);
    expect(out).not.toMatch(/\bicon\(/);
  });

  it('fails a vite library build that strips every annotation', async () => {
    await expect(viteLibrary(true)).rejects.toThrow(/stripped the @icon annotation from lib:star/);
  });

  it('lets a vite IIFE library build minify, as under esbuild, since nothing bundles it again', async () => {
    expect(await viteLibrary(true, 'iife')).toContain('lib:star');
  });
});

describe('weaselIcons on a root that draws nothing', () => {
  it('collects a qualified name written through its generated icon()', async () => {
    const out = await build({
      root: app,
      logLevel: 'silent',
      configFile: false,
      resolve: { alias: { '@weasel-js/icons': iconsSrc } },
      plugins: [weaselIcons.vite({ mode: 'app' })],
      build: { write: false, minify: false, rollupOptions: { input: `${app}/src/consumer.ts` } },
    });
    const result = Array.isArray(out) ? out[0]! : (out as Rollup.RollupOutput);
    const entry = result.output.find((o): o is Rollup.OutputChunk => o.type === 'chunk' && o.isEntry)!.code;
    expect(entry).toContain('fx-ring-body');
    expect(entry).toContain('fx-dot-body');
    expect(entry).not.toContain('lib-moon-body');
  });
});

describe('weaselIcons under esbuild', () => {
  const dir = () => {
    const d = mkdtempSync(join(tmpdir(), 'weasel-icons-esbuild-'));
    outDirs.push(d);
    return d;
  };

  it('leaves an imported asset to the loader the build gives it', async () => {
    const d = dir();
    writeFileSync(join(d, 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00]));
    writeFileSync(join(d, 'main.js'), `import logo from './logo.png';\nexport { logo };\n`);
    const out = await esbuild({
      entryPoints: [join(d, 'main.js')],
      bundle: true,
      write: false,
      outdir: join(d, 'out'),
      format: 'esm',
      logLevel: 'silent',
      loader: { '.png': 'file' },
      plugins: [weaselIcons.esbuild({ mode: 'library' })],
    });
    expect(out.outputFiles.some((f) => f.path.endsWith('.png'))).toBe(true);
  });

  it('parses a module it passes over with the loader the build gives its extension', async () => {
    const d = dir();
    writeFileSync(join(d, 'main.js'), `const React = { createElement: (t) => t };\nexport const el = <div />;\n`);
    const out = await esbuild({
      entryPoints: [join(d, 'main.js')],
      bundle: true,
      write: false,
      format: 'esm',
      logLevel: 'silent',
      loader: { '.js': 'jsx' },
      plugins: [weaselIcons.esbuild({ mode: 'library' })],
    });
    expect(out.outputFiles[0]!.text).toContain('createElement("div"');
  });

  it('reads a module in the grammar of the loader the build gives it, and leaves one loaded as text alone', async () => {
    const d = dir();
    writeFileSync(join(d, 'icons.gen.js'), `export const icon = scopedIcon('fx');\n`);
    const head = `import { icon } from './icons.gen.js';\n`;
    writeFileSync(join(d, 'a.ts'), `${head}export const a = <p>{icon('a')}</p>;\n`);
    writeFileSync(join(d, 'b.js'), `${head}export const b: string = icon('b');\n`);
    writeFileSync(join(d, 'c.txt.js'), `${head}icon('c');\n`);
    writeFileSync(join(d, 'main.js'), `export * from './a.ts';\nexport * from './b.js';\nexport { default as c } from './c.txt.js';\n`);
    const out = await esbuild({
      entryPoints: [join(d, 'main.js')],
      bundle: true,
      write: false,
      format: 'esm',
      logLevel: 'silent',
      loader: { '.js': 'ts', '.ts': 'tsx', '.txt.js': 'text' },
      plugins: [weaselIcons.esbuild({ mode: 'library' })],
    });
    const text = out.outputFiles[0]!.text;
    expect(text).toMatch(/@icon \*\/\s*"fx:a"/);
    expect(text).toMatch(/@icon \*\/\s*"fx:b"/);
    expect(text).toContain("icon('c')");
  });
});
