#!/usr/bin/env node
// Consumer smoke test — guards BOTH the JS bundles and the .d.ts types of the
// published @weasel-js packages, from outside the monorepo.
//
// Bare `@weasel-js/*` specifiers in core's dist are the desired outcome. The
// failures are:
//
//   1. An UNDECLARED specifier — core emitting `@weasel-js/foo` without
//      `foo` in its `dependencies` — is unresolvable for a consumer.
//   2. A repo-internal path alias (`core/ops/registry`, `domains/…`,
//      `debug/flag`) leaking into dist: a consumer has no `baseUrl`/`paths`.
//   3. An INLINED sub-package: a consumer holding both core and, say,
//      @weasel-js/geom would get two copies, each holding its own registries.
//
// Strategy: `npm pack` every published package, extract them into a
// node_modules tree in a temp dir OUTSIDE the repo, then (a) bundle a consumer
// with esbuild, (b) build an app with vite and weaselIcons (smoke-consumer-icons.mjs),
// (c) typecheck one with tsc, (d) typecheck every public declaration on NodeNext and Bundler
// resolution (smoke-consumer-types.mjs), and (e) install the small consumers under
// tests/consumers/ from the tarballs and run them (smoke-consumer-install.mjs). Outside the repo,
// neither the repo tsconfig paths nor the workspace symlinks are discoverable.
//
// The temp directory is deleted on the way out, pass or fail; `--keep` leaves it.

import { build } from 'esbuild';
import { mkdtemp, writeFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { isShipped } from './check-declared-imports.mjs';
import { SOURCE, importSpecifiers, importedNames, namedSpecifiers, packageOf } from './lib/imports.mjs';
import { smokeIcons } from './smoke-consumer-icons.mjs';
import { smokeDeclarations } from './smoke-consumer-types.mjs';
import { smokeInstalledConsumers } from './smoke-consumer-install.mjs';
import { packInto } from './lib/pack-tree.mjs';
import { exitUnlessOwnInstall } from './lib/own-install.mjs';
import { cli } from './lib/help.mjs';

const { values } = cli(import.meta.url, {
  summary:
    'Packs every published package into a temp tree outside the repo, then bundles, builds, typechecks and installs consumers against it, so a dist or .d.ts a real consumer cannot resolve fails here.',
  options: { keep: { type: 'boolean', description: 'leave the temp directory for a look instead of deleting it' } },
});

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
exitUnlessOwnInstall(repoRoot);

/**
 * Every package directory under `packages/`, read off disk rather than listed
 * here: a package missing from a hand-kept list is not packed, so an importer
 * of it fails to resolve and the audit reports a defect in the *importer*.
 */
const PACKAGES = (await readdir(join(repoRoot, 'packages'), { withFileTypes: true }))
  .filter((e) => e.isDirectory() && existsSync(join(repoRoot, 'packages', e.name, 'package.json')))
  .map((e) => e.name)
  .sort();

let workDir = null;
/** Where the installed consumers go: not under `workDir`, whose node_modules would answer for what they never declared. */
let consumersDir = null;
const keep = values.keep;
const cleanUp = () => {
  if (!workDir) return;
  const dirs = [workDir, consumersDir].filter(Boolean);
  if (keep) console.log(`[smoke] consumer trees left at ${dirs.join(' and ')}`);
  else for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
};
const fail = (msg, detail) => {
  console.error(`[smoke] ${msg}\n`);
  if (detail) console.error(detail);
  cleanUp();
  process.exit(1);
};

// ── Phase 1: static audit of core's dist ───────────────────────────────────
const corePkg = JSON.parse(
  await readFile(join(repoRoot, 'packages', 'core', 'package.json'), 'utf8'),
);
const declared = new Set(
  Object.keys({ ...corePkg.dependencies, ...corePkg.peerDependencies })
    .filter((d) => d.startsWith('@weasel-js/')),
);

const coreDist = join(repoRoot, 'packages', 'core', 'dist');
let distFiles;
try {
  // Recursive: core's JS is emitted one file per source module.
  distFiles = (await readdir(coreDist, { recursive: true })).filter(
    (f) => f.endsWith('.js') || f.endsWith('.d.ts'),
  );
} catch {
  fail(`${coreDist} not found — run \`npm run build\` before the smoke test.`);
}

const REPO_ALIASES = /^(core|domains|affordances|interactions|tools|canvas|debug)\//;

// JS and .d.ts are tracked SEPARATELY. They come from two builds with two
// external lists — vite.config.ts for the JS, tsup (deps + peerDeps) for the
// declarations — so the JS can inline a package while the .d.ts still emits
// clean external specifiers. Merging the two sets hides exactly that state.
const seenJs = new Set();
const seenDts = new Set();
const undeclared = new Set();
const aliasLeaks = new Set();
for (const file of distFiles) {
  const text = await readFile(join(coreDist, file), 'utf8');
  const dts = file.endsWith('.d.ts');
  const bucket = dts ? seenDts : seenJs;
  for (const spec of (dts ? namedSpecifiers : importSpecifiers)(text, join(coreDist, file))) {
    if (REPO_ALIASES.test(spec)) aliasLeaks.add(`${spec}  (in ${file})`);
    if (!spec.startsWith('@weasel-js/')) continue;
    bucket.add(spec);
    // A subpath is not a package: `@weasel-js/geom/booleans` is declared by
    // `@weasel-js/geom`.
    const pkgName = spec.split('/').slice(0, 2).join('/');
    if (!declared.has(pkgName)) undeclared.add(`${spec}  (in ${file})`);
  }
}
const seen = new Set([...seenJs, ...seenDts]);

if (aliasLeaks.size) {
  fail(
    'repo-internal path aliases leaked into core dist — a consumer has no baseUrl to resolve them:',
    [...aliasLeaks].join('\n'),
  );
}
if (undeclared.size) {
  fail(
    'core dist imports @weasel-js packages that are NOT in its dependencies:',
    [...undeclared].join('\n') +
      `\n\ndeclared: ${[...declared].join(', ') || '(none)'}`,
  );
}

// A dependency core imports at RUNTIME must appear as an external specifier in
// the JS bundle; if it doesn't, it was inlined and consumers get duplicate
// module instances. A type-only dependency legitimately appears in the .d.ts
// alone, so runtime-vs-type-only is read off core's source.
const coreSrc = join(repoRoot, 'packages', 'core', 'src');
const srcFiles = [];
const walk = async (dir) => {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p);
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) srcFiles.push(p);
  }
};
await walk(coreSrc);

