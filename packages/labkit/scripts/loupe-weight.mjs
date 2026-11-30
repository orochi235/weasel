#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { cli } from '../../../scripts/lib/help.mjs';

const { values } = cli(import.meta.url, {
  summary:
    "Measures the minified and gzipped weight of labkit's loupe entries, one record per entry appended to loupe-weight.runs.jsonl.",
  options: {
    'no-build': {
      type: 'boolean',
      description: 'Measure the dist already built instead of running tsup first.',
    },
  },
  notes:
    'Bundled as a consumer would: every declared dependency and peer stays external, as in tsup.config.ts. Each record lists the @weasel-js packages the entry reaches.',
});

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRIES = ['dist/loupe/index.js', 'dist/loupe/lite/index.js'];
const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8'));
const declared = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];
const external = declared.flatMap((d) => [d, `${d}/*`]).concat('react/jsx-runtime');

if (!values['no-build']) execFileSync('npx', ['tsup'], { cwd: pkgRoot, stdio: 'inherit' });

const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
  cwd: pkgRoot,
  encoding: 'utf8',
}).trim();
const present = ENTRIES.filter((e) => existsSync(join(pkgRoot, e)));
let i = 0;
for (const entry of present) {
  const out = await build({
    entryPoints: [join(pkgRoot, entry)],
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    metafile: true,
    outdir: 'out',
    loader: { '.css': 'empty' },
    external,
    logLevel: 'silent',
  });
  const code = out.outputFiles.find((f) => f.path.endsWith('.js')).contents;
  const reaches = new Set();
  for (const input of Object.values(out.metafile.inputs))
    for (const imp of input.imports)
      if (imp.external && imp.path.startsWith('@weasel-js/')) reaches.add(imp.path);
  const rec = {
    sha,
    entry,
    bytes: code.length,
    gzip: gzipSync(code).length,
    reaches: [...reaches].sort(),
    at: new Date().toISOString(),
  };
  appendFileSync(join(pkgRoot, 'scripts/loupe-weight.runs.jsonl'), `${JSON.stringify(rec)}\n`);
  console.log(
    `${++i}/${present.length} ${entry} ${String(rec.bytes).padStart(8)} B, ${String(rec.gzip).padStart(7)} B gz`,
  );
}
