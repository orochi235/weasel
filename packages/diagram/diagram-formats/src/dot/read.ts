/**
 * A Graphviz DOT graph as a one-page document: clusters as containers, the
 * rest of the grammar's scoping read the way Graphviz reads it. Positions are
 * kept only when every node has a `pos`; otherwise the page is laid out on
 * import.
 */
import type { MarkerRef } from '@weasel-js/paint';
import { outlineRegistry, type DataContainer, type DataEdge, type DataNode, type EdgeStyle, type LayoutDirection, type NodeStyle, type Outline } from '@weasel-js/diagram';
import { compositeKey, freshId, getOwn } from '@weasel-js/registry';
import { checkedColor } from '../colorCheck';
import type { ImportResult, ReadOptions } from '../document';
import { graphPage } from '../graphRead';
import { COMPASS_POINTS, parseDot, type DotNodeRef, type DotValue } from './parse';
import { clusterName, DotReader, type RawEdge } from './scopes';
import { POINTS_PER_INCH, positions, round } from './positions';
import {
  attrsOf, CLUSTER_KEYS, EDGE_KEYS, NODE_KEYS, NOT_HELD, ROOT_KEYS, str,
  type Attrs, type ClusterAttrs, type EdgeAttrs, type NodeAttrs, type RawAttrs, type RootAttrs,
} from './vocabulary';
import { dashOf, dotColor, labelLines, markerOf, OUTLINE_ATTR, outlineOf, pointsBack, recordFields, ringsOf, stylesOf } from './values';

const DIRECTIONS: Readonly<Record<string, LayoutDirection>> = { TB: 'down', BT: 'up', LR: 'right', RL: 'left' };
const COMPASS_PORTS = new Set(['n', 'e', 's', 'w']);
// Graphviz matches `dir` exactly, so `Forward` is no direction.
const DIRS = new Set(['forward', 'back', 'both', 'none']);

/** A keyword attribute, `undefined` when unset or set to `""`, which Graphviz reads as its default. */
const keyword = <K extends string>(attrs: Attrs<NoInfer<K>>, key: K) => str(attrs, key) || undefined;

/** A color attribute as CSS reads it; `undefined` for one unset or set to `""`, Graphviz's default, and, with a warning,
 *  for one naming a color a diagram cannot draw. */
function colorAttr<K extends string>(r: DotReader, attrs: Attrs<NoInfer<K> | 'colorscheme'>, key: K): string | undefined {
  const raw = str(attrs, key);
  return raw === undefined || raw === '' ? undefined : checkedColor(dotColor(raw, str(attrs, 'colorscheme')) ?? raw, 'DOT', (lead, item) => r.warnings.list(lead, item));
}

/** An attribute as a number; `undefined` for one unset or set to `""`, Graphviz's default, and, with a warning, for
 *  one that is not a number. */
function numberAttr<K extends string>(r: DotReader, attrs: Attrs<NoInfer<K>>, key: K): number | undefined {
  const raw = str(attrs, key);
  if (raw === undefined || raw === '') return undefined;
  const n = raw.trim() === '' ? NaN : Number(raw);
  if (Number.isFinite(n)) return n;
  r.warnings.list('DOT attributes that are not numbers were dropped', `${key}=${raw}`);
  return undefined;
}

/** The style words a diagram draws on each kind of item; `solid` is the default every item draws anyway. */
const DRAWN_STYLES: Readonly<Record<'node' | 'edge' | 'cluster', ReadonlySet<string>>> = {
  node: new Set(['filled', 'rounded', 'dashed', 'dotted', 'invis', 'solid']),
  edge: new Set(['dashed', 'dotted', 'invis', 'solid']),
  cluster: new Set(['filled', 'dashed', 'dotted', 'invis', 'solid']),
};

