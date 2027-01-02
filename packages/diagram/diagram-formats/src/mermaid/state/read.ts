/**
 * A Mermaid state diagram as a one-page document: states as rounded boxes,
 * `[*]` as each scope's `start` and `end`, forks and joins as `bar`s, choices
 * as diamonds, composite states as containers (a pool of lanes when `--`
 * divides them into concurrent regions), and notes as `note` shapes.
 */
import type { DataContainer, DataEdge, DataNode, LayoutDirection } from '@weasel-js/diagram';
import type { ImportResult } from '../../document';
import { Warnings } from '@weasel-js/registry';
import { IdMint, Membership, decodeEntities, graphPage, trimmedLine } from '../../graphRead';
import { DIRECTIONS } from '../class/read';
import { readPageName, type MermaidDirection } from '../common/lines';
import { StyleSheet } from '../common/styles';
import { parseStateDiagram, type StateStmt, type StateType } from './parse';

/** The id `[*]` reads as in `scope`: its start where a transition leaves it, its end where one arrives. */
export const pseudoId = (scope: string | null, end: 'start' | 'end'): string => `${scope ?? ''}[${end}]`;

interface StateDraft { lines: string[]; named: boolean; described: boolean; type?: StateType | 'start' | 'end' }

/** A fork or join bar's box, across the way the page runs. */
const barSize = (direction: LayoutDirection | undefined) =>
  (direction === 'left' || direction === 'right' ? { width: 10, height: 80 } : { width: 80, height: 10 });

class StateReader {
  readonly warnings = new Warnings();
  readonly styles = new StyleSheet(this.warnings);
  readonly membership = new Membership(this.warnings, 'Mermaid');
  readonly states = new Map<string, StateDraft>();
  readonly composites = new Map<string, { label?: string; lanes: string[] }>();
  readonly edges: DataEdge[] = [];
  readonly notes: DataNode[] = [];
  readonly noteEdges: DataEdge[] = [];
  /** The states notes stand beside, and each note's scope: a note places its state only where nothing else does. */
  readonly noted: [id: string, scope: string | null][] = [];
  direction: MermaidDirection | undefined;

  constructor(readonly compositeIds: ReadonlySet<string>, readonly mint: IdMint) {}

  compositeOf(id: string): { label?: string; lanes: string[] } {
    let comp = this.composites.get(id);
    if (comp === undefined) {
      comp = { lanes: [] };
      this.composites.set(id, comp);
    }
    return comp;
  }

  draft(id: string, scope: string | null, place = true): StateDraft {
    if (this.compositeIds.has(id)) return { lines: [], named: false, described: false };
    let d = this.states.get(id);
    if (d === undefined) {
      d = { lines: [id], named: false, described: false };
      this.states.set(id, d);
    }
    if (place) this.membership.place(id, scope);
    return d;
  }

  end(id: string, scope: string | null, end: 'start' | 'end'): string {
    if (id !== '[*]') {
      this.draft(id, scope);
      return id;
    }
    const pseudo = pseudoId(scope, end);
    this.draft(pseudo, scope).type = end;
    return pseudo;
  }

  walk(stmts: readonly StateStmt[], scope: string | null): void {
    for (const s of stmts) {
      if (s.kind === 'transition') {
        const from = this.end(s.from, scope, 'start');
        const to = this.end(s.to, scope, 'end');
        this.edges.push({ from, to, ...(s.label !== undefined ? { label: decodeEntities(s.label, true) } : {}) });
        if (s.fromClass !== undefined) this.styles.assign(from, s.fromClass);
        if (s.toClass !== undefined) this.styles.assign(to, s.toClass);
      } else if (s.kind === 'state' && this.compositeIds.has(s.id)) {
        // An alias for a composite declared in a statement of its own labels the composite, as a description does.
        if (s.label !== undefined) this.compositeOf(s.id).label = decodeEntities(s.label, true);
      } else if (s.kind === 'state') {
        const d = this.draft(s.id, scope);
        if (s.label !== undefined) {
          const name = decodeEntities(s.label, true);
          d.lines = d.named ? [name, ...d.lines.slice(1)] : d.described ? [name, ...d.lines] : [name];
          d.named = true;
        }
        if (s.type !== undefined) d.type = s.type;
      } else if (s.kind === 'describe') this.describe(s.id, s.text, scope);
      else if (s.kind === 'composite') this.composite(s, scope);
      else if (s.kind === 'note') this.note(s, scope);
      else if (s.kind === 'assign') this.styles.assign(s.id, s.name);
      else if (s.kind === 'direction') {
        if (scope === null) this.direction = s.value;
        else this.warnings.add('Mermaid composite state directions were dropped; the page runs one way.');
      } else if (s.kind === 'style') this.styles.statement(s.text);
      else this.warnings.list('Mermaid statements a diagram does not hold were dropped', s.keyword);
    }
  }

  describe(id: string, text: string, scope: string | null): void {
    if (this.compositeIds.has(id)) {
      this.compositeOf(id).label = decodeEntities(text, true);
      return;
    }
    const d = this.draft(id, scope);
    const line = decodeEntities(text, true);
    if (d.named || d.described) d.lines.push(line);
    else d.lines = [line];
    d.described = true;
  }

