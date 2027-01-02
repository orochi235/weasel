#!/usr/bin/env node
// Enumerates every symbol reachable through a workspace package's public
// entry points and reports which ones lack a JSDoc block at their definition
// site. Run `node scripts/audit-jsdoc.mjs --help` for options.
import { Project, Node } from 'ts-morph';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cli } from './lib/help.mjs';
import { packageDirs, workspaceNameOf } from './lib/package-dirs.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGES = join(ROOT, 'packages');

const { values } = cli(import.meta.url, {
  summary: `Enumerates the public exports of every package under packages/ (resolved
through each package.json "exports" map, mapped back from dist/ to src/) and
reports which have no JSDoc block at their definition site.`,
  options: {
    pkg: { type: 'string', placeholder: '<name>', description: 'restrict to one package, by directory name (e.g. geom)' },
    json: { type: 'boolean', description: 'emit the full record set as JSON instead of a summary' },
    undocumented: { type: 'boolean', description: 'list every undocumented symbol with its definition site' },
    quiet: { type: 'boolean', description: 'summary table only' },
    exclude: { type: 'string', placeholder: '<a,b>', description: 'drop these packages from the report (by directory name)' },
    check: {
      type: 'boolean',
      description: 'exit 1 when an export is undocumented, or an @internal one is reachable through a consumer entry',
    },
  },
});
const only = values.pkg ?? null;
const asJson = values.json;
const listUndocumented = values.undocumented;
const quiet = values.quiet;
const check = values.check;
// Packages to leave out of the report entirely (still scanned, so a symbol
// defined elsewhere but re-exported through them is not lost).
const exclude = values.exclude ? values.exclude.split(',') : [];

/**
 * Public entry source files for a package. A package-level `entries.ts` (the
 * list both of core's build configs read) wins, then the tsup `entry` map, which is
 * authoritative when present, since it is what actually produces the published
 * bundles; otherwise the `exports` map is walked and each dist path mapped back
 * to its source.
 */
