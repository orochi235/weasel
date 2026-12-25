/** A Mermaid flowchart's grammar, read to a syntax tree with each statement's line. */
import { setOwn } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import { metaOf } from '../common/meta';
import { propsOf, type StyleProps } from '../common/styles';
import { lexFlowchart, type LinkHead, type MermaidShape, type MermaidToken } from './lex';

export type { StyleProps };

/** A node named in a chain, with whatever the mention says about it. */
export interface MermaidNodeRef {
  id: string;
  shape?: MermaidShape;
  text?: string;
  classes: string[];
  /** The `@{ … }` metadata's fields. */
  meta?: Record<string, string>;
  line: number;
}

export interface MermaidLink {
  /** The id written before it, as in `A e1@--> B`. */
  id?: string;
  stroke: 'normal' | 'thick' | 'dotted' | 'invisible';
  start?: LinkHead;
  end?: LinkHead;
  text?: string;
}


export type MermaidStmt =
  | { kind: 'chain'; groups: MermaidNodeRef[][]; links: MermaidLink[]; line: number }
  /** `anonymous` where it is declared by a title alone that holds whitespace: then `id` is its title and names nothing,
   *  as in Mermaid, and each such declaration is a subgraph of its own. */
  | { kind: 'subgraph'; id: string; title?: string; anonymous?: true; stmts: MermaidStmt[]; line: number }
  | { kind: 'direction'; value: string; line: number }
  | { kind: 'classDef'; names: string[]; props: StyleProps; line: number }
  | { kind: 'class'; ids: string[]; className: string; line: number }
  | { kind: 'style'; id: string; props: StyleProps; line: number }
  | { kind: 'linkStyle'; indexes: number[] | 'default'; props: StyleProps; curve?: string; line: number }
  | { kind: 'acc'; of: 'title' | 'descr'; text: string; line: number }
  | { kind: 'other'; keyword: string; line: number };

/** A whole flowchart. */
export interface MermaidFlowchart {
  title?: string;
  /** The front matter's lines other than its title. */
  frontConfig?: string;
  /** As written: `TB`, `TD`, `BT`, `LR`, or `RL`. */
  direction: string;
  directives: number;
  stmts: MermaidStmt[];
}

/** `text`'s fields laid over `into`, a later field over an earlier one of its name. */
function metaRecord(text: string, line: number, into: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of metaOf(text, line)) setOwn(into, k, v);
  return into;
}

const KEYWORDS = new Set(['subgraph', 'direction', 'classDef', 'class', 'style', 'linkStyle', 'click', 'accTitle', 'accDescr']);

/** A keyword statement other than `subgraph`, from the rest of its line. */
function statementOf(keyword: string, rest: string, line: number): MermaidStmt {
  if (keyword === 'accTitle' || keyword === 'accDescr') return { kind: 'acc', of: keyword === 'accTitle' ? 'title' : 'descr', text: rest, line };
  if (keyword === 'direction') return { kind: 'direction', value: rest.toUpperCase(), line };
  const [first = '', ...more] = rest.split(/\s+/);
  const remainder = rest.slice(first.length).trim();
  if (keyword === 'classDef') return { kind: 'classDef', names: first.split(','), props: propsOf(remainder), line };
  if (keyword === 'class') return { kind: 'class', ids: first.split(','), className: more.join(' '), line };
  if (keyword === 'style') return { kind: 'style', id: first, props: propsOf(remainder), line };
  if (keyword === 'linkStyle') {
    const parts = first.split(',');
    if (first !== 'default' && parts.some((p) => !/^\d+$/.test(p))) throw lineError('Mermaid', line, `"${first}" is not a list of link numbers`);
    const indexes = first === 'default' ? 'default' : parts.map(Number);
    const curve = /^interpolate\s+(\S+)\s*/.exec(remainder);
    const props = propsOf(curve === null ? remainder : remainder.slice(curve[0].length));
    return { kind: 'linkStyle', indexes, props, ...(curve !== null ? { curve: curve[1]! } : {}), line };
  }
  return { kind: 'other', keyword, line };
}

