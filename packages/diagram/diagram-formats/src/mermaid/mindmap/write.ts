/** One graph page as a Mermaid mind map: the tree its edges make from the root, indented, each node in its outline's brackets. */
import type { DataEdge, DataNode } from '@weasel-js/diagram';
import type { DiagramDocument, ExportResult, WriteOptions } from '../../document';
import { trimmedLine } from '../../graphRead';
import { edgeStyleIn, graphOut, nodeLines } from '../../graphWrite';
import { ACC_WORDS, readsAsStatement, titleLines } from '../common/lines';
import { mermaidEscaped, mermaidIds } from '../common/text';
import { markerKey } from '../common/styles';
import { BRANCHES, MINDMAP_COVERAGE } from './coverage';
import { mindmapIds } from './read';
import { getOwn } from '@weasel-js/registry';

const BRACKETS: Readonly<Record<string, readonly [string, string]>> = {
  rect: ['[', ']'], roundRect: ['(', ')'], ellipse: ['((', '))'], cloud: [')', '('], hexagon: ['{{', '}}'],
};

/** The tree a mind map writes: its root the first node no other shape points at, else the first node, and each node
 *  reachable from it placed under one parent, in depth-first order. A node keeps the parent its first connector gives
 *  wherever that parent is placed; only where none is does a later connector from a placed shape place it, so the
 *  connectors dropped are those that close a loop or add a second parent, and a shape is lost only if the root cannot
 *  reach it. */
function treeOrder(
  nodes: readonly DataNode[], edges: readonly DataEdge[], byId: ReadonlyMap<string, DataNode>,
): { node: DataNode; depth: number }[] {
  const joins = edges.filter((e) => e.from !== e.to && byId.has(e.from) && byId.has(e.to));
  const first = new Map<string, string>();
  for (const e of joins) if (!first.has(e.to)) first.set(e.to, e.from);
  const root = nodes.find((n) => !first.has(n.id)) ?? nodes[0];
  if (root === undefined) return [];
  const parent = new Map<string, string>();
  const placed = new Set([root.id]);
  for (;;) {
    let grew = false;
    for (const n of nodes) {
      const p = first.get(n.id);
      if (!placed.has(n.id) && p !== undefined && placed.has(p)) {
        parent.set(n.id, p);
        placed.add(n.id);
        grew = true;
      }
    }
    if (grew) continue;
    const next = joins.find((e) => placed.has(e.from) && !placed.has(e.to));
    if (next === undefined) break;
    parent.set(next.to, next.from);
    placed.add(next.to);
  }
  const children = new Map<string, string[]>();
  for (const e of joins) {
    if (parent.get(e.to) !== e.from || children.get(e.from)?.includes(e.to)) continue;
    children.set(e.from, [...(children.get(e.from) ?? []), e.to]);
  }
  const order: { node: DataNode; depth: number }[] = [];
  const visit = (id: string, depth: number) => {
    order.push({ node: byId.get(id)!, depth });
    for (const c of children.get(id) ?? []) visit(c, depth + 1);
  };
  visit(root.id, 0);
  return order;
}

/** The id each node writes, `undefined` where it writes none: a plain node never does, and a shaped one leaves its id
 *  off where the reader would give it that id again. Settled with the reader's own numbering ({@link mindmapIds}):
 *  shaped nodes whose id looks like one it makes start left off, and the first the prediction does not give back its id
 *  writes it, one at a time (writing one can put the rest right), until none is wrong. That ends, since an id only ever moves from left off to written. */
function writtenIds(own: readonly string[], shaped: readonly boolean[]): (string | undefined)[] {
  const off = own.map((id, k) => shaped[k]! && /^n\d+(?:_\d+)*$/.test(id));
  for (;;) {
    const written = own.map((id, k) => (shaped[k]! && !off[k] ? id : undefined));
    const back = mindmapIds(written.map((id) => (id !== undefined ? { id } : {})));
    const wrong = own.findIndex((id, k) => off[k]! && back[k] !== id);
    if (wrong < 0) return written;
    off[wrong] = false;
  }
}

/** Writes the page `opts.page` names, else the first, as a Mermaid mind map. */
export function writeMindmap(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'Mermaid', MINDMAP_COVERAGE, { boxes: false });
  if (out === null) return { text: 'mindmap\n', warnings: [] };
  const { page, warnings } = out;
  if (out.clusters.length > 0) warnings.add('Mermaid mind maps have no containers; they were dropped.');
  for (const e of out.edges) {
    const { markerStart, markerEnd } = edgeStyleIn(out, e);
    if ([markerStart, markerEnd].some((m) => markerKey(m, () => {}) !== undefined)) warnings.add(BRANCHES.lost);
  }
  const order = treeOrder(page.data.nodes, out.edges, out.byId);
  const seen = new Set(order.map(({ node }) => node.id));
  if (seen.size < page.data.nodes.length) warnings.add('Mermaid mind maps hold one tree; shapes outside the first root\'s were dropped.');
  const kept = out.edges.filter((e) => seen.has(e.from) && seen.has(e.to)).length;
  if (kept > Math.max(0, seen.size - 1)) warnings.add('Mermaid mind maps hold a tree; connectors that would join a shape to a second parent, or close a loop, were dropped.');
  const bracketsOf = order.map(({ node }) => {
    const outline = typeof node.outline === 'string' ? node.outline : undefined;
    const brackets = outline === undefined ? undefined : getOwn(BRACKETS, outline);
    if (node.outline !== undefined && brackets === undefined) warnings.add('Mermaid mind maps have five shapes; others were written plain.');
    return brackets;
  });
  const shaped = new Set(order.filter((_, k) => bracketsOf[k] !== undefined).map(({ node }) => node.id));
  const ids = mermaidIds(order.map(({ node }) => node.id), {
    id: /^[\w-]+$/, keywords: [], reserved: ACC_WORDS, anyCase: false,
    renamed: (id) => {
      if (shaped.has(id)) warnings.add('Mermaid mind map ids are letters, digits, "-" or "_"; others were rewritten.');
    },
  });
  const own = order.map(({ node }) => ids.get(node.id)!);
  const written = writtenIds(own, bracketsOf.map((b) => b !== undefined));
  const back = mindmapIds(written.map((id) => (id !== undefined ? { id } : {})));
  if (order.some(({ node }, k) => bracketsOf[k] === undefined && back[k] !== node.id)) {
    warnings.add('Mermaid mind map nodes with no shape hold no id; their ids were dropped.');
  }
  const lines = [...titleLines(page.name), 'mindmap'];
  order.forEach(({ node, depth }, k) => {
    // Trimmed as the reader trims them, before escaping, so a trim cannot make a markdown string of the text.
    const text = mermaidEscaped(nodeLines(node, warnings, 'Mermaid').map(trimmedLine), { also: /[()[\]{}]/g });
    const brackets = bracketsOf[k];
    const plain = readsAsStatement(text) && !text.startsWith(':::') ? text : `"${text}"`;
    lines.push(`${'  '.repeat(depth + 1)}${brackets === undefined ? plain : `${written[k] ?? ''}${brackets[0]}${text}${brackets[1]}`}`);
  });
  return { text: `${lines.join('\n')}\n`, warnings: warnings.all() };
}
