/** One page of a document as a Mermaid flowchart: regions as subgraphs, colors as classes and styles. */
import { deepEqual, getOwn } from '@weasel-js/registry';
import type { DataEdge, DataNode, LayoutDirection, Outline } from '@weasel-js/diagram';
import type { DiagramDocument, ExportResult, WriteOptions } from '../../document';
import { changed, edgeStyleIn, graphOut, hexColor, nodeLines, nodeStyleIn, type Cluster, type GraphOut } from '../../graphWrite';
import { dashed, markerKey, styleProps } from '../common/styles';
import { mermaidIds, mermaidText } from '../common/text';
import { withEdgeIds } from '../../graphRead';
import { rowText } from '../../rowLines';
import { warnPools } from '../common/coverage';
import { FLOWCHART_COVERAGE } from './coverage';
import { REST_KEYWORDS, WORD_PATTERN } from './lex';
import { DOTTED_DASH } from './read';

const HEADER: Readonly<Record<LayoutDirection, string>> = { down: 'TD', up: 'BT', right: 'LR', left: 'RL' };
export const BRACKETS: Readonly<Record<string, readonly [string, string]>> = {
  rect: ['[', ']'], stadium: ['([', '])'], diamond: ['{', '}'], ellipse: ['((', '))'], hexagon: ['{{', '}}'],
  parallelogram: ['[/', '/]'], trapezoid: ['[/', '\\]'], manualOperation: ['[\\', '/]'], cylinder: ['[(', ')]'], doubleEllipse: ['(((', ')))'], roundRect: ['(', ')'],
};

/** BPMN's figures as the Mermaid shape nearest each: an event's circle, a gateway's diamond without its marker. */
const NEAREST: Readonly<Record<string, string>> = {
  event: 'ellipse', intermediateEvent: 'doubleEllipse', endEvent: 'ellipse', exclusiveGateway: 'diamond', parallelGateway: 'diamond',
  inclusiveGateway: 'diamond', eventGateway: 'diamond', subprocess: 'roundRect',
};

const px = (n: number) => `${n}px`;
/** A dash as `stroke-dasharray` writes it, `none` for a solid line. */
const dashText = (dash: readonly number[] | undefined): string => (dashed(dash) ? dash.join(' ') : 'none');

/** An id the lexer reads as one word. */
export const FLOW_ID = new RegExp(`^(?:${WORD_PATTERN})$`, 'u');

class MermaidWriter {
  readonly lines: string[] = [];
  readonly ids: Map<string, string>;

  /** The edges whose id is written out, as `a e1@--> b`. */
  readonly named: ReadonlySet<DataEdge>;

  constructor(readonly out: GraphOut) {
    const items = [...out.page.data.nodes.map((n) => n.id), ...out.clusterIds];
    const edgeIds = out.edges.flatMap((e) => (e.id !== undefined ? [e.id] : []));
    this.ids = mermaidIds([...items, ...edgeIds], { unicode: true, reserved: [...REST_KEYWORDS], id: FLOW_ID, anyCase: false });
    this.named = this.namedEdges(items.map((id) => this.id(id)));
    this.warnUnwrittenIds(items.map((id) => this.id(id)));
  }

  /** Warns where an edge's own id is not written and would read back as another; not where it is only the id a reader
   *  mints from the edge's ends (`from-to`, numbered or not), which nobody authored. */
  warnUnwrittenIds(taken: readonly string[]): void {
    const read = withEdgeIds(this.out.edges.map((e) => ({
      from: this.id(e.from), to: this.id(e.to), ...(this.named.has(e) ? { id: e.id! } : {}),
    })), taken);
    const minted = (e: DataEdge) => e.id!.startsWith(`${e.from}-${e.to}`) && /^(?:-\d+)?$/.test(e.id!.slice(`${e.from}-${e.to}`.length));
    if (this.out.edges.some((e, i) => e.id !== undefined && read[i]!.id !== e.id && !minted(e))) {
      this.out.warnings.add('Mermaid link ids are one word; other link ids were dropped and read back as their ends.');
    }
  }

  /** The edges a reader would give another id unless it is written, grown until every one left is minted its own. Only
   *  an edge the reader would then give its own id is written: never an id Mermaid cannot hold as it is, which would
   *  read back renamed, nor one a node, a subgraph or an earlier edge holds, which the reader mints another for anyway. */
  namedEdges(taken: readonly string[]): Set<DataEdge> {
    const held = new Set(taken);
    const first = new Map<string, DataEdge>();
    for (const e of this.out.edges) if (e.id !== undefined && !first.has(e.id)) first.set(e.id, e);
    const writable = (e: DataEdge) => e.id !== undefined && this.id(e.id) === e.id && !held.has(e.id) && first.get(e.id) === e;
    const named = new Set<DataEdge>();
    for (;;) {
      const read = withEdgeIds(this.out.edges.map((e) => ({
        from: this.id(e.from), to: this.id(e.to), ...(named.has(e) ? { id: e.id! } : {}),
      })), taken);
      const more = this.out.edges.filter((e, i) => writable(e) && !named.has(e) && read[i]!.id !== e.id);
      if (more.length === 0) return named;
      for (const e of more) named.add(e);
    }
  }

  id(id: string): string {
    return this.ids.get(id) ?? id;
  }

