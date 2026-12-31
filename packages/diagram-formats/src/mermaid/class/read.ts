/**
 * A Mermaid class diagram as a one-page document: each class a box of a name
 * row, a divider, attribute rows, a divider, and method rows; namespaces as
 * containers; notes as `note` shapes; relations as edges with UML ends.
 */
import type { MarkerRef } from '@weasel-js/paint';
import type { DataContainer, DataEdge, DataNode, EdgeStyle, LayoutDirection, Row } from '@weasel-js/diagram';
import type { ImportResult } from '../../document';
import { Warnings } from '@weasel-js/registry';
import { IdMint, Membership, decodeEntities, graphPage } from '../../graphRead';
import { lineError } from '../../lineError';
import { readPageName, type MermaidDirection } from '../common/lines';
import { StyleSheet } from '../common/styles';
import { parseClassDiagram, type ClassHead, type ClassMember, type ClassStmt } from './parse';

export const DIRECTIONS: Readonly<Record<MermaidDirection, LayoutDirection>> = { TB: 'down', TD: 'down', BT: 'up', LR: 'right', RL: 'left' };

/** Each end a relation draws, by its head and whether its line is dashed. */
export function headMarker(head: ClassHead | undefined, dashed: boolean): MarkerRef | null {
  if (head === undefined) return null;
  if (head === 'triangle') return 'triangle-hollow';
  if (head === 'diamond') return 'diamond';
  if (head === 'hollow-diamond') return 'diamond-hollow';
  return dashed ? 'arrow-open' : 'arrow';
}

/** A character a generic's opening `~` stands before: a letter, a digit, or an underscore, in any script. Any other
 *  character, or none, after a `~` makes it a closing one. */
export const GENERIC_OPENER = String.raw`[\p{L}\p{N}_]`;

/** A generic's nested `~` pairs as angle brackets: a `~` before a {@link GENERIC_OPENER} opens one, any other closes it. */
const angled = (generic: string): string =>
  generic.replace(new RegExp(`~(?=(${GENERIC_OPENER})?)`, 'gu'), (_, word: string | undefined) => (word !== undefined ? '<' : '>'));

interface ClassDraft { label?: string; generic?: string; annotations: string[]; members: ClassMember[] }

class ClassReader {
  readonly warnings = new Warnings();
  readonly styles = new StyleSheet(this.warnings);
  readonly membership = new Membership(this.warnings, 'Mermaid');
  readonly classes = new Map<string, ClassDraft>();
  readonly notes: DataNode[] = [];
  readonly edges: DataEdge[] = [];
  readonly noteEdges: DataEdge[] = [];
  readonly namespaces = new Map<string, number>();
  direction: MermaidDirection | undefined;
  /** The classes a `class` statement declares. */
  readonly declared = new Set<string>();
  /** The namespace each class is first named in by a statement other than a declaration. */
  readonly mentioned = new Map<string, string | null>();

  constructor(readonly mint: IdMint) {}

  draft(id: string, ns: string | null = null): ClassDraft {
    let d = this.classes.get(id);
    if (d === undefined) {
      d = { annotations: [], members: [] };
      this.classes.set(id, d);
    }
    this.membership.place(id, ns);
    return d;
  }

  /** The draft a statement other than a declaration names, in namespace `ns`, taking the generic it names where the class
   *  has none, so a declaration's generic wins whichever comes first. Where it is placed waits for {@link placeMentions}. */
  mention(id: string, generic: string | undefined, ns: string | null): ClassDraft {
    if (!this.mentioned.has(id)) this.mentioned.set(id, ns);
    const d = this.draft(id);
    if (generic !== undefined && d.generic === undefined) d.generic = generic;
    return d;
  }

  walk(stmts: readonly ClassStmt[], ns: string | null): void {
    for (const s of stmts) {
      if (s.kind === 'class') {
        this.declared.add(s.id);
        const d = this.draft(s.id, ns);
        if (s.label !== undefined) d.label = decodeEntities(s.label, true);
        if (s.generic !== undefined) d.generic = s.generic;
        d.annotations.push(...s.annotations);
        d.members.push(...s.members);
        if (s.cssClass !== undefined) this.styles.assign(s.id, s.cssClass);
      } else if (s.kind === 'member') this.mention(s.id, s.generic, ns).members.push(s.member);
      else if (s.kind === 'annotation') this.mention(s.id, undefined, ns).annotations.push(s.name);
      else if (s.kind === 'relation') this.relation(s, ns);
      else if (s.kind === 'namespace') {
        this.membership.openCluster(s.id, ns);
        if (!this.namespaces.has(s.id)) this.namespaces.set(s.id, s.line);
        this.walk(s.stmts, s.id);
      } else if (s.kind === 'note') this.note(s.text, s.for, s.forGeneric, ns);
      else if (s.kind === 'cssClass') for (const id of s.ids) this.styles.assign(id, s.name);
      else if (s.kind === 'direction') this.direction = s.value;
      else if (s.kind === 'style') this.styles.statement(s.text, false);
      else this.warnings.list('Mermaid statements a diagram does not hold were dropped', s.keyword);
    }
  }

