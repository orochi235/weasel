import { describe, expect, it } from 'vitest';
import type { DataNode, DiagramData } from '@weasel-js/diagram';
import { sweepVocabulary } from '@weasel-js/registry/testing/sweepCoverage';
import { BASE_LANE, NODE_SAMPLES, PAGE_SAMPLES, ROW_SAMPLES, samplePage } from '../testing/graphSamples';
import { sweepGraph } from '../testing/sweepGraph';
import { ARCHITECTURE_COVERAGE } from './architecture/coverage';
import { writeArchitecture } from './architecture/write';
import { BLOCK_COVERAGE } from './block/coverage';
import { BLOCK_GAPS } from './block/read';
import { writeBlockDiagram } from './block/write';
import { C4_COVERAGE } from './c4/coverage';
import { writeC4 } from './c4/write';
import { CLASS_COVERAGE } from './class/coverage';
import { writeClassDiagram } from './class/write';
import { STYLE_KEYS } from './common/styles';
import { ER_COVERAGE } from './er/coverage';
import { writeErDiagram } from './er/write';
import { FLOWCHART_COVERAGE } from './flowchart/coverage';
import { META_KEYS, readFlowchart } from './flowchart/read';
import { writeFlowchart } from './flowchart/write';
import { KANBAN_COVERAGE } from './kanban/coverage';
import { writeKanban } from './kanban/write';
import { MINDMAP_COVERAGE } from './mindmap/coverage';
import { writeMindmap } from './mindmap/write';
import { REQUIREMENT_COVERAGE } from './requirement/coverage';
import { writeRequirementDiagram } from './requirement/write';
import { STATE_COVERAGE } from './state/coverage';
import { writeStateDiagram } from './state/write';

/** A shape with no place, whose size Mermaid would otherwise say nothing of. */
const NODE: DataNode = { id: 'a', lines: ['A'] };
/** {@link NODE} in the outline the kind draws every shape in, and every other outline. */
const rounded = {
  base: { ...NODE, outline: 'roundRect' },
  samples: { outline: { changes: NODE_SAMPLES.outline.changes.filter((o) => o !== 'roundRect') } },
} as const;

/** A page running down, which a kind that writes `direction TB` for it states rather than leaving unset. */
const STATED_DOWN = { samples: { direction: { changes: ['down', 'up', 'left', 'right'] as const } } };

/** A connector with no color, for a kind that holds none. */
const BARE = { base: {} } as const;
/** A group's and a container's title that is its id, as a namespace's is. */
const K = { id: 'k', role: 'container', label: 'k', members: ['a'] } as const;
/** The sample page with its connector between the other two shapes, so `a` drawn as a note has none to lose as `note for`. */
const { kind: _kind, ...APART } = samplePage({ edges: [{ from: 'b', to: 'c' }] });

