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

class FlowParser {
  i = 0;

  constructor(readonly tokens: readonly MermaidToken[], readonly lastLine: number) {}

  peek(): MermaidToken | undefined {
    return this.tokens[this.i];
  }

  where(): number {
    return this.peek()?.line ?? this.lastLine;
  }

  word(t: MermaidToken | undefined, value?: string): boolean {
    return t?.kind === 'word' && (value === undefined || t.value === value);
  }

  fail(wanted: string): Error {
    const t = this.peek();
    const found = t === undefined ? 'the end of the file' : t.kind === 'sep' ? 'the end of the line' : `"${'value' in t ? t.value : t.kind}"`;
    return lineError('Mermaid', this.where(), `expected ${wanted}, found ${found}`);
  }

  restOf(): string {
    const t = this.peek();
    if (t?.kind !== 'rest') return '';
    this.i++;
    return t.value;
  }

  /** The `accTitle` and `accDescr` statements before the header, which Mermaid reads wherever they stand. */
  accStatements(): MermaidStmt[] {
    const out: MermaidStmt[] = [];
    for (;;) {
      while (this.peek()?.kind === 'sep') this.i++;
      const t = this.peek();
      if (t?.kind !== 'word' || (t.value !== 'accTitle' && t.value !== 'accDescr')) return out;
      this.i++;
      out.push(statementOf(t.value, this.restOf(), t.line));
    }
  }

  /** The header's direction, as written: at most one word after its keyword. */
  header(): string {
    while (this.peek()?.kind === 'sep') this.i++;
    const head = this.peek();
    if (head?.kind !== 'word' || !['flowchart', 'graph', 'flowchart-elk'].includes(head.value)) throw this.fail('a flowchart header');
    this.i++;
    const rest = this.restOf();
    if (/\s/.test(rest)) throw lineError('Mermaid', head.line, `expected at most one direction after "${head.value}", found "${rest}"`);
    return rest.toUpperCase() || 'TB';
  }

  block(opened: number | null): MermaidStmt[] {
    const out: MermaidStmt[] = [];
    for (;;) {
      while (this.peek()?.kind === 'sep') this.i++;
      const t = this.peek();
      if (t === undefined) {
        if (opened !== null) throw lineError('Mermaid', opened, 'a subgraph opened here has no "end"');
        return out;
      }
      if (this.word(t, 'end')) {
        if (opened === null) throw lineError('Mermaid', t.line, '"end" closes no subgraph');
        this.i++;
        return out;
      }
      out.push(this.stmt());
      if (this.peek() !== undefined && this.peek()!.kind !== 'sep') throw this.fail('the end of the statement');
    }
  }

  stmt(): MermaidStmt {
    const t = this.peek()!;
    const line = t.line;
    const next = this.tokens[this.i + 1];
    if (t.kind === 'word' && t.value === 'subgraph' && (next === undefined || next.kind === 'word' || next.kind === 'rest' || next.kind === 'sep')) {
      this.i++;
      return this.subgraph(line);
    }
    if (t.kind === 'word' && KEYWORDS.has(t.value) && (next === undefined || next.kind === 'rest' || next.kind === 'sep')) {
      this.i++;
      return statementOf(t.value, this.restOf(), line);
    }
    return this.chain();
  }

  /** A subgraph from its declaration's tokens: an id, an id and a bracketed title, or a title alone. */
  subgraph(line: number): MermaidStmt {
    const t = this.peek();
    let id: string;
    let title: string | undefined;
    let anonymous = false;
    if (t?.kind === 'word') {
      this.i++;
      id = t.value;
      const s = this.peek();
      if (s?.kind === 'shape') {
        this.i++;
        title = s.text;
      }
    } else if (t?.kind === 'rest') {
      this.i++;
      id = title = /^"([^"]*)"$/.exec(t.value)?.[1] ?? t.value;
      anonymous = /\s/.test(id);
    } else {
      throw lineError('Mermaid', line, 'a subgraph needs a name');
    }
    return { kind: 'subgraph', id, ...(title !== undefined ? { title } : {}), ...(anonymous ? { anonymous: true as const } : {}), stmts: this.block(line), line };
  }

  nodeRef(): MermaidNodeRef {
    const t = this.peek();
    if (t?.kind !== 'word') throw this.fail('a node');
    this.i++;
    const ref: MermaidNodeRef = { id: t.value, classes: [], line: t.line };
    const s = this.peek();
    if (s?.kind === 'shape') {
      this.i++;
      ref.shape = s.shape;
      ref.text = s.text;
    }
    for (let m = this.peek(); m?.kind === 'meta' || m?.kind === 'class'; m = this.peek()) {
      this.i++;
      if (m.kind === 'meta') ref.meta = metaRecord(m.value, m.line, ref.meta);
      else ref.classes.push(m.value);
    }
    return ref;
  }

  group(): MermaidNodeRef[] {
    const refs = [this.nodeRef()];
    while (this.peek()?.kind === 'amp') {
      this.i++;
      refs.push(this.nodeRef());
    }
    return refs;
  }

  chain(): MermaidStmt {
    const line = this.where();
    const groups = [this.group()];
    const links: MermaidLink[] = [];
    for (let t = this.peek(); t?.kind === 'link' || t?.kind === 'edge-id'; t = this.peek()) {
      this.i++;
      const id = t.kind === 'edge-id' ? t.value : undefined;
      if (id !== undefined) t = this.tokens[this.i++]!;
      if (t.kind !== 'link') throw this.fail('a link');
      const { kind: _k, line: _l, ...rest } = t;
      const link: MermaidLink = { ...(id !== undefined ? { id } : {}), ...rest };
      const pipe = this.peek();
      if (pipe?.kind === 'pipe') {
        this.i++;
        link.text = pipe.value;
      }
      links.push(link);
      groups.push(this.group());
    }
    return { kind: 'chain', groups, links, line };
  }
}

/** Parses a Mermaid flowchart. Throws, naming the line, on text that is not one. */
export function parseFlowchart(text: string): MermaidFlowchart {
  const { tokens, title, frontConfig, directives, lastLine } = lexFlowchart(text);
  const parser = new FlowParser(tokens, lastLine);
  const acc = parser.accStatements();
  const direction = parser.header();
  const stmts = [...acc, ...parser.block(null)];
  return {
    ...(title !== undefined ? { title } : {}),
    ...(frontConfig !== undefined ? { frontConfig } : {}),
    direction, directives, stmts,
  };
}
