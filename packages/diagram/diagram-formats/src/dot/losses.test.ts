import { describe, expect, it } from 'vitest';
import type { DiagramData } from '@weasel-js/diagram';
import { asGraph } from '../testing/asGraph';
import { readDot } from './read';
import { writeDot } from './write';

const write = (data: DiagramData) => writeDot({ pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data }], theme: 'paper' });
const box = { width: 40, height: 20 };

describe('writing DOT warns of', () => {
  it.each<[string, DiagramData, string]>([
    ['pins', { nodes: [{ id: 'a', pinned: true }], edges: [] }, 'DOT holds no editing settings; pins and reorder axes were dropped.'],
    ['reorder axes', { nodes: [{ id: 'a' }], edges: [], clusters: [{ id: 'g', members: ['a'], reorder: 'x' }] }, 'DOT holds no editing settings; pins and reorder axes were dropped.'],
    ['a shape\'s own padding', { nodes: [{ id: 'a', padding: 20 }], edges: [] }, 'DOT spaces a shape\'s text its own way; padding, gaps, text placement and row heights were dropped.'],
    ['a row\'s own font', { nodes: [{ id: 'a', rows: [{ kind: 'label', text: 'A', style: { fontSize: 20 } }] }], edges: [] }, 'DOT writes a shape\'s text in one face; rows\' own fonts, sizes and weights were dropped.'],
    ['a label\'s own place', { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', label: 'x', labelPlacement: { at: 'start' } }] }, 'DOT places a connector\'s label itself; labels\' own places were dropped.'],
    ['a marker\'s own size', { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { markerEnd: { key: 'arrow', size: 9 } } }] }, 'DOT draws arrowheads to its own scale; markers\' own sizes were dropped.'],
    ['places it cannot write for every shape', { nodes: [{ id: 'a', at: { x: 0, y: 0 }, ...box }, { id: 'b' }], edges: [] }, 'DOT places every shape by its place and size or none; the page is laid out again when read.'],
  ])('%s', (_what, data, sentence) => {
    expect(write(data).warnings).toContain(sentence);
  });

  it('nothing at the defaults a scene writes on every shape', () => {
    const { warnings } = write({ nodes: [{ id: 'a', at: { x: 0, y: 0 }, ...box, padding: 8, gap: 4, verticalAlign: 'center', pinned: false }], edges: [] });
    expect(warnings).toEqual([]);
  });
});

it('writes a group\'s heading rows under its label', () => {
  const { text } = write({ nodes: [{ id: 'a' }], edges: [], clusters: [{ id: 'g', label: 'Group', rows: [{ kind: 'field', label: 'n', value: '3' }], members: ['a'] }] });
  expect(asGraph(readDot(text).document.pages[0]!).data.containers![0]!.label).toBe('Group\nn: 3');
});

it('reads a colorscheme without reporting it dropped', () => {
  expect(readDot('digraph { a [colorscheme=svg, color=green] }').warnings).toEqual([]);
});

it('says nothing of what Graphviz writes about its own drawing', () => {
  expect(readDot('digraph { subgraph cluster_k { lwidth=1; lheight=0.2; a [_draw_="c 7 -#000000"] } }').warnings).toEqual([]);
});
