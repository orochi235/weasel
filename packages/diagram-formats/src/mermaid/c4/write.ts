/** One graph page as a Mermaid C4 diagram: shapes as elements by their `<<kind>>` row, containers as boundaries. */
import type { DataEdge, DataNode, EdgeStyle, NodeStyle, Outline, RowTextStyle } from '@weasel-js/diagram';
import type { DiagramDocument, ExportResult, WriteOptions } from '../../document';
import { trimmedLine } from '../../graphRead';
import { edgeStyleIn, graphOut, hexColor, nodeLines, type Cluster, type GraphOut } from '../../graphWrite';
import { drawnRows, rowText } from '../../rowLines';
import { MERMAID_ROWS, warnPools } from '../common/coverage';
import { arrowHead } from '../common/styles';
import { mermaidIds, mermaidQuoted, oneLine } from '../common/text';
import { deepEqual } from '@weasel-js/registry';
import { C4_COVERAGE } from './coverage';
import { elementParts, hasTechnology, macroOf, outlineOf, roleOf, smallLines, type C4Kind } from './kinds';
import { C4_HEADERS } from './parse';
import { BOUNDARY_TYPES, C4_NOTATIONS } from './read';

const BY_TYPE = new Map(Object.entries(BOUNDARY_TYPES).filter(([, t]) => t !== null).map(([macro, t]) => [t!, macro]));
const REL_WAYS: Readonly<Record<string, string>> = { 'n s': 'U', 's n': 'D', 'w e': 'L', 'e w': 'R' };

/** A color argument as hex where it reads as one, in quotes, its own quotes made single. */
const quoted = (s: string): string => `"${hexColor(s).replace(/"/g, "'")}"`;

/** Positional arguments, the first `bare` as ids and the rest quoted text, trailing empty ones left off. */
function args(list: readonly (string | undefined)[], bare = 1): string {
  const out = list.map((s) => s ?? '');
  while (out.length > bare + 1 && out.at(-1) === '') out.pop();
  return out.map((s, i) => (i < bare ? s : mermaidQuoted(s))).join(', ');
}

/** Whether a box drawn with `outline` (unset, the plain rectangle a node defaults to) looks as the macro for `kind`
 *  draws it: its own outline, a rectangle for the rounded box systems and containers are, or an actor for a person. */
function drawnAsKind(outline: Outline | undefined, kind: C4Kind): boolean {
  const own = outlineOf(kind);
  const given = outline ?? 'rect';
  return deepEqual(given, own) || (own === 'roundRect' && given === 'rect') || (own === 'person' && given === 'actor');
}

class C4Writer {
  readonly lines: string[] = [];
  readonly ids: Map<string, string>;
  readonly styles: string[] = [];

  constructor(readonly out: GraphOut, readonly deployment: boolean) {
    this.ids = mermaidIds([...out.page.data.nodes.map((n) => n.id), ...out.clusterIds]);
  }

  id(id: string): string {
    return this.ids.get(id) ?? id;
  }

  element(n: DataNode, indent: string): void {
    const { kind, name, technology, description, faces } = elementParts(
      nodeLines(n, this.out.warnings, 'Mermaid'), n.outline, n.style, (m) => this.out.warnings.add(m), n.rows && smallLines(n.rows),
    );
    this.rowFaces(n, faces);
    if (technology !== undefined && !hasTechnology(kind)) this.out.warnings.add('Mermaid C4 people and systems have no technology; it was written into the description.');
    const tech = hasTechnology(kind) ? [technology] : [];
    const desc = !hasTechnology(kind) && technology !== undefined ? trimmedLine(`[${technology}] ${description}`) : description;
    this.lines.push(`${indent}${macroOf(kind)}(${args([this.id(n.id), name, ...tech, desc])})`);
    if (!drawnAsKind(n.outline, kind)) {
      this.out.warnings.add('Mermaid C4 draws an element by its kind; other outlines were dropped.');
    }
    this.colors(n.id, this.out.own.node(n, roleOf(kind)));
  }

  /** Warns of a label row in a face other than the one of `faces`, one a text row, that its part reads back in. */
  rowFaces(n: DataNode, faces: readonly (RowTextStyle | undefined)[]): void {
    const { lost, unless } = MERMAID_ROWS.label.style;
    drawnRows(n).filter((r) => rowText(r) !== undefined).forEach((r, i) => {
      if (r.kind !== 'label' || r.style === undefined || unless(r.style)) return;
      if (!deepEqual(r.style, faces[i], { undefinedAsAbsent: true })) this.out.warnings.add(lost);
    });
  }

