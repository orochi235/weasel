/**
 * A Mermaid block diagram as a one-page document laid out by `grid`: blocks
 * as nodes in the flowchart's shapes, nested `block … end` groups as
 * containers, and `columns`, spans, and `space`s as the page layout's grid.
 */
import type { MarkerRef } from '@weasel-js/paint';
import { Warnings } from '@weasel-js/registry';
import type { DataContainer, DataEdge, DataNode, EdgeStyle, GridOptions, Outline } from '@weasel-js/diagram';
import type { ImportResult, PageLayout } from '../../document';
import { IdMint, graphPage } from '../../graphRead';
import { lineError } from '../../lineError';
import { readPageName } from '../common/lines';
import { StyleSheet } from '../common/styles';
import { labelLines, textLines } from '../common/text';
import { SHAPE_OUTLINES, warnMirrored } from '../flowchart/read';
import { parseBlockDiagram, type BlockItem, type BlockLink, type BlockStmt } from './parse';

/** Between a block diagram's columns, and its rows. */
export const BLOCK_GAPS = { nodeGap: 24, rankGap: 40 } as const;

/** The id an anonymous `block … end` reads as, numbered from 1 past the ids the diagram names. */
const ANONYMOUS_GROUP = 'block';

interface Grid { columns: Map<string, number>; spans: Map<string, number>; skips: Map<string, number> }

class BlockReader {
  readonly warnings = new Warnings();
  readonly styles = new StyleSheet(this.warnings);
  readonly nodes = new Map<string, { lines: string[]; outline: Outline }>();
  readonly groups = new Map<string, string[]>();
  readonly edges: DataEdge[] = [];
  readonly grid: Grid = { columns: new Map(), spans: new Map(), skips: new Map() };
  top: number | undefined;

  constructor(readonly groupIds: ReadonlySet<string>, readonly mint: IdMint) {}

  /** Declares `item`, a new one as the next of `members`, its shape and text when it gives them. */
  block(item: BlockItem, members: string[]): void {
    let node = this.nodes.get(item.id);
    if (node === undefined) {
      node = { lines: [item.id], outline: 'rect' };
      this.nodes.set(item.id, node);
      members.push(item.id);
    }
    if (item.text !== undefined) node.lines = textLines(item.text);
    if (item.shape === 'arrow') {
      node.outline = 'rect';
      this.warnings.add('Mermaid block arrows read as rectangles; their directions were dropped.');
    } else if (item.shape !== undefined) {
      node.outline = SHAPE_OUTLINES[item.shape] ?? this.unknownShape(item.shape);
      warnMirrored(item.shape, this.warnings);
    }
    const span = this.checkCount(item.span);
    if (span > 1) this.grid.spans.set(item.id, span);
    else if (span === 1) this.grid.spans.delete(item.id);
  }

  /** `n`, or 0 for none, with a warning for a 0 given, which no grid count may be. */
  checkCount(n: number | undefined): number {
    if (n === 0) this.warnings.add('Mermaid block column counts and spans are whole numbers from 1; those of 0 were dropped.');
    return n ?? 0;
  }

  unknownShape(name: string): Outline {
    this.warnings.list('Mermaid shapes read as rectangles', name);
    return 'rect';
  }

  link(link: BlockLink, from: string, to: string): void {
    const colors: Partial<EdgeStyle> = {
      ...(link.stroke === 'dotted' ? { dash: [4, 4] } : {}),
      ...(link.stroke === 'thick' ? { width: 3 } : {}),
      ...(link.start ? { markerStart: 'arrow' as MarkerRef } : {}),
      ...(!link.end ? { markerEnd: null } : {}),
    };
    const label = link.text === undefined ? [] : labelLines(link.text);
    this.edges.push({ from, to, ...(label.length > 0 ? { label: label.join('\n') } : {}), ...(Object.keys(colors).length > 0 ? { colors } : {}) });
  }

