import { placedPagesOf } from '@weasel-js/core';
import { DIAGRAM_THEMES, sequenceRootOf, type SequenceData } from '@weasel-js/diagram';
import { describe, expect, it } from 'vitest';
import { formatFits, formatFitsKinds, type DiagramDocument, type SequencePage } from './document';
import { DIAGRAM_DOT } from './dot/format';
import { documentFromScene } from './fromScene';
import { DIAGRAM_JSON } from './jsonFormat';
import { scenePageKinds } from './pageKinds';
import { exportPageSvg } from './pageSvg';
import { sequenceRootIdOf } from './sequencePage';
import { MEASURE, drawnScene } from './testing/docScene';
import { documentSpecs } from './toScene';

const DATA: SequenceData = {
  participants: [{ id: 'a', label: 'Alice' }, { id: 'b' }],
  steps: [
    { kind: 'message', id: 'm1', from: 'a', to: 'b', text: 'hello', line: 'solid', head: 'arrow' },
    { kind: 'note', id: 'n1', over: ['b'], side: 'right', text: 'thinks' },
  ],
};

const DOC: DiagramDocument = {
  pages: [
    { kind: 'graph', id: 'g', width: 400, height: 300, data: { nodes: [{ id: 'x', lines: ['x'], at: { x: 20, y: 20 } }], edges: [] } },
    { kind: 'sequence', id: 's', name: 'Hello', width: 100, height: 100, data: DATA },
  ],
};

function sceneOf(doc: DiagramDocument) {
  return drawnScene(documentSpecs(doc, { measure: MEASURE, theme: DIAGRAM_THEMES.night! }));
}

describe('sequence pages', () => {
  it('draws a sequence page as one root holding its data, and grows the page to hold its layout', () => {
    const { specs, pages } = documentSpecs(DOC, { measure: MEASURE });
    const root = specs.find((s) => s.id === sequenceRootIdOf('s'))!;
    expect(sequenceRootOf(root)?.sequence).toBe(DATA);
    expect(specs.some((s) => s.id === 'x')).toBe(true);
    const page = pages[1]!;
    expect(page.width).toBeGreaterThan(100);
    expect(root.pose.width).toBeLessThan(page.width);
  });

  it('reads a page holding a sequence back as a sequence page, its parts left out', () => {
    const doc = documentFromScene(sceneOf(DOC));
    expect(doc.pages.map((p) => p.kind)).toEqual(['graph', 'sequence']);
    const seq = doc.pages[1] as SequencePage;
    expect(seq.data).toEqual(DATA);
    expect(seq.name).toBe('Hello');
    expect(doc.pages[0]!.kind === 'graph' && doc.pages[0]!.data.nodes.map((n) => n.id)).toEqual(['x']);
  });

  it('answers which kinds a scene holds from its roots, and which formats can take them', () => {
    const kinds = scenePageKinds(sceneOf(DOC));
    expect([...kinds].sort()).toEqual(['graph', 'sequence']);
    expect([...scenePageKinds(sceneOf({ pages: [DOC.pages[0]!] }))]).toEqual(['graph']);
    expect([...scenePageKinds(sceneOf({ pages: [DOC.pages[1]!] }))]).toEqual(['sequence']);
    expect(formatFitsKinds(DIAGRAM_JSON, kinds)).toBe(true);
    expect(formatFitsKinds(DIAGRAM_DOT, kinds)).toBe(false);
    const { write: _w, ...readOnly } = DIAGRAM_JSON;
    expect(formatFitsKinds(readOnly, kinds)).toBe(false);
    expect(formatFits(readOnly, { pages: [] })).toBe(false);
  });

  it('answers the kind of the one page a one-page writer writes', () => {
    const scene = sceneOf(DOC);
    const [graph, sequence] = placedPagesOf(scene);
    expect([...scenePageKinds(scene, { page: graph!.id })]).toEqual(['graph']);
    expect([...scenePageKinds(scene, { page: sequence!.id })]).toEqual(['sequence']);
    expect([...scenePageKinds(scene, { page: undefined })]).toEqual(['graph']);
    expect(() => scenePageKinds(scene, { page: 'nowhere' })).toThrow(RangeError);
    expect(formatFitsKinds(DIAGRAM_DOT, scenePageKinds(scene, { page: graph!.id }))).toBe(true);
  });

  it('round-trips through the JSON format', async () => {
    const back = await DIAGRAM_JSON.read!(DIAGRAM_JSON.write!(DOC).text);
    expect(back.document).toEqual(DOC);
  });

  it('exports a sequence page as SVG, its heads and text drawn', async () => {
    const scene = sceneOf(DOC);
    const page = placedPagesOf(scene)[1]!;
    const svg = new DOMParser().parseFromString(await exportPageSvg(scene, page), 'image/svg+xml');
    expect(svg.querySelectorAll('path').length).toBeGreaterThan(4);
    expect(svg.documentElement.textContent).toContain('Alice');
  });

  it('writes a body\'s text inside its box, in the frame the body stores it in', async () => {
    const scene = sceneOf(DOC);
    const svg = new DOMParser().parseFromString(await exportPageSvg(scene, placedPagesOf(scene)[0]!), 'image/svg+xml');
    const text = [...svg.querySelectorAll('text')].find((t) => t.textContent === 'x')!;
    expect(Number(text.getAttribute('x'))).toBeGreaterThan(20);
    expect(Number(text.getAttribute('y'))).toBeGreaterThanOrEqual(20);
  });
});