  colors(id: string, colors: Partial<NodeStyle> | undefined): void {
    const set = [
      colors?.fill !== undefined ? `$bgColor=${quoted(colors.fill)}` : null,
      colors?.text !== undefined ? `$fontColor=${quoted(colors.text)}` : null,
      colors?.stroke !== undefined ? `$borderColor=${quoted(colors.stroke)}` : null,
    ].filter((s) => s !== null);
    if (set.length > 0) this.styles.push(`  UpdateElementStyle(${this.id(id)}, ${set.join(', ')})`);
  }

  boundary(c: Cluster, indent: string): void {
    const m = /^(.*?)(?: \[([^\]]*)\])?$/s.exec(c.label ?? c.id)!;
    const [title, type] = [m[1]!, m[2]];
    const fixed = type !== undefined && !this.deployment ? BY_TYPE.get(type) : undefined;
    const macro = fixed ?? (this.deployment ? 'Deployment_Node' : 'Boundary');
    if (this.deployment && type !== undefined && BY_TYPE.has(type)) {
      this.out.warnings.add('Mermaid C4 deployment diagrams write every boundary as a deployment node; a system, container, or enterprise boundary comes back as a deployment node of that type.');
    }
    this.lines.push(`${indent}${macro}(${args([this.id(c.id), title, ...(fixed === undefined ? [type] : [])])}) {`);
    for (const id of c.nodes) this.element(this.out.byId.get(id)!, `${indent}  `);
    for (const k of c.clusters) this.boundary(k, `${indent}  `);
    this.lines.push(`${indent}}`);
    this.colors(c.id, c.own);
  }

  rel(e: DataEdge): void {
    const style = edgeStyleIn(this.out, e);
    const warn = (m: string) => this.out.warnings.add(m);
    const start = arrowHead(style.markerStart, 'C4', warn);
    const end = arrowHead(style.markerEnd, 'C4', warn);
    const way = REL_WAYS[`${e.fromPort ?? ''} ${e.toPort ?? ''}`];
    const macro = start && !end ? 'Rel_Back' : start ? 'BiRel' : way !== undefined ? `Rel_${way}` : 'Rel';
    if (!start && !end) this.out.warnings.add('Mermaid C4 relationships always have a head; unmarked edges were written with one.');
    if (start && way !== undefined) this.out.warnings.add('Mermaid C4 has no direction for a two-way or backward relationship; its ports were dropped.');
    if (way === undefined && (e.fromPort !== undefined || e.toPort !== undefined)) {
      this.out.warnings.add('Mermaid C4 relationships run up, down, left or right, from one side to the opposite; other ports were dropped.');
    }
    const m = /^(.*?)(?:(?:^| )\[([^\]]*)\])?$/s.exec(e.label ?? '')!;
    this.lines.push(`  ${macro}(${args([this.id(e.from), this.id(e.to), m[1]!, m[2]], 2)})`);
    this.relColors(e, this.out.own.edge(e));
  }

  relColors(e: DataEdge, colors: Partial<EdgeStyle> | undefined): void {
    const set = [
      colors?.label !== undefined ? `$textColor=${quoted(colors.label)}` : null,
      colors?.stroke !== undefined ? `$lineColor=${quoted(colors.stroke)}` : null,
    ].filter((s) => s !== null);
    if (set.length === 0) return;
    if (this.out.edges.find((d) => d.from === e.from && d.to === e.to) !== e) {
      this.out.warnings.add('Mermaid C4 styles only the first relationship between two elements; colors of the others were dropped.');
      return;
    }
    this.styles.push(`  UpdateRelStyle(${this.id(e.from)}, ${this.id(e.to)}, ${set.join(', ')})`);
  }
}

/** Writes the page `opts.page` names, else the first, as a Mermaid C4 diagram of the kind its `notation` names. */
export function writeC4(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'Mermaid', C4_COVERAGE);
  if (out === null) return { text: 'C4Context\n', warnings: [] };
  warnPools(out);
  const header = C4_HEADERS.find((h) => C4_NOTATIONS[h] === out.page.notation) ?? 'C4Context';
  const w = new C4Writer(out, header === 'C4Deployment');
  w.lines.push(header);
  const title = out.page.name === undefined ? '' : oneLine(out.page.name, 'C4', (m) => out.warnings.add(m)).trim();
  if (title !== '') w.lines.push(`  title ${title}`);
  for (const n of out.nodes) w.element(n, '  ');
  for (const c of out.clusters) w.boundary(c, '  ');
  for (const e of out.edges) w.rel(e);
  w.lines.push(...w.styles);
  return { text: `${w.lines.join('\n')}\n`, warnings: out.warnings.all() };
}
