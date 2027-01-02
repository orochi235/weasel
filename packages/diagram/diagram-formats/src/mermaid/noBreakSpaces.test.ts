import type { DiagramData } from '@weasel-js/diagram';
import type { PlotData } from '@weasel-js/plot';
import { describe, expect, it } from 'vitest';
import type { DiagramDocument, DocumentPage } from '../document';
import { DIAGRAM_MERMAID } from './format';

/** `text` between no-break spaces. */
const held = (text: string) => `\u00a0${text}\u00a0`;
const sheet = { id: 'p', width: 800, height: 500 };
const back = (page: DocumentPage) => {
  const { text } = DIAGRAM_MERMAID.write!({ pages: [page] });
  return JSON.stringify((DIAGRAM_MERMAID.read!(text) as { document: DiagramDocument }).document.pages[0]);
};
const missing = (page: DocumentPage, texts: readonly string[]) => {
  const read = back(page);
  return texts.filter((t) => !read.includes(`"${held(t)}"`));
};

describe('no-break spaces at the ends of a label', () => {
  const pair: DiagramData = { nodes: [{ id: 'a', lines: [held('One')] }, { id: 'b', lines: ['Two'] }], edges: [{ from: 'a', to: 'b', label: held('go') }] };
  const two: DiagramData = { ...pair, nodes: [{ id: 'a', lines: ['One', held('more')] }, { id: 'b', lines: ['Two'] }, { id: 'n', outline: 'note', lines: [held('noted')] }] };
  const noted: DiagramData = { ...two, edges: [...two.edges, { from: 'n', to: 'a' }] };
  const board: DiagramData = {
    nodes: [{ id: 'a', lines: [held('One')] }], edges: [],
    containers: [{ id: 'k', role: 'pool', axis: 'x', lanes: [{ id: 'l', label: held('Todo'), members: ['a'] }] }],
  };
  const graphs: [string, DiagramData, string[]][] = [
    ['flowchart', pair, ['One', 'go']], ['class', pair, ['One', 'go']], ['state', noted, ['more', 'go', 'noted']], ['er', pair, ['One', 'go']],
    ['requirement', { ...pair, edges: [] }, ['One']], ['block', pair, ['One', 'go']], ['architecture', { ...pair, edges: [] }, ['One']],
    ['c4-context', pair, ['One', 'go']], ['kanban', board, ['Todo']],
  ];

  it.each(graphs)('read back from a %s page', (notation, data, texts) => {
    expect(missing({ kind: 'graph', ...sheet, notation, data }, texts)).toEqual([]);
  });

  it('do not wrap a kanban card\'s text or a C4 description, and stay in it', () => {
    expect(missing({ kind: 'graph', ...sheet, notation: 'kanban', data: board }, ['One'])).toEqual([]);
    const described: DiagramData = { nodes: [{ id: 'a', lines: ['Api', held('10\u00a0km')] }], edges: [] };
    expect(missing({ kind: 'graph', ...sheet, notation: 'c4-context', data: described }, ['10\u00a0km'])).toEqual([]);
  });

  it('read back from a sequence', () => {
    expect(missing({ kind: 'sequence', ...sheet, name: held('Title'), data: {
      participants: [{ id: 'a', label: held('Ann') }, { id: 'b' }], boxes: [{ id: 'x', label: held('Team'), members: ['a'] }],
      steps: [
        { kind: 'message', id: 'm', from: 'a', to: 'b', line: 'solid', head: 'arrow', text: held('R&') },
        { kind: 'note', id: 'n', over: ['a'], text: held('note') },
        { kind: 'fragment', id: 'f', type: 'loop', sections: [{ id: '0', label: held('again'), steps: [] }] },
      ],
    } }, ['Title', 'Ann', 'Team', 'R&', 'note', 'again'])).toEqual([]);
  });

  const charts: [string, PlotData, string[]][] = [
    ['timeline', { kind: 'timeline', title: held('Title'), sections: [{ name: held('Part'), periods: [{ label: held('2026'), events: [held('event')] }] }] }, ['Title', 'Part', '2026', 'event']],
    ['gantt', { kind: 'gantt', title: held('Title'), sections: [{ name: held('Part'), tasks: [
      { name: held('Task'), start: { kind: 'date', date: '2026-01-05' }, end: { kind: 'duration', amount: 3, unit: 'd' } },
    ] }] }, ['Title', 'Part', 'Task']],
  ];
  it.each(charts)('read back from a %s', (_kind, data, texts) => {
    expect(missing({ kind: 'plot', ...sheet, data }, texts)).toEqual([]);
  });
});
