// One bench on both sides of a change, in one job on one node, the sides taking turns so a drift in the machine
// reaches both. `base` is the named packages' sources at --base; `branch` is those in the tree it is run from.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cli } from '../../scripts/lib/help.mjs';
import { packagePath, packagePathsAt } from '../../scripts/lib/package-dirs.mjs';

const { values, positionals } = cli(import.meta.url, {
  summary: 'Runs a bench against two versions of some packages\' sources by turns, then prints each case\'s medians.',
  positionals: '[<command>…]',
  options: {
    base: { type: 'string', placeholder: '<sha>', description: 'commit the base side\'s sources come from' },
    packages: { type: 'string', placeholder: '<a,b>', description: 'packages whose src the sides swap' },
    runs: { type: 'string', default: '5', description: 'runs a side' },
    out: { type: 'string', placeholder: '<dir>', description: 'where each run\'s JSON goes, as <side>-<n>.json' },
    read: { type: 'boolean', description: 'run nothing: print the medians of the runs already in --out' },
  },
  notes: 'The command writes {records: [{case, unit, times, …}]} to $WEASEL_PERF_OUT. A crash can leave the base sources in place, so run it on a fleet node\'s tree.',
});
const { base, out } = values;
if (!out || (!values.read && (!base || !values.packages || positionals.length === 0))) {
  console.error('ab.mjs: needs --out, and unless --read, --base, --packages and a command');
  process.exit(2);
}
const runs = Number(values.runs);
const sides = ['base', 'branch'];

function run() {
  const names = values.packages.split(',');
  const dirs = names.map((p) => `${packagePath(p)}/src`);
  // A package may have moved into its family since the base.
  const then = packagePathsAt(base);
  const baseDirs = names.map((p) => `${then.get(p) ?? packagePath(p)}/src`);
  rmSync('.ab', { recursive: true, force: true });
  mkdirSync('.ab/base', { recursive: true });
  execFileSync('git', ['archive', '-o', '.ab/base.tar', base, ...baseDirs]);
  execFileSync('tar', ['-xf', '.ab/base.tar', '-C', '.ab/base']);
  dirs.forEach((d, i) => {
    cpSync(d, `.ab/branch/${d}`, { recursive: true });
    if (baseDirs[i] !== d) cpSync(`.ab/base/${baseDirs[i]}`, `.ab/base/${d}`, { recursive: true });
  });
  const use = (side) => {
    for (const d of dirs) {
      rmSync(d, { recursive: true });
      cpSync(`.ab/${side}/${d}`, d, { recursive: true });
    }
  };
  mkdirSync(out, { recursive: true });
  try {
    for (let i = 1; i <= runs; i++) {
      for (const side of i % 2 ? sides : [...sides].reverse()) {
        use(side);
        console.log(`\n== ${side} ${i}/${runs}`);
        const file = resolve(out, `${side}-${i}.json`);
        const { status } = spawnSync(positionals[0], positionals.slice(1), { stdio: 'inherit', env: { ...process.env, WEASEL_PERF_OUT: file } });
        if (status !== 0) throw new Error(`${side} run ${i} exited ${status}`);
      }
    }
  } finally {
    use('branch');
    rmSync('.ab', { recursive: true, force: true });
  }
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

function report() {
  const cases = new Map();
  for (const side of sides) {
    for (let i = 1; i <= runs; i++) {
      for (const { case: name, times, unit, ...extra } of JSON.parse(readFileSync(join(out, `${side}-${i}.json`), 'utf8')).records) {
        const c = cases.get(name) ?? cases.set(name, { unit, base: [], branch: [], extra: {} }).get(name);
        c[side].push(median(times));
        c.extra[side] = extra;
      }
    }
  }
  const shown = (xs) => (xs.length ? `${median(xs).toFixed(3)} (${Math.min(...xs).toFixed(3)}–${Math.max(...xs).toFixed(3)})` : 'none');
  console.log('\n| case | base | branch | change | also recorded |\n|---|---:|---:|---:|---|');
  for (const [name, c] of cases) {
    const change = c.base.length && c.branch.length ? `${((median(c.branch) / median(c.base) - 1) * 100).toFixed(1)}%` : '';
    console.log(`| ${name} (${c.unit}) | ${shown(c.base)} | ${shown(c.branch)} | ${change} | ${sides.map((s) => JSON.stringify(c.extra[s] ?? {})).join(' → ')} |`);
  }
}

if (!values.read) run();
report();
