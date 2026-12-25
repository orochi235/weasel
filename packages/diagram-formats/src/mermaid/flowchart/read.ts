/**
 * A Mermaid flowchart as a one-page document: subgraphs as containers, and
 * `classDef`, `class`, `style`, and `linkStyle` as the items' own colors.
 * Mermaid holds no geometry, so the page is laid out on import.
 */
import type { MarkerRef } from '@weasel-js/core';
import type { DataContainer, DataEdge, DataNode, EdgeStyle, LayoutDirection, Outline } from '@weasel-js/diagram';
import type { ImportResult } from '../../document';
import { Membership, graphPage } from '../../graphRead';
import { readPageName } from '../common/lines';
import { MERMAID_DASH, StyleSheet, dashOf, mermaidColor, strokeWidthOf, styleBag } from '../common/styles';
import { labelLines, textLines } from '../common/text';
import type { LinkHead, MermaidShape } from './lex';
import { parseFlowchart, type MermaidLink, type MermaidNodeRef, type MermaidStmt, type StyleProps } from './parse';
import { bagOf, freshId, getOwn, vocabulary, Warnings } from '@weasel-js/registry';

const DIRECTIONS: Readonly<Record<string, LayoutDirection>> = {
  TB: 'down', TD: 'down', BT: 'up', LR: 'right', RL: 'left', V: 'down', '^': 'up', '>': 'right', '<': 'left',
};

export const SHAPE_OUTLINES: Readonly<Partial<Record<MermaidShape, Outline>>> = {
  rect: 'rect', rounded: 'roundRect', stadium: 'stadium', circle: 'ellipse', 'double-circle': 'doubleEllipse', diamond: 'diamond',
  cylinder: 'cylinder',
  hexagon: 'hexagon', 'lean-right': 'parallelogram', 'lean-left': 'parallelogram', trapezoid: 'trapezoid', 'inv-trapezoid': 'trapezoid',
};

const META_OUTLINES: Readonly<Record<string, Outline>> = {
  rect: 'rect', rectangle: 'rect', proc: 'rect', process: 'rect', rounded: 'roundRect', event: 'roundRect', stadium: 'stadium',
  pill: 'stadium', terminal: 'stadium', circle: 'ellipse', circ: 'ellipse', 'dbl-circ': 'doubleEllipse', 'double-circle': 'doubleEllipse',
  cyl: 'cylinder', cylinder: 'cylinder', db: 'cylinder', database: 'cylinder', doc: 'document', document: 'document',
  cloud: 'cloud', tri: 'triangle', triangle: 'triangle', extract: 'triangle',
  diam: 'diamond', diamond: 'diamond', decision: 'diamond', question: 'diamond', hex: 'hexagon', hexagon: 'hexagon',
  prepare: 'hexagon', 'lean-r': 'parallelogram', 'lean-right': 'parallelogram', 'in-out': 'parallelogram',
  'lean-l': 'parallelogram', 'lean-left': 'parallelogram', 'out-in': 'parallelogram', 'trap-b': 'trapezoid',
  trapezoid: 'trapezoid', priority: 'trapezoid', 'trap-t': 'trapezoid', 'inv-trapezoid': 'trapezoid', manual: 'trapezoid',
};

/** The fields of a node's `@{ … }` metadata a diagram is read from. */
export const META_KEYS = vocabulary({ shape: 'read', label: 'read' });

/** Shapes, bracketed and named in metadata, whose outline is the mirror image of the one they read as. */
const MIRRORED: ReadonlySet<string> = new Set(['lean-left', 'inv-trapezoid', 'lean-l', 'out-in', 'trap-t', 'manual']);

/** Warns, through `warnings`, where the shape `name` reads as its mirror image. */
export function warnMirrored(name: string, warnings: Warnings): void {
  if (MIRRORED.has(name)) warnings.list('Mermaid shapes read as their mirror images', name);
}

/** The dash a dotted link draws. */
export const DOTTED_DASH = MERMAID_DASH;

interface NodeDraft { lines: string[]; outline: Outline; classes: string[] }
/** What a reference resolved to: a node, or a subgraph (`container`), by its id in the file. */
interface Item { id: string; container: boolean }
interface EdgeDraft { edge: DataEdge; index: number; from: Item; to: Item }

