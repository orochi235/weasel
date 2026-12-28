import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild, type BuildOptions } from 'esbuild';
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

const dir = () => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-build-')));
  outDirs.push(d);
  return d;
};
const gen = (ns: string) => `const scopedIcon = (ns) => (n) => ns + ':' + n;\nexport const icon = scopedIcon('${ns}');\n`;

describe('the icons.gen module an import names', () => {
  it('is the one the bundler resolves, however the specifier is spelled', async () => {
    const d = dir();
    mkdirSync(join(d, 'gen'));
    writeFileSync(join(d, 'icons.gen.js'), gen('js'));
    writeFileSync(join(d, 'icons.gen.ts'), gen('ts'));
    writeFileSync(join(d, 'gen', 'icons.gen.ts'), gen('aliased'));
    writeFileSync(
      join(d, 'main.js'),
      `import { icon } from './icons.gen';\nimport { icon as b } from '@\\u0061pp/icons\\x2egen';\nexport const names = [icon('a'), b('b')];\n`,
    );
    const out = await build({
      root: d,
      logLevel: 'silent',
      configFile: false,
      resolve: { alias: { '@app': join(d, 'gen') } },
      plugins: [weaselIcons.vite({ mode: 'library' })],
      build: { write: false, minify: false, lib: { entry: join(d, 'main.js'), formats: ['es'] }, rollupOptions: { output: { minify: false } } },
    });
    const { code } = (Array.isArray(out) ? out[0]! : (out as Rollup.RollupOutput)).output[0];
    expect(code).toMatch(/@icon \*\/\s*["']js:a["']/);
    expect(code).toMatch(/@icon \*\/\s*["']aliased:b["']/);
  });
});

describe('weaselIcons under esbuild', () => {
  /** `main.js` bundled in `d` with library mode, esbuild's `options` over the usual ones. */
  const bundled = async (d: string, options: BuildOptions = {}) => {
    const out = await esbuild({
      entryPoints: [join(d, 'main.js')],
      bundle: true,
      write: false,
      format: 'esm',
      logLevel: 'silent',
      plugins: [weaselIcons.esbuild({ mode: 'library' })],
      ...options,
    });
    return { code: out.outputFiles![0]!.text, warnings: out.warnings.map((w) => w.text).join('\n') };
  };

  it('follows an alias to the icons.gen esbuild loads, not a path beside the importer', async () => {
    const d = dir();
    for (const [at, ns] of [['@ui', 'near'], ['ui', 'aliased']] as const) {
      mkdirSync(join(d, at));
      writeFileSync(join(d, at, 'icons.gen.js'), gen(ns));
    }
    writeFileSync(join(d, 'main.js'), `import { icon } from '@ui/icons.gen';\nexport const a = icon('a');\n`);
    const { code } = await bundled(d, { alias: { '@ui': join(d, 'ui') } });
    expect(code).toMatch(/@icon \*\/\s*"aliased:a"/);
  });

  it('reads the icons.gen the build order of resolveExtensions picks, bundling or not', async () => {
    const d = dir();
    writeFileSync(join(d, 'icons.gen.js'), gen('js'));
    writeFileSync(join(d, 'icons.gen.ts'), gen('ts'));
    writeFileSync(join(d, 'main.js'), `import { icon } from './icons.gen';\nexport const a = icon('a');\n`);
    for (const bundle of [true, false]) {
      expect((await bundled(d, { bundle, resolveExtensions: ['.js', '.ts'] })).code).toContain('"js:a"');
      expect((await bundled(d, { bundle, resolveExtensions: ['.ts', '.js'] })).code).toContain('"ts:a"');
    }
  });

  it('knows an icons.gen by the file an import resolves to, whatever its specifier, and passes over any other icon', async () => {
    const d = dir();
    writeFileSync(join(d, 'icons.gen.js'), gen('fx'));
    writeFileSync(join(d, 'other.js'), `export const icon = (n) => 'other-' + n;\n`);
    writeFileSync(join(d, 'again.js'), `export { icon } from '#icons';\n`);
    writeFileSync(join(d, 'main.js'), `import { icon } from '#icons';\nimport { icon as other } from './other.js';\nexport const names = [icon('a'), other('b')];\n`);
    const alias = { '#icons': join(d, 'icons.gen.js') };
    const { code, warnings } = await bundled(d, { alias });
    expect(code).toMatch(/@icon \*\/\s*"fx:a"/);
    expect(code).toContain('icon2("b")');
    expect(warnings).toBe('');
    expect((await bundled(d, { alias, entryPoints: [join(d, 'again.js')] })).warnings).toMatch(/re-export of icon from an icons\.gen module/);
  });

  it('leaves the calls of an external icons.gen to run time, and says so', async () => {
    const d = dir();
    writeFileSync(join(d, 'icons.gen.js'), gen('local'));
    writeFileSync(join(d, 'main.js'), `import { icon } from './icons.gen.js';\nexport const a = icon('a');\n`);
    const { code, warnings } = await bundled(d, { external: ['./icons.gen.js'] });
    expect(code).toContain('icon("a")');
    expect(warnings).toMatch(/names no icons\.gen module this build can read/);
  });

  it('reads what the build gives a code loader, by its extension as written, and nothing it loads as text', async () => {
    const d = dir();
    writeFileSync(join(d, 'icons.gen.js'), gen('fx'));
    const call = (n: string) => `import { icon } from './icons.gen.js';\nexport const ${n}: string = icon('${n}');\n`;
    writeFileSync(join(d, 'a.component'), call('a'));
    writeFileSync(join(d, 'b'), call('b').replace(': string', ''));
    writeFileSync(join(d, 'c.RAW.ts'), call('c') + 'not ( typescript');
    writeFileSync(join(d, 'main.js'), `export * from './a.component';\nexport * from './b';\nexport { default as c } from './c.RAW.ts';\n`);
    const { code, warnings } = await bundled(d, { loader: { '.component': 'tsx', '.RAW.ts': 'text' } });
    expect(code).toMatch(/@icon \*\/\s*"fx:a"/);
    expect(code).toMatch(/@icon \*\/\s*"fx:b"/);
    expect(code).toContain("icon('c')");
    expect(warnings).toBe('');
  });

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
