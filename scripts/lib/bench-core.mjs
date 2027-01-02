import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { packageDir, packagePathsAt } from './package-dirs.mjs';

/**
 * Bundle modules of core as they stand at git `ref` into `outfile`, with the packages `beside` names from `ref` too and
 * every other one from the tree at `root`.
 * `entry` answers the bundle's source, given the directory core's `src/core` was unpacked to; `name` tells one
 * variant's unpacked source from another's.
 */
export async function bundleCore({ root, ref, name, entry, outfile, beside = [] }) {
  const { build } = await import('esbuild');
  const source = join(root, 'packages/core', `.bench-${name}`);
  rmSync(source, { recursive: true, force: true });
  mkdirSync(source, { recursive: true });
  const atRef = ['core', ...beside];
  const paths = packagePathsAt(ref, root);
  const packages = {
    name: 'packages-from-source',
    setup(b) {
      b.onResolve({ filter: /^@weasel-js\// }, ({ path }) => {
        const [, pkg, ...sub] = path.split('/');
        const src = atRef.includes(pkg) ? join(source, paths.get(pkg), 'src') : join(packageDir(pkg, root), 'src');
        const at = join(src, ...sub);
        const found = [join(at, 'index.ts'), join(at, 'index.tsx'), `${at}.ts`, `${at}.tsx`].find(existsSync);
        return found ? { path: found } : undefined;
      });
    },
  };
  try {
    const archive = execFileSync('git', ['archive', ref, ...atRef.map((pkg) => `${paths.get(pkg)}/src`)], { cwd: root, maxBuffer: 1 << 30 });
    execFileSync('tar', ['-x', '-C', source], { input: archive });
    await build({
      stdin: { contents: entry(join(source, 'packages/core/src/core')), resolveDir: root, loader: 'ts' },
      outfile, bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', logLevel: 'error',
      loader: { '.css': 'empty' },
      define: { 'process.env.NODE_ENV': '"production"' },
      banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
      plugins: [packages],
    });
  } finally {
    rmSync(source, { recursive: true, force: true });
  }
}