/** The style key of a subgraph's container, apart from a node of its id; no id holds a line break. */
const containerKey = (id: string) => `${id}\n`;


class MermaidReader {
  readonly warnings = new Warnings();
  readonly membership = new Membership(this.warnings, 'Mermaid');
  readonly nodes = new Map<string, NodeDraft>();
  readonly edges: EdgeDraft[] = [];
  readonly subgraphs = new Map<string, string | undefined>();
  readonly styles = new StyleSheet(this.warnings);
  readonly linkStyles = new Map<number | 'default', StyleProps>();
  accTitle: string | undefined;
  accDescr: string | undefined;
  links = 0;

  constructor(
    readonly subgraphIds: ReadonlySet<string>, readonly edgeIds: ReadonlySet<string>,
    /** The ids given subgraphs a file names none for. */
    readonly anonymous: ReadonlyMap<MermaidStmt, string>,
  ) {}

  /**
   * Reads a reference and answers what it names: a subgraph where it is a plain reference to a subgraph's id, else a
   * node, which a shape or metadata always makes it. `id@{ … }` names a link's metadata, and nothing, only in a
   * statement with no links (`endpoint` false); as a link's end it is a node. An inline class goes to that item alone.
   */
  mention(ref: MermaidNodeRef, cluster: string | null, endpoint: boolean): Item | null {
    if (!endpoint && this.edgeIds.has(ref.id) && ref.shape === undefined && ref.meta !== undefined) {
      this.warnings.add('Mermaid edge metadata was dropped.');
      return null;
    }
    if (this.subgraphIds.has(ref.id) && ref.shape === undefined && ref.meta === undefined) {
      for (const c of ref.classes) this.styles.assign(containerKey(ref.id), c);
      return { id: ref.id, container: true };
    }
    let draft = this.nodes.get(ref.id);
    if (draft === undefined) {
      draft = { lines: [ref.id], outline: 'rect', classes: [] };
      this.nodes.set(ref.id, draft);
    }
    this.membership.place(ref.id, cluster);
    if (ref.shape !== undefined) {
      draft.lines = textLines(ref.text ?? '');
      draft.outline = this.outline(SHAPE_OUTLINES[ref.shape], ref.shape);
      warnMirrored(ref.shape, this.warnings);
    }
    if (ref.meta !== undefined) this.meta(ref.meta, draft);
    for (const c of ref.classes) this.styles.assign(ref.id, c);
    return { id: ref.id, container: false };
  }

  meta(pairs: Readonly<Record<string, string>>, draft: NodeDraft): void {
    const meta = bagOf(META_KEYS, Object.entries(pairs), (v) => v, this.warnings, 'Mermaid node metadata a diagram does not hold was dropped');
    const shape = meta.get('shape');
    if (shape !== undefined) {
      draft.outline = this.outline(getOwn(META_OUTLINES, shape), shape);
      warnMirrored(shape, this.warnings);
    }
    const label = meta.get('label');
    if (label !== undefined) draft.lines = textLines(label);
  }

  outline(outline: Outline | undefined, name: string): Outline {
    if (outline !== undefined) return outline;
    this.warnings.list('Mermaid shapes read as rectangles', name);
    return 'rect';
  }

  /** A `class` statement's: it names an id, so it applies to a node and a subgraph of that id alike. */
  addClass(id: string, name: string): void {
    this.styles.assign(id, name);
    this.styles.assign(containerKey(id), name);
  }

  marker(head: LinkHead | undefined): MarkerRef | null {
    if (head === undefined) return null;
    if (head === 'o') return 'circle';
    if (head === 'x') this.warnings.add('Mermaid cross ends read as arrows.');
    return 'arrow';
  }

  /** `id` is the link's own, for the first edge it makes. */
  link(link: MermaidLink, from: Item, to: Item, id?: string): void {
    const index = this.links++;
    if (link.stroke === 'invisible') {
      this.warnings.add('Mermaid invisible links were dropped.');
      return;
    }
    const start = this.marker(link.start);
    const end = this.marker(link.end);
    const colors: Partial<EdgeStyle> = {
      ...(link.stroke === 'dotted' ? { dash: [...DOTTED_DASH] } : {}),
      ...(link.stroke === 'thick' ? { width: 3 } : {}),
      ...(start !== null ? { markerStart: start } : {}),
      ...(end !== 'arrow' ? { markerEnd: end } : {}),
    };
    const label = link.text === undefined ? [] : labelLines(link.text);
    this.edges.push({
      edge: {
        ...(id !== undefined ? { id } : {}), from: from.id, to: to.id,
        ...(label.length > 0 ? { label: label.join('\n') } : {}), ...(Object.keys(colors).length > 0 ? { colors } : {}),
      },
      index, from, to,
    });
  }