  composite(s: Extract<StateStmt, { kind: 'composite' }>, scope: string | null): void {
    this.membership.openCluster(s.id, scope);
    const comp = this.compositeOf(s.id);
    if (s.label !== undefined) comp.label = decodeEntities(s.label, true);
    if (s.regions.length === 1) {
      this.walk(s.regions[0]!, s.id);
      return;
    }
    s.regions.forEach((region) => {
      const lane = this.mint.next(`${s.id}-region`);
      comp.lanes.push(lane);
      this.membership.openCluster(lane, s.id);
      this.walk(region, lane);
    });
  }

  note(s: Extract<StateStmt, { kind: 'note' }>, scope: string | null): void {
    const id = this.mint.next('note');
    if (s.side === 'left') this.warnings.add('Mermaid note sides were dropped.');
    this.notes.push({ id, outline: 'note', lines: s.text.split('\n').map((l) => decodeEntities(l, true)) });
    this.membership.place(id, scope);
    this.draft(s.id, scope, false);
    this.noted.push([s.id, scope]);
    this.noteEdges.push({ from: id, to: s.id, colors: { dash: [4, 4], markerEnd: null } });
  }

  /** Places each state a note stands beside that nothing else placed, in the note's scope, once every statement is read,
   *  so a note inside a composite never pulls in a state declared outside it, even one declared later. */
  placeNoted(): void {
    for (const [id, scope] of this.noted) if (!this.compositeIds.has(id) && !this.membership.has(id)) this.membership.place(id, scope);
  }

  node(id: string, d: StateDraft, direction: LayoutDirection | undefined): DataNode {
    const colors = this.styles.colorsOf(id);
    const own = colors !== undefined ? { colors } : {};
    if (d.type === 'start' || d.type === 'end') return { id, outline: d.type, lines: [], width: 20, height: 40, ...own };
    if (d.type === 'fork' || d.type === 'join') return { id, outline: 'bar', lines: [], ...barSize(direction), ...own };
    if (d.type === 'choice') return { id, outline: 'diamond', lines: [], width: 28, height: 28, ...own };
    // A blank name with nothing described is the writer's spelling of a state with no text.
    const blank = d.lines.length === 1 && d.named && !d.described && trimmedLine(d.lines[0]!) === '';
    return { id, outline: 'roundRect', lines: blank ? [] : d.lines, ...own };
  }
}

function compositeIdsOf(stmts: readonly StateStmt[], out = new Set<string>()): Set<string> {
  for (const s of stmts) if (s.kind === 'composite') for (const region of s.regions) compositeIdsOf(region, out.add(s.id));
  return out;
}

function namedIds(stmts: readonly StateStmt[], out = new Set<string>()): Set<string> {
  for (const s of stmts) {
    if (s.kind === 'transition') out.add(s.from).add(s.to);
    else if (s.kind === 'state' || s.kind === 'describe' || s.kind === 'note') out.add(s.id);
    else if (s.kind === 'composite') for (const region of s.regions) namedIds(region, out.add(s.id));
  }
  return out;
}

/** Reads a Mermaid state diagram into a one-page document of `notation` `'state'`. Throws, naming the line, on text that is not one. */
export function readStateDiagram(text: string): ImportResult {
  const { source, stmts } = parseStateDiagram(text);
  const r = new StateReader(compositeIdsOf(stmts), new IdMint(namedIds(stmts)));
  r.walk(stmts, null);
  r.placeNoted();
  const direction = r.direction !== undefined ? DIRECTIONS[r.direction] : undefined;
  const nodes = [...r.states].map(([id, d]) => r.node(id, d, direction));
  const containers: DataContainer[] = [...r.composites].map(([id, c]) => {
    // A composite named blank has no label; one given none is labeled with its id, as Mermaid draws it.
    const label = c.label === undefined ? id : trimmedLine(c.label) === '' ? undefined : c.label;
    const own = r.styles.colorsOf(id, false);
    const colors = own !== undefined ? { colors: own } : {};
    if (c.lanes.length === 0) {
      const members = r.membership.members(id);
      return { id, role: 'container', ...(label !== undefined ? { label } : {}), ...(members.length > 0 ? { members } : {}), ...colors };
    }
    const lanes = c.lanes.map((lane) => {
      const members = r.membership.members(lane);
      return { id: lane, ...(members.length > 0 ? { members } : {}) };
    });
    return { id, role: 'pool', ...(label !== undefined ? { label } : {}), axis: 'y', lanes, ...colors };
  });
  const name = readPageName(source, r.warnings);
  const page = graphPage({
    ...(name !== undefined ? { name } : {}),
    ...(direction !== undefined ? { direction } : {}),
    nodes: [...nodes, ...r.notes], edges: [...r.edges, ...r.noteEdges], containers,
  });
  return { document: { pages: [{ ...page, notation: 'state' }] }, warnings: r.warnings.all() };
}
