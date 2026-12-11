/**
 * Every module a published package imports must be one its manifest declares, type-only imports
 * included, since those land in its .d.ts. The reverse, a declared sibling nothing ships, is
 * check:idle-deps, which reads the build.
 *
 * An undeclared import passes everything inside the monorepo, where hoisting
 * resolves it. Published, a bundling build inlines the module and a per-module
 * build leaves a specifier a clean install cannot resolve. The consumer smoke
 * test cannot see either: it packs every sibling into one tree.
 *
 * A relative import must also stay inside its own package, so it cannot reach a sibling's source.
 * A bare import of a sibling must name a subpath its `exports` lists, and shipped code must not
 * import a sibling's test surface (`./test-seams`, `./testing/*`): that puts test seams in every
 * consumer's module graph.
 *
 * A sibling's optional peer (geom's `earcut`) is the importer's to declare when the entry it imports
 * loads that peer: an install that nests the sibling under another package leaves the peer out.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cli } from './lib/help.mjs';
import { SOURCE, importSpecifiers, isBare, namedSpecifiers, packageOf } from './lib/imports.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGES = join(ROOT, 'packages');

const NOT_SHIPPED = /(\.(test|stories|story|fixtures?|bench)\.|\.d\.ts$|\/__tests__\/|\/testing\/|\/test\/|\/test-utils\/|\/fixtures\/|test-setup\.|\/components\/[^/]+\/lab\/)/;
// Helpers only test files import, whose names do not say so. Each must exist.
const TEST_HELPERS = [
  'packages/editing/src/actions/edit/paintActionTestUtils.ts',
  'packages/forge/src/shell/labHarness.ts',
  'packages/forge/src/timeline/workshopHarness.tsx',
  'packages/storage/src/adapterContract.ts',
];
const BUILTINS = new Set(builtinModules);

/**
 * Whether `rel`, a path under package directory `own`, ships in the package's tarball. A path the
 * name says is test-only still ships when `exports` names it, as renderer's `./testing/glRecorder` does.
 */
export function isShipped(rel, own, manifest) {
  if (TEST_HELPERS.includes(rel)) return false;
  if (!NOT_SHIPPED.test(rel)) return true;
  const subpath = rel.slice(own.length + 1).replace(/^src\//, './').replace(/\.[cm]?[jt]sx?$/, '');
  return Object.hasOwn(manifest.exports ?? {}, subpath);
}

// Relative imports that leave their package on purpose, as package directory → target without its
// extension. The icons plugin loads from source during @weasel-js/icons' own build, before its dist exists.
const CROSS_PACKAGE = [{ from: 'packages/icons-plugin', to: 'packages/icons/src/names' }];

const TEST_SURFACE = /^\.\/(test-seams$|testing\/)/;

/** Whether `subpath` (`./x`) is one `exports` lists, a `*` pattern included. */
export function exportsSubpath(exports, subpath) {
  if (!exports || typeof exports !== 'object') return subpath === '.';
  return Object.keys(exports).some((key) => {
    if (key === subpath) return true;
    const star = key.indexOf('*');
    return star >= 0 && subpath.length >= key.length
      && subpath.startsWith(key.slice(0, star)) && subpath.endsWith(key.slice(star + 1));
  });
}

const MODULE_FILES = ['', '.ts', '.tsx', '.mts', '.js', '.mjs', '/index.ts', '/index.tsx', '/index.js'];

/** The source file a relative `specifier` in `from` names, or null. */
function resolveSource(from, specifier) {
  const base = resolve(dirname(from), specifier).replace(/\.[cm]?js$/, '');
  for (const ext of MODULE_FILES) {
    const path = base + ext;
    if (SOURCE.test(path) && existsSync(path) && statSync(path).isFile()) return path;
  }
  return null;
}

/** The path an `exports` target loads under `import` (or `default`), through nested conditions. */
function importPath(target) {
  if (typeof target === 'string') return target;
  if (!target || typeof target !== 'object' || Array.isArray(target)) return null;
  return importPath(target.import ?? target.default ?? null);
}

/** Every optional peer of the package that `entry` loads at run time, through its relative imports. */
function peersLoadedBy(entry, peers) {
  const found = new Set();
  const seen = new Set([entry]);
  const queue = [entry];
  while (queue.length > 0) {
    const at = queue.pop();
    for (const written of importSpecifiers(readFileSync(at, 'utf8'), at)) {
      const specifier = written.replace(/\?.*$/, '');
      if (specifier.startsWith('.')) {
        const next = resolveSource(at, specifier);
        if (next && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      } else if (isBare(specifier) && peers.has(packageOf(specifier))) {
        found.add(packageOf(specifier));
      }
    }
  }
  return found;
}

/**
 * Each `exports` subpath of the package in `dir` mapped to the optional peers its entry loads at run
 * time, read from the package's source: `./dist/x/index.js` is `src/x/index.ts`. A subpath loading
 * none is left out.
 */
export function optionalPeersBySubpath(dir, manifest) {
  const peers = new Set(
    Object.entries(manifest.peerDependenciesMeta ?? {}).filter(([, meta]) => meta?.optional).map(([peer]) => peer),
  );
  const out = new Map();
  if (peers.size === 0) return out;
  for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
    const path = importPath(target);
    if (subpath.includes('*') || !path?.startsWith('./dist/')) continue;
    const entry = resolveSource(join(dir, 'package.json'), `./src/${path.slice('./dist/'.length)}`);
    if (!entry) continue;
    const found = peersLoadedBy(entry, peers);
    if (found.size > 0) out.set(subpath, [...found].sort());
  }
  return out;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== 'node_modules' && name !== 'dist') walk(path, out);
    } else if (SOURCE.test(name)) {
      out.push(path);
    }
  }
  return out;
}

