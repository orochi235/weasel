#!/usr/bin/env node
// Fail when importing one small symbol from the built @weasel-js/core ships
// more than a small budget — i.e. when a consumer's bundler can no longer
// tree-shake core's dist. Run after `npm run build`: it reads the dist every
// workspace package resolves to, exactly as a consumer's bundler would.
//
// Core's source tree-shakes cleanly; what breaks is the packaging. A chunked
// build puts every module in one file, where a single top-level registration
// call keeps all of it alive, while every in-repo test (which resolves source)
// stays green.
//
// Bundled twice: with rolldown, which is what vite ships a consumer's
// production build with, and with esbuild with code splitting on. esbuild makes
// an entry import every module a dynamic import's chunk shares with the
// barrel's graph, used or not, so a lazily loaded paint kind that imports any
// of core's own modules loads with every import of core.
import { rolldown } from 'rolldown';
import { build as esbuild } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cli } from './lib/help.mjs';

cli(import.meta.url, {
  summary:
    "Fails when importing one small symbol from the built @weasel-js/core ships more than a small budget, bundled with rolldown and with esbuild, or when a canvas pulls in a preset it wasn't given. Run after `npm run build`.",
});

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

// Leaf symbols from unrelated corners of the kit, each a few hundred bytes at
// most. A regression to one chunk costs hundreds of kB, and one self-registering
// module kept alive costs kilobytes, so the budget sits just above them.
const BUDGET = 512;
const PROBES = ['asNodeId', 'unionBounds', 'screenToWorld', 'VERSION'];

// The mesh paint kind loads on demand: reaching the paint-kind registry must
// leave it in a dynamic chunk, while importing `@weasel-js/paint-kinds/mesh` must
// carry its registration, so an app using mesh code never draws a blank first
// frame.
const MESH_MODULE = /renderer\/(dist\/mesh\.|src\/meshPaint\/)|paint-kinds\/(src|dist)\/meshKind/;
const MESH_REGISTRATION = /label:\s*(`Mesh`|"Mesh")/;
// The kit's built-in node painters, by id: a reader of `defaultNodeShapes` alone must still list them.
const BUILT_IN_PAINTERS = ['kit:derived', 'kit:path', 'kit:shape', 'kit:image', 'kit:path-pose', 'kit:rect-fallback'];

// A canvas handed one preset object carries that preset's actions, the undo and redo every canvas has, and the
// actions the built-in tools bind; no other preset's: not the named presets, and none of the heavy action families.
const CANVAS_PROBE = 'SceneCanvas, select';
const CANVAS_FROM = { SceneCanvas: '@weasel-js/core', select: '@weasel-js/editing/presets' };
const UNASKED_PRESET = new RegExp([
  /core\/dist\/(canvas\/SceneCanvas\/presets\/(?!view|chrome|toolDriven|baseline|index)|interactions\/actions\/(booleans|outlines|pathCommands|pathEffects)\/)/.source,
  // the select preset's own: the area and lasso selects, clearing, and entering a group and reading its box.
  /editing\/dist\/(namedPresets|presets\/(?!select|tools|index|groupBox)|actions\/(?!select\/|lassoSelect\/|group\/enterGroup))/.source,
].join('|'));

/** A one-line consumer entry: `symbol` from `from`, or each name from the spec `from` maps it to. */
const entryCode = (symbol, from) => {
  const specs = typeof from === 'string' ? { [symbol]: from } : from;
  return `${Object.entries(specs).map(([name, spec]) => `import { ${name} } from '${spec}';`).join('\n')}\nconsole.log(${symbol});\n`;
};
const EXTERNAL = [/^react($|\/)/, /^react-dom($|\/)/];

/** A one-line consumer entry plus every chunk it imports statically, as
 *  `{ bytes, modules, code }` over minified output. */
async function withRolldown(symbol, from) {
  const bundle = await rolldown({
    input: 'entry',
    cwd: repoRoot,
    external: EXTERNAL,
    plugins: [{
      name: 'probe-entry',
      resolveId: (id) => (id === 'entry' ? '\0entry' : null),
      load: (id) => (id === '\0entry' ? entryCode(symbol, from) : null),
    }],
    // Core's dist ships an index.css no JS imports; nothing here should load CSS.
    moduleTypes: { '.css': 'empty' },
    logLevel: 'silent',
  });
  const { output } = await bundle.generate({ format: 'es', minify: true });
  await bundle.close();
  const chunks = new Map(output.filter((o) => o.type === 'chunk').map((o) => [o.fileName, o]));
  return collect(
    [...chunks.values()].find((c) => c.isEntry).fileName,
    (name) => (chunks.get(name)?.imports ?? []).filter((i) => chunks.has(i)),
    (name) => ({ code: chunks.get(name).code, modules: chunks.get(name).moduleIds }),
  );
}