  node(node: DataNode, indent: string): void {
    const outline: Outline = node.outline ?? 'rect';
    const nearest = typeof outline === 'string' ? getOwn(NEAREST, outline) : undefined;
    if (nearest !== undefined) {
      this.out.warnings.add('Mermaid has no BPMN figures; events were written as circles, gateways as diamonds without their markers, and subprocesses as rounded rectangles.');
    }
    const brackets = typeof outline === 'string' ? getOwn(BRACKETS, nearest ?? outline) : undefined;
    if (brackets === undefined) {
      this.out.warnings.add('Mermaid has no bracket shape for some outlines; they were written as rectangles.');
    }
    const [open, close] = brackets ?? BRACKETS.rect!;
    this.lines.push(`${indent}${this.id(node.id)}${open}${mermaidText(nodeLines(node, this.out.warnings, 'Mermaid'))}${close}`);
  }

  cluster(c: Cluster, indent: string): void {
    const title = [c.label, ...(c.rows ?? []).map(rowText)].filter((l) => l !== undefined);
    this.lines.push(`${indent}subgraph ${this.id(c.id)}${title.length > 0 ? ` [${mermaidText(title)}]` : ''}`);
    for (const id of c.nodes) this.node(this.out.byId.get(id)!, `${indent}  `);
    for (const child of c.clusters) this.cluster(child, `${indent}  `);
    this.lines.push(`${indent}end`);
  }

  link(edge: DataEdge): string {
    const { markerStart, markerEnd, dash, width } = edgeStyleIn(this.out, edge);
    const head = (m: typeof markerEnd) => {
      const key = markerKey(m, (w) => this.out.warnings.add(w));
      if (key === undefined) return '';
      if (key === 'circle') return 'o';
      if (key !== 'arrow') this.out.warnings.add('Mermaid flowchart links end in arrows or circles; other ends were written as arrows.');
      return '>';
    };
    const end = head(markerEnd);
    let start = head(markerStart ?? null);
    if (start !== '' && start !== end) {
      this.out.warnings.add('Mermaid draws a link\'s two heads alike; some ends were changed.');
      start = '';
    }
    const body = dashed(dash) ? '-.-' : (width ?? 0) >= 3 ? '==' : '--';
    const tail = end === '' ? (body === '--' ? '-' : body === '==' ? '=' : '') : end;
    return `${start === '>' ? '<' : start}${body}${tail}`;
  }

  edges(): void {
    for (const e of this.out.edges) {
      const label = e.label !== undefined && e.label !== '' ? `|${mermaidText([e.label])}|` : '';
      const id = this.named.has(e) ? `${e.id!}@` : '';
      this.lines.push(`  ${this.id(e.from)} ${id}${this.link(e)}${label} ${this.id(e.to)}`);
    }
  }

  styles(): void {
    const { out, lines } = this;
    const base = nodeStyleIn(out);
    lines.push(`  classDef default ${styleProps(base)}`);
    const byProps = new Map<string, string[]>();
    for (const n of out.page.data.nodes) {
      const props = styleProps(changed(nodeStyleIn(out, n), base));
      if (props === '') continue;
      const ids = byProps.get(props);
      if (ids !== undefined) ids.push(this.id(n.id));
      else byProps.set(props, [this.id(n.id)]);
    }
    [...byProps].forEach(([props, ids], i) => lines.push(`  classDef s${i + 1} ${props}`, `  class ${ids.join(',')} s${i + 1}`));
    const visit = (c: Cluster) => {
      const props = c.style !== undefined ? styleProps(c.style) : '';
      if (props !== '') lines.push(`  style ${this.id(c.id)} ${props}`);
      c.clusters.forEach(visit);
    };
    out.clusters.forEach(visit);
    if (out.edges.length === 0) return;
    const edge = edgeStyleIn(out);
    // The reader lays `linkStyle default` over each link's own line, so a default dash would hide a dotted link's.
    const defaultDash = dashed(edge.dash);
    lines.push(`  linkStyle default ${[
      `stroke:${hexColor(edge.stroke)}`, `color:${hexColor(edge.label)}`,
      edge.width !== undefined ? `stroke-width:${px(edge.width)}` : null,
      defaultDash ? `stroke-dasharray:${dashText(edge.dash)}` : null,
    ].filter((p) => p !== null).join(',')}`);
    out.edges.forEach((e, i) => {
      const own = changed(edgeStyleIn(out, e), edge);
      const props = [
        own.stroke !== undefined ? `stroke:${hexColor(own.stroke)}` : null,
        own.label !== undefined ? `color:${hexColor(own.label)}` : null,
        own.width !== undefined ? `stroke-width:${px(own.width)}` : null,
        own.dash !== undefined && (defaultDash || !deepEqual(own.dash, DOTTED_DASH)) ? `stroke-dasharray:${dashText(own.dash)}` : null,
      ].filter((p) => p !== null);
      if (props.length > 0) lines.push(`  linkStyle ${i} ${props.join(',')}`);
    });
  }
}

/** Writes the page `opts.page` names, else the first, as a Mermaid flowchart. */
export function writeFlowchart(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'Mermaid', FLOWCHART_COVERAGE);
  if (out === null) return { text: 'flowchart TD\n', warnings: [] };
  const w = new MermaidWriter(out);
  const { page } = out;
  warnPools(out);
  if (page.name !== undefined) w.lines.push('---', `title: ${JSON.stringify(page.name)}`, '---');
  w.lines.push(`flowchart ${HEADER[page.direction ?? 'down']}`);
  for (const n of out.nodes) w.node(n, '  ');
  for (const c of out.clusters) w.cluster(c, '  ');
  w.edges();
  w.styles();
  return { text: `${w.lines.join('\n')}\n`, warnings: out.warnings.all() };
}