/** Specifiers that resolve into the package's own source: its tsconfig `paths`
 *  keys, and with a `baseUrl`, each directory under it. */
function ownAliases(dir) {
  // Core keeps its `paths` in a file of their own that its tsconfig extends.
  const files = ['tsconfig.json', 'tsconfig.paths.json'].map((name) => join(dir, name)).filter((f) => existsSync(f));
  if (!files.length) return [];
  // Line comments only: a `paths` key such as `core/*` opens a block comment.
  const config = files.map((f) => readFileSync(f, 'utf8')).join('\n').replace(/^\s*\/\/.*$/gm, '');
  const aliases = [];
  const paths = /"paths"\s*:\s*\{([\s\S]*?)\}/.exec(config);
  if (paths) {
    for (const m of paths[1].matchAll(/"([^"]+)"\s*:/g)) aliases.push(m[1].replace(/\/?\*$/, ''));
  }
  const baseUrl = /"baseUrl"\s*:\s*"([^"]+)"/.exec(config);
  if (baseUrl) {
    const base = join(dir, baseUrl[1]);
    if (existsSync(base)) {
      for (const name of readdirSync(base)) {
        if (statSync(join(base, name)).isDirectory()) aliases.push(name);
      }
    }
  }
  return aliases;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  cli(import.meta.url, {
    summary: "Fails when a published package imports a module its manifest does not declare, a relative import leaves its package, or an import reaches past a sibling's public, non-test entries.",
  });

  for (const { to } of CROSS_PACKAGE) {
    if (!['.ts', '.tsx', '.js'].some((ext) => existsSync(join(ROOT, to + ext)))) {
      console.error(`[declared-imports] ${to} is allowlisted as a cross-package import and does not exist. Update or remove its CROSS_PACKAGE entry in scripts/check-declared-imports.mjs.`);
      process.exit(1);
    }
  }

  for (const helper of TEST_HELPERS) {
    if (!existsSync(join(ROOT, helper))) {
      console.error(`[declared-imports] ${helper} is listed as a test helper and does not exist. Update or remove it in TEST_HELPERS in scripts/check-declared-imports.mjs.`);
      process.exit(1);
    }
  }

  const siblings = new Map();
  const siblingPeers = new Map();
  for (const name of readdirSync(PACKAGES)) {
    const path = join(PACKAGES, name, 'package.json');
    if (existsSync(path)) {
      const manifest = JSON.parse(readFileSync(path, 'utf8'));
      siblings.set(manifest.name, manifest);
      siblingPeers.set(manifest.name, optionalPeersBySubpath(join(PACKAGES, name), manifest));
    }
  }

  const offenders = [];
  const escapes = [];
  const reaches = [];
  let checked = 0;

  for (const name of readdirSync(PACKAGES).sort()) {
    const dir = join(PACKAGES, name);
    const manifestPath = join(dir, 'package.json');
    if (!existsSync(manifestPath) || !existsSync(join(dir, 'src'))) continue;
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    if (manifest.private) continue;
    checked += 1;

    const declared = new Set([
      manifest.name,
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.peerDependencies ?? {}),
      ...Object.keys(manifest.optionalDependencies ?? {}),
    ]);
    const devDeclared = new Set(Object.keys(manifest.devDependencies ?? {}));
    // A build that inlines registry ships it, so the devDependency is enough ("Bundling registry", docs/conventions.md).
    const tsup = join(dir, 'tsup.config.ts');
    if (manifest.devDependencies?.['@weasel-js/registry'] && existsSync(tsup) && /inlineRegistry:\s*true/.test(readFileSync(tsup, 'utf8'))) {
      declared.add('@weasel-js/registry');
    }
    const aliases = ownAliases(dir).filter((alias) => !alias.startsWith('@weasel-js/'));
    const missing = new Map();

    for (const file of walk(join(dir, 'src'))) {
      const rel = relative(ROOT, file);
      if (!isShipped(rel, relative(ROOT, dir), manifest)) continue;
      const testSurface = NOT_SHIPPED.test(rel) || /\/test-seams\.tsx?$/.test(rel);
      const source = readFileSync(file, 'utf8');
      const runtime = new Set(importSpecifiers(source, file));
      for (const written of namedSpecifiers(source, file)) {
        const specifier = written.replace(/\?.*$/, '');
        if (specifier.startsWith('.')) {
          const target = relative(ROOT, resolve(dirname(file), specifier)).replace(/\.[cm]?[jt]sx?$/, '');
          const own = relative(ROOT, dir);
          if (target.startsWith(`${own}/`)) continue;
          if (!CROSS_PACKAGE.some((a) => a.from === own && a.to === target)) escapes.push({ file: rel, specifier });
          continue;
        }
        if (!isBare(specifier)) continue;
        const pkg = packageOf(specifier);
        const sibling = siblings.get(pkg);
        if (sibling && pkg !== manifest.name) {
          const subpath = `.${specifier.slice(pkg.length)}`;
          if (!exportsSubpath(sibling.exports, subpath)) reaches.push({ file: rel, specifier, why: 'is not in its exports' });
          else if (!testSurface && TEST_SURFACE.test(subpath)) reaches.push({ file: rel, specifier, why: 'is a test surface' });
          if (runtime.has(written)) {
            for (const peer of siblingPeers.get(pkg).get(subpath) ?? []) {
              if (!declared.has(peer) && !missing.has(peer)) missing.set(peer, `${rel}, through ${specifier}`);
            }
          }
        }
        if (declared.has(pkg) || BUILTINS.has(pkg)) continue;
        // A type-only import leaves no specifier in the JavaScript, so a devDependency can meet it
        // unless the type reaches the package's .d.ts, which check:idle-deps reads the build to catch.
        if (!runtime.has(written) && devDeclared.has(pkg)) continue;
        // The icons plugin replaces every icon() call in a library build, so icons.gen's scopedIcon never ships.
        if (pkg === '@weasel-js/icons' && rel.endsWith('/icons.gen.ts') && devDeclared.has(pkg)) continue;
        if (aliases.some((alias) => specifier === alias || specifier.startsWith(`${alias}/`))) continue;
        if (!missing.has(pkg)) missing.set(pkg, rel);
      }
    }
    if (missing.size > 0) offenders.push({ name: manifest.name, missing });
  }

  // An app is not published, but its source is what a demo teaches: it reaches a package the way a
  // consumer would. Its build configs load plugins from source before any dist exists, so they may not,
  // nor may a test helper named `test…`.
  const APPS = join(ROOT, 'apps');
  for (const name of readdirSync(APPS).sort()) {
    const dir = join(APPS, name);
    if (!statSync(dir).isDirectory()) continue;
    for (const file of walk(dir)) {
      const rel = relative(ROOT, file);
      if (!/\.tsx?$/.test(rel) || NOT_SHIPPED.test(rel)) continue;
      if (/\.config\.[cm]?ts$/.test(rel) || /(^|\/)test[A-Z][^/]*$/.test(rel)) continue;
      for (const written of importSpecifiers(readFileSync(file, 'utf8'), file)) {
        const specifier = written.replace(/\?.*$/, '');
        if (specifier.startsWith('.')) {
          const target = relative(ROOT, resolve(dirname(file), specifier));
          if (target.startsWith('packages/')) escapes.push({ file: rel, specifier });
        } else if (siblings.has(packageOf(specifier)) && TEST_SURFACE.test(`.${specifier.slice(packageOf(specifier).length)}`)) {
          reaches.push({ file: rel, specifier, why: 'is a test surface' });
        }
      }
    }
  }

  if (checked === 0) {
    console.error('[declared-imports] found no published package to check.');
    process.exit(1);
  }

  if (escapes.length > 0) {
    console.error(`\n[declared-imports] BLOCKED: ${escapes.length} relative import(s) leave their package.\n`);
    for (const { file, specifier } of escapes) console.error(`  ${file}   imports ${specifier}`);
    console.error("\n  Import the other package by name, and declare it. A published package cannot reach a sibling's source.\n");
  }

  if (reaches.length > 0) {
    console.error(`\n[declared-imports] BLOCKED: ${reaches.length} import(s) reach past a sibling's public entries.\n`);
    for (const { file, specifier, why } of reaches) console.error(`  ${file}   imports ${specifier}, which ${why}`);
    console.error('\n  Shipped code imports what a consumer could: an entry the sibling exports, and never its test seams.\n');
  }

  if (offenders.length > 0) {
    console.error(`\n[declared-imports] BLOCKED: ${offenders.length} package(s) import a module they do not declare.\n`);
    for (const { name, missing } of offenders) {
      console.error(`  ${name}`);
      for (const [pkg, file] of missing) console.error(`      ${pkg}   (first seen in ${file})`);
    }
    console.error('\n  Add each to the package\'s dependencies or peerDependencies.\n');
  }

  if (escapes.length > 0 || reaches.length > 0 || offenders.length > 0) process.exit(1);

  console.log(`[declared-imports] OK — ${checked} published package(s) and the apps, every import declared and public.`);
}