const runtimeDeps = new Set();
for (const file of srcFiles) {
  for (const spec of importSpecifiers(await readFile(file, 'utf8'), file)) {
    if (spec.startsWith('@weasel-js/')) runtimeDeps.add(packageOf(spec));
  }
}

const inlined = [...declared].filter((d) => runtimeDeps.has(d) && !seenJs.has(d));
if (inlined.length) {
  fail(
    'core imports these @weasel-js packages at runtime, but its dist JS contains no\n' +
      'external specifier for them — they were INLINED, so a consumer holding both\n' +
      'core and the package gets two copies:',
    inlined.join('\n') +
      '\n\nCheck `external` in packages/core/vite.config.ts. Note the .d.ts can still\n' +
      'look correct in this state: tsup builds it with its own external list.',
  );
}
const missingTypes = [...declared].filter((d) => !seen.has(d));
if (missingTypes.length) {
  fail(
    'core declares these @weasel-js dependencies but never references them in dist at all:',
    missingTypes.join('\n') + '\n\nStale entry in packages/core/package.json dependencies?',
  );
}
console.log(
  `[smoke] dist audit OK — core externalizes ${seenJs.size} package(s) at runtime, ` +
    `${seenDts.size} in types; no alias leaks.`,
);

// Whether every package declares what its source imports is `npm run check:imports`.