/** Parses a Mermaid flowchart. Throws, naming the line, on text that is not one. */
export function parseFlowchart(text: string): MermaidFlowchart {
  const { tokens, title, frontConfig, directives, lastLine } = lexFlowchart(text);
  let i = 0;
  const peek = () => tokens[i];
  const where = () => peek()?.line ?? lastLine;
  const word = (t: MermaidToken | undefined, value?: string) => t?.kind === 'word' && (value === undefined || t.value === value);
  const describe = (t: MermaidToken | undefined) =>
    t === undefined ? 'the end of the file' : t.kind === 'sep' ? 'the end of the line' : `"${'value' in t ? t.value : t.kind}"`;
  const fail = (wanted: string) => lineError('Mermaid', where(), `expected ${wanted}, found ${describe(peek())}`);
  const restOf = () => (peek()?.kind === 'rest' ? (tokens[i++] as { value: string }).value : '');

  while (peek()?.kind === 'sep') i++;
  const head = peek();
  if (!word(head, 'flowchart') && !word(head, 'graph') && !word(head, 'flowchart-elk')) throw fail('a flowchart header');
  i++;
  const headRest = restOf();
  if (/\s/.test(headRest)) throw lineError('Mermaid', head!.line, `expected at most one direction after "${(head as { value: string }).value}", found "${headRest}"`);
  const direction = headRest.toUpperCase() || 'TB';
  const stmts = block(null);
  return {
    ...(title !== undefined ? { title } : {}),
    ...(frontConfig !== undefined ? { frontConfig } : {}),
    direction, directives, stmts,
  };

  function block(opened: number | null): MermaidStmt[] {
    const out: MermaidStmt[] = [];
    for (;;) {
      while (peek()?.kind === 'sep') i++;
      const t = peek();
      if (t === undefined) {
        if (opened !== null) throw lineError('Mermaid', opened, 'a subgraph opened here has no "end"');
        return out;
      }
      if (word(t, 'end')) {
        if (opened === null) throw lineError('Mermaid', t.line, '"end" closes no subgraph');
        i++;
        return out;
      }
      out.push(stmt());
      if (peek() !== undefined && peek()!.kind !== 'sep') throw fail('the end of the statement');
    }
  }

  function stmt(): MermaidStmt {
    const t = peek()!;
    const line = t.line;
    const next = tokens[i + 1];
    if (t.kind === 'word' && t.value === 'subgraph' && (next === undefined || next.kind === 'word' || next.kind === 'rest' || next.kind === 'sep')) {
      i++;
      return subgraph(line);
    }
    if (t.kind === 'word' && KEYWORDS.has(t.value) && (next === undefined || next.kind === 'rest' || next.kind === 'sep')) {
      i++;
      return statementOf(t.value, restOf(), line);
    }
    return chain();
  }

  /** A subgraph from its declaration's tokens: an id, an id and a bracketed title, or a title alone. */
  function subgraph(line: number): MermaidStmt {
    const t = peek();
    let id: string;
    let title: string | undefined;
    let anonymous = false;
    if (t?.kind === 'word') {
      i++;
      id = t.value;
      const s = peek();
      if (s?.kind === 'shape') {
        i++;
        title = s.text;
      }
    } else if (t?.kind === 'rest') {
      i++;
      id = title = /^"([^"]*)"$/.exec(t.value)?.[1] ?? t.value;
      anonymous = /\s/.test(id);
    } else {
      throw lineError('Mermaid', line, 'a subgraph needs a name');
    }
    return { kind: 'subgraph', id, ...(title !== undefined ? { title } : {}), ...(anonymous ? { anonymous: true as const } : {}), stmts: block(line), line };
  }

  function nodeRef(): MermaidNodeRef {
    const t = peek();
    if (t?.kind !== 'word') throw fail('a node');
    i++;
    const ref: MermaidNodeRef = { id: t.value, classes: [], line: t.line };
    const s = peek();
    if (s?.kind === 'shape') {
      i++;
      ref.shape = s.shape;
      ref.text = s.text;
    }
    for (let m = peek(); m?.kind === 'meta' || m?.kind === 'class'; m = peek()) {
      i++;
      if (m.kind === 'meta') ref.meta = metaRecord(m.value, m.line, ref.meta);
      else ref.classes.push(m.value);
    }
    return ref;
  }

  function group(): MermaidNodeRef[] {
    const refs = [nodeRef()];
    while (peek()?.kind === 'amp') {
      i++;
      refs.push(nodeRef());
    }
    return refs;
  }

  function chain(): MermaidStmt {
    const line = where();
    const groups = [group()];
    const links: MermaidLink[] = [];
    for (let t = peek(); t?.kind === 'link' || t?.kind === 'edge-id'; t = peek()) {
      i++;
      const id = t.kind === 'edge-id' ? t.value : undefined;
      if (id !== undefined) t = tokens[i++]!;
      if (t.kind !== 'link') throw fail('a link');
      const { kind: _k, line: _l, ...rest } = t;
      const link: MermaidLink = { ...(id !== undefined ? { id } : {}), ...rest };
      const pipe = peek();
      if (pipe?.kind === 'pipe') {
        i++;
        link.text = pipe.value;
      }
      links.push(link);
      groups.push(group());
    }
    return { kind: 'chain', groups, links, line };
  }
}
