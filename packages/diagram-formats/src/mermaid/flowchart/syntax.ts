/** A Mermaid flowchart's token shapes and the vocabulary its lexer reads them by. */

/** A node shape's syntax, by the brackets around its text. */
export type MermaidShape =
  | 'rect' | 'rounded' | 'stadium' | 'subroutine' | 'cylinder' | 'circle' | 'double-circle' | 'asymmetric'
  | 'diamond' | 'hexagon' | 'lean-right' | 'lean-left' | 'trapezoid' | 'inv-trapezoid';

/** A link end: an arrow, a circle, or a cross. */
export type LinkHead = '<' | '>' | 'o' | 'x';

export type MermaidToken = { line: number } & (
  | { kind: 'word' | 'rest' | 'pipe' | 'class' | 'meta' | 'amp' | 'edge-id'; value: string }
  | { kind: 'shape'; shape: MermaidShape; text: string }
  | { kind: 'link'; stroke: 'normal' | 'thick' | 'dotted' | 'invisible'; start?: LinkHead; end?: LinkHead; text?: string }
  | { kind: 'sep' }
);

/** A flowchart's tokens, and what came before them. */
export interface MermaidLex {
  tokens: MermaidToken[];
  /** The front matter's `title`. */
  title?: string;
  /** The front matter's lines other than its title. */
  frontConfig?: string;
  /** How many `%%{…}%%` directives there were. */
  directives: number;
  /** The line the text ends on, counting every line break the lexer reads as one. */
  lastLine: number;
}

/** Keywords whose line runs to its end as one `rest` token. */
export const REST_KEYWORDS: ReadonlySet<string> = new Set([
  'flowchart', 'graph', 'flowchart-elk', 'subgraph', 'style', 'classDef', 'class', 'linkStyle', 'click', 'direction',
  'accTitle', 'accDescr',
]);

/** Keywords whose statement holds colors, where `#f00;` is a color then a separator and no character reference. */
export const STYLE_KEYWORDS: ReadonlySet<string> = new Set(['style', 'classDef', 'linkStyle']);

/** Each shape's openers, longest first, and the closers each may end with. */
export const SHAPES: readonly (readonly [string, readonly (readonly [string, MermaidShape])[]])[] = [
  ['(((', [[')))', 'double-circle']]], ['([', [['])', 'stadium']]], ['((', [['))', 'circle']]], ['(', [[')', 'rounded']]],
  ['[[', [[']]', 'subroutine']]], ['[(', [[')]', 'cylinder']]],
  ['[/', [['/]', 'lean-right'], ['\\]', 'trapezoid']]], ['[\\', [['\\]', 'lean-left'], ['/]', 'inv-trapezoid']]],
  ['[', [[']', 'rect']]], ['{{', [['}}', 'hexagon']]], ['{', [['}', 'diamond']]], ['>', [[']', 'asymmetric']]],
];

/**
 * A word: an id, a keyword or a class name. It starts with a letter, a digit or `_`, then may take combining marks, so a
 * decomposed accent or a script that needs marks stays one word, and keeps a `-` or `.` only between word characters.
 */
export const WORD_PATTERN = '[\\p{L}\\p{N}_](?:[\\p{L}\\p{M}\\p{N}_]|[-.](?=[\\p{L}\\p{M}\\p{N}_]))*';
