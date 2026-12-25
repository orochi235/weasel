#!/usr/bin/env node
/**
 * Draws the package map in the guide's reference (§1.2): every publishable package with its tier, what it
 * needs at runtime, the weasel packages an app installs beside it, and the ontology sections that cover it.
 *
 * Tiers and peers are read from each manifest, the runtime needs from the README's package table (which
 * `check:needs` holds to the code), and the sections from `SECTIONS` below. A package with no entry there
 * fails the run, so a new package gets a place in the ontology when it is added.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli } from './lib/help.mjs';
import { publishableWorkspaces, repoRoot } from './lib/workspaces.mjs';

const { values } = cli(import.meta.url, {
  summary: "Holds the package map in the guide's reference to the manifests, the README's marks, and the ontology.",
  options: {
    write: { type: 'boolean', description: 'redraw the table instead of checking it' },
  },
});

const SCOPE = '@weasel-js/';
const PAGE = 'docs/guide/content/reference/01-orientation/02-packages.md';
const ONTOLOGY = 'docs/guide/content/ontology.md';
const START = '<!-- package-map:start -->';
const END = '<!-- package-map:end -->';

/** The ontology sections that cover each package: a section (`2.1`), a part (`3`), or a run (`6.1-6.7`). */
const SECTIONS = {
  animator: ['8.2-8.4'], audio: ['8.10'], bidi: ['7.4'], brush: ['6.15'], clock: ['8.1'], core: ['3', '4', '5'],
  cursor: ['5.17'], d3: ['8.9'], devtools: ['14.1'], diagram: ['10.3'], 'diagram-elk': ['10.3'],
  'diagram-formats': ['9.8'], dither: ['9.6'], editing: ['6.1-6.7'], editor: ['13.1'], export: ['9.2'],
  font: ['7.3'], forge: ['13.3'], geom: ['2.1'], gestures: ['5.1-5.2'], guides: ['6.11'], headless: ['4.10'],
  history: ['2.4'], hud: ['11.6'], icons: ['11.4'], 'icons-plugin': ['11.4'], kernel3d: ['10.1'], labkit: ['13.2'],
  lottie: ['9.7'], loupe: ['11.8'], measure: ['6.12'], menu: ['11.5'], minimap: ['4.8'], modes: ['5.19'],
  'p-touch': ['9.6'], paint: ['2.2'], 'paint-kinds': ['2.2'], parallax: ['4.8'], 'path-tools': ['6.8-6.9'],
  pdf: ['9.4'], plot: ['10.2'], prefs: ['12.2'], 'prefs-editor': ['12.5'], 'prefs-kernel': ['12.1'], 'prefs-schema': ['12.1'],
  quantity: ['2.5'], react: ['2.7', '12.3'], registry: ['2.3'], renderer: ['4.2'], replay: ['9.9'], rig: ['6.14'],
  routing: ['5.3-5.13'], scale: ['10.2'], select: ['2.8'], simulation: ['8.8'], storage: ['2.6'], stroke: ['2.2'],
  svg: ['9.3'], symmetry: ['6.13'], text: ['7.1-7.2'], 'text-dom': ['7.5'], 'text-shaping': ['7.4'],
  'text-tools': ['6.10'], theme: ['11.3'], tiles: ['4.12'], ui: ['11.1'], 'ui-canvas': ['11.7'],
  'ui-input': ['11.2'], 'ui-logic': ['11.2'],
};

/** The README's badge files, in the words the map uses. */
const NEEDS = [
  ['react.svg', 'React'],
  ['react-optional.svg', 'React under `/react`'],
  ['dom.svg', 'a browser'],
  ['webgl2.svg', 'WebGL2'],
  ['webaudio.svg', 'Web Audio'],
];

const TIER_ORDER = ['core', 'base', 'plugin', 'other'];

/** The anchor Python-Markdown's toc gives a heading. */
const slugOf = (heading) => heading.replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[-\s]+/g, '-');

