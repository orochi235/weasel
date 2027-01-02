#!/usr/bin/env node
/**
 * Holds the README's package marks to the code: the table must match what
 * `package-traits.mjs` measures, and a package that opens a WebGL2 context or
 * constructs an AudioContext must declare it in `weasel.needs`. Each subpath
 * in `react-free-entries.mjs` must typecheck with no React in its program, or
 * every package built on it is marked as needing React; unless it is marked
 * `dom: true`, it must typecheck with no `lib.dom` too.
 *
 * `--write` redraws the table instead of checking it.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { packageTraits, repoRoot } from './package-traits.mjs';
import { REACT_FREE_ENTRIES } from './react-free-entries.mjs';
import { renderReadme } from './readme-packages.mjs';
import { exitUnlessOwnInstall } from './lib/own-install.mjs';
import { cli } from './lib/help.mjs';
import { packageDir } from './lib/package-dirs.mjs';

const { values } = cli(import.meta.url, {
  summary: "Holds the README's package table to what the code measures, each package's `weasel.needs` to the WebGL2 and WebAudio it uses, and each React-free entry to typechecking without React (and without lib.dom unless marked).",
  options: {
    write: { type: 'boolean', description: 'redraw the README table instead of checking it' },
  },
});

// The probes cache their answers under node_modules, and resolve React's types through it.
exitUnlessOwnInstall(repoRoot);

const write = values.write;
const problems = [];

// One pool for both lists: two, one after the other, left most cores idle while the first drained.
const sourceEntries = REACT_FREE_ENTRIES.filter(({ runtimeOnly }) => !runtimeOnly);
const { traits, extra: free } = await packageTraits({
  also: sourceEntries.map((e) => e.spec),
  onProbe: (done, total, name) => console.log(`${String(done).padStart(2)}/${total} ${name}`),
});
for (const { spec, dom } of sourceEntries) {
  const p = free.get(spec);
  if (p.react) {
    problems.push(
      `${spec} promises no React, but its source reaches React types or a .tsx file. ` +
        'Find the import that reaches a barrel and import from the leaf instead.',
    );
  }
  if (p.domIn.length > 0 && !dom) {
    problems.push(
      `${spec} promises no DOM, but its source fails to typecheck without lib.dom. ` +
        'Find the import that reaches a browser-only module and import from a DOM-free leaf instead.',
    );
  }
}

const readmePath = join(repoRoot, 'README.md');
const readme = readFileSync(readmePath, 'utf8');
const drawn = renderReadme(readme, traits);
if (write) {
  writeFileSync(readmePath, drawn);
  console.log('README.md package table redrawn');
} else if (drawn !== readme) {
  problems.push("README.md's package table is out of date. Run `npm run check:needs -- --write`.");
}

const USES = [
  ['webgl2', /getContext\(\s*['"]webgl2['"]/],
  ['webaudio', /new\s+(?:webkit)?AudioContext\s*\(/],
];
const sources = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === '__tests__' || f === 'testing' ? [] : sources(p);
    return /\.tsx?$/.test(f) && !/\.(test|spec|stories|story)\./.test(f) ? [p] : [];
  });
for (const [name, t] of traits) {
  for (const file of sources(join(packageDir(name, repoRoot), 'src'))) {
    const text = readFileSync(file, 'utf8');
    for (const [need, re] of USES) {
      if (!t[need] && re.test(text)) {
        problems.push(`${file.slice(repoRoot.length + 1)} uses ${need}; add "${need}" to ${name}'s "weasel.needs".`);
      }
    }
  }
}

for (const p of problems) console.error(`\n${p}`);
process.exit(problems.length ? 1 : 0);
