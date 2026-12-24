/**
 * What each published package needs from its host. The README's package
 * table is drawn from this.
 *
 * React and the DOM are measured, not declared: each package's main entry is
 * typechecked with no `lib.dom`, and with no ambient types but Node's. If
 * `@types/react` or a .tsx file is in that program, the entry's imports reach
 * React; if a module the entry loads fails to typecheck, they reach the DOM. The
 * modules it loads are traced by imported name: `menu` reaches `chordKey` in
 * `gestures`, and is not marked for the pointer helpers beside it in that
 * barrel. Only the main entry counts, so a package keeping React behind
 * `./react` reads as React-optional.
 *
 * What a typecheck cannot tell apart is declared in the manifest's
 * `weasel.needs`: `webgl2` and `webaudio`. Both APIs live in `lib.dom`, and
 * only the package that draws or plays needs the device.
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import ts from 'typescript';
import { contentHashes, readCached, writeCached } from './lib/input-cache.mjs';
import { depGraph, linksTable, resolverFor } from './lib/test-deps.mjs';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEVICES = ['webgl2', 'webaudio'];

const run = promisify(execFile);
// The `typescript` the import above resolved, wherever it is installed: a worktree has no node_modules/.bin of its own.
const TSC = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const cache = join(repoRoot, 'node_modules/.cache/package-traits');

export function readManifests(root = repoRoot) {
  const dir = join(root, 'packages');
  const out = new Map();
  for (const name of readdirSync(dir).sort()) {
    const file = join(dir, name, 'package.json');
    if (!existsSync(file)) continue;
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    if (!pkg.private) out.set(name, pkg);
  }
  return out;
}

const readPaths = (file) => ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8')).config.compilerOptions?.paths;

// The config alpo writes a linked library's paths into, absolute, for the root tsconfig to extend last.
const ALPO_PATHS = createRequire(join(repoRoot, 'package.json')).resolve('@msb235/alpo/tsconfig.json');

/** The root's `paths`, with alpo's winning on a key both set, as they do in the root tsconfig. */
const rootPaths = () => ({ ...readPaths(join(repoRoot, 'tsconfig.base.json')), ...readPaths(ALPO_PATHS) });

// What a probe reads besides the repo files its program lists: the lockfile stands for node_modules.
const PROBE_INPUTS = [
  ...['tsconfig.json', 'tsconfig.base.json', 'package-lock.json', 'scripts/package-traits.mjs'].map((p) => join(repoRoot, p)),
  ALPO_PATHS,
];

/**
 * Typechecks one entry, named by its import specifier, without the DOM. The result is kept beside
 * its config and reused while every file the program read is unchanged.
 */