  walk(stmts: readonly MermaidStmt[], cluster: string | null): void {
    for (const s of stmts) {
      if (s.kind === 'chain') {
        const endpoint = s.links.length > 0;
        const items = s.groups.map((g) => g.flatMap((ref) => this.mention(ref, cluster, endpoint) ?? []));
        s.links.forEach((link, k) => {
          let id = link.id;
          for (const from of items[k]!) {
            for (const to of items[k + 1]!) {
              this.link(link, from, to, id);
              id = undefined;
            }
          }
        });
      } else if (s.kind === 'subgraph') {
        const id = this.anonymous.get(s) ?? s.id;
        this.membership.openCluster(id, cluster);
        if (!this.subgraphs.has(id)) this.subgraphs.set(id, s.title);
        else this.warnings.list('Mermaid subgraphs declared twice were joined under the first, its title and place kept', id);
        this.walk(s.stmts, id);
      } else if (s.kind === 'direction') {
        this.warnings.add('Mermaid subgraph directions were dropped; the page runs one way.');
      } else if (s.kind === 'classDef') {
        this.styles.classDef(s.names, s.props);
      } else if (s.kind === 'class') {
        for (const id of s.ids) this.addClass(id, s.className);
      } else if (s.kind === 'style') {
        this.styles.style(s.id, s.props);
        this.styles.style(containerKey(s.id), s.props);
      } else if (s.kind === 'linkStyle') {
        if (s.curve !== undefined) this.warnings.add('Mermaid link curves (linkStyle … interpolate) were dropped.');
        styleBag([s.props], this.warnings);
        for (const i of s.indexes === 'default' ? ['default' as const] : s.indexes) {
          this.linkStyles.set(i, [...(this.linkStyles.get(i) ?? []), ...s.props]);
        }
      } else if (s.kind === 'acc') {
        if (s.of === 'title') this.accTitle = s.text;
        else this.accDescr = s.text;
      } else {
        this.warnings.list('Mermaid statements a diagram does not hold were dropped', s.keyword);
      }
    }
  }
}


function edgeColors(base: Partial<EdgeStyle> | undefined, props: StyleProps, warnings: Warnings): Partial<EdgeStyle> | undefined {
  if (props.length === 0) return base !== undefined && Object.keys(base).length > 0 ? { ...base } : undefined;
  const own = styleBag([props], warnings);
  const stroke = mermaidColor(own.get('stroke'), warnings);
  const label = mermaidColor(own.get('color'), warnings);
  const width = strokeWidthOf(own.get('stroke-width'), warnings);
  const dash = dashOf(own.get('stroke-dasharray'), warnings);
  const colors: Partial<EdgeStyle> = {
    ...base, ...(stroke !== undefined ? { stroke } : {}), ...(label !== undefined ? { label } : {}),
    ...(width !== undefined ? { width } : {}), ...(dash !== undefined ? { dash } : {}),
  };
  return Object.keys(colors).length > 0 ? colors : undefined;
}

function edgeIdsOf(stmts: readonly MermaidStmt[], out = new Set<string>()): Set<string> {
  for (const s of stmts) {
    if (s.kind === 'subgraph') edgeIdsOf(s.stmts, out);
    if (s.kind === 'chain') for (const l of s.links) if (l.id !== undefined) out.add(l.id);
  }
  return out;
}

function subgraphIdsOf(stmts: readonly MermaidStmt[], out = new Set<string>()): Set<string> {
  for (const s of stmts) if (s.kind === 'subgraph') subgraphIdsOf(s.stmts, s.anonymous ? out : out.add(s.id));
  return out;
}

