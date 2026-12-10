/** One page of a document as a Graphviz DOT digraph: regions as clusters, and places as `pos` when every node has one. */
import { FLOWCHART_NOTATION, type DataEdge, type DataNode, type LayoutDirection } from '@weasel-js/diagram';
import { tryParseColor } from '@weasel-js/paint';
import type { DiagramDocument, ExportResult, WriteOptions } from '../document';
import { changed, edgeStyleIn, graphOut, hexColor, nodeLines, nodeStyleIn, type Cluster, type GraphOut } from '../graphWrite';
import { getOwn, sameList } from '@weasel-js/registry';
import { arrowName, dashOf, dashStyle, dotNumber, OUTLINE_ATTR, quoteLabel, shapeOf } from './values';

const RANKDIR: Readonly<Record<LayoutDirection, string | null>> = { down: null, up: 'BT', right: 'LR', left: 'RL' };
const KEYWORDS = new Set(['node', 'edge', 'graph', 'digraph', 'subgraph', 'strict']);
const COMPASS = new Set(['n', 'e', 's', 'w']);
const POINTS_PER_INCH = 72;
// Six places in inches carry a size in points to the four places the reader keeps.
const INCH_PLACES = 6;

/** `id` as DOT writes it: bare when it can be, else quoted. One holding a space past ASCII, such as a no-break space,
 *  is quoted too, since {@link lexDot} reads every space as one. */
