/**
 * Prints what keeps objects alive in a V8 heap snapshot: for each name given, how many live nodes carry it, and the
 * shortest strong path from the GC roots to the oldest few. A name matches a node's constructor or closure name
 * exactly (`onWarn`, `BindingCallableBuiltinPlugin`). Weak edges are not followed, so a node every path to which
 * crosses a WeakRef, a WeakMap key or a weak handle is reported unreachable. `--top` first lists the names holding
 * the most self size, and with `--base` an earlier snapshot of the same process, the ones that grew most since it.
 * `--largest` prints the path to each of the biggest single nodes, a string or an array as much as an object.
 *
 *   node --max-old-space-size=8192 scripts/heap-retainers.mjs <file.heapsnapshot> [<name>...] [--paths 3]
 *     [--top 30 [--base <earlier.heapsnapshot>]]
 */
import { cli } from './lib/help.mjs';
import { readHeapSnapshot } from './lib/heap-snapshot.mjs';

const { values, positionals } = cli(import.meta.url, {
  summary: 'Prints what keeps objects alive in a V8 heap snapshot: for each constructor or closure name given, how many live nodes carry it, and the shortest strong path from the GC roots to the oldest few.',
  positionals: '<file.heapsnapshot> [<name>…]',
  options: {
    paths: { type: 'string', placeholder: '<n>', default: '3', description: 'paths to print per name' },
    top: { type: 'string', placeholder: '<n>', description: 'list the n names holding the most self size' },
    base: { type: 'string', placeholder: '<file>', description: 'with --top, list the n that grew most since this earlier snapshot' },
    largest: { type: 'string', placeholder: '<n>', description: 'print the path to each of the n largest single nodes' },
  },
  notes: 'A big snapshot wants node --max-old-space-size=8192.',
});
const [file, ...names] = positionals;
if (!file) {
  console.error('heap-retainers: name a snapshot');
  process.exit(2);
}

/** Self size and count by name, strings and code each counted as one name. */
function sizesByName(snap) {
  const meta = snap.snapshot.meta;
  const nf = meta.node_fields.length;
  const types = meta.node_types[0];
  const [nType, nName, nSize] = ['type', 'name', 'self_size'].map((f) => meta.node_fields.indexOf(f));
  const by = new Map();
  for (let i = 0; i < snap.nodes.length; i += nf) {
    const type = types[snap.nodes[i + nType]];
    const key = type.includes('string') ? '(string)' : type === 'code' ? '(code)' : `(${type}) ${snap.strings[snap.nodes[i + nName]].slice(0, 70)}`;
    const e = by.get(key) ?? { count: 0, size: 0 };
    e.count++;
    e.size += snap.nodes[i + nSize];
    by.set(key, e);
  }
  return by;
}

const snap = readHeapSnapshot(file);
if (values.top) {
  const mb = (n) => (n / 2 ** 20).toFixed(1).padStart(9);
  const now = sizesByName(snap);
  const before = values.base ? sizesByName(readHeapSnapshot(values.base)) : new Map();
  const rows = [...now].map(([name, e]) => ({ name, ...e, grew: e.size - (before.get(name)?.size ?? 0), more: e.count - (before.get(name)?.count ?? 0) }));
  rows.sort((a, b) => (values.base ? b.grew - a.grew : b.size - a.size));
  const total = rows.reduce((t, r) => t + r.size, 0);
  console.log(`${file}: ${mb(total).trim()} MB of self size${values.base ? `, ${mb(total - [...before.values()].reduce((t, e) => t + e.size, 0)).trim()} MB more than ${values.base}` : ''}`);
  console.log(`${'MB'.padStart(9)} ${values.base ? `${'+MB'.padStart(9)} ${'+count'.padStart(10)}` : `${'count'.padStart(10)}`}  name`);
  for (const r of rows.slice(0, Number(values.top))) {
    console.log(`${mb(r.size)} ${values.base ? `${mb(r.grew)} ${String(r.more).padStart(10)}` : String(r.count).padStart(10)}  ${r.name}`);
  }
}
const meta = snap.snapshot.meta;
const nodeTypes = meta.node_types[0];
const edgeTypes = meta.edge_types[0];
const nf = meta.node_fields.length;
const ef = meta.edge_fields.length;
const [nType, nName, nId, nSize, nEdges] = ['type', 'name', 'id', 'self_size', 'edge_count'].map((f) => meta.node_fields.indexOf(f));
const [eType, eName, eTo] = ['type', 'name_or_index', 'to_node'].map((f) => meta.edge_fields.indexOf(f));
const { nodes, edges, strings } = snap;
const count = nodes.length / nf;