/** Each ontology part and section number, to its anchor. */
function anchors(ontology) {
  const out = new Map();
  for (const line of ontology.split('\n')) {
    const m = line.match(/^(?:## (\d+)\.|### (\d+\.\d+)) /);
    // An attribute list after a heading (`{ .react }`) is not part of its anchor.
    if (m) out.set(m[1] ?? m[2], slugOf(line.replace(/^#+ /, '').replace(/\s*\{[^}]*\}\s*$/, '')));
  }
  return out;
}

/** What each package needs at runtime, from the marks in the README's table. */
function needs(readme) {
  const out = new Map();
  for (const line of readme.split('\n')) {
    const m = line.match(/^\| `([^`]+)` \| (.*?) \| /);
    if (m) out.set(m[1], NEEDS.filter(([file]) => m[2].includes(`/${file}"`)).map(([, word]) => word));
  }
  return out;
}

/** Each section's reference page, from the "Written up" line under its heading, as a path from §1.2's page. */
function writtenUp(ontology) {
  const out = new Map();
  let section = null;
  for (const line of ontology.split('\n')) {
    const h = line.match(/^(?:## (\d+)\.|### (\d+\.\d+)) /);
    if (h) section = h[1] ?? h[2];
    const w = line.match(/^Written up: \[[^\]]*\]\(reference\/([^)]+)\)/);
    if (w && section) out.set(section, `../${w[1]}`);
  }
  return out;
}

const problems = [];
const ontologyText = readFileSync(join(repoRoot, ONTOLOGY), 'utf8');
const anchorOf = anchors(ontologyText);
const pageOf = writtenUp(ontologyText);
const needsOf = needs(readFileSync(join(repoRoot, 'README.md'), 'utf8'));

function link(ref, name) {
  const [from, to] = ref.split('-');
  for (const id of to ? [from, to] : [from]) {
    if (!anchorOf.has(id)) problems.push(`${name}: SECTIONS names ${id}, which ${ONTOLOGY} has no heading for.`);
  }
  const label = from.includes('.') ? `§${from}${to ? `–§${to}` : ''}` : `Part ${from}`;
  // A range, or a section not yet written, links the ontology; a written section links its page.
  return `[${label}](${!to && pageOf.has(from) ? pageOf.get(from) : `../../ontology.md#${anchorOf.get(from)}`})`;
}

const rows = [];
for (const { manifest } of publishableWorkspaces()) {
  if (!manifest.name.startsWith(SCOPE)) continue;
  const name = manifest.name.slice(SCOPE.length);
  const refs = SECTIONS[name];
  if (!refs) {
    problems.push(`${name} has no entry in SECTIONS (scripts/guide-package-map.mjs); say which ontology section covers it.`);
    continue;
  }
  if (!needsOf.has(name)) problems.push(`${name} has no row in README.md's package table.`);
  const optional = manifest.peerDependenciesMeta ?? {};
  const peers = Object.keys(manifest.peerDependencies ?? {})
    .filter((k) => k.startsWith(SCOPE))
    .map((k) => `\`${k.slice(SCOPE.length)}\`${optional[k]?.optional ? ' (optional)' : ''}`);
  rows.push({
    name,
    tier: manifest.weasel?.tier ?? '',
    needs: needsOf.get(name)?.join(', ') ?? '',
    peers: peers.join(', '),
    sections: refs.map((ref) => link(ref, name)).join(', '),
  });
}
for (const name of Object.keys(SECTIONS)) {
  if (!rows.some((r) => r.name === name)) problems.push(`SECTIONS names ${name}, which is not a publishable package.`);
}
rows.sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || a.name.localeCompare(b.name));

const table = [
  '| Package | Tier | Needs at runtime | Weasel peers | Covered in |',
  '|---|---|---|---|---|',
  ...rows.map((r) => `| \`${r.name}\` | \`${r.tier}\` | ${r.needs} | ${r.peers} | ${r.sections} |`),
].join('\n');

const pagePath = join(repoRoot, PAGE);
const page = readFileSync(pagePath, 'utf8');
const a = page.indexOf(START);
const b = page.indexOf(END);
if (a < 0 || b < a) problems.push(`${PAGE} has no ${START} … ${END} block.`);

for (const p of problems) console.error(`[guide-package-map] ${p}`);
if (problems.length) process.exit(1);

const drawn = `${page.slice(0, a + START.length)}\n\n${table}\n\n${page.slice(b)}`;
if (values.write) {
  writeFileSync(pagePath, drawn);
  console.log(`[guide-package-map] ${PAGE} redrawn: ${rows.length} packages.`);
} else if (drawn !== page) {
  console.error(`[guide-package-map] ${PAGE} is stale; run \`npm run guide:package-map -- --write\`.`);
  process.exit(1);
} else {
  console.log(`[guide-package-map] OK: ${rows.length} packages.`);
}