// A @weasel-js peer is a package the consumer must resolve exactly once: it
// owns something whose identity matters — core's registries, theme's React
// context and its `wzl-themes` stylesheet handle. Bundling one into a
// dependent's dist ships a second copy, silently: core's reads an empty
// registry, and theme's reads a context the app's own `ThemeProvider` never
// wrote to. Nothing else in the gate sees either: inside the repo aliases
// resolve both copies to the same source, and the smoke tree packs every
// package whether or not it was inlined.
{
  const problems = [];
  for (const name of PACKAGES) {
    const pkgDir = join(repoRoot, 'packages', name);
    let manifest;
    try {
      manifest = JSON.parse(await readFile(join(pkgDir, 'package.json'), 'utf8'));
    } catch {
      continue;
    }
    const peers = Object.keys(manifest.peerDependencies ?? {}).filter((d) =>
      d.startsWith('@weasel-js/'),
    );
    if (peers.length === 0) continue;

    // Runtime-only: a type-only peer legitimately never reaches the JS.
    const runtime = new Set();
    const walkSrc = async (dir) => {
      let entries;
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        const child = join(dir, e.name);
        if (e.isDirectory()) await walkSrc(child);
        else if (SOURCE.test(e.name) && isShipped(relative(repoRoot, child), `packages/${name}`, manifest)) {
          for (const spec of importSpecifiers(await readFile(child, 'utf8'), child)) {
            if (spec.startsWith('@weasel-js/')) runtime.add(packageOf(spec));
          }
        }
      }
    };
    await walkSrc(join(pkgDir, 'src'));

    const externalized = new Set();
    const walkDist = async (dir) => {
      let entries;
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        const child = join(dir, e.name);
        if (e.isDirectory()) await walkDist(child);
        else if (e.name.endsWith('.js')) {
          for (const spec of importSpecifiers(await readFile(child, 'utf8'), child)) {
            if (spec.startsWith('@weasel-js/')) externalized.add(packageOf(spec));
          }
        }
      }
    };
    await walkDist(join(pkgDir, 'dist'));

    for (const peer of peers) {
      if (runtime.has(peer) && !externalized.has(peer)) {
        problems.push(`${manifest.name}: ${peer} is a peer it imports at runtime, but its dist JS inlines it`);
      }
    }
  }

  if (problems.length) {
    fail(
      'packages inline a @weasel-js peer into their own dist — a consumer holding both\n' +
        'gets two copies of a package whose identity is the whole point:',
      problems.join('\n') +
        '\n\nCheck the package\'s tsup `noExternal`, and its .d.ts pipeline beside it.',
    );
  }
  console.log('[smoke] peer-externalization audit OK — no package inlines a @weasel-js peer.');
}

// ── Phase 2: pack + extract into a node_modules tree outside the repo ──────
workDir = await mkdtemp(join(tmpdir(), 'weasel-smoke-'));
const tarballDir = join(workDir, 'tarballs');
const nodeModules = join(workDir, 'node_modules');

/**
 * Third-party runtime dependencies and peers **declared** by the packages being packed.
 *
 * These are marked external for the consumer bundle below, because this clean
 * tree has no `npm install` step. Collected from each package's own manifest
 * rather than hand-listed: a package that *imports* something it never
 * *declared* is not in this set, so esbuild fails to resolve it.
 */
const thirdPartyDeps = new Set();

const manifests = await packInto(repoRoot, PACKAGES, nodeModules, tarballDir);
for (const manifest of manifests) {
  for (const dep of Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })) {
    if (!dep.startsWith('@weasel-js/')) thirdPartyDeps.add(dep);
  }
}
console.log(`[smoke] packed + extracted ${PACKAGES.length} packages into a clean tree.`);

