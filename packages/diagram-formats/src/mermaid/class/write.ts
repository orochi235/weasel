/** One graph page as a Mermaid class diagram: boxes as classes, containers as namespaces, `note` shapes as notes. */
import type { MarkerRef } from '@weasel-js/paint';
import type { DataEdge, DataNode, LayoutDirection } from '@weasel-js/diagram';
import { getOwn } from '@weasel-js/registry';
import type { DiagramDocument, ExportResult, WriteOptions } from '../../document';
import { edgeStyleIn, graphOut, type Cluster, type GraphOut } from '../../graphWrite';
import { warnPools } from '../common/coverage';
import { readsAsStatement, titleLines } from '../common/lines';
import { MERMAID_DASH, dashed, markerKey, styleProps, warnDash } from '../common/styles';
import { mermaidIds, oneLine, spelledBreaks } from '../common/text';
import { labelRows, rowText } from '../../rowLines';
import { CLASS_COVERAGE, UNSTYLED } from './coverage';
import { GENERIC_OPENER } from './read';

const HEADER: Readonly<Record<LayoutDirection, string>> = { down: 'TB', up: 'BT', right: 'LR', left: 'RL' };

/** Text as a class diagram's strings hold it: a `#`, a double quote, a no-break space, line ends, and what `also` matches spelled as the
 *  entities its reader reads. */
