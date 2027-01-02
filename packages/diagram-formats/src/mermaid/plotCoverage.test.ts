import { sweepVocabulary, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import type { NodeStyle } from '@weasel-js/diagram';
import { describe, expect, it } from 'vitest';
import type { ImportResult } from '../document';
import { sweepPlots, sweepSequence } from '../testing/sweepData';
import { DIAGRAM_MERMAID } from './format';
import { GANTT_KEYS } from './gantt/read';
import { BRANCH_KEYS, CHERRY_PICK_KEYS, COMMIT_KEYS, MERGE_KEYS } from './gitgraph/parse';
import { MERMAID_PLOTS } from './plotCoverage';
import { POINT_STYLE_KEYS } from './quadrant/parse';
import { RADAR_KEYS } from './radar/parse';
import { SEQUENCE_COVERAGE } from './sequence/coverage';
import { PARTICIPANT_KEYS } from './sequence/parse';

it('each Mermaid chart writer does what its tables say', () => {
  expect(sweepPlots(MERMAID_PLOTS, DIAGRAM_MERMAID.write!)).toEqual([]);
});

it('the Mermaid sequence writer does what its tables say', () => {
  expect(sweepSequence(SEQUENCE_COVERAGE, DIAGRAM_MERMAID.write!)).toEqual([]);
});

it('the Mermaid sequence writer carries a region\'s fill, which its colors rule says', () => {
  const written = (colors: Partial<NodeStyle>) => DIAGRAM_MERMAID.write!({
    pages: [{ kind: 'sequence', id: 'p', width: 9, height: 9, data: { participants: [{ id: 'a' }], steps: [{ kind: 'fragment', id: 'f', type: 'region', sections: [{ id: '0', steps: [] }], colors }] } }],
  });
  expect(written({ fill: '#123456' }).warnings).toEqual(written({}).warnings);
  expect(written({ fill: '#123456' }).text).not.toBe(written({}).text);
});

/** What `text` reads as. A key Mermaid itself refuses throws, and the error names it. */
function read(text: string): Swept {
  try {
    const { document, warnings } = DIAGRAM_MERMAID.read!(text) as ImportResult;
    return { out: document, warnings };
  } catch (error) {
    return { out: undefined, warnings: [(error as Error).message] };
  }
}
type Pairs = Readonly<Record<string, string>>;
const lines = (p: Pairs) => Object.entries(p).map(([k, v]) => `  ${k} ${v}`).join('\n');
const quoted = (p: Pairs) => Object.entries(p).map(([k, v]) => `${k}: "${v}"`).join(' ');

describe('a Mermaid reader does what its vocabulary says with', () => {
  it('a gantt\'s settings', () => {
    expect(sweepVocabulary({
      vocabulary: GANTT_KEYS, read: (p) => read(`gantt\n${lines(p)}\n  T :2026-01-05, 3d`),
      samples: {
        title: { changes: ['Plan'], same: [''] }, dateFormat: { changes: ['DD/MM/YYYY'] }, axisFormat: { changes: ['%H:%M'] },
        excludes: { changes: ['weekends', 'sunday, 2026-01-06'] }, todayMarker: { changes: ['off', 'stroke:#0f0'] },
      },
    })).toEqual([]);
  });

  it('a radar\'s options', () => {
    const NUMBER = { changes: ['3', 'x'] };
    expect(sweepVocabulary({
      vocabulary: RADAR_KEYS, read: (p) => read(`radar-beta\n  axis a, b\n${lines(p)}`),
      samples: { max: NUMBER, min: NUMBER, ticks: NUMBER, graticule: { changes: ['polygon', 'circle', 'x'] }, showLegend: { changes: ['true', 'false', 'x'] } },
    })).toEqual([]);
  });

  it('a quadrant point\'s style', () => {
    const COLOR = { changes: ['#123456', 'red'] };
    expect(sweepVocabulary({
      vocabulary: POINT_STYLE_KEYS, read: (p) => read(`quadrantChart\n  P: [0.5, 0.5] ${Object.entries(p).map(([k, v]) => `${k}: ${v}`).join(', ')}`),
      samples: { radius: { changes: ['4', 'x'] }, color: COLOR, 'stroke-color': COLOR, 'stroke-width': { changes: ['2px', '2', 'x'] } },
    })).toEqual([]);
  });

  it('a gitGraph command\'s attributes', () => {
    const TEXT = { changes: ['v1', 'two words'] };
    const TYPE = { changes: ['REVERSE', 'NORMAL', 'x'] };
    const after = (command: string) => (p: Pairs) => read(`gitGraph\n  commit id: "one"\n  branch dev\n  commit id: "two"\n  checkout main\n  ${command} ${quoted(p)}`);
    expect(sweepVocabulary({ vocabulary: COMMIT_KEYS, read: after('commit'), samples: { id: TEXT, type: TYPE, tag: TEXT, msg: TEXT } })).toEqual([]);
    expect(sweepVocabulary({ vocabulary: BRANCH_KEYS, read: after('branch b'), samples: { order: { changes: ['2', 'x'] } } })).toEqual([]);
    expect(sweepVocabulary({ vocabulary: MERGE_KEYS, read: after('merge dev'), samples: { id: TEXT, type: TYPE, tag: TEXT } })).toEqual([]);
    expect(sweepVocabulary({
      vocabulary: CHERRY_PICK_KEYS, base: { id: 'two' }, read: after('cherry-pick'), samples: { id: { changes: ['one', 'x'] }, tag: TEXT, parent: TEXT },
    })).toEqual([]);
  });

  it('a participant\'s metadata', () => {
    expect(sweepVocabulary({
      vocabulary: PARTICIPANT_KEYS, read: (p) => read(`sequenceDiagram\n  participant A@{ ${Object.entries(p).map(([k, v]) => `"${k}" : "${v}"`).join(', ')} }`),
      samples: {
        type: { changes: ['actor', 'boundary', 'control', 'entity', 'database', 'collections', 'queue', 'nobody-drew-this'], same: ['participant'] },
        alias: { changes: ['Zed'], same: ['A'] },
      },
    })).toEqual([]);
  });
});