describe('each Mermaid graph writer does what its tables say', () => {
  it('flowchart', () => {
    expect(sweepGraph(FLOWCHART_COVERAGE, writeFlowchart, { node: { base: NODE } })).toEqual([]);
  });

  it('class diagram', () => {
    expect(sweepGraph(CLASS_COVERAGE, writeClassDiagram, {
      page: { ...STATED_DOWN, base: APART },
      node: { base: NODE }, container: { base: K }, lane: { base: { ...BASE_LANE, label: 'l' } }, cluster: { base: { id: 'g', label: 'g', members: ['a'] } }, edgeStyle: BARE,
    })).toEqual([]);
  });

  it('state diagram', () => {
    expect(sweepGraph(STATE_COVERAGE, writeStateDiagram, {
      page: STATED_DOWN, node: rounded, container: { samples: { role: { changes: ['pool'], given: { lanes: [BASE_LANE, { id: 'l2', members: [] }] } } } }, lane: { base: { id: 'l', members: ['a'] } }, edgeStyle: BARE,
    })).toEqual([]);
  });

  it('ER diagram', () => {
    const ends = { markerStart: 'crow-one', markerEnd: 'crow-one' } as const;
    expect(sweepGraph(ER_COVERAGE, writeErDiagram, {
      page: STATED_DOWN, node: { base: NODE }, edge: { base: { from: 'a', to: 'b', label: 'go', colors: ends }, samples: { colors: { changes: [{ ...ends, stroke: '#123456' }] } } },
      edgeStyle: { base: ends, samples: {
        markerStart: { changes: ['crow-many', 'crow-zero-one', 'crow-one-many', 'crow-zero-many', 'circle', { key: 'crow-one', size: 12 }, null] },
        markerEnd: { changes: ['crow-many', 'crow-zero-one', 'crow-one-many', 'crow-zero-many', 'circle', { key: 'crow-one', size: 12 }, null] },
      } },
    })).toEqual([]);
  });

  it('requirement diagram', () => {
    expect(sweepGraph(REQUIREMENT_COVERAGE, writeRequirementDiagram, {
      page: STATED_DOWN, node: { base: NODE },
      edge: {
        base: { from: 'a', to: 'b', label: '<<satisfies>>', colors: { dash: [4, 4] } },
        samples: { label: { changes: ['<<derives>>', 'stop'] }, colors: { changes: [{ dash: [4, 4], stroke: '#123456' }] } },
      },
      edgeStyle: { base: { dash: [4, 4] }, samples: { dash: { changes: [[6, 4], []] } } },
      // The page's own edge names the shape swept.
      around: (data) => ({ ...data, edges: data.edges.filter((e) => e.label !== undefined) }),
    })).toEqual([]);
  });

  it('C4 diagram', () => {
    expect(sweepGraph(C4_COVERAGE, writeC4, {
      page: { base: { id: 'p', width: 400, height: 300, data: samplePage().data, notation: 'c4-context' }, samples: { notation: { changes: ['c4-component', 'c4-deployment'], same: ['c4-context'] } } },
      node: { base: rounded.base, samples: { ...rounded.samples, outline: { changes: rounded.samples.outline.changes.filter((o) => o !== 'rect'), same: ['rect'] }, style: { changes: ['muted', 'warning'], same: ['accent', 'default'] } } },
      edgeStyle: { samples: { markerEnd: { changes: ['circle', null], same: ['arrow'], given: { markerStart: 'arrow' } } } },
      rows: { label: { samples: {
        style: { ...ROW_SAMPLES.label.samples.style, changes: [{ fontSize: 20 }, { fontFamily: 'Courier' }, { italic: true }, { fontSize: 10 }], same: [{}, { bold: true }] },
      } } },
      edge: { samples: { fromPort: { changes: ['n'], given: { toPort: 's' } }, toPort: { changes: ['w'], given: { fromPort: 'e' } } } },
    })).toEqual([]);
  });

  it('architecture diagram', () => {
    expect(sweepGraph(ARCHITECTURE_COVERAGE, writeArchitecture, {
      node: rounded, edgeStyle: BARE, page: { samples: { direction: { changes: ['up', 'down', 'left'], same: ['right'] } } },
      edge: { samples: {
        fromPort: { changes: ['n', 'custom'], same: ['e'] }, toPort: { changes: ['s', 'custom'], same: ['w'] }, routedPorts: { changes: [{ from: 'n' }] },
        label: { changes: ['go'], same: [''] },
      }, base: { from: 'a', to: 'b' } },
    })).toEqual([]);
  });

  it('block diagram', () => {
    const cells = [{ columns: 2 }, { spans: { a: 2 } }, { skips: { b: 1 } }].map((grid) => ({ name: 'grid', options: { ...BLOCK_GAPS, grid } }) as const);
    expect(sweepGraph(BLOCK_COVERAGE, writeBlockDiagram, {
      page: { samples: { layout: {
        changes: [...PAGE_SAMPLES.layout.changes, ...cells],
        same: [...PAGE_SAMPLES.layout.same!, { name: 'grid', options: { ...BLOCK_GAPS, grid: {} } }],
      } } },
      node: { base: NODE }, container: { base: { id: 'k', role: 'container', members: ['a'] } },
      lane: { base: { id: 'l', members: ['a'] } }, cluster: { base: { id: 'g', members: ['a'] } }, edgeStyle: BARE,
    })).toEqual([]);
  });

  it('mind map', () => {
    const branch = { from: 'a', to: 'b', colors: { markerEnd: null } } as const;
    expect(sweepGraph(MINDMAP_COVERAGE, writeMindmap, {
      node: { base: { ...NODE, outline: 'rect' }, samples: { outline: { changes: ['roundRect', 'ellipse', 'cloud', 'hexagon', 'nobody-drew-this'] } } },
      edge: { base: branch, samples: { label: { changes: ['go'], same: [''] } } },
      edgeStyle: { base: { markerEnd: null }, samples: { markerEnd: { changes: ['arrow', 'circle'] } } },
      around: (data: DiagramData) => ({ ...data, edges: data.edges.map((e) => ({ ...e, colors: { markerEnd: null, ...e.colors } })) }),
    })).toEqual([]);
  });

  it('kanban board', () => {
    const board = { id: 'board', role: 'pool', axis: 'x', lanes: [BASE_LANE] } as const;
    const ends = { changes: ['c'] };
    expect(sweepGraph(KANBAN_COVERAGE, writeKanban, {
      node: { base: NODE }, edge: { samples: { from: ends, to: ends } },
      cluster: { base: { id: 'g', members: [] }, samples: { members: { changes: [['nobody']] } } },
      container: { base: board, samples: { role: { changes: ['container'] }, members: { changes: [['b']] }, axis: { changes: ['y'], same: ['x'] }, lanes: { changes: [[{ id: 'l2', members: ['b'] }]] } } },
      // The cards have to be in a column, whichever item is swept.
      around: (data) => (data.containers !== undefined ? data : { ...data, containers: [{ ...board, lanes: [{ id: 'l', members: data.nodes.map((n) => n.id) }] }] }),
    })).toEqual([]);
  });
});

