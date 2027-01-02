/** A Mermaid entity-relationship diagram's grammar, read to statements with each one's line. */
import { lineError } from '../../lineError';
import { statementsOf, type MermaidDirection, type MermaidSource, type Statement } from '../common/lines';
import { unquote } from '../common/text';

/** How many of an entity a relationship's end allows. */
export type ErCardinality = 'zero-one' | 'one' | 'zero-many' | 'one-many';

/** An entity's attribute: its type, name, keys, and comment. */
export interface ErAttribute {
  type: string;
  name: string;
  keys: string[];
  comment?: string;
}

export type ErStmt =
  | { kind: 'entity'; id: string; label?: string; attributes: ErAttribute[]; classes: string[]; line: number }
  | { kind: 'relation'; from: string; to: string; fromClasses: string[]; toClasses: string[]; fromCard: ErCardinality; toCard: ErCardinality; dashed: boolean; label: string; line: number }
  | { kind: 'direction'; value: MermaidDirection; line: number }
  | { kind: 'style'; text: string; line: number };

/** A whole ER diagram. */
export interface ErDiagram {
  source: MermaidSource;
  stmts: ErStmt[];
}

type LeftEnd = '|o' | '||' | '}o' | '}|';
type RightEnd = 'o|' | '||' | 'o{' | '|{';
const LEFT: Readonly<Record<LeftEnd, ErCardinality>> = { '|o': 'zero-one', '||': 'one', '}o': 'zero-many', '}|': 'one-many' };
const RIGHT: Readonly<Record<RightEnd, ErCardinality>> = { 'o|': 'zero-one', '||': 'one', 'o{': 'zero-many', '|{': 'one-many' };
/** A name Mermaid's ER lexer reads bare: letters and digits of any script, `_`, `-`, and `*` (its `UNICODE_TEXT`). */
export const ER_BARE_NAME = /^(?:[^\x00-\x7F]|[\w*-])+$/;
/** What a quoted entity name may hold (its `ENTITY_NAME`, quotes aside): anything but a quote, `%`, a backslash, or a line end. */
export const ER_QUOTED_NAME = /^[^"%\\\r\n\v\x08]+$/;
const BARE = String.raw`(?:[^\x00-\x7F]|[\w*-])+`;
/** An entity name, bare or quoted, as one capture. */
const NAME = String.raw`("[^"%\\\r\n\v\x08]+"|${BARE})`;
/** A `:::` list of classes, as one capture. */
const CLASSES = String.raw`(?::::(${BARE}(?:\s*,\s*${BARE})*))?`;
const RELATION = new RegExp(String.raw`^${NAME}${CLASSES}\s*(\|o|\|\||\}o|\}\|)(--|\.\.)(o\||\|\||o\{|\|\{)\s*${NAME}${CLASSES}\s*:\s*(.*)$`, 's');
const ENTITY = new RegExp(String.raw`^${NAME}(?:\s*\[\s*(?:"([^"]*)"|([^\]]*))\s*\])?${CLASSES}\s*(\{.*)?$`);
/** An entity's id as a name token spells it: the text inside the quotes of a quoted one. */
const nameOf = (token: string): string => (token.startsWith('"') ? token.slice(1, -1) : token);
const classesOf = (list: string | undefined): string[] => (list === undefined ? [] : list.split(/\s*,\s*/));

/** A word of an attribute: its type or its name. */
const WORD = String.raw`[^\s"{}]+`;
const ATTR = String.raw`(${WORD})\s+(${WORD})(?:\s+((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*)(?![^\s"{}]))?(?:\s*"([^"]*)")?`;
/** One attribute, the whole of `text`: a type, a name, keys, and a quoted comment. */
export const ATTRIBUTE = new RegExp(`^${ATTR}$`);
const ATTRIBUTE_AT = new RegExp(String.raw`\s*${ATTR}`, 'y');

const attributeFrom = (m: RegExpExecArray): ErAttribute => ({
  type: m[1]!, name: m[2]!, keys: m[3] === undefined ? [] : m[3].split(',').map((k) => k.trim()),
  ...(m[4] !== undefined ? { comment: m[4] } : {}),
});

/** Reads the attributes in `text`, one line of a block, into `into`; whether the block's `}` closes on it. Mermaid's
 *  lexer skips whitespace and line ends inside a block, so a line may hold several attributes, and the `}` after them. */
function attributesIn(text: string, line: number, into: ErAttribute[]): boolean {
  let i = 0;
  for (;;) {
    while (i < text.length && /\s/.test(text[i]!)) i++;
    if (i === text.length) return false;
    if (text[i] === '}') {
      const after = text.slice(i + 1).trim();
      if (after !== '') throw lineError('Mermaid', line, `cannot read "${after}" after an entity's closing brace`);
      return true;
    }
    ATTRIBUTE_AT.lastIndex = i;
    const m = ATTRIBUTE_AT.exec(text);
    if (m === null) throw lineError('Mermaid', line, `cannot read "${text.slice(i).trim()}" as an attribute: a type, a name, keys, and a quoted comment`);
    into.push(attributeFrom(m));
    i = ATTRIBUTE_AT.lastIndex;
  }
}

function entityOf(m: RegExpExecArray, lines: readonly Statement[], at: { i: number }, line: number): ErStmt {
  const [, token, quoted, plain, classList, open] = m as unknown as (string | undefined)[];
  const id = nameOf(token!);
  const attributes: ErAttribute[] = [];
  if (open !== undefined) {
    for (let s: Pick<Statement, 'text' | 'line'> | undefined = { text: open.slice(1), line }; !attributesIn(s.text, s.line, attributes);) {
      s = lines[at.i++];
      if (s === undefined) throw lineError('Mermaid', line, `entity ${id} is never closed`);
    }
  }
  // A quoted alias names the entity even when empty; a bare one only when it holds text.
  const label = quoted ?? (plain?.trim() || undefined);
  return {
    kind: 'entity', id, attributes, line, classes: classesOf(classList),
    ...(label !== undefined ? { label } : {}),
  };
}

/** Parses a Mermaid ER diagram. Throws, naming the line, on text that is not one. */
export function parseErDiagram(text: string): ErDiagram {
  const source = statementsOf(text);
  if (source.header.text !== 'erDiagram') throw lineError('Mermaid', source.header.line, `expected an erDiagram header, found "${source.header.text}"`);
  const stmts: ErStmt[] = [];
  const at = { i: 0 };
  while (at.i < source.body.length) {
    const { text: t, line } = source.body[at.i++]!;
    const rel = RELATION.exec(t);
    if (rel !== null) {
      const [, from, fromList, left, body, right, to, toList, label] =
        rel as unknown as [string, string, string | undefined, LeftEnd, string, RightEnd, string, string | undefined, string];
      stmts.push({
        kind: 'relation', from: nameOf(from), to: nameOf(to), fromClasses: classesOf(fromList), toClasses: classesOf(toList),
        fromCard: LEFT[left], toCard: RIGHT[right], dashed: body === '..', label: unquote(label.trim()), line,
      });
      continue;
    }
    const dir = /^direction\s+(TB|TD|BT|LR|RL)$/.exec(t);
    if (dir !== null) stmts.push({ kind: 'direction', value: dir[1] as MermaidDirection, line });
    else if (/^(classDef|class|style)\s/.test(t)) stmts.push({ kind: 'style', text: t, line });
    else {
      const ent = ENTITY.exec(t);
      if (ent === null) throw lineError('Mermaid', line, `cannot read "${t}" as an entity or a relationship`);
      stmts.push(entityOf(ent, source.body, at, line));
    }
  }
  return { source, stmts };
}