  /** Reads `stmts` into `level`, whose items in order are `members`. */
  walk(stmts: readonly BlockStmt[], level: string | null, members: string[]): void {
    let skip = 0;
    for (const s of stmts) {
      if (s.kind === 'items') {
        for (const item of s.items) {
          if (item.kind === 'space') {
            skip += item.n;
            continue;
          }
          if (this.groupIds.has(item.id)) throw lineError('Mermaid', s.line, `"${item.id}" already names a group`);
          const fresh = !this.nodes.has(item.id);
          this.block(item, members);
          if (fresh && skip > 0) {
            this.grid.skips.set(item.id, skip);
            skip = 0;
          }
        }
      } else if (s.kind === 'links') {
        for (const end of s.ends) {
          if (this.groupIds.has(end.id)) continue;
          const fresh = !this.nodes.has(end.id);
          this.block(end, members);
          if (fresh && skip > 0) {
            this.grid.skips.set(end.id, skip);
            skip = 0;
          }
        }
        for (const [k, link] of s.links.entries()) this.link(link, s.ends[k]!.id, s.ends[k + 1]!.id);
      } else if (s.kind === 'group') {
        const id = s.id ?? this.mint.next(ANONYMOUS_GROUP);
        if (this.groups.has(id)) throw lineError('Mermaid', s.line, `"${id}" already names a group`);
        const inner: string[] = [];
        this.groups.set(id, inner);
        members.push(id);
        if (skip > 0) this.grid.skips.set(id, skip);
        skip = 0;
        if (this.checkCount(s.span) > 1) this.grid.spans.set(id, s.span!);
        this.walk(s.stmts, id, inner);
      } else if (s.kind === 'columns') {
        const n = this.checkCount(s.n) > 0 ? s.n : undefined;
        if (level === null) this.top = n;
        else if (n !== undefined) this.grid.columns.set(level, n);
        else this.grid.columns.delete(level);
      } else if (s.kind === 'style') this.styles.statement(s.text);
      else this.warnings.list('Mermaid statements a diagram does not hold were dropped', s.keyword);
    }
    if (skip > 0) this.warnings.add('Mermaid spaces after the last block in a row of blocks were dropped.');
    if (members.some((id, i) => !this.holdsBlock(id) && members.slice(i + 1).some((m) => this.holdsBlock(m)))) {
      this.warnings.add('Mermaid block groups holding no blocks stand after the blocks beside them; they were moved there.');
    }
  }

  /** Whether `id` is a block, or a group with one inside at any depth. */
  holdsBlock(id: string): boolean {
    return this.nodes.has(id) || (this.groups.get(id)?.some((m) => this.holdsBlock(m)) ?? false);
  }

  /** The page layout's grid, with only what was given. */
  layout(): PageLayout {
    const { columns, spans, skips } = this.grid;
    const grid: GridOptions = {
      ...(this.top !== undefined ? { columns: this.top } : {}),
      ...(columns.size > 0 ? { clusterColumns: Object.fromEntries(columns) } : {}),
      ...(spans.size > 0 ? { spans: Object.fromEntries(spans) } : {}),
      ...(skips.size > 0 ? { skips: Object.fromEntries(skips) } : {}),
    };
    return { name: 'grid', options: { ...BLOCK_GAPS, grid } };
  }
}

/** The ids `stmts` name: every block's and link end's, and the groups' apart. */
function namedIds(stmts: readonly BlockStmt[], out = { all: new Set<string>(), groups: new Set<string>() }) {
  for (const s of stmts) {
    if (s.kind === 'items') for (const item of s.items) if (item.kind === 'block') out.all.add(item.id);
    if (s.kind === 'links') for (const end of s.ends) out.all.add(end.id);
    if (s.kind === 'group' && s.id !== undefined) {
      out.all.add(s.id);
      out.groups.add(s.id);
    }
    if (s.kind === 'group') namedIds(s.stmts, out);
  }
  return out;
}

/** Reads a Mermaid block diagram into a one-page document of `notation` `'block'`, laid out by `grid`. Throws, naming
 *  the line, on text that is not one, or on a group's id given twice or to a block. */
export function readBlockDiagram(text: string): ImportResult {
  const { source, stmts } = parseBlockDiagram(text);
  const named = namedIds(stmts);
  const r = new BlockReader(named.groups, new IdMint(named.all));
  r.walk(stmts, null, []);
  const nodes: DataNode[] = [...r.nodes].map(([id, n]) => {
    const colors = r.styles.colorsOf(id);
    return { id, lines: n.lines, outline: n.outline, ...(colors !== undefined ? { colors } : {}) };
  });
  const containers: DataContainer[] = [...r.groups].map(([id, members]) => {
    const colors = r.styles.colorsOf(id, false);
    return { id, role: 'container', ...(members.length > 0 ? { members } : {}), ...(colors !== undefined ? { colors } : {}) };
  });
  const name = readPageName(source, r.warnings);
  const page = graphPage({ ...(name !== undefined ? { name } : {}), nodes, edges: r.edges, containers });
  return { document: { pages: [{ ...page, layout: r.layout(), notation: 'block' }] }, warnings: r.warnings.all() };
}