function spelled(text: string, also?: RegExp): string {
  if (also === undefined && !/[#"&\r\n\u00a0]/.test(text)) return text;
  const quoted = text.replace(/#/g, '#35;').replace(/"/g, '#quot;').replace(/\u00a0/g, '#160;');
  return spelledBreaks(also === undefined ? quoted : quoted.replace(also, (c) => `#${c.codePointAt(0)};`));
}

/** A class box's parts, from its rows: what is above the first divider, then between, then below the second. */
export function classParts(node: DataNode): { annotations: string[]; name: string; attributes: string[]; methods: string[] } {
  const rows = labelRows(node);
  const sections: string[][] = [[]];
  for (const row of rows) {
    if (row.kind === 'divider') sections.push([]);
    else if (row.kind === 'label') sections.at(-1)!.push(row.text);
    else if (row.kind === 'field') sections.at(-1)!.push(`${row.label} ${row.value}`);
  }
  const [head = [], ...rest] = sections;
  const shaped = (t: string) => /^<<.*>>$/s.test(t);
  // The reader puts a class's name after its annotations, so a head that is all `<<…>>` ends with the name.
  const at = head.some((t) => !shaped(t)) ? head.findIndex((t) => !shaped(t)) : head.length - 1;
  const annotations = head.filter((t, i) => i !== at && shaped(t)).map((t) => t.slice(2, -2));
  const extra = head.filter((t, i) => i > at && !shaped(t));
  const [attributes, methods] = rest.length > 1
    ? [[...extra.filter((m) => !m.includes('(')), ...rest[0]!], [...extra.filter((m) => m.includes('(')), ...rest.slice(1).flat()]]
    : [[...extra, ...rest.flat()].filter((m) => !m.includes('(')), [...extra, ...rest.flat()].filter((m) => m.includes('('))];
  return { annotations, name: head[at] ?? node.id, attributes, methods };
}

/** What makes a generic's brackets read back other than as written: a character the declaration cannot hold, a `<`
 *  whose tilde would read as closing, or a `>` whose tilde would read as opening. */
const UNBALANCING = new RegExp(String.raw`[~[{"]|<(?!${GENERIC_OPENER})|>(?=${GENERIC_OPENER})`, 'u');

/** Whether every `<` in `text` closes, in order, and nothing else does, and every tilde written for one reads back as
 *  it: the reader opens at a `~` before a {@link GENERIC_OPENER} and closes at any other. */
function balanced(text: string): boolean {
  let depth = 0;
  for (const c of text) {
    if (c === '<') depth += 1;
    else if (c === '>' && --depth < 0) return false;
  }
  return depth === 0 && !UNBALANCING.test(text);
}

/** A body line the reader takes as an annotation rather than a member. */
const ANNOTATION = /^<<\s*.+?\s*>>$/s;

/** The ids the reader takes for a class and a namespace, less any holding `--`, which reads as a line. */
const CLASS_ID = /^(?!.*--)[\w-]+$/;
const NAMESPACE_ID = /^(?!.*--)[\w.-]+$/;

const HEADS: Readonly<Record<string, readonly [string, string]>> = {
  'triangle-hollow': ['<|', '|>'], diamond: ['*', '*'], 'diamond-hollow': ['o', 'o'], arrow: ['<', '>'], 'arrow-open': ['<', '>'],
};

/** What a note connector loses when it is written as `note for`, which reads back as a plain dashed line. */
const NOTE_CONNECTOR = 'Mermaid joins a class note to its class by a plain dashed line; note connectors\' labels, end labels, arrowheads, and other lines were dropped.';

/** Whether `e`, a note's connector, is drawn as the one the reader makes of `note for`: dashed as Mermaid dashes, with no
 *  end, label, or end label. */
function readsAsNoteFor(out: GraphOut, e: DataEdge): boolean {
  const style = edgeStyleIn(out, e);
  const text = (t: string | undefined) => t !== undefined && t !== '';
  return dashed(style.dash) && style.dash.length === MERMAID_DASH.length && style.dash.every((d, i) => d === MERMAID_DASH[i])
    && style.markerStart == null && style.markerEnd == null
    && !text(e.label) && !text(e.endLabels?.from) && !text(e.endLabels?.to);
}

/** The end of `e` that is not `id`. */
const otherEnd = (e: DataEdge, id: string): string => (e.from === id ? e.to : e.from);

class ClassWriter {
  readonly lines: string[] = [];
  readonly ids: Map<string, string>;
  readonly notes = new Map<string, DataEdge | null>();

  constructor(readonly out: GraphOut) {
    const classes = mermaidIds(out.page.data.nodes.map((n) => n.id), { id: CLASS_ID });
    this.ids = new Map([...classes, ...mermaidIds([...out.clusterIds], { id: NAMESPACE_ID, reserved: [...classes.values()] })]);
    for (const n of out.page.data.nodes) {
      if (n.outline !== 'note') continue;
      const own = out.edges.filter((e) => e.from === n.id || e.to === n.id);
      // A note's one connector names its class whichever way it runs.
      const to = own.length === 1 ? out.byId.get(otherEnd(own[0]!, n.id)) : undefined;
      const target = to !== undefined && to.outline !== 'note' ? own[0]! : null;
      if (own.length > (target !== null ? 1 : 0)) out.warnings.add('Mermaid notes join one class; their other connectors were dropped.');
      if (target !== null && !readsAsNoteFor(out, target)) out.warnings.add(NOTE_CONNECTOR);
      this.notes.set(n.id, target);
    }
  }

  id(id: string): string {
    return this.ids.get(id) ?? id;
  }

  node(node: DataNode, indent: string): void {
    if (this.notes.has(node.id)) return;
    const { annotations, name, attributes, methods } = classParts(node);
    const id = this.id(node.id);
    const generic = /^([^<>]*)<(.*)>$/.exec(name);
    const head = name === id ? id
      : generic !== null && generic[1] === id && balanced(generic[2]!) ? `${id}~${generic[2]!.replace(/[<>]/g, '~')}~`
        : `${id}["${spelled(name)}"]`;
    const warn = (w: string) => this.out.warnings.add(w);
    const members = [...attributes, ...methods].map((m) => oneLine(m, 'class diagram member', warn).trim());
    const kept = members.filter((m) => m !== '}' && readsAsStatement(m) && !ANNOTATION.test(m));
    if (kept.length < members.length) this.out.warnings.add('Mermaid class members are lines of text; blank ones, and ones it reads as comments, a closing brace, or an annotation, were dropped.');
    const body = [...annotations.map((a) => `<<${oneLine(a, 'class diagram annotation', warn)}>>`), ...kept];
    if (body.length === 0) {
      this.lines.push(`${indent}class ${head}`);
      return;
    }
    this.lines.push(`${indent}class ${head} {`, ...body.map((b) => `${indent}  ${b}`), `${indent}}`);
    if (attributes.some((a) => a.includes('('))) this.out.warnings.add('Mermaid reads a member with parentheses as a method; such attributes read back as methods.');
    if (methods.some((m) => !m.includes('('))) this.out.warnings.add('Mermaid reads a member without parentheses as an attribute; such methods read back as attributes.');
  }

  cluster(c: Cluster, indent: string): void {
    this.lines.push(`${indent}namespace ${this.id(c.id)} {`);
    for (const id of c.nodes) this.node(this.out.byId.get(id)!, `${indent}  `);
    if (c.nodes.some((id) => this.notes.has(id))) this.out.warnings.add('Mermaid class notes stand outside namespaces; notes in one were written at the top level.');
    for (const child of c.clusters) this.cluster(child, `${indent}  `);
    this.lines.push(`${indent}}`);
    if (c.label !== undefined && c.label !== this.id(c.id)) this.out.warnings.add('Mermaid names a namespace by its id; container titles were dropped.');
  }

  head(marker: MarkerRef | null | undefined, side: 0 | 1): string {
    const key = markerKey(marker, (m) => this.out.warnings.add(m));
    if (key === undefined) return '';
    const known = getOwn(HEADS, key);
    if (known === undefined) this.out.warnings.add('Mermaid class diagrams have only UML ends; others were written as arrows.');
    return (known ?? HEADS.arrow!)[side];
  }

  relation(e: DataEdge): string {
    const style = edgeStyleIn(this.out, e);
    const card = (text: string | undefined) => (text !== undefined && text !== '' ? ` "${spelled(text)}"` : '');
    const line = dashed(style.dash) ? '..' : '--';
    warnDash(style.dash, 'class diagram', (m) => this.out.warnings.add(m));
    const drawn = line === '..' ? 'arrow-open' : 'arrow';
    if ([style.markerStart, style.markerEnd].some((m) => (m === 'arrow' || m === 'arrow-open') && m !== drawn)) {
      this.out.warnings.add('Mermaid class relations draw an open arrow on a dashed line and a filled one on a solid line; other arrows were written as their line\'s.');
    }
    const label = e.label !== undefined && e.label !== '' ? ` : ${spelled(e.label)}` : '';
    const arrow = `${this.head(style.markerStart, 0)}${line}${this.head(style.markerEnd, 1)}`;
    return `  ${this.id(e.from)}${card(e.endLabels?.from)} ${arrow}${card(e.endLabels?.to)} ${this.id(e.to)}${label}`;
  }

  noteLines(): void {
    for (const [id, target] of this.notes) {
      // A collapsed note is written open, as the coverage says, so it writes every row, not only the header it shows.
      const rows = labelRows(this.out.byId.get(id)!).map(rowText).filter((t) => t !== undefined);
      const text = rows.map((l) => spelled(l, /\\/g)).join('\\n');
      this.lines.push(target === null ? `  note "${text}"` : `  note for ${this.id(otherEnd(target, id))} "${text}"`);
    }
  }

  styles(): void {
    for (const n of this.out.page.data.nodes) {
      const props = styleProps(this.out.own.node(n) ?? {});
      if (props === '') continue;
      if (this.notes.has(n.id)) this.out.warnings.add(UNSTYLED.lost);
      else this.lines.push(`  style ${this.id(n.id)} ${props}`);
    }
  }
}

/** Writes the page `opts.page` names, else the first, as a Mermaid class diagram. */
export function writeClassDiagram(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'Mermaid', CLASS_COVERAGE);
  if (out === null) return { text: 'classDiagram\n', warnings: [] };
  warnPools(out);
  const w = new ClassWriter(out);
  const { page } = out;
  w.lines.push(...titleLines(page.name), 'classDiagram');
  if (page.direction !== undefined) w.lines.push(`  direction ${HEADER[page.direction]}`);
  for (const n of out.nodes) w.node(n, '  ');
  for (const c of out.clusters) w.cluster(c, '  ');
  const noteEdges = new Set([...w.notes.values()].filter((e) => e !== null));
  for (const e of out.edges) {
    if (noteEdges.has(e) || w.notes.has(e.from) || w.notes.has(e.to)) continue;
    if (!out.byId.has(e.from) || !out.byId.has(e.to)) {
      out.warnings.add('Mermaid class relations join classes; connectors to namespaces were dropped.');
      continue;
    }
    w.lines.push(w.relation(e));
  }
  w.noteLines();
  w.styles();
  return { text: `${w.lines.join('\n')}\n`, warnings: out.warnings.all() };
}