async function entryPoints(pkgDir) {
  const files = new Set();

  const entriesPath = join(pkgDir, 'entries.ts');
  if (existsSync(entriesPath)) {
    const { entries } = await import(pathToFileURL(entriesPath).href);
    for (const rel of Object.values(entries)) {
      const abs = resolve(pkgDir, rel);
      if (existsSync(abs)) files.add(abs);
    }
    return [...files].sort();
  }

  const tsupPath = join(pkgDir, 'tsup.config.ts');
  if (existsSync(tsupPath)) {
    const src = readFileSync(tsupPath, 'utf8');
    const block = /entry:\s*\{([\s\S]*?)\}/.exec(src);
    if (block) {
      for (const m of block[1].matchAll(/:\s*'([^']+)'/g)) {
        const abs = resolve(pkgDir, m[1]);
        if (existsSync(abs)) files.add(abs);
      }
    }
  }
  if (files.size > 0) return [...files].sort();

  const pkgJsonPath = join(pkgDir, 'package.json');
  if (!existsSync(pkgJsonPath)) return [];
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  const specifiers = new Set();
  const collect = (value) => {
    if (typeof value === 'string') specifiers.add(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  collect(pkg.exports ?? pkg.main ?? pkg.module ?? {});

  for (const spec of specifiers) {
    if (!spec.includes('/dist/')) continue;
    const stem = spec.replace('/dist/', '/src/').replace(/\.(d\.ts|js|mjs|cjs)$/, '');
    for (const candidate of [`${stem}.ts`, `${stem}.tsx`, `${stem}/index.ts`, `${stem}/index.tsx`]) {
      const abs = resolve(pkgDir, candidate);
      if (existsSync(abs)) { files.add(abs); break; }
    }
  }
  return [...files].sort();
}

/** The node whose leading comment counts as this declaration's JSDoc. */
function jsdocHost(node) {
  // `export const { a, b } = …` documents its names on the statement too.
  if (Node.isVariableDeclaration(node) || Node.isBindingElement(node)) {
    const stmt = node.getFirstAncestor(Node.isVariableStatement);
    if (stmt) return stmt;
  }
  return node;
}

function docTextOf(node) {
  // `export * as ns from './dir'` resolves to the file; its doc is the file's
  // leading `@module` block.
  if (Node.isSourceFile(node)) {
    const lead = node.getFullText().match(/^\s*\/\*\*([\s\S]*?)\*\//);
    return lead && /@module\b/.test(lead[1]) ? lead[1].trim() : '';
  }
  // One block documents an overload set, whichever signature carries it.
  const hosts = Node.isFunctionDeclaration(node)
    ? [...node.getOverloads(), node.getImplementation() ?? node]
    : [jsdocHost(node)];
  return hosts
    .filter((h) => typeof h.getJsDocs === 'function')
    .flatMap((h) => h.getJsDocs().map((d) => d.getInnerText().trim()))
    .join('\n')
    .trim();
}

// Only the entries are added, and what they import follows from them: the root tsconfig's whole file list, every
// test and app with it, runs the checker out of heap.
const project = new Project({
  tsConfigFilePath: join(ROOT, 'tsconfig.json'),
  skipAddingFilesFromTsConfig: true,
});

const selected = packageDirs(ROOT).filter(({ name }) => (only ? name === only : true));

// Added together and before any is read: a file added later makes the checker start over.
const entriesOf = new Map();
for (const { name, dir } of selected) {
  const entries = await entryPoints(dir);
  entriesOf.set(name, entries);
  for (const entry of entries) project.addSourceFileAtPathIfExists(entry);
}

const records = [];
const perPackage = [];

for (const { name } of selected) {
  const entries = entriesOf.get(name);
  if (entries.length === 0) { perPackage.push({ pkg: name, entries: 0, total: 0, undocumented: 0, note: 'no resolvable src entry points' }); continue; }

  const seen = new Set();
  let total = 0;
  let undocumented = 0;

  for (const entry of entries) {
    const sf = project.getSourceFile(entry);
    if (!sf) continue;
    for (const [symbol, decls] of sf.getExportedDeclarations()) {
      for (const decl of decls) {
        const file = decl.getSourceFile().getFilePath();
        // Only workspace source counts. This drops node_modules, and also drops
        // consumer-side interface augmentations (apps/draw merges into core's
        // `DepSchema`), which are reachable through the barrel but are not
        // definition sites of anything the package publishes.
        if (!file.startsWith(PACKAGES) || file.includes('/node_modules/')) continue;
        // A package augmenting a sibling's interface (core merging into
        // routing's `DepSchema`) is a merge site too; the sibling documents it,
        // and typedoc warns when both declarations carry a comment.
        if (decl.getFirstAncestor((a) => Node.isModuleDeclaration(a) && Node.isStringLiteral(a.getNameNode()))) continue;
        // Expando assignments (`Toolbar.Group = …`, `usePenTool.prefs = …`) resolve
        // to a bare identifier, not to a declaration site of the export itself.
        if (Node.isIdentifier(decl)) continue;
        const line = decl.getStartLineNumber();
        const key = `${symbol}@${file}:${line}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const doc = docTextOf(decl);
        const record = {
          pkg: name,
          symbol,
          kind: decl.getKindName(),
          entry: relative(ROOT, entry),
          file: relative(ROOT, file),
          line,
          definedIn: workspaceNameOf(relative(ROOT, file)) ?? '?',
          documented: doc.length > 0,
          internal: /@internal\b/.test(doc),
        };
        records.push(record);
        total += 1;
        if (!record.documented) undocumented += 1;
      }
    }
  }
  perPackage.push({ pkg: name, entries: entries.length, total, undocumented });
}

// One symbol can be reachable from several barrels (`@weasel-js/labkit`
// re-exports `@weasel-js/ui` through `./weasel-ui`, for one). The work list is the set of definition sites.
const bySite = new Map();
for (const r of records) {
  const key = `${r.symbol}@${r.file}:${r.line}`;
  const existing = bySite.get(key);
  if (existing) {
    existing.barrels.push(r.pkg);
    if (!existing.entries.includes(r.entry)) existing.entries.push(r.entry);
  } else bySite.set(key, { ...r, barrels: [r.pkg], entries: [r.entry] });
}
let sites = [...bySite.values()];
for (const ex of exclude) sites = sites.filter((s) => !s.barrels.every((b) => b === ex) && s.definedIn !== ex);

if (asJson) {
  console.log(JSON.stringify(sites, null, 2));
  process.exit(0);
}

if (listUndocumented) {
  for (const r of sites.filter((r) => !r.documented)) {
    console.log(`${r.definedIn}\t${r.symbol}\t${r.kind}\t${r.file}:${r.line}`);
  }
  console.log('');
}

const pad = (s, n) => String(s).padEnd(n);
const byPkg = new Map();
for (const r of sites) {
  const e = byPkg.get(r.definedIn) ?? { total: 0, undocumented: 0, internal: 0 };
  e.total += 1;
  if (!r.documented) e.undocumented += 1;
  if (r.internal) e.internal += 1;
  byPkg.set(r.definedIn, e);
}
console.log(`${pad('defined in', 14)}${pad('exports', 9)}${pad('undocumented', 14)}@internal`);
for (const [name, e] of [...byPkg].sort()) {
  console.log(`${pad(name, 14)}${pad(e.total, 9)}${pad(e.undocumented, 14)}${e.internal}`);
}
const undoc = sites.filter((r) => !r.documented).length;
console.log(`\n${sites.length} public exports (unique definition sites), ${undoc} undocumented (${sites.length ? Math.round((undoc / sites.length) * 100) : 0}%)`);

// A `test-seams` entry parks reset hooks another workspace's tests need, and
// an `internal` entry parks types a sibling package fills across the
// boundary. Reaching either is deliberate, so an @internal symbol there is
// placed, not leaked.
const isSeamEntry = (e) => /(^|\/)(test-seams|internal)\.ts$/.test(e);
const internal = sites.filter((r) => r.internal);
const leaked = internal.filter((r) => !r.entries.every(isSeamEntry));
const parked = internal.length - leaked.length;

if (!quiet) {
  console.log('\nEntry points scanned:');
  for (const p of perPackage) console.log(`  ${pad(p.pkg, 12)} ${p.entries} entry point(s)${p.note ? ` — ${p.note}` : ''}`);
}
if (leaked.length && (check || !quiet)) {
  console.log(`\n${leaked.length} export(s) whose own JSDoc marks them @internal:`);
  for (const r of leaked) console.log(`  ${r.symbol}\t${r.file}:${r.line}\tvia ${r.barrels.join(', ')}`);
}
if (parked && !quiet) console.log(`\n${parked} @internal export(s) reachable only through a test-seams or internal entry.`);

if (check && (undoc || leaked.length)) {
  if (undoc && !listUndocumented) {
    console.log(`\n${undoc} undocumented export(s):`);
    for (const r of sites.filter((r) => !r.documented)) console.log(`  ${r.symbol}\t${r.file}:${r.line}`);
  }
  console.error('\n[audit:jsdoc] FAILED — every public export carries a JSDoc block, and none is @internal (docs/conventions.md).');
  process.exit(1);
}