  /** Places each class no `class` statement declares in the namespace of the statement that first names it. Run after
   *  the walk, so a mention never claims a class a later statement declares elsewhere. */
  placeMentions(): void {
    for (const [id, ns] of this.mentioned) if (ns !== null && !this.declared.has(id)) this.membership.place(id, ns);
  }

  relation(s: Extract<ClassStmt, { kind: 'relation' }>, ns: string | null): void {
    this.mention(s.from, s.fromGeneric, ns);
    this.mention(s.to, s.toGeneric, ns);
    const start = headMarker(s.start, s.dashed);
    const end = headMarker(s.end, s.dashed);
    const colors: Partial<EdgeStyle> = {
      ...(s.dashed ? { dash: [4, 4] } : {}),
      ...(start !== null ? { markerStart: start } : {}),
      ...(end !== 'arrow' ? { markerEnd: end } : {}),
    };
    const card = (c: string) => decodeEntities(c, true);
    const endLabels = { ...(s.fromCard !== undefined ? { from: card(s.fromCard) } : {}), ...(s.toCard !== undefined ? { to: card(s.toCard) } : {}) };
    this.edges.push({
      from: s.from, to: s.to,
      ...(s.label !== undefined ? { label: decodeEntities(s.label, true) } : {}),
      ...(Object.keys(endLabels).length > 0 ? { endLabels } : {}),
      ...(Object.keys(colors).length > 0 ? { colors } : {}),
    });
  }

  note(text: string, target: string | undefined, generic: string | undefined, ns: string | null): void {
    const id = this.mint.next('note');
    this.notes.push({ id, outline: 'note', lines: text.split('\\n').map((l) => decodeEntities(l, true)) });
    if (target === undefined) return;
    this.mention(target, generic, ns);
    this.noteEdges.push({ from: id, to: target, colors: { dash: [4, 4], markerEnd: null } });
  }
}

/** A class's rows: its annotations and name, a divider, its attributes, a divider, its methods. */
export function classRows(id: string, d: ClassDraft): Row[] {
  const label = (text: string): Row => ({ kind: 'label', text });
  const name = `${d.label ?? id}${d.generic !== undefined ? `<${angled(d.generic)}>` : ''}`;
  return [
    ...d.annotations.map((a) => label(`<<${a}>>`)), label(name), { kind: 'divider' },
    ...d.members.filter((m) => !m.method).map((m) => label(m.text)), { kind: 'divider' },
    ...d.members.filter((m) => m.method).map((m) => label(m.text)),
  ];
}

function namedIds(stmts: readonly ClassStmt[], out = new Set<string>()): Set<string> {
  for (const s of stmts) {
    if (s.kind === 'class' || s.kind === 'member' || s.kind === 'annotation') out.add(s.id);
    else if (s.kind === 'relation') out.add(s.from).add(s.to);
    else if (s.kind === 'note' && s.for !== undefined) out.add(s.for);
    else if (s.kind === 'namespace') namedIds(s.stmts, out.add(s.id));
  }
  return out;
}

/** Reads a Mermaid class diagram into a one-page document of `notation` `'class'`. Throws, naming the line, on text that
 *  is not one, or on a namespace sharing a class's name. */
export function readClassDiagram(text: string): ImportResult {
  const { source, stmts } = parseClassDiagram(text);
  const r = new ClassReader(new IdMint(namedIds(stmts)));
  r.walk(stmts, null);
  r.placeMentions();
  const nodes: DataNode[] = [...r.classes].map(([id, d]) => {
    const colors = r.styles.colorsOf(id);
    return { id, rows: classRows(id, d), ...(colors !== undefined ? { colors } : {}) };
  });
  for (const [id, line] of r.namespaces) {
    if (r.classes.has(id)) throw lineError('Mermaid', line, `"${id}" names both a namespace and a class`);
  }
  const containers: DataContainer[] = [...r.namespaces.keys()].map((id) => {
    const members = r.membership.members(id);
    return { id, role: 'container', label: id, ...(members.length > 0 ? { members } : {}) };
  });
  const name = readPageName(source, r.warnings);
  const direction = r.direction !== undefined ? DIRECTIONS[r.direction] : undefined;
  const page = graphPage({
    ...(name !== undefined ? { name } : {}),
    ...(direction !== undefined ? { direction } : {}),
    nodes: [...nodes, ...r.notes], edges: [...r.edges, ...r.noteEdges], containers,
  });
  return { document: { pages: [{ ...page, notation: 'class' }] }, warnings: r.warnings.all() };
}