// ── Phase 3: consumer bundle ───────────────────────────────────────────────
// Imports across the package boundary in both directions: core (which
// imports geom/gestures/history), a leaf directly, and svg (which imports core).
const consumerEntry = join(workDir, 'consumer.mjs');
await writeFile(
  consumerEntry,
  `import * as weasel from '@weasel-js/core';\n` +
    `import * as geom from '@weasel-js/geom';\n` +
    `import * as booleans from '@weasel-js/geom/booleans';\n` +
    `import * as curves from '@weasel-js/geom/curves';\n` +
    `import * as tessellate from '@weasel-js/geom/tessellate';\n` +
    `import * as warp from '@weasel-js/geom/warp';\n` +
    `import * as warpPins from '@weasel-js/geom/warp/pins';\n` +
    `import * as history from '@weasel-js/history';\n` +
    `import * as menu from '@weasel-js/menu';\n` +
    `import * as select from '@weasel-js/select';\n` +
    `import * as svg from '@weasel-js/svg';\n` +
    // guides, built on core. Whether core still exports every name it
    // imports is Phase 4's sibling-import check.
    `import * as guides from '@weasel-js/guides';\n` +
    // rig, built on core, ships tools and its own icon table.
    `import * as rig from '@weasel-js/rig';\n` +
    `import * as editor from '@weasel-js/editor';\n` +
    `import * as theme from '@weasel-js/theme';\n` +
    // ui and hud are built with Vite library mode because they ship assets: ui
    // its bundled stylesheet and hud its data-URI font atlas.
    `import * as ui from '@weasel-js/ui';\n` +
    `import '@weasel-js/ui/style.css';\n` +
    // ui-canvas is ui's canvas-bound half, a Vite library build with its own stylesheet.
    `import * as uiCanvas from '@weasel-js/ui-canvas';\n` +
    `import '@weasel-js/ui-canvas/style.css';\n` +
    // Core's canvas size and debug HUDs are CSS modules too.
    `import '@weasel-js/core/style.css';\n` +
    // The `./components/*` wildcard subpath. check:manifests cannot cover this:
    // a wildcard describes a family of paths, not a file it can look for in the
    // tarball.
    `import * as toolPalette from '@weasel-js/ui/components/ToolPalette';\n` +
    `import * as prefs from '@weasel-js/ui/components/Prefs';\n` +
    `import * as callout from '@weasel-js/ui/components/Callout';\n` +
    `import * as selectionPanel from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';\n` +
    `import * as icon from '@weasel-js/ui/components/Icon';\n` +
    `import * as appearance from '@weasel-js/ui/appearance';\n` +
    `import * as portalHost from '@weasel-js/ui/portal-host';\n` +
    `import * as paintGradientTrack from '@weasel-js/ui/paint-gradient-track';\n` +
    `import * as kitSettings from '@weasel-js/ui/kit-settings';\n` +
    `import * as floating from '@weasel-js/ui/components/FloatingPanel';\n` +
    `import * as roving from '@weasel-js/ui/roving-tab-index';\n` +
    `import * as scrollSpy from '@weasel-js/ui/scroll-spy';\n` +
    `import * as revealInBox from '@weasel-js/ui/reveal-in-box';\n` +
    `import * as fieldLocale from '@weasel-js/ui/field-locale';\n` +
    `import * as labkit from '@weasel-js/labkit';\n` +
    `import * as labkitPrimitives from '@weasel-js/labkit/primitives';\n` +
    `import * as toastSub from '@weasel-js/ui/components/Toast';\n` +
    `import * as hud from '@weasel-js/hud';\n` +
    // devtools is a Vite library build with a stylesheet of its own, like ui.
    `import * as devtools from '@weasel-js/devtools';\n` +
    `import '@weasel-js/devtools/style.css';\n` +
    // measure is a Vite library build too: its readout ships a stylesheet.
    `import * as measure from '@weasel-js/measure';\n` +
    `import '@weasel-js/measure/style.css';\n` +
    // prefs-editor is a Vite library build with a stylesheet of its own; its model is prefs' `./edit` subpath.
    `import * as prefsEditor from '@weasel-js/prefs-editor';\n` +
    `import '@weasel-js/prefs-editor/style.css';\n` +
    `import * as prefsEdit from '@weasel-js/prefs/edit';\n` +
    `import '@weasel-js/theme/tokens.css';\n` +
    `import { registerFont as coreFont } from '@weasel-js/core/renderer';\n` +
    `import { registerFont as directFont } from '@weasel-js/font';\n` +
    `void coreFont; void directFont;\n` +
    `const mods = { weasel, geom, booleans, curves, tessellate, warp, warpPins, history, menu, select, svg, theme, ui, hud,\n` +
    `  guides, devtools, measure, prefsEditor, prefsEdit, rig, editor,\n` +
    `  toolPalette, prefs, callout, icon, appearance, portalHost, paintGradientTrack, kitSettings, floating, roving, scrollSpy, revealInBox, fieldLocale,\n` +
    `  toastSub, selectionPanel, uiCanvas };\n` +
    `for (const [n, m] of Object.entries(mods)) {\n` +
    `  if (!m || typeof m !== 'object') throw new Error('empty namespace: ' + n);\n` +
    `  if (Object.keys(m).length === 0) throw new Error('no exports: ' + n);\n` +
    `}\n`,
);