/** An item's style words, with a warning for each a diagram does not draw on that kind of item. */
function stylesIn(r: DotReader, attrs: Attrs<'style'>, kind: keyof typeof DRAWN_STYLES): string[] {
  const styles = stylesOf(str(attrs, 'style'));
  for (const w of styles) if (!DRAWN_STYLES[kind].has(w)) r.warnings.list('DOT styles a diagram does not draw were dropped', w);
  return styles;
}

const atLeast = (n: number | undefined, min: number) => (n === undefined ? undefined : Math.max(n, min));

function nodeColors(r: DotReader, attrs: NodeAttrs, styles: readonly string[], unsetFill: string): Partial<NodeStyle> | undefined {
  const stroke = colorAttr(r, attrs, 'color');
  const fill = styles.includes('filled') ? colorAttr(r, attrs, 'fillcolor') ?? stroke ?? unsetFill : undefined;
  const text = colorAttr(r, attrs, 'fontcolor');
  const width = numberAttr(r, attrs, 'penwidth');
  const dash = dashOf(styles);
  const colors: Partial<NodeStyle> = {
    ...(fill !== undefined ? { fill } : {}),
    ...(stroke !== undefined ? { stroke } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(width !== undefined ? { strokeWidth: width } : {}),
    ...(dash !== undefined ? { dash } : {}),
  };
  return Object.keys(colors).length > 0 ? colors : undefined;
}

const REGULAR_SHAPES = new Set(['circle', 'doublecircle', 'square']);
/** Shapes Graphviz draws with no outline. */
const BARE_SHAPES = new Set(['plaintext', 'plain', 'none']);

/** Whether Graphviz draws a node with equal width and height: a shape that always is, or `regular` set true. */
function isRegular(shape: string, attrs: NodeAttrs): boolean {
  if (REGULAR_SHAPES.has(shape.toLowerCase())) return true;
  const flag = str(attrs, 'regular')?.trim().toLowerCase() ?? '';
  return flag === 'true' || flag === 'yes' || (/^[+-]?\d+$/.test(flag) && Number(flag) !== 0);
}

/** A node's lines; a record's are its fields', one or more lines each. */
function nodeLines(label: DotValue, shape: string, id: string, graph: string): string[] {
  if (label.html || !/^m?record$/i.test(shape)) return labelLines(label, id, graph);
  return recordFields(label.value).flatMap((field) => labelLines({ ...label, value: field }, id, graph));
}

function readNode(r: DotReader, id: string, attrs: NodeAttrs): DataNode {
  const styles = stylesIn(r, attrs, 'node');
  const shape = keyword(attrs, 'shape') ?? 'ellipse';
  const named = keyword(attrs, OUTLINE_ATTR);
  const known = named !== undefined && outlineRegistry.has(named);
  if (named !== undefined && !known) r.warnings.list('DOT outlines a diagram does not have were read from the shape', named);
  const rings = numberAttr(r, attrs, 'peripheries');
  let outline: Outline | null = known ? named : outlineOf(shape, styles, rings);
  // Graphviz draws no outline at all for zero rings.
  const ringCount = rings ?? ringsOf(shape);
  const ringless = ringCount <= 0;
  if (!ringless && ringCount !== (outline === 'doubleEllipse' ? 2 : 1)) r.warnings.list(NOT_HELD, 'peripheries');
  const bare = BARE_SHAPES.has(shape.toLowerCase());
  if (outline === null) {
    if (!bare) r.warnings.list('DOT shapes read as rectangles', shape);
    outline = 'rect';
  }
  const point = shape.toLowerCase() === 'point';
  const drawn = nodeColors(r, attrs, point ? [...styles, 'filled'] : styles, point ? 'black' : 'lightgrey');
  // Graphviz draws a bare shape's text alone, filled only when its style says so.
  const colors = bare && !known ? { fill: 'transparent', ...drawn, stroke: 'transparent' } : ringless ? { ...drawn, stroke: 'transparent' } : drawn;
  // Graphviz holds a node's size to at least 0.01in.
  let width = atLeast(numberAttr(r, attrs, 'width'), 0.01);
  let height = atLeast(numberAttr(r, attrs, 'height'), 0.01);
  // Graphviz draws a point with no label, as a circle the smaller of its sizes across, 0.05in when neither is set.
  if (point) width = height = Math.min(width ?? height ?? 0.05, height ?? width ?? 0.05);
  // Graphviz draws a regular shape the larger of its set sizes across, or from 0.5in when neither is set.
  else if (isRegular(shape, attrs)) width = height = Math.max(width ?? 0, height ?? 0) || 0.5;
  return {
    id,
    lines: point ? [] : nodeLines(attrs.get('label') ?? { value: '\\N' }, shape, id, r.graph.id ?? ''),
    outline,
    ...(width !== undefined ? { width: round(width * POINTS_PER_INCH) } : {}),
    ...(height !== undefined ? { height: round(height * POINTS_PER_INCH) } : {}),
    ...(colors !== undefined ? { colors } : {}),
  };
}

/** An end's port: its compass point where it names one of the diagram's ports. A record port is dropped with a warning,
 *  keeping the compass point beside it, and `_` and `c` (the center) are no port. */
function portOf(r: DotReader, ref: DotNodeRef, attr: string | undefined): string | undefined {
  const [port, compass] = hasPort(ref) ? [ref.port, ref.compass]
    : attr === undefined || attr === '' ? [undefined, undefined]
    : attr.includes(':') ? attr.split(':') : COMPASS_POINTS.has(attr) ? [undefined, attr] : [attr, undefined];
  const kept = compass !== undefined && COMPASS_PORTS.has(compass) ? compass : undefined;
  const lost = kept === undefined && compass !== '_' && compass !== 'c' ? compass : undefined;
  if (port !== undefined || lost !== undefined) {
    r.warnings.list('DOT ports a diagram does not have were dropped', [ref.id, port, lost].filter((p) => p !== undefined).join(':'));
  }
  return kept;
}

/** An edge whose attributes are ready to read. */
type SeenEdge = Omit<RawEdge, 'attrs' | 'own'> & { attrs: EdgeAttrs };

function marker(r: DotReader, name: string | undefined): MarkerRef | null {
  const m = markerOf(name ?? 'normal');
  if (m !== undefined && name !== undefined && pointsBack(name)) r.warnings.list('DOT arrowheads drawn pointing the other way', name);
  if (m !== undefined) return m;
  r.warnings.list('DOT arrowheads drawn as arrows', name!);
  return 'arrow';
}

function readEdge(r: DotReader, e: SeenEdge): DataEdge {
  const styles = stylesIn(r, e.attrs, 'edge');
  const given = keyword(e.attrs, 'dir');
  if (given !== undefined && !DIRS.has(given)) r.warnings.list('DOT dir values Graphviz does not know were read as the default', given);
  const dir = given !== undefined && DIRS.has(given) ? given : r.graph.directed ? 'forward' : 'none';
  const end = dir === 'forward' || dir === 'both' ? marker(r, keyword(e.attrs, 'arrowhead')) : null;
  const start = dir === 'back' || dir === 'both' ? marker(r, keyword(e.attrs, 'arrowtail')) : null;
  const stroke = colorAttr(r, e.attrs, 'color');
  const label = colorAttr(r, e.attrs, 'fontcolor');
  const width = numberAttr(r, e.attrs, 'penwidth');
  const dash = dashOf(styles);
  const colors: Partial<EdgeStyle> = {
    ...(stroke !== undefined ? { stroke } : {}),
    ...(label !== undefined ? { label } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(dash !== undefined ? { dash } : {}),
    ...(start !== null ? { markerStart: start } : {}),
    ...(end !== 'arrow' ? { markerEnd: end } : {}),
  };
  const fromPort = portOf(r, e.tail, str(e.attrs, 'tailport'));
  const toPort = portOf(r, e.head, str(e.attrs, 'headport'));
  const names = { edge: `${e.tail.id}${r.graph.directed ? '->' : '--'}${e.head.id}`, tail: e.tail.id, head: e.head.id };
  const textOf = (key: 'label' | 'taillabel' | 'headlabel') => {
    const value = e.attrs.get(key);
    const joined = value === undefined ? '' : labelLines(value, undefined, r.graph.id ?? '', names).join('\n');
    return joined === '' ? undefined : joined;
  };
  const lines = [textOf('label')].filter((l) => l !== undefined);
  const endLabels = { ...(textOf('taillabel') ? { from: textOf('taillabel') } : {}), ...(textOf('headlabel') ? { to: textOf('headlabel') } : {}) };
  return {
    from: e.tail.id, to: e.head.id,
    ...(fromPort !== undefined ? { fromPort } : {}),
    ...(toPort !== undefined ? { toPort } : {}),
    ...(lines.length > 0 ? { label: lines.join(' ') } : {}),
    ...(Object.keys(endLabels).length > 0 ? { endLabels } : {}),
    ...(Object.keys(colors).length > 0 ? { colors } : {}),
  };
}

function readCluster(
  r: DotReader, id: string, attrs: ClusterAttrs, ids: ReadonlyMap<string, string>, unseen: ReadonlySet<string>,
): DataContainer {
  const styles = stylesIn(r, attrs, 'cluster');
  const members = r.membership.members(id, ids).filter((m) => !unseen.has(m));
  // Graphviz draws neither an invisible cluster's box nor its label, but still lays its members out together.
  if (styles.includes('invis')) {
    return { id: ids.get(id)!, role: 'container', ...(members.length > 0 ? { members } : {}), colors: { fill: 'transparent', stroke: 'transparent' } };
  }
  const color = colorAttr(r, attrs, 'color');
  const bg = colorAttr(r, attrs, 'bgcolor');
  const fill = styles.includes('filled') ? colorAttr(r, attrs, 'fillcolor') ?? color ?? bg ?? 'lightgrey' : bg;
  const stroke = colorAttr(r, attrs, 'pencolor') ?? color;
  const text = colorAttr(r, attrs, 'fontcolor');
  const width = numberAttr(r, attrs, 'penwidth');
  const dash = dashOf(styles);
  const colors: Partial<NodeStyle> = {
    ...(fill !== undefined ? { fill } : {}),
    ...(stroke !== undefined ? { stroke } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(width !== undefined ? { strokeWidth: width } : {}),
    ...(dash !== undefined ? { dash } : {}),
  };
  const label = attrs.get('label');
  const lines = label === undefined ? [] : labelLines(label, undefined, clusterName(id));
  return {
    id: ids.get(id)!, role: 'container',
    ...(lines.length > 0 ? { label: lines.join('\n') } : {}),
    ...(members.length > 0 ? { members } : {}),
    ...(Object.keys(colors).length > 0 ? { colors } : {}),
  };
}

/** Container ids for clusters: the name less its `cluster` prefix, where that is free, else the whole name, else that
 *  with the first free suffix. */
function clusterIds(clusters: Iterable<string>, nodes: ReadonlyMap<string, unknown>): Map<string, string> {
  const taken = new Set([...nodes.keys()]);
  const out = new Map<string, string>();
  for (const id of clusters) {
    const name = clusterName(id);
    const short = name.replace(/^cluster_?/i, '');
    const pick = short !== '' && !taken.has(short) ? short : freshId(name || 'cluster', taken, { bare: true });
    taken.add(pick);
    out.set(id, pick);
  }
  return out;
}

const isInvisible = (attrs: Attrs<'style'>) => stylesOf(str(attrs, 'style')).includes('invis');

const hasPort = (ref: DotNodeRef) => ref.port !== undefined || ref.compass !== undefined;

/** `attrs` with the ends they name swapped: `tailport` as `headport`, `arrowtail` as `arrowhead`, and so on. */
const swappedEnds = (attrs: RawAttrs): RawAttrs => new Map([...attrs].map(([k, v]) => {
  const m = /^(arrow|l)?(tail|head)(.*)$/.exec(k);
  return [m === null ? k : `${m[1] ?? ''}${m[2] === 'tail' ? 'head' : 'tail'}${m[3]}`, v];
}));

/** A strict graph's edges: one per pair of ends, the first, with the attributes every later statement naming the
 *  pair sets. */
function strictEdges(edges: readonly RawEdge[], directed: boolean): RawEdge[] {
  const kept = new Map<string, RawEdge>();
  for (const e of edges) {
    const key = compositeKey(directed ? [e.tail.id, e.head.id] : [e.tail.id, e.head.id].sort());
    const first = kept.get(key);
    if (first === undefined) { kept.set(key, e); continue; }
    // An undirected statement may name the pair the other way round; its ports and end attributes go with the ends they name.
    const reversed = first.tail.id !== e.tail.id;
    const [tail, head] = reversed ? [e.head, e.tail] : [e.tail, e.head];
    kept.set(key, {
      ...first, attrs: new Map([...first.attrs, ...(reversed ? swappedEnds(e.own) : e.own)]),
      tail: hasPort(tail) ? tail : first.tail, head: hasPort(head) ? head : first.head,
    });
  }
  return [...kept.values()];
}

/** Reads DOT source into a one-page document. Throws, naming the line, on text that is not a DOT graph. */
export function readDot(text: string, opts: ReadOptions = {}): ImportResult {
  const graph = parseDot(text);
  const r = new DotReader(graph);
  const root = r.root;
  r.walk(graph.stmts, root);
  r.dropUninherited();
  const graphAttrs: RootAttrs = attrsOf(ROOT_KEYS, root.graph, r.warnings);
  const nodeAttrs = new Map([...r.nodes].map(([id, attrs]) => [id, attrsOf(NODE_KEYS, attrs, r.warnings)]));
  const unseen = new Set([...nodeAttrs].filter(([, attrs]) => isInvisible(attrs)).map(([id]) => id));
  for (const id of unseen) r.warnings.list('DOT invisible nodes and edges were left out', id);
  let nodes = [...nodeAttrs].filter(([id]) => !unseen.has(id)).map(([id, attrs]) => readNode(r, id, attrs));
  const placed = positions(nodes, nodeAttrs, keyword(graphAttrs, 'bb'), opts.measure);
  if (placed !== null) nodes = placed.nodes;
  else if (nodes.some((n) => nodeAttrs.get(n.id)!.has('pos'))) r.warnings.list(NOT_HELD, 'pos');
  const seen = (graph.strict ? strictEdges(r.edges, graph.directed) : r.edges).map((e): SeenEdge => ({ tail: e.tail, head: e.head, attrs: attrsOf(EDGE_KEYS, e.attrs, r.warnings) })).filter((e) => {
    if (unseen.has(e.tail.id) || unseen.has(e.head.id)) return false;
    if (!isInvisible(e.attrs)) return true;
    r.warnings.list('DOT invisible nodes and edges were left out', `${e.tail.id}${graph.directed ? '->' : '--'}${e.head.id}`);
    return false;
  });
  const edges = seen.map((e) => readEdge(r, e));
  const ids = clusterIds(r.clusters.keys(), r.nodes);
  const containers = [...r.clusters].map(([id, attrs]) => readCluster(r, id, attrsOf(CLUSTER_KEYS, attrs, r.warnings), ids, unseen));
  const rankdir = str(graphAttrs, 'rankdir')?.toUpperCase();
  const direction = rankdir !== undefined ? getOwn(DIRECTIONS, rankdir) : undefined;
  const name = graphAttrs.get('label');
  const page = graphPage({
    name: name !== undefined ? labelLines(name, undefined, graph.id ?? '').join(' ') : graph.id,
    ...(direction !== undefined ? { direction } : {}),
    nodes, edges, containers,
    ...(placed !== null ? { size: placed.size } : {}),
  });
  return { document: { pages: [page] }, warnings: r.warnings.all() };
}