/** Every id the file names: its nodes', its links', and its named subgraphs'. */
function namedIdsOf(stmts: readonly MermaidStmt[], out = new Set<string>()): Set<string> {
  for (const s of stmts) {
    if (s.kind === 'subgraph') namedIdsOf(s.stmts, s.anonymous ? out : out.add(s.id));
    if (s.kind === 'chain') {
      for (const g of s.groups) for (const ref of g) out.add(ref.id);
      for (const l of s.links) if (l.id !== undefined) out.add(l.id);
    }
  }
  return out;
}

/** An id for each subgraph declared by a title holding whitespace: its title where that is free, else the first free
 *  `title-n`, free of every id the file names. */
function anonymousIdsOf(stmts: readonly MermaidStmt[]): Map<MermaidStmt, string> {
  const taken = namedIdsOf(stmts);
  const out = new Map<MermaidStmt, string>();
  const visit = (list: readonly MermaidStmt[]): void => {
    for (const s of list) {
      if (s.kind !== 'subgraph') continue;
      if (s.anonymous) {
        const id = freshId(s.id, taken, { bare: true });
        taken.add(id);
        out.set(s, id);
      }
      visit(s.stmts);
    }
  };
  visit(stmts);
  return out;
}

/** Container ids for subgraphs: each its own, else, where a node has that id too, the first free `id-n`. */
function subgraphContainerIds(subgraphs: readonly string[], nodes: ReadonlyMap<string, unknown>): Map<string, string> {
  const taken = new Set([...nodes.keys(), ...subgraphs]);
  const out = new Map<string, string>();
  for (const id of subgraphs) {
    const pick = nodes.has(id) ? freshId(id, taken) : id;
    taken.add(pick);
    out.set(id, pick);
  }
  return out;
}

/** Reads a Mermaid flowchart into a one-page document, its `notation` unset. Throws, naming the line, on text that is not one. */
export function readFlowchart(text: string): ImportResult {
  const chart = parseFlowchart(text);
  const r = new MermaidReader(subgraphIdsOf(chart.stmts), edgeIdsOf(chart.stmts), anonymousIdsOf(chart.stmts));
  r.walk(chart.stmts, null);
  for (const i of r.linkStyles.keys()) {
    if (i !== 'default' && i >= r.links) r.warnings.list('Mermaid linkStyle numbers that match no link were dropped', String(i));
  }
  const name = readPageName({ ...chart, ...(r.accTitle !== undefined ? { accTitle: r.accTitle } : {}), ...(r.accDescr !== undefined ? { accDescr: r.accDescr } : {}) }, r.warnings);
  const nodes: DataNode[] = [...r.nodes].map(([id, d]) => {
    const colors = r.styles.colorsOf(id);
    return { id, lines: d.lines, outline: d.outline, ...(colors !== undefined ? { colors } : {}) };
  });
  const containerIds = subgraphContainerIds([...r.subgraphs.keys()], r.nodes);
  const end = (item: Item) => (item.container ? containerIds.get(item.id) ?? item.id : item.id);
  const edges = r.edges.map(({ edge, index, from, to }) => {
    const classes = edge.id !== undefined ? r.styles.classPropsOf(edge.id) : [];
    const props = [...classes, ...(r.linkStyles.get('default') ?? []), ...(r.linkStyles.get(index) ?? [])];
    const colors = edgeColors(edge.colors, props, r.warnings);
    const { colors: _c, ...own } = edge;
    const rest = { ...own, from: end(from), to: end(to) };
    return colors !== undefined ? { ...rest, colors } : rest;
  });
  const containers: DataContainer[] = [...r.subgraphs].map(([id, title]) => {
    const members = r.membership.members(id, containerIds);
    const colors = r.styles.colorsOf(containerKey(id), false);
    return {
      id: containerIds.get(id)!, role: 'container', label: title !== undefined ? labelLines(title).join('\n') : id,
      ...(members.length > 0 ? { members } : {}),
      ...(colors !== undefined ? { colors } : {}),
    };
  });
  const direction = getOwn(DIRECTIONS, chart.direction);
  if (direction === undefined) r.warnings.list('Mermaid flowchart directions it does not know were read as top to bottom', chart.direction);
  const page = graphPage({
    ...(name !== undefined ? { name } : {}),
    ...(direction !== undefined ? { direction } : {}),
    nodes, edges, containers,
  });
  return { document: { pages: [page] }, warnings: r.warnings.all() };
}