try {
  await build({
    entryPoints: [consumerEntry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    absWorkingDir: workDir,
    logLevel: 'silent',
    // Required before esbuild will accept a CSS import, even with write:false —
    // it needs somewhere the emitted stylesheet *would* go. Nothing is written.
    outdir: join(workDir, 'out'),
    // Declared third-party deps plus the peer React surface. `react/jsx-runtime`
    // is a subpath, so it needs naming even though `react` is already here.
    external: [...thirdPartyDeps, 'react', 'react-dom', 'react/jsx-runtime'],
  });
} catch (err) {
  fail(
    'consumer bundle FAILED — a published package emits unresolvable specifiers:',
    (err.message ?? String(err)) +
      '\n\nEvery cross-package import must name a real dependency with a matching\n' +
      '`exports` entry. Check the failing package\'s package.json.',
  );
}
console.log('[smoke] consumer bundle OK — all cross-package specifiers resolve.');

await smokeIcons({ repoRoot, workDir, nodeModules, external: [...thirdPartyDeps, 'react', 'react-dom', 'react/jsx-runtime'], fail });

// ── Phase 4: consumer typecheck over the built .d.ts ───────────────────────
// esbuild strips types, so it cannot see a .d.ts whose cross-package type
// imports don't resolve, nor an empty DepSchema. A real tsc pass — bundler
// resolution, no weasel tsconfig — does.
// Every name a package's built JS imports from a sibling must be a real export
// of that sibling. Phase 3 cannot say so: core's dist re-exports external
// packages with `export *`, so esbuild cannot rule a name out and bundles a
// missing one without complaint. Nor can a .d.ts import under skipLibCheck,
// which resolves a missing name to `any`. Importing each name here, in the
// consumer's own code, makes a missing one TS2305. A stylesheet or other asset has no names to check.
const siblingImports = new Map();
for (const pkg of PACKAGES) {
  const dist = join(repoRoot, 'packages', pkg, 'dist');
  if (!existsSync(dist)) continue;
  for (const f of await readdir(dist, { recursive: true })) {
    if (!f.endsWith('.js')) continue;
    for (const [spec, imported] of importedNames(await readFile(join(dist, f), 'utf8'), join(dist, f))) {
      if (!spec.startsWith('@weasel-js/') || /\.(?!m?js$)\w+$/.test(spec)) continue;
      const names = siblingImports.get(spec) ?? new Set();
      for (const name of imported) names.add(name);
      siblingImports.set(spec, names);
    }
  }
}
let siblingIndex = 0;
const siblingLines = [...siblingImports].map(([spec, names]) =>
  `import { ${[...names].map((n) => `${n} as _sib${siblingIndex++}`).join(', ')} } from '${spec}';\n`,
);
const siblingUse =
  `export const _siblings = [${Array.from({ length: siblingIndex }, (_, i) => `_sib${i}`).join(', ')}];\n`;

// A consumer's own icon(), as gen:icons writes it for a root that draws nothing.
await writeFile(
  join(workDir, 'icons.gen.ts'),
  `import { scopedIcon } from '@weasel-js/icons';\nexport const icon = scopedIcon<never>('app');\n`,
);

const typeConsumer = join(workDir, 'consumer.ts');
await writeFile(
  typeConsumer,
  // (a) DepSchema must be the populated, merged interface, not the empty base;
  // (b) types re-exported across the package boundary must resolve to their
  //     real declarations in the sibling package, not to `any`/`never`.
  `import type { Action, ActionDeps, DepName, DepSchema, History, GestureSpec, SelectionApi, Op } from '@weasel-js/core';\n` +
    `import type { Affine } from '@weasel-js/geom';\n` +
    `import type { History as HistoryDirect } from '@weasel-js/history';\n` +
    `type _Sel = DepSchema['selection'];\n` +
    `type _View = DepSchema['view'];\n` +
    `type _Scene = DepSchema['scene'];\n` +
    `type _Hist = DepSchema['history'];\n` +
    `type _Tool = DepSchema['activeTool'];\n` +
    `const _k: keyof DepSchema = 'selection';\n` +
    // The re-export and the direct import must be the SAME type. If core
    // inlined a private copy of history's declarations, these two resolve to
    // separate types and the assignment below fails.
    `declare const _viaCore: History;\n` +
    `const _viaDirect: HistoryDirect = _viaCore;\n` +
    `type _M = Affine;\n` +
    `type _G = GestureSpec;\n` +
    `type _S = SelectionApi;\n` +
    `type _O = Op;\n` +
    // ui and hud get their .d.ts from a standalone `tsc --emitDeclarationOnly`
    // pass, which can fail on its own, and Phase 3 cannot see it. These name no
    // export on purpose, so they cannot rot as the API changes: under `strict`,
    // a module with no declarations is TS7016 right here.
    `type _Ui = typeof import('@weasel-js/ui');\n` +
    `type _Hud = typeof import('@weasel-js/hud');\n` +
    `type _Devtools = typeof import('@weasel-js/devtools');\n` +
    `type _Measure = typeof import('@weasel-js/measure');\n` +
    `type _PrefsEditor = typeof import('@weasel-js/prefs-editor');\n` +
    `type _PrefsEdit = typeof import('@weasel-js/prefs/edit');\n` +
    // The subpath must carry types too, not just resolve as JS. The wildcard's
    // `types` condition points into the tsc-emitted tree, which is laid out to
    // mirror the Vite entry keys; if those two ever drift, this is TS7016.
    `type _UiSubpath = typeof import('@weasel-js/ui/components/Toast');\n` +
    // A consumer's own dep must merge into DepSchema. A consumer augments
    // `@weasel-js/routing`, which declares it, and reads it through core's
    // re-export, so this says the merge still reaches through that hop in
    // the PUBLISHED .d.ts, where rollup-plugin-dts has flattened the chunks.
    // In-repo typechecks resolve to SOURCE and cannot catch it.
    //
    // The declaration has to sit in routing's own barrel, and not in a module
    // that barrel re-exports. One hop further and TS declares a fresh
    // interface instead of merging, which surfaces as TS2536 on every
    // `DepSchema[K]` back inside routing.
    `declare module '@weasel-js/routing' {\n` +
    `  interface DepSchema { smokeDep?: { ping(): number } }\n` +
    `}\n` +
    `type _Augmented = DepSchema['smokeDep'];\n` +
    `const _augKey: keyof DepSchema = 'smokeDep';\n` +
    `declare const _augAction: Action;\n` +
    `const _augRequires: readonly DepName[] = ['smokeDep', ..._augAction.requires ?? []];\n` +
    // An action's deps resolve each name through that same merged schema, the
    // kit's entries and the consumer's alike. Lose the merge and both read as
    // `unknown`, and these fail TS2322 / TS2339.
    `declare const _augDeps: ActionDeps;\n` +
    `const _depScene: DepSchema['scene'] | undefined = _augDeps.scene;\n` +
    `const _depPing: number | undefined = _augDeps.smokeDep?.ping();\n` +
    // Core merges `RenderLayer` into routing's `OverlaySchema` the same way,
    // and routing's `defineTool` and `Tool` default their overlay to it — so a
    // tool routing builds must fit core's `tools` prop. If that merge is lost
    // in the published .d.ts, the overlay falls back to `unknown` and these
    // fail TS2322. The @ts-expect-error line keeps the prop from passing as `any`.
    `import { defineTool as routingDefineTool, type Tool as RoutingTool } from '@weasel-js/routing';\n` +
    `import type { RenderLayer, SceneCanvasProps } from '@weasel-js/core';\n` +
    `declare const _layer: RenderLayer<unknown>;\n` +
    `declare const _routingTool: RoutingTool;\n` +
    `const _tools: NonNullable<SceneCanvasProps<unknown, string, unknown>['tools']> = {\n` +
    `  bare: routingDefineTool({ id: 'smoke-bare' }),\n` +
    `  drawn: routingDefineTool({ id: 'smoke-drawn', overlay: _layer }),\n` +
    `  typed: _routingTool,\n` +
    `  // @ts-expect-error an overlay that is not the kernel's must not fit\n` +
    `  foreign: routingDefineTool<number>({ id: 'smoke-foreign', overlay: 1 }),\n` +
    `};\n` +
    // Routing, core and ui each augment `@weasel-js/react`'s `KitSettings`, and
    // ui, core and rig all add to `KitTargetSettings`. If a merge is lost in the
    // published .d.ts the path types read `never`, and these fail TS2322.
    `import type { KitSettingAt, KitSettingPath } from '@weasel-js/react';\n` +
    `import type {} from '@weasel-js/rig';\n` +
    `const _kitTree: KitSettingAt<'tree.typeaheadMs'> = 500;\n` +
    `const _kitGesture: KitSettingAt<'gestures.doubleClickMs'> = 600;\n` +
    `const _kitTargets: KitSettingPath[] = ['targets.handlePx', 'targets.curveKeyHitPx', 'targets.boneJointRadiusPx'];\n` +
    `// @ts-expect-error no such kit setting\n` +
    `const _kitWrong: KitSettingPath = 'tree.nope';\n` +
    `export const _kit = [_kitTree, _kitGesture, _kitTargets, _kitWrong];\n` +
    // Core and ui each add their names to `@weasel-js/icons`' IconName from their
    // published .d.ts. Lose either augmentation and a name it owns is TS2345 here.
    `import { icon } from './icons.gen';\n` +
    `export const _icons = [icon('core:undo'), icon('ui:close')];\n` +
    `// @ts-expect-error no package draws core:nope\n` +
    `export const _iconWrong = icon('core:nope');\n` +
    `export const _t = _tools;\n` +
    `export type { _Sel, _View, _Scene, _Hist, _Tool, _M, _G, _S, _O, _Ui, _Hud, _UiSubpath, _Augmented };\n` +
    `export const _key = _k;\n` +
    `export const _augK = _augKey;\n` +
    `export const _augR = _augRequires;\n` +
    `export const _augD = [_depScene, _depPing];\n` +
    `export const _h = _viaDirect;\n` +
    siblingLines.join('') +
    siblingUse,
);
await writeFile(
  join(workDir, 'tsconfig.json'),
  JSON.stringify(
    {
      compilerOptions: {
        strict: true,
        noEmit: true,
        // Mirrors a typical consumer: suppresses errors WITHIN dependency
        // .d.ts files, but NOT in the consumer's own code (the DepSchema field
        // accesses and the cross-package identity assignment above).
        skipLibCheck: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        target: 'es2022',
        jsx: 'react-jsx',
        types: [],
      },
      files: ['consumer.ts'],
    },
    null,
    2,
  ),
);

const tscBin = join(repoRoot, 'node_modules', '.bin', 'tsc');
try {
  execFileSync(tscBin, ['-p', 'tsconfig.json'], { cwd: workDir, stdio: 'pipe' });
} catch (err) {
  fail(
    'consumer TYPECHECK FAILED — published .d.ts files do not resolve against each other:',
    String(err.stdout ?? '') +
      String(err.stderr ?? '') +
      '\n[smoke] Likely causes:\n' +
      '  • a package emits a type import for something missing from its dependencies\n' +
      '  • a subpath `exports` entry has no matching `types` field\n' +
      '  • a package shipped NO .d.ts at all (TS7016 on its import above) — its\n' +
      '    declaration build step silently emitted nothing; see npm run check:manifests\n' +
      '  • DepSchema came back empty (its fields must be a plain `export interface`\n' +
      "    in routing's barrel, not a `declare module './…'` augmentation)\n" +
      "  • a consumer's `declare module '@weasel-js/routing'` no longer merges into\n" +
      "    core's DepSchema — the interface must be DECLARED in routing's barrel,\n" +
      '    not in a module that barrel re-exports\n' +
      "  • core's or ui's `declare module '@weasel-js/icons'` IconName augmentation\n" +
      '    is missing from its published .d.ts, so its icon names do not typecheck\n' +
      "  • routing's defineTool/Tool no longer default to core's overlay type —\n" +
      "    core's OverlaySchema merge is missing from the published .d.ts\n" +
      '  • core inlined a sibling\'s declarations instead of importing them, so the\n' +
      '    re-exported type is no longer identical to the sibling\'s own.',
  );
}
console.log('[smoke] consumer typecheck OK — .d.ts cross-package types resolve and are identical.');

// ── Phase 5: every public declaration on NodeNext and Bundler, library checking on ──
await smokeDeclarations({ repoRoot, workDir, nodeModules, manifests, fail });

// ── Phase 6: small consumers installed from the tarballs, typechecked, and run ──
consumersDir = await mkdtemp(join(tmpdir(), 'weasel-smoke-consumers-'));
await smokeInstalledConsumers({ repoRoot, workDir: consumersDir, tarballDir, fail });
cleanUp();
