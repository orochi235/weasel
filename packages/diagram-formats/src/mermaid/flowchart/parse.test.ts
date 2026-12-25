import { describe, expect, it } from 'vitest';
import { parseFlowchart } from './parse';

describe('parseFlowchart', () => {
  it('reads the header\'s direction, defaulting to top down', () => {
    expect(parseFlowchart('flowchart LR\nA')).toMatchObject({ direction: 'LR' });
    expect(parseFlowchart('graph\nA')).toMatchObject({ direction: 'TB' });
    expect(parseFlowchart('---\ntitle: T\n---\ngraph TD;A')).toMatchObject({ title: 'T', direction: 'TD' });
  });

  it('reads a chain with & groups, link text, shapes, classes, and metadata', () => {
    const { stmts } = parseFlowchart('flowchart TD\nA[a] & B:::hot -->|x| C{c} -.- D@{ shape: hex, label: "d" }');
    expect(stmts).toEqual([{
      kind: 'chain', line: 2,
      groups: [
        [{ id: 'A', shape: 'rect', text: 'a', classes: [], line: 2 }, { id: 'B', classes: ['hot'], line: 2 }],
        [{ id: 'C', shape: 'diamond', text: 'c', classes: [], line: 2 }],
        [{ id: 'D', classes: [], meta: { shape: 'hex', label: 'd' }, line: 2 }],
      ],
      links: [{ stroke: 'normal', end: '>', text: 'x' }, { stroke: 'dotted' }],
    }]);
  });

  it('reads a quoted metadata value whole, commas and braces in it included', () => {
    const metaOf = (src: string) => (parseFlowchart(src).stmts[0] as { groups: { meta?: Record<string, string> }[][] }).groups[0]![0]!.meta;
    expect(metaOf('flowchart TD\nA@{ shape: rect, label: "Hello, world" }')).toEqual({ shape: 'rect', label: 'Hello, world' });
    expect(metaOf('flowchart TD\nA@{ label: "a}b" }')).toEqual({ label: 'a}b' });
  });

  it('reads metadata pairs set on lines of their own, as YAML writes them', () => {
    const metaOf = (src: string) => (parseFlowchart(src).stmts[0] as { groups: { meta?: Record<string, string> }[][] }).groups[0]![0]!.meta;
    expect(metaOf('flowchart TD\nA@{\n  shape: rect\n  label: "x"\n}')).toEqual({ shape: 'rect', label: 'x' });
  });

  it('merges a mention\'s metadata blocks, a later field over an earlier one', () => {
    const metaOf = (src: string) => (parseFlowchart(src).stmts[0] as { groups: { meta?: Record<string, string> }[][] }).groups[0]![0]!.meta;
    expect(metaOf('flowchart TD\nA@{ shape: diamond }@{ label: "Check" }')).toEqual({ shape: 'diamond', label: 'Check' });
    expect(metaOf('flowchart TD\nA@{ shape: diamond, label: "a" }@{ label: "b" }')).toEqual({ shape: 'diamond', label: 'b' });
  });

  it('reads a metadata key named __proto__ as data', () => {
    const { stmts } = parseFlowchart('flowchart TD\nD@{ __proto__: hex }');
    const meta = (stmts[0] as { groups: { meta?: Record<string, string> }[][] }).groups[0]![0]!.meta!;
    expect(Object.getPrototypeOf(meta)).toBe(Object.prototype);
    expect(Object.hasOwn(meta, '__proto__') && meta['__proto__']).toBe('hex');
  });

  it('reads subgraphs, nested, in each of their spellings', () => {
    const { stmts } = parseFlowchart('flowchart TD\nsubgraph one [First]\n direction LR\n a\n subgraph two\n b\n end\nend\nsubgraph "Quoted title"\nend\nsubgraph s3["Bracket"]\nend');
    expect(stmts).toMatchObject([
      { kind: 'subgraph', id: 'one', title: 'First', stmts: [{ kind: 'direction', value: 'LR' }, { kind: 'chain' }, { kind: 'subgraph', id: 'two', stmts: [{ kind: 'chain' }] }] },
      { kind: 'subgraph', id: 'Quoted title', title: 'Quoted title', stmts: [] },
      { kind: 'subgraph', id: 's3', title: 'Bracket', stmts: [] },
    ]);
  });

  it('reads style, classDef, class, and linkStyle statements', () => {
    const { stmts } = parseFlowchart('flowchart TD\nclassDef a,b fill:#f00, stroke:rgb(1, 2, 3)\nclass x,y a\nstyle x color:#fff\nlinkStyle 0,2 stroke:#0f0\nlinkStyle default color:red');
    expect(stmts).toEqual([
      { kind: 'classDef', names: ['a', 'b'], props: [['fill', '#f00'], ['stroke', 'rgb(1, 2, 3)']], line: 2 },
      { kind: 'class', ids: ['x', 'y'], className: 'a', line: 3 },
      { kind: 'style', id: 'x', props: [['color', '#fff']], line: 4 },
      { kind: 'linkStyle', indexes: [0, 2], props: [['stroke', '#0f0']], line: 5 },
      { kind: 'linkStyle', indexes: 'default', props: [['color', 'red']], line: 6 },
    ]);
  });

  it('refuses a header holding more than one word after its keyword, and keeps an unknown one', () => {
    expect(() => parseFlowchart('flowchart TD A --> B')).toThrow('Mermaid, line 1: expected at most one direction after "flowchart", found "TD A --> B"');
    expect(parseFlowchart('flowchart XY\nA')).toMatchObject({ direction: 'XY' });
    expect(parseFlowchart('flowchart LR %%{init: {}}%% %% note\nA')).toMatchObject({ direction: 'LR', directives: 1 });
  });

  it('reads a subgraph\'s bracketed title whole, and refuses an extra bracket rather than renaming the subgraph', () => {
    const { stmts } = parseFlowchart('flowchart TD\nsubgraph g [Review#59; approve]\nA\nend\nsubgraph My title\nend');
    expect(stmts).toMatchObject([
      { kind: 'subgraph', id: 'g', title: 'Review#59; approve', stmts: [{ kind: 'chain' }] },
      { kind: 'subgraph', id: 'My title', title: 'My title' },
    ]);
    expect(() => parseFlowchart('flowchart TD\nsubgraph S [See [draft]]\nA\nend\nS --> B')).toThrow(/line 2/);
  });

  it('refuses text with no flowchart header', () => {
    expect(() => parseFlowchart('A --> B')).toThrow(/line 1.*flowchart/);
  });

  it('names the line of an unexpected token and of an unclosed subgraph', () => {
    expect(() => parseFlowchart('flowchart TD\nA -->\nB')).toThrow(/line 2/);
    expect(() => parseFlowchart('flowchart TD\nsubgraph s\nA')).toThrow(/line 2.*"end"/);
    expect(() => parseFlowchart('flowchart TD\nA\nend')).toThrow(/line 3/);
  });

  it('names the same last line at the end of the file whatever line breaks the text uses', () => {
    for (const br of ['\n', '\r\n', '\r']) {
      expect(() => parseFlowchart(`flowchart TD${br}A -->`)).toThrow(/^Mermaid, line 2: expected a node, found the end of the file/);
    }
  });

  it('refuses a linkStyle list with an empty or a non-integer entry', () => {
    for (const list of ['1,,1', '1,', ',1', '1.5', '-1']) {
      expect(() => parseFlowchart(`flowchart TD\nA-->B\nB-->C\nlinkStyle ${list} stroke:#ff0000`)).toThrow(`"${list}" is not a list of link numbers`);
    }
  });
});
