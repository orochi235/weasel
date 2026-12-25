import { describe, expect, it } from 'vitest';
import { lexFlowchart, REST_KEYWORDS, type MermaidToken } from './lex';

const brief = (t: MermaidToken) => {
  switch (t.kind) {
    case 'shape': return `${t.shape}:${t.text}`;
    case 'link': return `link:${t.start ?? ''}${t.stroke}${t.end ?? ''}${t.text !== undefined ? `:${t.text}` : ''}`;
    case 'sep': return ';';
    default: return `${t.kind}:${t.value}`;
  }
};
const lex = (text: string) => lexFlowchart(text).tokens.map(brief);

describe('lexFlowchart', () => {
  it('reads an accDescr block over several lines as one statement, keeping later lines numbered', () => {
    const out = lexFlowchart('flowchart LR\naccDescr {\n  two\n  lines\n}\nA');
    expect(out.tokens.map((t) => [brief(t), t.line])).toEqual([
      ['word:flowchart', 1], ['rest:LR', 1], [';', 1], ['word:accDescr', 2], ['rest:two\nlines', 2], [';', 5], ['word:A', 6],
    ]);
    expect(() => lexFlowchart('flowchart LR\naccDescr {\nnever')).toThrow('Mermaid, line 2: an accDescr block is never closed');
    expect(() => lexFlowchart('flowchart TD\n%%{init: {}\nA-->B')).toThrow('Mermaid, line 2: a directive opened here is never closed');
  });

  it('ends a keyword line at a semicolon outside quotes only, so a quoted title may hold a character reference', () => {
    expect(lex('subgraph s ["a #quot; b"]; A')).toEqual(['word:subgraph', 'word:s', 'rect:a #quot; b', ';', 'word:A']);
    expect(lex('click A "https://x" "one; two"')).toEqual(['word:click', 'rest:A "https://x" "one; two"']);
  });

  it('reads a subgraph declaration\'s brackets as a shape\'s, so a ; inside them is text', () => {
    expect(lex('subgraph g [Review#59; approve]\nend')).toEqual(['word:subgraph', 'word:g', 'rect:Review#59; approve', ';', 'word:end']);
    expect(lex('subgraph g\nsubgraph My #quot;big#quot; title; A')).toEqual([
      'word:subgraph', 'word:g', ';', 'word:subgraph', 'rest:My #quot;big#quot; title', ';', 'word:A',
    ]);
    expect(lex('style A fill:#f00; B')).toEqual(['word:style', 'rest:A fill:#f00', ';', 'word:B']);
    expect(() => lexFlowchart('flowchart TD\nsubgraph S [See [draft]]\nend')).toThrow('Mermaid, line 2: expected the end of the subgraph declaration, found "]"');
  });

  it('counts a directive inside a keyword statement and leaves it out of the statement\'s text', () => {
    const head = lexFlowchart('flowchart LR %%{init: {}}%%\nA');
    expect(head.directives).toBe(1);
    expect(head.tokens.map(brief)).toEqual(['word:flowchart', 'rest:LR', ';', 'word:A']);
    const style = lexFlowchart('flowchart TD\nstyle A %%{init: {"a": "b;c"}}%% fill:#f00\nB');
    expect(style.directives).toBe(1);
    expect(style.tokens.map(brief).slice(3)).toEqual(['word:style', 'rest:A  fill:#f00', ';', 'word:B']);
    const long = lexFlowchart('flowchart TD\nstyle A fill:#f00 %%{init:\n{}}%%\nB');
    expect(long.directives).toBe(1);
    expect(long.tokens.map((t) => [brief(t), t.line]).slice(3)).toEqual([['word:style', 2], ['rest:A fill:#f00', 2], [';', 3], ['word:B', 4]]);
  });

  it('skips a comment after the header\'s direction', () => {
    expect(lex('flowchart TD %% the main flow\nA')).toEqual(['word:flowchart', 'rest:TD', ';', 'word:A']);
  });

  it('skips an empty front matter block', () => {
    const out = lexFlowchart('---\n---\nflowchart TD\nA');
    expect(out.tokens[0]).toMatchObject({ kind: 'word', value: 'flowchart', line: 3 });
  });

  it('reads front matter, directives, and comments apart from the statements', () => {
    const out = lexFlowchart('---\ntitle: "A: b"\n---\n%%{init: {}}%%\nflowchart TD\n%% note\nA');
    expect(out.title).toBe('A: b');
    expect(out.directives).toBe(1);
    expect(out.tokens.map((t) => [brief(t), t.line])).toEqual([['word:flowchart', 5], ['rest:TD', 5], [';', 5], ['word:A', 7]]);
  });

  it('reads each node shape, its text quoted or not', () => {
    expect(lex('A[a] B(b) C([c]) D[[d]] E[(e)] F((f)) G(((g))) H>h] I{i} J{{j}} K[/k/] L[\\l\\] M[/m\\] N[\\n/] O["q [x]"]')).toEqual([
      'word:A', 'rect:a', 'word:B', 'rounded:b', 'word:C', 'stadium:c', 'word:D', 'subroutine:d', 'word:E', 'cylinder:e',
      'word:F', 'circle:f', 'word:G', 'double-circle:g', 'word:H', 'asymmetric:h', 'word:I', 'diamond:i', 'word:J', 'hexagon:j',
      'word:K', 'lean-right:k', 'word:L', 'lean-left:l', 'word:M', 'trapezoid:m', 'word:N', 'inv-trapezoid:n', 'word:O', 'rect:q [x]',
    ]);
  });

  it('reads links of every stroke and head, with text inline or piped', () => {
    expect(lex('A-->B --- C -.-> D ==> E ~~~ F <--> G o--o H x--x I ----> J')).toEqual([
      'word:A', 'link:normal>', 'word:B', 'link:normal', 'word:C', 'link:dotted>', 'word:D', 'link:thick>', 'word:E',
      'link:invisible', 'word:F', 'link:<normal>', 'word:G', 'link:onormalo', 'word:H', 'link:xnormalx', 'word:I', 'link:normal>', 'word:J',
    ]);
    expect(lex('A -- go on --> B -. maybe .-> C == "big one" ==> D -->|"why | not"| E')).toEqual([
      'word:A', 'link:normal>:go on', 'word:B', 'link:dotted>:maybe', 'word:C', 'link:thick>:big one', 'word:D', 'link:normal>',
      'pipe:why | not', 'word:E',
    ]);
  });

  it('ends a link\'s inline text at an arrow with no space before it, as Mermaid does', () => {
    expect(lex('A -- yes-->B -. maybe.-> C == big==>D')).toEqual([
      'word:A', 'link:normal>:yes', 'word:B', 'link:dotted>:maybe', 'word:C', 'link:thick>:big', 'word:D',
    ]);
  });

  it('reads a circle or cross head right before an id as the head, as Mermaid does', () => {
    expect(lex('A--oB C---xD E==oF')).toEqual([
      'word:A', 'link:normalo', 'word:B', 'word:C', 'link:normalx', 'word:D', 'word:E', 'link:thicko', 'word:F',
    ]);
  });

  it('reads inline link text with no space after the opening dashes', () => {
    expect(lex('A--text-->B C==big==>D E-.maybe.->F')).toEqual([
      'word:A', 'link:normal>:text', 'word:B', 'word:C', 'link:thick>:big', 'word:D', 'word:E', 'link:dotted>:maybe', 'word:F',
    ]);
  });

  it('reads inline text between a circle or cross link\'s ends', () => {
    expect(lex('A o-- text --o B x-- more --x C')).toEqual([
      'word:A', 'link:onormalo:text', 'word:B', 'link:xnormalx:more', 'word:C',
    ]);
  });

  it('reads an arrow inside a link\'s quoted inline text as text', () => {
    expect(lex('A -- "a --> b" --> B == "x ==> y" ==> C')).toEqual([
      'word:A', 'link:normal>:a --> b', 'word:B', 'link:thick>:x ==> y', 'word:C',
    ]);
  });

  it('ends a dotted link\'s text at a closer of any number of dots, leaving none in the text', () => {
    expect(lex('A -. retry ..-> B -. again ...-> C -. tight..-> D -. open ..- E')).toEqual([
      'word:A', 'link:dotted>:retry', 'word:B', 'link:dotted>:again', 'word:C', 'link:dotted>:tight', 'word:D', 'link:dotted:open', 'word:E',
    ]);
  });

  it('never closes a link\'s text with an arrow on the next line, blanks before the line break or not', () => {
    for (const blank of ['', '  ', '\t']) {
      expect(() => lexFlowchart(`flowchart TD\nA -- check${blank}\n--> B`)).toThrow('Mermaid, line 2: a link\'s text after "--" is never closed');
    }
  });

  it('skips tabs as it does spaces around quoted shape text and pipe labels', () => {
    expect(lex('A["Ready"\t] -->|\t"why"\t| B[\t"Go"]')).toEqual(['word:A', 'rect:Ready', 'link:normal>', 'pipe:why', 'word:B', 'rect:Go']);
  });

  it('reads quoted text over several lines, numbering later tokens past it', () => {
    const out = lexFlowchart('flowchart TD\nA["`one\ntwo`"] -- "x\ny" --> B\nC');
    expect(out.tokens.map((t) => [brief(t), t.line])).toEqual([
      ['word:flowchart', 1], ['rest:TD', 1], [';', 1], ['word:A', 2], ['rect:`one\ntwo`', 2], ['link:normal>:x\ny', 3],
      ['word:B', 4], [';', 4], ['word:C', 5],
    ]);
  });

  it('refuses a quote that never closes, naming the line it opened on, and a quoted string with text after it', () => {
    expect(() => lexFlowchart('flowchart TD\nA -- "Review --> B')).toThrow('Mermaid, line 2: a quoted string is never closed');
    expect(() => lexFlowchart('flowchart TD\nA -- "Review --> B\nC["x"]')).toThrow(/Mermaid, line 3: expected a closing "--" link after a quoted string/);
    expect(() => lexFlowchart('flowchart TD\nA["never\nB')).toThrow('Mermaid, line 2: a quoted string is never closed');
    expect(() => lexFlowchart('flowchart TD\nA["x" y]')).toThrow(/Mermaid, line 2: a shape opened with "\[" is never closed/);
  });

  it('reads a keyword followed by a link, an edge id, or & as a node id, blanks between or not', () => {
    const body = (text: string) => lex(`flowchart TD\n${text}`).slice(3);
    for (const keyword of REST_KEYWORDS) {
      for (const gap of [' ', '']) expect(body(`${keyword}${gap}--> A`)).toEqual([`word:${keyword}`, 'link:normal>', 'word:A']);
      expect(body(`${keyword} e1@--> A`)).toEqual([`word:${keyword}`, 'edge-id:e1', 'link:normal>', 'word:A']);
      expect(body(`${keyword} & B`)).toEqual([`word:${keyword}`, 'amp:&', 'word:B']);
    }
  });

  it('still reads keyword statements, the header word included, as keyword and rest', () => {
    expect(lex('style A fill:#f00\nclass a,b c\ndirection LR\naccTitle: --> x')).toEqual([
      'word:style', 'rest:A fill:#f00', ';', 'word:class', 'rest:a,b c', ';', 'word:direction', 'rest:LR', ';', 'word:accTitle', 'rest:--> x',
    ]);
    expect(lex('graph --> A')).toEqual(['word:graph', 'rest:--> A']);
  });

  it('reads an edge id before a link', () => {
    expect(lex('A e1@--> B e2@-- go --> C')).toEqual([
      'word:A', 'edge-id:e1', 'link:normal>', 'word:B', 'edge-id:e2', 'link:normal>:go', 'word:C',
    ]);
  });

  it('keeps combining marks inside an id, as written and not normalized', () => {
    expect(lex('cafe\u0301 --> B-\u0301x')).toEqual(['word:cafe\u0301', 'link:normal>', 'word:B-\u0301x']);
    expect(() => lexFlowchart('\u0301A')).toThrow(/cannot read/);
  });

  it('keeps hyphens and dots inside ids, but not an arrow after one', () => {
    expect(lex('my-node.x-->x-y')).toEqual(['word:my-node.x', 'link:normal>', 'word:x-y']);
  });

  it('reads &, classes, metadata, and the rest of a keyword line', () => {
    expect(lex('A & B:::hot --> C@{ shape: hex, label: "x" }\nstyle A fill:#f00;\nsubgraph s1 [Title]')).toEqual([
      'word:A', 'amp:&', 'word:B', 'class:hot', 'link:normal>', 'word:C', 'meta: shape: hex, label: "x" ', ';',
      'word:style', 'rest:A fill:#f00', ';', 'word:subgraph', 'word:s1', 'rect:Title',
    ]);
  });

  it('counts the lines node metadata runs over', () => {
    const tokens = lexFlowchart('flowchart TD\nA@{\n  shape: rect,\n  label: "x"\n}\nB').tokens;
    expect(tokens.find((t) => t.kind === 'word' && t.value === 'B')!.line).toBe(6);
  });

  it('names the line of what it cannot read', () => {
    expect(() => lexFlowchart('flowchart TD\nA[open\nB')).toThrow(/Mermaid, line 2/);
    expect(() => lexFlowchart('flowchart TD\n\nA --> B ^ C')).toThrow(/line 3.*"\^"/);
  });
});
