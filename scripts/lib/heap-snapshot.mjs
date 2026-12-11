/**
 * Reads a V8 `.heapsnapshot` of any size into typed arrays. `JSON.parse` cannot: a snapshot of a heap past a
 * gigabyte or so is longer than V8's longest string. The file is read as bytes, its header parsed as JSON, and its
 * `nodes` and `edges` arrays and `strings` list scanned straight out of the bytes.
 */
import { readFileSync } from 'node:fs';

const COMMA = 0x2c;
const CLOSE = 0x5d;
const QUOTE = 0x22;
const BACKSLASH = 0x5c;

/** Where `needle` next starts in `buf` at or after `from`; throws when it is absent. */
function find(buf, needle, from) {
  const at = buf.indexOf(needle, from);
  if (at < 0) throw new Error(`heap snapshot: no ${needle} after byte ${from}`);
  return at;
}

/** The unsigned integers of the array whose `[` ends just before `from`, into `out`; returns the byte after its `]`. */
function readNumbers(buf, from, out) {
  let i = from;
  let n = 0;
  let value = 0;
  let digits = false;
  for (;; i++) {
    const c = buf[i];
    if (c >= 0x30 && c <= 0x39) {
      value = value * 10 + (c - 0x30);
      digits = true;
    } else if (c === COMMA || c === CLOSE) {
      if (value > 0xffffffff) throw new Error(`heap snapshot: ${value} at byte ${i} does not fit 32 bits`);
      if (digits) out[n++] = value;
      value = 0;
      digits = false;
      if (c === CLOSE) break;
    }
  }
  if (n !== out.length) throw new Error(`heap snapshot: read ${n} numbers where the header promised ${out.length}`);
  return i + 1;
}

/** The JSON string literals of the array starting at `from`, decoded. */
function readStrings(buf, from) {
  const out = [];
  let i = from;
  for (;;) {
    while (buf[i] !== QUOTE && buf[i] !== CLOSE) i++;
    if (buf[i] === CLOSE) return out;
    const start = i;
    let escaped = false;
    for (i++; ; i++) {
      const c = buf[i];
      if (c === BACKSLASH) {
        escaped = true;
        i++;
      } else if (c === QUOTE) break;
    }
    i++;
    const literal = buf.toString('utf8', start, i);
    out.push(escaped ? JSON.parse(literal) : literal.slice(1, -1));
  }
}

/** The snapshot at `file`, shaped as its JSON is: `snapshot.meta`, and `nodes`, `edges` and `strings`. */
export function readHeapSnapshot(file) {
  const buf = readFileSync(file);
  const nodesKey = find(buf, '"nodes":[', 0);
  const head = buf.toString('utf8', 0, nodesKey).replace(/,\s*$/, '');
  const { snapshot } = JSON.parse(`${head}}`);
  const { meta, node_count: nodeCount, edge_count: edgeCount } = snapshot;
  const nodes = new Uint32Array(nodeCount * meta.node_fields.length);
  let at = readNumbers(buf, nodesKey + '"nodes":['.length, nodes);
  const edgesKey = find(buf, '"edges":[', at);
  const edges = new Uint32Array(edgeCount * meta.edge_fields.length);
  at = readNumbers(buf, edgesKey + '"edges":['.length, edges);
  const stringsKey = find(buf, '"strings":[', at);
  const strings = readStrings(buf, stringsKey + '"strings":['.length);
  return { snapshot, nodes, edges, strings };
}
