/** One graph page as a Mermaid architecture diagram: containers as groups, shapes as services, dots as junctions. */
import type { DataEdge, DataNode } from '@weasel-js/diagram';
import type { DiagramDocument, ExportResult, WriteOptions } from '../../document';
import { edgeStyleIn, graphOut, nodeLines, type Cluster, type GraphOut } from '../../graphWrite';
import { arrowHead, dropEndLabels } from '../common/styles';
import { ACC_WORDS, titleLines } from '../common/lines';
import { mermaidEscaped, mermaidIds, oneLine } from '../common/text';
import type { ArchSide } from './parse';
import { ICON_OUTLINES, SIDE_PORTS } from './read';

const OUTLINE_ICONS = new Map(Object.entries(ICON_OUTLINES).map(([icon, outline]) => [outline, icon]));
/** An id the reader takes: word characters and hyphens. */
const ARCH_ID = /^[\p{L}\p{N}_][\p{L}\p{N}_-]*$/u;

const PORT_SIDES = new Map(Object.entries(SIDE_PORTS).map(([side, port]) => [port, side as ArchSide]));

/** `line` less the spaces at its ends, which the reader trims; `warn` hears when that drops any. */
function trimmed(line: string, warn: (m: string) => void): string {
  const out = line.trim();
  if (out !== line) warn('Mermaid architecture titles hold no spaces at the ends of a line; they were dropped.');
  return out;
}

/** A title's text as Mermaid's brackets hold it: one line. */
const oneTitle = (text: string, warn: (m: string) => void): string => trimmed(oneLine(text, 'architecture', warn), warn);

/** A title as Mermaid's brackets hold it: escaped, its closing brackets spelled as entities, its lines joined by `<br>`. */
const title = (lines: readonly string[]): string => mermaidEscaped(lines, { also: /\]/g });

class ArchWriter {
  readonly lines: string[] = [];
  readonly ids: Map<string, string>;
  /** Each cluster's id and the cluster it is in. */
  readonly parent = new Map<string, string>();
  readonly clusters = new Map<string, Cluster>();

  constructor(readonly out: GraphOut) {
    this.ids = mermaidIds([...out.page.data.nodes.map((n) => n.id), ...out.clusterIds], { unicode: true, reserved: ACC_WORDS, id: ARCH_ID });
    const visit = (c: Cluster, parent: string | undefined) => {
      this.clusters.set(c.id, c);
      if (parent !== undefined) this.parent.set(c.id, parent);
      for (const n of c.nodes) this.parent.set(n, c.id);
      for (const k of c.clusters) visit(k, c.id);
    };
    for (const c of out.clusters) visit(c, undefined);
  }

  id(id: string): string {
    return this.ids.get(id) ?? id;
  }

  in(id: string): string {
    const p = this.parent.get(id);
    return p === undefined ? '' : ` in ${this.id(p)}`;
  }

  group(c: Cluster): void {
    this.lines.push(`  group ${this.id(c.id)}${c.label !== undefined ? `[${title([oneTitle(c.label, (m) => this.out.warnings.add(m))])}]` : ''}${this.in(c.id)}`);
    for (const k of c.clusters) this.group(k);
  }

  node(n: DataNode): void {
    const text = nodeLines(n, this.out.warnings, 'Mermaid');
    if (n.outline === 'start' && text.every((t) => t === '')) {
      this.lines.push(`  junction ${this.id(n.id)}${this.in(n.id)}`);
      return;
    }
    const icon = typeof n.outline === 'string' ? OUTLINE_ICONS.get(n.outline) : undefined;
    if (icon === undefined && n.outline !== undefined && n.outline !== 'roundRect') {
      this.out.warnings.add('Mermaid architecture services wear only its built-in icons; other outlines were dropped.');
    }
    const lines = text.map((t) => trimmed(t, (m) => this.out.warnings.add(m)));
    const named = lines.length === 1 && lines[0] === this.id(n.id) ? '' : `[${title(lines)}]`;
    this.lines.push(`  service ${this.id(n.id)}${icon !== undefined ? `(${icon})` : ''}${named}${this.in(n.id)}`);
  }

  /** An edge's end: a service and its side, or a service directly in a group and `{group}`. Null for a group with no
   *  service directly in it, which `{group}` cannot name: it names the service's own group. */
  end(id: string, port: string | undefined, fallback: ArchSide): string | null {
    const c = this.clusters.get(id);
    const side = PORT_SIDES.get(port ?? '') ?? fallback;
    if (c === undefined) return `${this.id(id)}:${side}`;
    const inside = c.nodes[0];
    return inside === undefined ? null : `${this.id(inside)}{group}:${side}`;
  }

  edge(e: DataEdge): void {
    const style = edgeStyleIn(this.out, e);
    const ports = [e.fromPort ?? e.routedPorts?.from, e.toPort ?? e.routedPorts?.to] as const;
    if (ports.some((p) => p !== undefined && !PORT_SIDES.has(p))) {
      this.out.warnings.add('Mermaid architecture edges meet a service on its n, s, e or w side; other ports were written as its right or left.');
    }
    const from = this.end(e.from, ports[0], 'R');
    const to = this.end(e.to, ports[1], 'L');
    if (from === null || to === null) {
      this.out.warnings.add('Mermaid architecture edges meet a group through a service in it; edges to groups holding no service of their own were dropped.');
      return;
    }
    if (e.label !== undefined && e.label !== '') this.out.warnings.add('Mermaid architecture edges have no labels; they were dropped.');
    const [name, side] = to.split(/:(?=[LRTB]$)/) as [string, string];
    const warn = (m: string) => this.out.warnings.add(m);
    const start = arrowHead(style.markerStart, 'architecture', warn) ? '<' : '';
    const end = arrowHead(style.markerEnd, 'architecture', warn) ? '>' : '';
    this.lines.push(`  ${from} ${start}--${end} ${side}:${name}`);
  }
}

/** Writes the page `opts.page` names, else the first, as a Mermaid architecture diagram. */
export function writeArchitecture(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'Mermaid');
  if (out === null) return { text: 'architecture-beta\n', warnings: [] };
  if (out.page.data.nodes.some((n) => n.at !== undefined)) out.warnings.add('Mermaid holds no positions; the page is laid out again when read.');
  if (out.page.direction !== undefined && out.page.direction !== 'right') out.warnings.add('Mermaid architecture diagrams have no direction; they read back running right.');
  const w = new ArchWriter(out);
  w.lines.push(...titleLines(out.page.name), 'architecture-beta');
  for (const c of out.clusters) w.group(c);
  for (const n of out.page.data.nodes) w.node(n);
  for (const e of out.edges) w.edge(e);
  dropEndLabels(out.edges, 'architecture diagrams', (m) => out.warnings.add(m));
  const { nodes, containers = [] } = out.page.data;
  if ([...nodes, ...containers].some((n) => n.colors !== undefined) || out.edges.some((e) => e.colors?.stroke !== undefined || e.colors?.label !== undefined || e.colors?.width !== undefined || e.colors?.dash !== undefined)) {
    out.warnings.add('Mermaid architecture diagrams have no styles; colors were dropped.');
  }
  return { text: `${w.lines.join('\n')}\n`, warnings: out.warnings.all() };
}