describe('the flowchart reader does what its vocabularies say with', () => {
  const read = (text: string) => {
    const { document, warnings } = readFlowchart(text);
    return { out: document, warnings };
  };
  const pairs = (p: Readonly<Record<string, string>>, sep: string) => Object.entries(p).map(([k, v]) => `${k}:${v}`).join(sep);
  const COLOR = { changes: ['#123456', 'red', 'nonsense'] };
  const styles = { fill: COLOR, stroke: COLOR, color: COLOR, 'stroke-width': { changes: ['3px', 'thick'] }, 'stroke-dasharray': { changes: ['6 4', 'x'] } };

  it('a shape\'s and a link\'s styles', () => {
    for (const [line, samples] of [['style a', styles], ['linkStyle 0', { ...styles, fill: { changes: ['#123456'] } }]] as const) {
      const faults = sweepVocabulary({ vocabulary: STYLE_KEYS, samples, base: { stroke: '#000' }, read: (p) => read(`flowchart TD\n  a --> b\n  ${line} ${pairs(p, ',')}`) });
      // A link has no fill, which Mermaid ignores on one too.
      expect(faults.filter((f) => !(line === 'linkStyle 0' && f.startsWith('fill')))).toEqual([]);
    }
  });

  it('a shape\'s metadata', () => {
    expect(sweepVocabulary({
      vocabulary: META_KEYS, samples: { shape: { changes: ['circle', 'nobody-drew-this'], same: ['rect'] }, label: { changes: ['Z'] } },
      read: (p) => read(`flowchart TD\n  a@{ ${pairs({ ...p, shape: p.shape ?? 'rect' }, ', ').replace(/:/g, ': ')} }`),
    })).toEqual([]);
  });
});