async function withEsbuild(symbol, from) {
  const outdir = join(repoRoot, 'treeshake-probe');
  const result = await esbuild({
    stdin: { contents: entryCode(symbol, from), resolveDir: repoRoot, loader: 'js' },
    absWorkingDir: repoRoot,
    bundle: true,
    splitting: true,
    format: 'esm',
    minify: true,
    write: false,
    metafile: true,
    outdir,
    external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
    loader: { '.css': 'empty' },
    // The repo's tsconfig maps @weasel-js/* to source; a consumer resolves dist.
    tsconfigRaw: '{}',
    logLevel: 'silent',
  });
  const outputs = result.metafile.outputs;
  const files = new Map(result.outputFiles.map((f) => [f.path, f.text]));
  return collect(
    Object.keys(outputs).find((k) => outputs[k].entryPoint),
    (name) => outputs[name].imports.filter((i) => i.kind === 'import-statement' && !i.external).map((i) => i.path),
    (name) => ({ code: files.get(join(repoRoot, name)), modules: Object.keys(outputs[name].inputs) }),
  );
}

function collect(entry, importsOf, contentOf) {
  const reached = new Set();
  const walk = (name) => {
    if (reached.has(name)) return;
    reached.add(name);
    for (const imp of importsOf(name)) walk(imp);
  };
  walk(entry);
  let bytes = 0;
  const modules = [];
  let code = '';
  for (const name of reached) {
    const c = contentOf(name);
    bytes += Buffer.byteLength(c.code);
    modules.push(...c.modules);
    code += c.code;
  }
  if (modules.some((m) => m.includes('packages/core/src/'))) {
    throw new Error('the probe resolved core\'s source rather than its dist');
  }
  return { bytes, modules, code };
}

const BUNDLERS = { rolldown: withRolldown, esbuild: withEsbuild };

async function measureOrExplain(bundler, symbol, from) {
  try {
    return await BUNDLERS[bundler](symbol, from);
  } catch (err) {
    console.error(`[treeshake] could not bundle \`${symbol}\` with ${bundler} — run \`npm run build\` first.\n`);
    throw err;
  }
}

const failures = [];
const width = Math.max(...PROBES.map((p) => p.length), CANVAS_PROBE.length);
const total = (PROBES.length + 4) * Object.keys(BUNDLERS).length;
let n = 0;
const line = (bundler, symbol, bytes, verdict) => console.log(
  `[treeshake] ${String(++n).padStart(2)}/${total}  ${bundler.padEnd(8)}  ${symbol.padEnd(width)}  ${String(bytes).padStart(9)} B  ${verdict}`,
);

for (const bundler of Object.keys(BUNDLERS)) {
  for (const symbol of PROBES) {
    const { bytes } = await measureOrExplain(bundler, symbol, '@weasel-js/core');
    line(bundler, symbol, bytes, bytes > BUDGET ? 'OVER' : 'ok');
    if (bytes > BUDGET) {
      failures.push(
        `${bundler}: importing ${symbol} from @weasel-js/core ships ${bytes} B, over the ${BUDGET} B budget.\n` +
          'Check that packages/core/vite.config.ts still emits one file per module\n' +
          '(`preserveModules`), that nothing registers itself at module load where a\n' +
          'one-symbol import can reach it.',
      );
    }
  }

  {
    const { bytes, modules } = await measureOrExplain(bundler, 'getPaintKind', '@weasel-js/paint-kinds');
    const eager = modules.some((m) => MESH_MODULE.test(m));
    line(bundler, 'getPaintKind', bytes, eager ? 'MESH STATIC' : 'ok, mesh lazy');
    if (eager) {
      failures.push(
        `${bundler}: importing getPaintKind statically carries the mesh paint, which the\n` +
          'paint-kind registry is meant to load on demand.',
      );
    }
  }

  {
    const { bytes, code } = await measureOrExplain(bundler, 'meshGradientKind', '@weasel-js/paint-kinds/mesh');
    const registers = MESH_REGISTRATION.test(code);
    line(bundler, 'meshGradientKind', bytes, registers ? 'ok, registers' : 'NO REGISTRATION');
    if (!registers) {
      failures.push(
        `${bundler}: importing @weasel-js/paint-kinds/mesh no longer carries the\n` +
          'mesh kind\'s registration, so an app using mesh code would draw nothing for a mesh\n' +
          'fill until it loads.',
      );
    }
  }

  {
    const { bytes, code } = await measureOrExplain(bundler, 'defaultNodeShapes', '@weasel-js/core');
    const missing = BUILT_IN_PAINTERS.filter((id) => !code.includes(`"${id}"`) && !code.includes(`'${id}'`) && !code.includes(`\`${id}\``));
    line(bundler, 'defaultNodeShapes', bytes, missing.length ? 'NO BUILT-INS' : 'ok, built-ins');
    if (missing.length) {
      failures.push(
        `${bundler}: importing only defaultNodeShapes from @weasel-js/core drops the built-in\n` +
          `painters (${missing.join(', ')}), so its entries() would list none of them.`,
      );
    }
  }

  {
    const { bytes, modules } = await measureOrExplain(bundler, CANVAS_PROBE, CANVAS_FROM);
    const unasked = modules.filter((m) => UNASKED_PRESET.test(m));
    line(bundler, CANVAS_PROBE, bytes, unasked.length ? 'OTHER PRESETS' : 'ok, its preset only');
    if (unasked.length) {
      failures.push(
        `${bundler}: a SceneCanvas handed only the select preset carries modules no preset it\n` +
          `was handed needs:\n  ${unasked.slice(0, 8).join('\n  ')}\n` +
          'Something it imports reaches core\'s named presets or another preset\'s actions.',
      );
    }
  }
}

if (failures.length) {
  console.error(`\n[treeshake] ${failures.join('\n\n[treeshake] ')}`);
  process.exit(1);
}