const firstEdge = new Uint32Array(count + 1);
for (let i = 0, e = 0; i < count; i++) {
  firstEdge[i] = e;
  e += nodes[i * nf + nEdges] * ef;
  firstEdge[i + 1] = e;
}

const WEAK = edgeTypes.indexOf('weak');
const SHORTCUT = edgeTypes.indexOf('shortcut');
const parent = new Int32Array(count).fill(-1);
const parentEdge = new Int32Array(count).fill(-1);
parent[0] = 0;
const queue = new Uint32Array(count);
let head = 0;
let tail = 0;
queue[tail++] = 0;
while (head < tail) {
  const from = queue[head++];
  for (let e = firstEdge[from]; e < firstEdge[from + 1]; e += ef) {
    const type = edges[e + eType];
    if (type === WEAK || type === SHORTCUT) continue;
    const to = edges[e + eTo] / nf;
    if (parent[to] !== -1) continue;
    parent[to] = from;
    parentEdge[to] = e;
    queue[tail++] = to;
  }
}

const nodeName = (i) => {
  const type = nodeTypes[nodes[i * nf + nType]];
  const name = strings[nodes[i * nf + nName]];
  return `${type === 'object' || type === 'native' ? '' : `(${type}) `}${name.slice(0, 80)} @${nodes[i * nf + nId]}`;
};
const edgeName = (e) => {
  const type = edgeTypes[edges[e + eType]];
  const name = edges[e + eName];
  return type === 'element' || type === 'hidden' ? `[${name}]` : `${type === 'property' ? '' : `${type}:`}${strings[name]}`;
};

const printPath = (i) => {
  const chain = [];
  for (let at = i; at !== 0; at = parent[at]) chain.push(`${nodeName(at)}  <-${edgeName(parentEdge[at])}-`);
  chain.push('(root)');
  console.log(`\n${chain.reverse().join('\n  ')}`);
};

if (values.largest) {
  const n = Number(values.largest);
  const top = [];
  for (let i = 0; i < count; i++) {
    const size = nodes[i * nf + nSize];
    if (top.length < n || size > top[top.length - 1].size) {
      top.push({ i, size });
      top.sort((a, b) => b.size - a.size);
      if (top.length > n) top.pop();
    }
  }
  for (const { i, size } of top) {
    console.log(`\n== ${(size / 2 ** 20).toFixed(1)} MB${parent[i] === -1 ? ', not strongly reachable' : ''}`);
    if (parent[i] !== -1) printPath(i);
  }
}

const MATCHED = new Set(['object', 'closure', 'native']);
for (const want of names) {
  const hits = [];
  for (let i = 0; i < count; i++) if (strings[nodes[i * nf + nName]] === want && MATCHED.has(nodeTypes[nodes[i * nf + nType]])) hits.push(i);
  const live = hits.filter((i) => parent[i] !== -1);
  hits.sort((a, b) => nodes[a * nf + nId] - nodes[b * nf + nId]);
  console.log(`\n== ${want}: ${hits.length} nodes, ${live.length} strongly reachable`);
  for (const i of hits.filter((h) => parent[h] !== -1).slice(0, Number(values.paths))) printPath(i);
}
