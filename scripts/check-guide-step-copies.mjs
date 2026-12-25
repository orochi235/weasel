/**
 * No step of Stoat holds a copy of a module an earlier step already has, so a fix to a file shared by the steps lands
 * once. A step is the whole app as its chapter leaves it, but a file that does not change between steps is written
 * once, in the step that introduces it, and later steps import it from there.
 *
 * Two files are the same module when their text is the same but for how a relative import is spelled, and each such
 * import reaches the same module: `./model` in step 18 and `../18-picking/model` in step 20 are one import. Text alone
 * is not enough: `edits.ts` reads the same in steps 23 and 25 but checks against each step's own
 * `model.ts`, whose node types differ, so those are two modules and both stay.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cli } from './lib/help.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STEPS = join(ROOT, 'apps/guide-stoat/src/steps');

/** A relative module specifier in an import, an export-from, or a dynamic import. */
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.[^'"]+)\1/g;
const EXTENSIONS = ['', '.ts', '.tsx', '.css', '/index.ts', '/index.tsx'];

/**
 * Each file that is the same module as an earlier one, as `{ copy, first }`. `files` maps a path to its text, in
 * step order; a relative import is looked up among them, and one that leaves them counts as its absolute path.
 */
export function copiesIn(files) {
  const resolveIn = (from, spec) => {
    const base = resolve(dirname(from), spec.replace(/\?.*$/, ''));
    return EXTENSIONS.map((ext) => base + ext).find((path) => files.has(path)) ?? null;
  };
  const identity = new Map();
  const identityOf = (path, open = new Set()) => {
    const known = identity.get(path);
    if (known) return known;
    const text = files.get(path);
    const hash = createHash('sha1').update(text.replace(SPECIFIER, (all, _quote, spec) => all.replace(spec, '')));
    // An import cycle is cut where it closes: the file back on the stack counts by its text.
    if (open.has(path)) return hash.digest('hex');
    open.add(path);
    for (const match of text.matchAll(SPECIFIER)) {
      const target = resolveIn(path, match[2]);
      hash.update(`\0${target ? identityOf(target, open) : resolve(dirname(path), match[2])}`);
    }
    open.delete(path);
    const id = hash.digest('hex');
    identity.set(path, id);
    return id;
  };
  const first = new Map();
  const copies = [];
  for (const path of files.keys()) {
    const id = identityOf(path);
    if (first.has(id)) copies.push({ copy: path, first: first.get(id) });
    else first.set(id, path);
  }
  return copies;
}

/** Every file under the steps, keyed by absolute path, in step order. */
function stepFiles() {
  const walk = (dir) => readdirSync(dir).sort().flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
  const steps = readdirSync(STEPS).filter((name) => /^\d\d-/.test(name)).sort();
  return new Map(steps.flatMap((step) => walk(join(STEPS, step))).map((path) => [path, readFileSync(path, 'utf8')]));
}

function main() {
  cli(import.meta.url, {
    summary: "Fails on a file in Stoat's steps that is the same module as an earlier step's: import the earlier one instead.",
  });
  if (!existsSync(STEPS)) return;
  const files = stepFiles();
  const copies = copiesIn(files);
  if (copies.length) {
    for (const { copy, first } of copies) console.error(`${relative(ROOT, copy)}: the same module as ${relative(ROOT, first)}`);
    console.error("\nDelete the copy and import the earlier step's file, as docs/guide/CHAPTER-BRIEF.md says.");
    process.exit(1);
  }
  console.log(`${files.size} step files, none a copy of an earlier step's module`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
