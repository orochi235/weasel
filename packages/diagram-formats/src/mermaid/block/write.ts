/** One graph page as a Mermaid block diagram: its grid layout's columns, spans, and spaces, and containers as groups. */
import type { DataEdge, DataNode, GridOptions } from '@weasel-js/diagram';
import { freshId, getOwn } from '@weasel-js/registry';
import type { DiagramDocument, ExportResult, PageLayout, WriteOptions } from '../../document';
import { edgeStyleIn, graphOut, nodeLines, type Cluster, type GraphOut } from '../../graphWrite';
import { ACC_WORDS, titleLines } from '../common/lines';
import { arrowHead, dashed, dropEndLabels, dropPorts, styleProps, warnDash } from '../common/styles';
import { mermaidIds, mermaidText } from '../common/text';
import { BRACKETS } from '../flowchart/write';
import { BLOCK_GAPS } from './read';

const ANONYMOUS = /^block-\d+$/;

/** An id the reader takes for a block, its hyphens and dots kept, less those it reads as a statement or a space. */
const BLOCK_ID = /^(?!(?:click|direction)[-.]|space\.)[\p{L}\p{N}_](?:[\p{L}\p{N}_]|[-.](?=[\p{L}\p{N}_]))*$/u;

/** An id the reader takes for a group, after `block:` and as a block's: without dots. */
const GROUP_ID = /^(?!(?:click|direction)-)[\p{L}\p{N}_](?:[\p{L}\p{N}_]|-(?=[\p{L}\p{N}_]))*$/u;

/** Words a block diagram reads as a keyword where a block's id would stand. */
const BLOCK_WORDS = ['block', 'space', 'columns', ...ACC_WORDS];

type Item = { node: DataNode } | { cluster: Cluster };

/** Whether `layout` is a grid as a block diagram writes one: its own gaps, whose cells the diagram spells out. */
const holdsLayout = (layout: PageLayout): boolean => {
  if (layout.name !== 'grid') return false;
  const { nodeGap = BLOCK_GAPS.nodeGap, rankGap = BLOCK_GAPS.rankGap, ...rest } = layout.options ?? {};
  return nodeGap === BLOCK_GAPS.nodeGap && rankGap === BLOCK_GAPS.rankGap && Object.keys(rest).every((k) => k === 'grid');
};

/** A grid count as Mermaid reads one, a whole number from `from`: rounded, with a warning, where it is a number that is
 *  not one, and dropped where it rounds below `from`. */
function gridCount(n: number | undefined, what: string, warn: (m: string) => void, from = 1): number | undefined {
  if (n === undefined) return undefined;
  const whole = Math.round(n);
  if (!Number.isFinite(whole) || whole < from) {
    warn(`Mermaid block ${what} are whole numbers from ${from}; others were dropped.`);
    return undefined;
  }
  if (whole !== n) warn(`Mermaid block ${what} are whole numbers; others were rounded.`);
  return whole;
}

class BlockWriter {
  readonly lines: string[] = [];
  readonly ids: Map<string, string>;
  readonly grid: GridOptions;
  readonly order: ReadonlyMap<string, number>;
  /** Groups an edge or a style line names, which must be written with their id even where the reader would mint it. */
  readonly named: ReadonlySet<string>;
  /** Ids the reader will not mint for a group written with none: every id written so far, and every one to come. */
  readonly taken: Set<string>;

  constructor(readonly out: GraphOut) {
    const blocks = mermaidIds(out.page.data.nodes.map((n) => n.id), { unicode: true, reserved: BLOCK_WORDS, id: BLOCK_ID });
    const groups = mermaidIds([...out.clusterIds], { unicode: true, reserved: [...BLOCK_WORDS, ...blocks.values()], id: GROUP_ID });
    this.ids = new Map([...blocks, ...groups]);
    this.grid = out.page.layout?.name === 'grid' ? out.page.layout.options?.grid ?? {} : {};
    this.order = new Map(out.page.data.nodes.map((n, i) => [n.id, i]));
    const styled = (out.page.data.containers ?? []).filter((c) => c.colors !== undefined && styleProps(c.colors) !== '').map((c) => c.id);
    this.named = new Set([...out.edges.flatMap((e) => [e.from, e.to]), ...styled]);
    const written = [...out.page.data.nodes.map((n) => n.id), ...[...out.clusterIds].filter((id) => !this.mayOmit(id))];
    this.taken = new Set(written.map((id) => this.id(id)));
  }

  /** Whether group `id` may be written with no id, which the reader then mints: one of the `block-N` it mints, with
   *  nothing naming it. */
  mayOmit(id: string): boolean {
    return ANONYMOUS.test(id) && this.span(id) === '' && !this.named.has(id);
  }

  /** Takes group `id`'s id as written, and says whether it is written with none: where the reader mints it as it is. */
  claimId(id: string): boolean {
    const omitted = this.mayOmit(id) && freshId('block', this.taken) === id;
    this.taken.add(this.id(id));
    return omitted;
  }

  id(id: string): string {
    return this.ids.get(id) ?? id;
  }

  /** Where an item stands among its level's: its first node's place in the page. */
  first(item: Item): number {
    if ('node' in item) return this.order.get(item.node.id)!;
    const c = item.cluster;
    const nodes = c.nodes.reduce((m, id) => Math.min(m, this.order.get(id)!), Infinity);
    return c.clusters.reduce((m, k) => Math.min(m, this.first({ cluster: k })), nodes);
  }

