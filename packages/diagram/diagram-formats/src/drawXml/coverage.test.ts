import { expect, it } from 'vitest';
import type { KeyRule, Vocabulary } from '@weasel-js/registry';
import { sweepVocabulary, type KeySamples, type Sample, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import { LABEL_PLACEMENT } from '@weasel-js/diagram';
import { EDGE_SAMPLES } from '../testing/graphSamples';
import { sweepGraph } from '../testing/sweepGraph';
import { DRAW_COVERAGE } from './coverage';
import { DIAGRAM_DRAW_XML } from './format';
import { EDGE_KEYS, EDGE_LABEL_KEYS, REGION_KEYS, VERTEX_KEYS } from './vocabulary';

it('the draw-style XML writer does what its tables say', () => {
  expect(sweepGraph(DRAW_COVERAGE, DIAGRAM_DRAW_XML.write!, {
    // A scene states where every shape's text sits, so the writer does too.
    node: { samples: { verticalAlign: { changes: ['top', 'bottom', 'center'] } } },
    // Both are read back as they were given, a direction or a place that is the default too.
    page: { samples: { direction: { changes: ['down', 'up', 'left', 'right'] } } },
    edge: { samples: { labelPlacement: { changes: [LABEL_PLACEMENT, ...EDGE_SAMPLES.labelPlacement.changes, { at: 'end', inset: 4 }, { at: 0.2, offset: 9, dodge: false }] } } },
    container: { samples: { role: { changes: ['pool'] }, lanes: { changes: [[{ id: 'l2', members: ['b'] }]], given: { role: 'pool' } } } },
  })).toEqual([]);
});

type Style = Readonly<Record<string, string>>;
const styled = (p: Style, names = '') => `${names}${Object.entries(p).map(([k, v]) => `${k}=${v};`).join('')}`;
const vertex = (id: string, style: string, at: string, parent = '1') =>
  `<mxCell id="${id}" value="${id}" style="${style}" vertex="1" parent="${parent}"><mxGeometry ${at} as="geometry"/></mxCell>`;

/** What each key of `vocabulary` is tried at: `own`, or for a key that is not read, a value no draw app gives by itself. */
const samplesFor = <R extends Readonly<Record<string, KeyRule>>>(vocabulary: Vocabulary<R>, own: Readonly<Record<string, Sample<string, Style>>>): KeySamples<R> =>
  Object.fromEntries(Object.keys(vocabulary.rules).map((key) => [key, own[key] ?? { changes: ['7'], same: [''] }])) as KeySamples<R>;

const COLOR = { changes: ['#123456', 'none', 'nonsense'], same: ['', 'default'] };
const COLORS = {
  fillColor: COLOR, strokeColor: COLOR, fontColor: COLOR, strokeWidth: { changes: ['3'] }, dashed: { changes: ['1'], same: ['0'] },
  dashPattern: { changes: ['8 8'], given: { dashed: '1' } }, fixDash: { changes: ['1'], same: ['0'], given: { dashed: '1', strokeWidth: '2' } },
};
const DEFAULTS = { opacity: { changes: ['40'], same: ['100', ''] }, shadow: { changes: ['1'], same: ['0'] }, align: { changes: ['left', 'right'], same: ['center'] } };

/** Reads `cells` and lists the faults of the cell they set one key on. */
async function faultsOf<R extends Readonly<Record<string, KeyRule>>>(
  vocabulary: Vocabulary<R>, own: Readonly<Record<string, Sample<string, Style>>>, cells: (p: Style) => string,
): Promise<readonly string[]> {
  // The reader is async, where a sweep is not: each file the sweep asks for is read first, and then looked up.
  const read = new Map<string, Swept>();
  const asked = new Set<string>();
  const sweep = () => sweepVocabulary({
    vocabulary, samples: samplesFor(vocabulary, own),
    read: (p) => {
      asked.add(cells(p));
      return read.get(cells(p)) ?? { out: null, warnings: [] };
    },
  });
  sweep();
  for (const text of asked) {
    const { document, warnings } = await DIAGRAM_DRAW_XML.read!(`<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${text}</root></mxGraphModel>`);
    read.set(text, { out: document, warnings });
  }
  return sweep();
}

it('the draw-style XML reader does what its vocabulary says with a shape\'s style', async () => {
  const COMPARED = { changes: ['0.4'] };
  expect(await faultsOf(VERTEX_KEYS, {
    ...COLORS, ...DEFAULTS,
    shape: { changes: ['hexagon', 'cloud', 'nobody-drew-this'], same: ['rect'] },
    container: { changes: ['1'], same: ['0'] }, html: { changes: ['1'], same: ['0'] },
    rotation: { changes: ['45'], same: ['0', '360'] }, direction: { changes: ['south'], same: ['east'], given: { shape: 'hexagon' } },
    flipH: { changes: ['1'], same: ['0'], given: { shape: 'hexagon' } }, flipV: { changes: ['1'], same: ['0'], given: { shape: 'hexagon' } },
    rounded: { changes: ['1'], same: ['0'] }, arcSize: { changes: ['50'], same: ['10'], given: { rounded: '1' } },
    absoluteArcSize: { changes: ['1'], same: ['0'], given: { rounded: '1', arcSize: '50' } },
    outline: { changes: ['end', 'catching'], same: ['standard'], given: { shape: 'mxgraph.bpmn.event' } },
    gwType: { changes: ['exclusive', 'parallel'], given: { shape: 'mxgraph.bpmn.gateway2' } },
    isLoopSub: { changes: ['1'], given: { shape: 'mxgraph.bpmn.task' } },
    size: COMPARED, verticalLabelPosition: { changes: ['top', 'bottom'], same: ['middle'] },
    fontSize: { changes: ['20'] }, fontFamily: { changes: ['Courier'], same: [''] }, fontStyle: { changes: ['1', '2', '4', '8'] },
    verticalAlign: { changes: ['top', 'bottom', 'middle'] },
  }, (p) => vertex('&lt;b&gt;a&lt;/b&gt;', styled(p), 'width="80" height="60"') + vertex('b', '', 'x="200" width="80" height="60"'))).toEqual([]);
});

it('the draw-style XML reader reports a symbol inside a BPMN event, and not the one an event-based gateway is drawn with', async () => {
  const warned = async (shape: string) => (await DIAGRAM_DRAW_XML.read!(`<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${
    vertex('a', `shape=mxgraph.bpmn.${shape};outline=catching;symbol=multiple;`, 'width="50" height="50"')}</root></mxGraphModel>`)).warnings;
  expect(await warned('event')).toContain('Symbols inside BPMN figures were left out.');
  expect(await warned('gateway2')).not.toContain('Symbols inside BPMN figures were left out.');
});

it('the draw-style XML reader does what its vocabulary says with a swimlane\'s style', async () => {
  expect(await faultsOf(REGION_KEYS, {
    ...COLORS, ...DEFAULTS, dashPattern: { changes: ['8 8'] }, fixDash: { changes: ['1'] },
    shape: { changes: ['table'], same: ['swimlane'], given: { container: '1' } }, container: { changes: ['1'], same: ['0'] }, html: { changes: ['1'], same: ['0'] },
    horizontal: { changes: ['0'], same: ['1'] }, startSize: { changes: ['0', '40'] }, weaselRole: { changes: ['container'], same: ['pool'] },
    swimlaneFillColor: COLOR, fontStyle: { changes: ['2'], same: ['0', '1'] }, rotation: { changes: ['45'], same: ['0'] },
  }, (p) => vertex('&lt;b&gt;p&lt;/b&gt;', styled(p, p.shape === undefined ? 'swimlane;' : ''), 'width="400" height="300"')
    + vertex('l', 'swimlane;', 'y="40" width="200" height="260"', '&lt;b&gt;p&lt;/b&gt;'))).toEqual([]);
});

it('the draw-style XML reader does what its vocabulary says with a connector\'s style', async () => {
  const HEADS = { changes: ['block', 'open', 'diamond', 'nobody-drew-this'], same: ['none'] };
  const onto = (value: string, key: string, other: string) => ({ changes: [value], given: { [key]: other } });
  expect(await faultsOf(EDGE_KEYS, {
    ...COLORS, ...DEFAULTS, html: { changes: ['1'], same: ['0'] }, weaselDodge: { changes: ['0'] },
    edgeStyle: { changes: ['orthogonalEdgeStyle'], same: ['none'] }, curved: { changes: ['1'], same: ['0'] },
    noEdgeStyle: { changes: ['1'], same: ['0'], given: { edgeStyle: 'orthogonalEdgeStyle' } },
    startArrow: HEADS, endArrow: { changes: ['none', 'open', 'classic'], same: ['block'] },
    startFill: { changes: ['0'], same: ['1'], given: { startArrow: 'diamond' } }, endFill: { changes: ['0'], same: ['1'], given: { endArrow: 'diamond' } },
    exitX: onto('1', 'exitY', '0.5'), exitY: onto('1', 'exitX', '0.5'), entryX: onto('1', 'entryY', '0.5'), entryY: onto('1', 'entryX', '0.5'),
    exitDx: { changes: ['9'], same: ['0'], given: { exitX: '1', exitY: '0.5' } }, exitDy: { changes: ['9'], same: ['0'], given: { exitX: '1', exitY: '0.5' } },
    entryDx: { changes: ['9'], same: ['0'], given: { entryX: '1', entryY: '0.5' } }, entryDy: { changes: ['9'], same: ['0'], given: { entryX: '1', entryY: '0.5' } },
    fillColor: { changes: ['#123456'] }, startSize: { changes: ['12'], same: ['6'] }, verticalAlign: { changes: ['bottom'], same: ['middle'] },
  }, (p) => vertex('a', '', 'width="80" height="60"') + vertex('b', '', 'x="200" width="80" height="60"')
    + `<mxCell id="e" value="&lt;b&gt;go&lt;/b&gt;" style="${styled(p)}" edge="1" parent="1" source="a" target="b"><mxGeometry x="0" y="5" relative="1" as="geometry"/></mxCell>`)).toEqual([]);
});

it('the draw-style XML reader does what its vocabulary says with a label in a cell of its own', async () => {
  expect(await faultsOf(EDGE_LABEL_KEYS, {
    ...DEFAULTS, html: { changes: ['1'], same: ['0'] }, fontColor: COLOR, shape: { changes: ['group'] },
    fillColor: { changes: ['#123456'], same: ['none'] }, strokeColor: { changes: ['#123456'], same: ['none'] },
  }, (p) => vertex('a', '', 'width="80" height="60"') + vertex('b', '', 'x="200" width="80" height="60"')
    + '<mxCell id="e" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>'
    + vertex('&lt;b&gt;l&lt;/b&gt;', styled(p), 'relative="1"', 'e'))).toEqual([]);
});