export function dotId(id: string): string {
  const bare = (/^[A-Za-z_\u0080-￿][\w\u0080-￿]*$/.test(id) && !/\s/.test(id) && !KEYWORDS.has(id.toLowerCase()))
    || /^-?(?:\.\d+|\d+(?:\.\d*)?)$/.test(id);
  return bare ? id : `"${id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

const attrList = (attrs: readonly (string | null)[]) => {
  const set = attrs.filter((a): a is string => a !== null);
  return set.length > 0 ? ` [${set.join(', ')}]` : '';
};
const penwidth = (width: number | undefined) => (width !== undefined && Number.isFinite(width) ? `penwidth=${dotNumber(width)}` : null);
const dashedDefault = (dash: readonly number[] | undefined) => dash !== undefined && dash.length > 0;
/** The style word `dash` writes as, with a warning when DOT draws that word as another pattern. */
function dashWord(out: GraphOut, dash: readonly number[]): string {
  const word = dashStyle(dash);
  if (!sameList(dash, dashOf([word])!)) out.warnings.add('DOT draws only dashed and dotted lines; other dash patterns were written as dashed.');
  return word;
}
/** An edge's `style` where its dash is not the default's: its dash word, or `solid` under a dashed default. */
function edgeDash(out: GraphOut, dash: readonly number[] | undefined, base: readonly number[] | undefined): string | null {
  const dashed = dashedDefault(dash);
  if (!dashed) return dashedDefault(base) ? 'style=solid' : null;
  const word = dashWord(out, dash!);
  return dashedDefault(base) && word === dashStyle(base!) ? null : `style=${word}`;
}
/** A color attribute, or, with a warning, `null` for a color DOT has no form for, such as a CSS variable. */
function color(out: GraphOut, key: string, value: string | undefined): string | null {
  if (value === undefined) return null;
  if (!tryParseColor(value)) {
    out.warnings.list('DOT has no form for these colors, which were left out', value);
    return null;
  }
  return `${key}="${hexColor(value, 'hex')}"`;
}

/** Whether DOT can write `fill`, which a CSS variable, say, it cannot. */
const writableFill = (fill: string | undefined) => fill !== undefined && tryParseColor(fill) !== null;

/** Whether the `node` default is `filled`: the theme's fill is one DOT writes, or there is none, which Graphviz fills
 *  in its own default. */
const filledByDefault = (out: GraphOut) => {
  const { fill } = nodeStyleIn(out);
  return fill === undefined || writableFill(fill);
};

function nodeAttrs(out: GraphOut, node: DataNode, placed: boolean): string {
  const { shape, rounded, peripheries, missing, marked } = shapeOf(node.outline);
  if (missing) out.warnings.add('DOT has no shape for some outlines; they were written as boxes.');
  const own = changed(nodeStyleIn(out, node), nodeStyleIn(out));
  const dash = nodeStyleIn(out, node).dash;
  const dashed = dash !== undefined && dash.length > 0;
  const byDefault = filledByDefault(out);
  const filled = byDefault || writableFill(own.fill);
  const styles = [rounded ? 'rounded' : null, filled ? 'filled' : null, dashed ? dashWord(out, dash) : null].filter((s) => s !== null);
  // Written when it says more than the default's `filled`, or when the default is dashed and this one is not.
  const ownStyle = styles.length > (byDefault ? 1 : 0) || (!dashed && dashedDefault(nodeStyleIn(out).dash));
  const page = out.page.height;
  return attrList([
    `label=${quoteLabel(nodeLines(node, out.warnings, 'DOT'))}`,
    shape !== 'box' ? `shape=${shape}` : null,
    peripheries !== undefined ? `peripheries=${peripheries}` : null,
    ownStyle ? `style="${styles.length > 0 ? styles.join(',') : 'solid'}"` : null,
    marked ? `${OUTLINE_ATTR}=${dotId(node.outline as string)}` : null,
    color(out, 'fillcolor', own.fill), color(out, 'color', own.stroke), color(out, 'fontcolor', own.text),
    penwidth(own.strokeWidth),
    placed ? `pos="${dotNumber(node.at!.x + node.width! / 2)},${dotNumber(page - node.at!.y - node.height! / 2)}"` : null,
    node.width !== undefined && Number.isFinite(node.width) ? `width=${dotNumber(node.width / POINTS_PER_INCH, INCH_PLACES)}` : null,
    node.height !== undefined && Number.isFinite(node.height) ? `height=${dotNumber(node.height / POINTS_PER_INCH, INCH_PLACES)}` : null,
  ]);
}

/** What a cluster around this one set, which Graphviz carries into this one unless it sets its own. */
interface Inherited { label: boolean; styled: boolean; stroke: boolean; text: boolean; strokeWidth: boolean }

const NOTHING_INHERITED: Inherited = { label: false, styled: false, stroke: false, text: false, strokeWidth: false };

function writeCluster(
  out: GraphOut, c: Cluster, placed: boolean, indent: string, lines: string[], inherited: Inherited = NOTHING_INHERITED,
): void {
  lines.push(`${indent}subgraph ${dotId(`cluster_${c.id}`)} {`);
  const inner = `${indent}  `;
  // A fill DOT cannot write leaves the cluster unfilled, not filled in the reader's default.
  const fill = color(out, 'fillcolor', c.style?.fill);
  const filled = fill !== null;
  const stroke = color(out, 'color', c.style?.stroke);
  const text = color(out, 'fontcolor', c.style?.text);
  const dash = c.style?.dash;
  const styles = [filled ? 'filled' : null, dash !== undefined && dash.length > 0 ? dashWord(out, dash) : null].filter((w) => w !== null);
  if (c.label !== undefined || inherited.label) lines.push(`${inner}label=${quoteLabel(c.label !== undefined ? [c.label] : [])};`);
  if (styles.length > 0) lines.push(`${inner}style=${styles.length > 1 ? `"${styles.join(',')}"` : styles[0]};`);
  else if (inherited.styled) lines.push(`${inner}style="";`);
  if (stroke === null && inherited.stroke) lines.push(`${inner}color="";`);
  if (text === null && inherited.text) lines.push(`${inner}fontcolor="";`);
  const width = penwidth(c.style?.strokeWidth);
  if (width === null && inherited.strokeWidth) lines.push(`${inner}penwidth="";`);
  for (const attr of [fill, stroke, text]) if (attr !== null) lines.push(`${inner}${attr};`);
  if (width !== null) lines.push(`${inner}${width};`);
  for (const id of c.nodes) lines.push(`${inner}${dotId(id)}${nodeAttrs(out, out.byId.get(id)!, placed)};`);
  for (const child of c.clusters) writeCluster(out, child, placed, inner, lines, {
    label: inherited.label || c.label !== undefined, styled: inherited.styled || styles.length > 0,
    stroke: inherited.stroke || stroke !== null, text: inherited.text || text !== null,
    strokeWidth: inherited.strokeWidth || width !== null,
  });
  lines.push(`${indent}}`);
}

function writeEnd(out: GraphOut, id: string, port: string | undefined): string {
  if (port === undefined) return dotId(id);
  if (COMPASS.has(port)) return `${dotId(id)}:${port}`;
  out.warnings.add('DOT has only compass ports; connectors\' other ports were dropped.');
  return dotId(id);
}

function markerAttrs(out: GraphOut, edge: DataEdge): (string | null)[] {
  const { markerStart, markerEnd } = edgeStyleIn(out, edge);
  const name = (m: typeof markerEnd) => {
    if (m === null || m === undefined) return null;
    const n = arrowName(m);
    if (n === undefined) out.warnings.add('DOT has no arrowhead for some markers; they were written as arrows.');
    return n ?? 'normal';
  };
  const head = name(markerEnd);
  const tail = name(markerStart ?? null);
  const dir = head !== null && tail !== null ? 'both' : head !== null ? null : tail !== null ? 'back' : 'none';
  return [
    dir !== null ? `dir=${dir}` : null,
    head !== null && head !== 'normal' ? `arrowhead=${head}` : null,
    tail !== null && tail !== 'normal' ? `arrowtail=${tail}` : null,
  ];
}

function edgeLine(out: GraphOut, edge: DataEdge): string | null {
  if (!out.byId.has(edge.from) || !out.byId.has(edge.to)) {
    if (out.clusterIds.has(edge.from) || out.clusterIds.has(edge.to)) {
      out.warnings.add('DOT joins nodes only; connectors to containers and groups were dropped.');
    }
    return null;
  }
  const own = changed(edgeStyleIn(out, edge), edgeStyleIn(out));
  return `${writeEnd(out, edge.from, edge.fromPort)} -> ${writeEnd(out, edge.to, edge.toPort)}${attrList([
    edge.label !== undefined ? `label=${quoteLabel([edge.label])}` : null,
    edge.endLabels?.from ? `taillabel=${quoteLabel([edge.endLabels.from])}` : null,
    edge.endLabels?.to ? `headlabel=${quoteLabel([edge.endLabels.to])}` : null,
    color(out, 'color', own.stroke), color(out, 'fontcolor', own.label),
    penwidth(own.width),
    edgeDash(out, edgeStyleIn(out, edge).dash, edgeStyleIn(out).dash),
    ...markerAttrs(out, edge),
  ])};`;
}

/** The root `label` Graphviz draws as the page's title, since it draws no graph id. A name across lines is left as
 *  the id alone, with a warning, since the reader joins a label's lines into one name. */
function titleLines(out: GraphOut, name: string | undefined): string[] {
  if (name === undefined || name === '') return [];
  if (!name.includes('\n')) return [`  label=${quoteLabel([name])};`];
  out.warnings.add('A page name holding a line break was written as the DOT graph\'s id alone, which Graphviz draws as no title.');
  return [];
}

/** Writes the page `opts.page` names, else the first, as a DOT digraph. */
export function writeDot(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'DOT');
  if (out === null) return { text: 'digraph {\n}\n', warnings: [] };
  const { page } = out;
  if (page.notation !== undefined && page.notation !== FLOWCHART_NOTATION) {
    out.warnings.add(`DOT has no ${page.notation} diagram; the page was written as a plain graph.`);
  }
  const finite = (...ns: (number | undefined)[]) => ns.every((n) => n !== undefined && Number.isFinite(n));
  const placed = page.data.nodes.length > 0 && finite(page.width, page.height)
    && page.data.nodes.every((n) => finite(n.at?.x, n.at?.y, n.width, n.height));
  const node = nodeStyleIn(out);
  const nodeFill = color(out, 'fillcolor', node.fill);
  const nodeStyles = [filledByDefault(out) ? 'filled' : null, node.dash !== undefined && node.dash.length > 0 ? dashWord(out, node.dash) : null]
    .filter((w) => w !== null);
  const edge = edgeStyleIn(out);
  const rankdir = page.direction === undefined ? null : getOwn(RANKDIR, page.direction) ?? null;
  const lines = [
    `digraph ${page.name !== undefined ? dotId(page.name) : ''}${page.name !== undefined ? ' ' : ''}{`,
    ...(rankdir !== null ? [`  rankdir=${rankdir};`] : []),
    ...titleLines(out, page.name),
    ...(placed ? [`  bb="0,0,${dotNumber(page.width)},${dotNumber(page.height)}";`] : []),
    `  node${attrList([
      'shape=box', nodeStyles.length === 0 ? null : nodeStyles.length > 1 ? `style="${nodeStyles.join(',')}"` : `style=${nodeStyles[0]}`,
      nodeFill, color(out, 'color', node.stroke), color(out, 'fontcolor', node.text), penwidth(node.strokeWidth),
    ])};`,
    `  edge${attrList([
      color(out, 'color', edge.stroke), color(out, 'fontcolor', edge.label), penwidth(edge.width),
      edge.dash !== undefined && edge.dash.length > 0 ? `style=${dashWord(out, edge.dash)}` : null,
    ])};`,
  ];
  for (const n of out.nodes) lines.push(`  ${dotId(n.id)}${nodeAttrs(out, n, placed)};`);
  for (const c of out.clusters) writeCluster(out, c, placed, '  ', lines);
  for (const e of out.edges) {
    const line = edgeLine(out, e);
    if (line !== null) lines.push(`  ${line}`);
  }
  lines.push('}');
  return { text: `${lines.join('\n')}\n`, warnings: out.warnings.all() };
}