  span(id: string): string {
    const n = this.count(this.grid.spans && getOwn(this.grid.spans, id), 'spans');
    return n !== undefined && n > 1 ? `:${n}` : '';
  }

  level(nodes: readonly DataNode[], clusters: readonly Cluster[], indent: string): void {
    const items: Item[] = [...nodes.map((node) => ({ node })), ...clusters.map((cluster) => ({ cluster }))];
    items.sort((a, b) => this.first(a) - this.first(b));
    for (const item of items) {
      const id = 'node' in item ? item.node.id : item.cluster.id;
      const skip = this.count(this.grid.skips && getOwn(this.grid.skips, id), 'spaces', 0) ?? 0;
      if (skip > 0) this.lines.push(`${indent}${skip === 1 ? 'space' : `space:${skip}`}`);
      if ('node' in item) this.lines.push(`${indent}${this.block(item.node)}${this.span(id)}`);
      else this.group(item.cluster, indent);
    }
  }

  count(n: number | undefined, what: string, from = 1): number | undefined {
    return gridCount(n, what, (m) => this.out.warnings.add(m), from);
  }

  block(node: DataNode): string {
    const text = nodeLines(node, this.out.warnings, 'Mermaid');
    const outline = node.outline ?? 'rect';
    const brackets = typeof outline === 'string' ? getOwn(BRACKETS, outline) : undefined;
    if (brackets === undefined) this.out.warnings.add('Mermaid has no bracket shape for some outlines; they were written as rectangles.');
    const id = this.id(node.id);
    if (outline === 'rect' && id === node.id && text.length === 1 && text[0] === id) return id;
    const [open, close] = brackets ?? BRACKETS.rect!;
    return `${id}${open}${mermaidText(text)}${close}`;
  }

  group(c: Cluster, indent: string): void {
    const named = !this.claimId(c.id);
    this.lines.push(`${indent}block${named ? `:${this.id(c.id)}${this.span(c.id)}` : ''}`);
    const columns = this.count(this.grid.clusterColumns && getOwn(this.grid.clusterColumns, c.id), 'column counts');
    if (columns !== undefined) this.lines.push(`${indent}  columns ${columns}`);
    this.level(c.nodes.map((id) => this.out.byId.get(id)!), c.clusters, `${indent}  `);
    this.lines.push(`${indent}end`);
    if (c.label !== undefined) this.out.warnings.add('Mermaid block groups have no titles; container titles were dropped.');
  }

  link(e: DataEdge): string {
    const { markerStart, markerEnd, dash, width } = edgeStyleIn(this.out, e);
    const body = dashed(dash) ? '-.-' : (width ?? 0) >= 3 ? '==' : '--';
    const warn = (m: string) => this.out.warnings.add(m);
    dropPorts(e, warn);
    warnDash(dash, 'block diagram', warn);
    if (e.colors?.stroke !== undefined || e.colors?.label !== undefined) warn('Mermaid block diagram links have no styles; their colors were dropped.');
    const own = e.colors?.width;
    if (own !== undefined && (dashed(dash) || own !== 3)) warn('Mermaid block diagram links are thin, thick (width 3), or dotted; other widths were dropped.');
    const end = arrowHead(markerEnd, 'block diagram', warn);
    const start = arrowHead(markerStart, 'block diagram', warn);
    const tail = end ? '>' : body === '--' ? '-' : body === '==' ? '=' : '';
    const from = this.id(e.from);
    const to = this.id(e.to);
    if (e.label !== undefined && e.label !== '') {
      const open = body === '-.-' ? '-.' : body;
      return `  ${from} ${start ? '<' : ''}${open} ${mermaidText([e.label])} ${body === '-.-' ? '.-' : body}${end ? '>' : ''} ${to}`;
    }
    return `  ${from} ${start ? '<' : ''}${body}${tail} ${to}`;
  }

  styles(): void {
    for (const n of this.out.page.data.nodes) {
      const props = n.colors !== undefined ? styleProps(n.colors) : '';
      if (props !== '') this.lines.push(`  style ${this.id(n.id)} ${props}`);
    }
    for (const c of this.out.page.data.containers ?? []) {
      const props = c.colors !== undefined ? styleProps(c.colors) : '';
      if (props !== '') this.lines.push(`  style ${this.id(c.id)} ${props}`);
    }
  }
}

/** Writes the page `opts.page` names, else the first, as a Mermaid block diagram. */
export function writeBlockDiagram(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'Mermaid', false, holdsLayout);
  if (out === null) return { text: 'block-beta\n', warnings: [] };
  if (out.page.data.nodes.some((n) => n.at !== undefined)) out.warnings.add('Mermaid holds no positions; the page is laid out again when read.');
  dropEndLabels(out.edges, 'block diagrams', (m) => out.warnings.add(m));
  const w = new BlockWriter(out);
  w.lines.push(...titleLines(out.page.name), 'block-beta');
  const columns = w.count(w.grid.columns, 'column counts');
  if (columns !== undefined) w.lines.push(`  columns ${columns}`);
  w.level(out.nodes, out.clusters, '  ');
  for (const e of out.edges) w.lines.push(w.link(e));
  w.styles();
  return { text: `${w.lines.join('\n')}\n`, warnings: out.warnings.all() };
}
