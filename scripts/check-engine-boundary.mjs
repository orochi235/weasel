/**
 * `@weasel-js/core/engine` is the half of core a host of any dimension uses,
 * and must not reach the 2D stack. Two walks of core's source imports enforce
 * it, and either failing on a 2D package fails the check:
 *
 * - the engine files — the scene, selection, snapping, aim and the dep
 *   contract, everything `SEEDS` reaches — with type imports included, since
 *   their declarations are the entry's;
 * - the entry (`import-shims/engine.ts`), value imports only: the actions and
 *   tools it adds may name a 2D type, but must not load 2D code. `import-shims/ops.ts`
 *   is walked the same way, since an engine host builds its ops from it.
 *
 * Both walks follow a `@weasel-js/*` import into that sibling's source, for the
 * exact subpath imported, so a banned package reached through a sibling is
 * reported with its chain rather than hidden behind the package boundary.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cli } from './lib/help.mjs';
import { workspaceEntries } from './lib/packageEntries.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SRC = join(ROOT, 'packages/core/src');
export const ENTRY = 'import-shims/engine.ts';
/** `@weasel-js/core/ops`, which a host on the engine entry builds its ops from. */
const OPS_ENTRY = 'import-shims/ops.ts';

export const SEEDS = [
  'core/scene/scene.ts',
  'core/geometry/copyBounds.ts',
  'core/scene/posing/composeFrame.ts',
  'core/selection/selectionContract.ts',
  'core/selection/useSeedSelection.ts',
  'core/selection/viewerSelection.ts',
  'domains/snap/types.ts',
  'domains/snap/roles.ts',
  'domains/snap/session2d.ts',
  'domains/snap/outcomeStore.ts',
  'domains/snap/gather.ts',
  'domains/viewports/aim.ts',
  'interactions/actions/depTypes/snapDep.ts',
  'interactions/actions/previews/resolveOverlays.ts',
  'interactions/actions/depTypes/engineDeps.ts',
  'interactions/actions/depTypes/insertDeps.ts',
  'canvas/deps/enteredGroup.ts',
  // What an insert tool names its shapes by, which a tool in editing reads through the engine entry.
  'core/shapeKinds.ts',
];
// Not 'polygon-clipping': a scene evaluates its boolean groups itself (`kit:booleanOfChildren` is in every
// registry, and `pathFromParts` unions parts), so the polygon booleans are engine code by the correctness rule.
export const TWO_D = ['@weasel-js/renderer', '@weasel-js/text', '@weasel-js/font', '@weasel-js/stroke',
  '@weasel-js/text-dom', '@weasel-js/svg', 'earcut'];

// `type` captured, so a value walk can skip type-only imports. An inline `import('x')` is a type position.
const IMPORT = /(?:import|export)\s+(type\s+)?(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
const isFile = (p) => existsSync(p) && statSync(p).isFile();
/** `source` with its comments blanked, so an import a sibling's doc comment shows is not followed. A `//` after a
 *  quote or a colon (a URL in a string) is left alone. */
const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const TOP_DIRS = new Set(readdirSync(SRC).filter((d) => statSync(join(SRC, d)).isDirectory()));

/** Each workspace entry's specifier, `@weasel-js/geom/booleans`, to the source file it is built from. */
let siblingSources;
function siblingSource(spec) {
  siblingSources ??= new Map(workspaceEntries(ROOT).flatMap(({ dir, entries }) =>
    entries.filter((e) => e.source).map((e) => [e.specifier, join(dir, e.source)])));
  return siblingSources.get(spec) ?? null;
}

function resolveLocal(from, spec) {
  let base;
  if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else if (from.startsWith(SRC) && TOP_DIRS.has(spec.split('/')[0])) base = join(SRC, spec);
  else if (spec.startsWith('@weasel-js/')) return siblingSource(spec);
  else return null;
  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) if (isFile(base + ext)) return base + ext;
  return null;
}

const packageName = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2) : spec.split('/').slice(0, 1)).join('/');

/** A file as a chain names it: under core's source, the repository, or absolute outside both. */
const shown = (file) => (file.startsWith(SRC) ? relative(SRC, file) : file.startsWith(ROOT) ? relative(ROOT, file) : file);

/**
 * Walk from `starts` (paths under core's source, or absolute): the files reached, and each package of `banned`
 * reached with the chain that reaches it first.
 */
export function walk(starts, { values, banned = TWO_D }) {
  const prev = new Map(starts.map((s) => [resolve(SRC, s), null]));
  const queue = [...prev.keys()];
  const found = new Map();
  const unresolved = [];
  while (queue.length) {
    const file = queue.shift();
    const sibling = !file.startsWith(SRC);
    const text = readFileSync(file, 'utf8');
    for (const m of (sibling ? withoutComments(text) : text).matchAll(IMPORT)) {
      if (values && (m[1] || m[3])) continue;
      const spec = m[2] ?? m[3];
      // A sibling's own import of core is core's whole graph, which this check holds by its own walks.
      if (sibling && packageName(spec) === '@weasel-js/core') continue;
      const local = banned.includes(packageName(spec)) ? null : resolveLocal(file, spec);
      if (local) {
        if (!prev.has(local)) { prev.set(local, file); queue.push(local); }
        continue;
      }
      // An import the walk cannot follow would end it there, and hide whatever lies past it.
      const pkg = packageName(spec);
      if (spec.startsWith('.') || (spec.startsWith('@weasel-js/') && !banned.includes(pkg))) {
        unresolved.push(`${shown(file)} imports ${spec}`);
        continue;
      }
      if (!banned.includes(pkg) || found.has(pkg)) continue;
      const chain = [];
      for (let f = file; f; f = prev.get(f)) chain.unshift(shown(f));
      found.set(pkg, chain);
    }
  }
  return { files: new Set(prev.keys()), found, unresolved };
}

/** The engine files: everything in core the seeds reach, type imports included. */
export const engineFiles = () => new Set([...walk(SEEDS, { values: false }).files].filter((f) => f.startsWith(SRC)));

function main() {
  cli(import.meta.url, {
    summary: "Fails when core's engine files, or the `@weasel-js/core/engine` and `/ops` entries' value imports, reach a 2D package.",
  });
  const walks = [
    ['the engine files', walk(SEEDS, { values: false })],
    [ENTRY, walk([ENTRY], { values: true })],
    [OPS_ENTRY, walk([OPS_ENTRY], { values: true })],
  ];
  const failures = walks.flatMap(([from, { found }]) => [...found].map(([pkg, chain]) => ({ from, pkg, chain })));
  for (const { from, pkg, chain } of failures) {
    console.error(`[engine-boundary] ${pkg} is reachable from ${from}:\n  ${chain.join('\n  -> ')}`);
  }
  const unresolved = [...new Set(walks.flatMap(([, walked]) => walked.unresolved))];
  for (const line of unresolved) console.error(`[engine-boundary] cannot follow an import, so the walk stops there: ${line}`);
  if (failures.length || unresolved.length) process.exit(1);
  console.log('[engine-boundary] OK — neither the engine files nor the engine entry reach a 2D package.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