async function probe(spec, paths, hashOf) {
  const entry = paths[spec]?.[0];
  if (!entry) throw new Error(`no paths entry for ${spec} in tsconfig.base.json`);
  const up = (p) => (isAbsolute(p) ? p : join('../../..', p));
  const config = join(cache, `${spec.replace(/^@weasel-js\//, '').replaceAll('/', '--')}.json`);
  const stored = config.replace(/\.json$/, '.result');
  const cached = readCached(stored, hashOf);
  if (cached) return cached;
  writeFileSync(
    config,
    JSON.stringify({
      extends: up('tsconfig.json'),
      compilerOptions: {
        lib: ['ES2023'],
        types: ['node'],
        noEmit: true,
        incremental: false,
        declaration: false,
        declarationMap: false,
        noUnusedLocals: false,
        noUnusedParameters: false,
        // `react-jsx` would add a jsx-runtime import to every module, JSX or
        // not; a .tsx file in the program is what counts instead.
        jsx: 'preserve',
        // `paths` resolve against the config that sets them, which is this one.
        paths: {
          ...Object.fromEntries(Object.entries(paths).map(([k, v]) => [k, v.map(up)])),
          'opentype.js': ['./opentype-stub.d.ts'],
        },
      },
      files: [up(entry)],
      include: [],
    }),
  );
  let out;
  try {
    out = (await run(process.execPath, [TSC, '-p', config, '--listFiles'], { cwd: repoRoot, maxBuffer: 1 << 26 })).stdout;
  } catch (e) {
    // tsc exits 1 or 2 on type errors, which is the DOM answer; anything else means it never checked.
    if (typeof e.code !== 'number' || e.signal) throw new Error(`${spec}: tsc did not run (${e.signal ?? e.code}): ${e.stderr || e.message}`);
    out = e.stdout;
  }
  const lines = out.split('\n');
  // Repo-relative either way: alpo's paths are absolute, the root's start with `./`.
  const listed = relative(repoRoot, resolve(repoRoot, entry));
  if (!lines.some((l) => l.endsWith(`/${listed}`))) throw new Error(`${spec}: tsc never listed ${listed}, so it checked nothing:\n${out}`);
  if (lines.some((l) => l.endsWith('/lib.dom.d.ts'))) {
    throw new Error(`${spec}: lib.dom.d.ts was pulled in by a \`/// <reference lib="dom" />\` in some dependency's types; stub that module in package-traits.mjs`);
  }
  const result = {
    react: lines.some((l) => l.includes('/node_modules/@types/react/') || (l.endsWith('.tsx') && !l.includes('/node_modules/'))),
    // An error outside a file, or outside the repo, has no module to trace, so it counts whatever is loaded.
    domIn: [...new Set(lines.filter((l) => /error TS/.test(l)).map((l) => /^(packages\/[^(]+)\(\d+,\d+\): error/.exec(l)?.[1] ?? null))],
  };
  const read = lines.filter((l) => l.startsWith('/') && !l.includes('/node_modules/'));
  writeCached(stored, [...read, ...PROBE_INPUTS], result, hashOf);
  return result;
}

/**
 * `{ react, domIn }` for each specifier, typechecked as `probe` does. `domIn` lists the files that need the DOM anywhere
 * in the program, with a `null` for an error no file of ours holds.
 * `onProbe(done, total, spec)` reports progress.
 */
export async function probeEntries(specs, { onProbe } = {}) {
  mkdirSync(cache, { recursive: true });
  // @types/opentype.js opens with `/// <reference lib="dom" />`, which would
  // hand every program importing font the whole DOM. What opentype.js does
  // inside itself is not ours to measure, so the probe sees it untyped.
  writeFileSync(join(cache, 'opentype-stub.d.ts'), 'declare const opentype: any;\nexport = opentype;\n');
  const paths = rootPaths();
  const hashOf = contentHashes();
  const probes = new Map();
  const queue = [...specs];
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(cpus().length - 1, 6)) }, async () => {
      while (queue.length) {
        const spec = queue.shift();
        probes.set(spec, await probe(spec, paths, hashOf));
        onProbe?.(probes.size, specs.length, spec);
      }
    }),
  );
  return probes;
}

/** `(name) => every file` a published package's main entry loads, traced by imported name through the working tree. */
function loadedBy() {
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', 'packages'], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1 << 28 });
  // Nothing is cached across runs, so a path can stand for its own content.
  const files = new Map(listed.split('\0').filter((p) => p && existsSync(join(repoRoot, p))).map((p) => [p, p]));
  const graph = depGraph({
    files,
    resolve: resolverFor(repoRoot, files),
    links: linksTable(files, { read: (p) => readFileSync(join(repoRoot, p), 'utf8') }),
  });
  const paths = rootPaths();
  return (name) => graph.depsOf(relative(repoRoot, resolve(repoRoot, paths[`@weasel-js/${name}`][0])), { whole: true });
}

/**
 * Traits for every published package, by name in `traits`:
 * `{ react: 'needs'|'optional'|'none', dom, webgl2, webaudio, standalone }`.
 * `onProbe(done, total, name)` reports progress. `also` names further specifiers probed in the
 * same pool, answered in `extra`, so a caller with more to probe does not wait for one pool to drain
 * before starting the next.
 */
export async function packageTraits({ onProbe, also = [] } = {}) {
  const manifests = readManifests();
  const names = [...manifests.keys()];
  const specs = [...new Set([...names.map((n) => `@weasel-js/${n}`), ...also])];
  const probes = await probeEntries(specs, {
    onProbe: onProbe && ((done, total, spec) => onProbe(done, total, spec.replace(/^@weasel-js\//, ''))),
  });
  const out = new Map();
  const loaded = loadedBy();
  for (const name of names) {
    const pkg = manifests.get(name);
    const needs = pkg.weasel?.needs ?? [];
    for (const n of needs) if (!DEVICES.includes(n)) throw new Error(`${name}: unknown weasel.needs entry "${n}"`);
    const p = probes.get(`@weasel-js/${name}`);
    const files = loaded(name);
    out.set(name, {
      react: p.react ? 'needs' : pkg.exports?.['./react'] ? 'optional' : 'none',
      dom: p.domIn.some((f) => f === null || files.has(f)),
      webgl2: needs.includes('webgl2'),
      webaudio: needs.includes('webaudio'),
      standalone: !Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }).some((d) => d.startsWith('@weasel-js/')),
    });
  }
  return { traits: out, extra: new Map(also.map((spec) => [spec, probes.get(spec)])) };
}
