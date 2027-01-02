import { describe, expect, it } from 'vitest';
import type { GraphPage, SequencePage } from '../../document';
import { readErDiagram } from '../er/read';
import { readFlowchart } from '../flowchart/read';
import { DIAGRAM_MERMAID } from '../format';
import { readMermaidSequence } from '../sequence/read';
import { frontMatter, headerWord } from './header';

describe('headerWord', () => {
  it('skips front matter exactly where frontMatter reads one', () => {
    expect(headerWord('---\ntitle: x\n---\nflowchart TD')).toEqual({ word: 'flowchart', text: 'flowchart TD', line: 4 });
    expect(frontMatter('---\nflowchart TD').lines).toBe(0);
    expect(headerWord('---\nflowchart TD')).toEqual({ word: '---', text: '---', line: 1 });
  });

  it('passes over accessibility statements before the header, as every reader does, so detection and reading agree', () => {
    const lead = 'accTitle: Release schedule\naccDescr {\n  Two\n  lines\n}\n';
    expect(headerWord(`${lead}gantt\n  A :a, 2024-01-01, 1d`)).toEqual({ word: 'gantt', text: 'gantt', line: 6 });
    expect(headerWord('accDescr {\n never closed\ngantt')).toBeNull();
    for (const [body, kind] of [['gantt\n  A :a, 2024-01-01, 1d', 'plot'], ['erDiagram\n  A ||--o{ B : has', 'graph'], ['flowchart TD\n  A --> B', 'graph']] as const) {
      const text = `${lead}${body}`;
      expect(DIAGRAM_MERMAID.detect(text)).toBe(true);
      const { document, warnings } = DIAGRAM_MERMAID.read!(text) as unknown as { document: { pages: { kind: string; name?: string }[] }; warnings: string[] };
      expect(document.pages[0]).toMatchObject({ kind, name: 'Release schedule' });
      expect(warnings).toContain('Mermaid accessible descriptions were dropped.');
    }
    expect((readFlowchart(`${lead}flowchart TD\n  A --> B`).document.pages[0] as GraphPage).data.nodes.map((n) => n.id)).toEqual(['A', 'B']);
  });
});

describe('a file opening with a byte order mark', () => {
  const BOM = '\uFEFF';
  const name = (page: unknown) => (page as GraphPage | SequencePage).name;

  it('keeps its front matter, through detect and import', () => {
    const text = `${BOM}---\ntitle: Orders\n---\nflowchart TD\nA --> B`;
    expect(headerWord(text)).toEqual({ word: 'flowchart', text: 'flowchart TD', line: 4 });
    expect(DIAGRAM_MERMAID.detect(text)).toBe(true);
    expect(name((DIAGRAM_MERMAID.read!(text) as unknown as { document: { pages: unknown[] } }).document.pages[0])).toBe('Orders');
  });

  it('is read by the flowchart, ER, and sequence readers directly, with front matter or none', () => {
    expect(name(readFlowchart(`${BOM}---\ntitle: F\n---\nflowchart TD\nA`).document.pages[0])).toBe('F');
    expect(readFlowchart(`${BOM}flowchart TD\nA`).document.pages).toHaveLength(1);
    expect(name(readErDiagram(`${BOM}---\ntitle: E\n---\nerDiagram\nA`).document.pages[0])).toBe('E');
    expect(name(readMermaidSequence(`${BOM}---\ntitle: S\n---\nsequenceDiagram\nA->>B: hi`).document.pages[0])).toBe('S');
  });

  it('leaves error line numbers where they are', () => {
    expect(() => readErDiagram(`${BOM}erDiagram\nA ||--|| B`)).toThrow(/^Mermaid, line 2:/);
    expect(() => readFlowchart(`${BOM}---\ntitle: F\n---\nflowchart TD\nA -->`)).toThrow(/^Mermaid, line 5:/);
  });
});
