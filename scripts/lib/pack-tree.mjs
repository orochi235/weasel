/**
 * `npm pack` workspace packages and extract each under its real name into a `node_modules` tree
 * outside the repo, where neither the repo's tsconfig `paths` nor its workspace symlinks reach: what
 * a consumer installing the tarballs gets.
 */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { npmPack } from './npm-pack.mjs';
import { packageDir } from './package-dirs.mjs';

/** Packs `dirs` (packages, by directory name) into `tarballDir`; returns each one's manifest and tarball path. */
export async function packTarballs(repoRoot, dirs, tarballDir) {
  await mkdir(tarballDir, { recursive: true });
  const packed = [];
  for (const dir of dirs) {
    const pkgDir = packageDir(dir, repoRoot);
    const out = npmPack(['--silent', '--pack-destination', tarballDir], pkgDir);
    const manifest = JSON.parse(await readFile(join(pkgDir, 'package.json'), 'utf8'));
    packed.push({ dir, manifest, tarball: join(tarballDir, out.trim().split('\n').pop()) });
  }
  return packed;
}

/** Packs `dirs` (packages, by directory name) into `nodeModules`; returns each one's manifest. */
export async function packInto(repoRoot, dirs, nodeModules, tarballDir) {
  const packed = await packTarballs(repoRoot, dirs, tarballDir);
  for (const { manifest, tarball } of packed) {
    const dest = join(nodeModules, ...manifest.name.split('/'));
    await mkdir(dest, { recursive: true });
    // --strip-components=1 drops npm's `package/` wrapper directory.
    execFileSync('tar', ['-xzf', tarball, '-C', dest, '--strip-components=1']);
  }
  return packed.map((p) => p.manifest);
}
