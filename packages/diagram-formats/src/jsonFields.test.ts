import { describe, expect, it } from 'vitest';
import { circlePath, rectPath } from '@weasel-js/geom';
import type { DataNode, Outline } from '@weasel-js/diagram';
import type { DiagramDocument, ImportResult } from './document';
import { JSON_COVERAGE } from './jsonFields';
import { DIAGRAM_JSON } from './jsonFormat';
import { EDGE_SAMPLES, NODE_COLOR_SAMPLES, NODE_SAMPLES, PAGE_SAMPLES, samplePage } from './testing/graphSamples';
import { sweepGraph } from './testing/sweepGraph';

const back = (doc: DiagramDocument) => DIAGRAM_JSON.read!(DIAGRAM_JSON.write!(doc).text) as ImportResult;
const withNode = (node: Partial<DataNode>): DiagramDocument => ({ pages: [samplePage({ nodes: [{ id: 'a', ...node }, { id: 'b' }] })] });

describe('Diagram JSON', () => {
  it('writes every field, and reads it without a word', () => {
    const faults = sweepGraph(JSON_COVERAGE, (doc) => ({ text: DIAGRAM_JSON.write!(doc).text, warnings: back(doc).warnings }), {
      regionColors: { samples: { dash: { changes: [...NODE_COLOR_SAMPLES.dash.changes, []] } } },
    });
    // A field at its default is written as it was given.
    expect(faults.filter((f) => !f.includes('means unset'))).toEqual([]);
  });

  it('reads back every value as it was', () => {
    const { kind, ...page } = samplePage();
    for (const [field, { changes }] of Object.entries(PAGE_SAMPLES)) {
      for (const value of changes) expect(back({ pages: [{ kind, ...page, [field]: value }] }).document.pages[0]).toEqual({ kind, ...page, [field]: value });
    }
    for (const [field, { changes }] of Object.entries(NODE_SAMPLES)) for (const value of changes) expect(back(withNode({ [field]: value })).document).toEqual(withNode({ [field]: value }));
    for (const [field, { changes }] of Object.entries(EDGE_SAMPLES)) {
      for (const value of changes) {
        const doc: DiagramDocument = { pages: [samplePage({ edges: [{ from: 'a', to: 'b', [field]: value }] })] };
        expect(back(doc).document).toEqual(doc);
      }
    }
  });

  it('reads an outline path back as a path', () => {
    const outline = circlePath(0.5, 0.5, 0.5);
    expect(back(withNode({ outline })).document).toEqual(withNode({ outline }));
  });

  it('mends an outline path saved before typed arrays were written as ones', () => {
    const outline = circlePath(0.5, 0.5, 0.5);
    // As `JSON.stringify` alone writes a typed array: an object of its indexes.
    const saved = JSON.stringify({ format: 'weasel-diagram', version: 3, ...withNode({ outline }) });
    expect(saved).toContain('"coords":{"0":');
    expect((DIAGRAM_JSON.read!(saved) as ImportResult).document).toEqual(withNode({ outline }));
  });

  it('reads a version 1 page whose `clusters`, a name that version did not have, holds no groups', () => {
    const page = { id: 'p', width: 1, height: 1, data: { nodes: [], edges: [], clusters: [null] } };
    expect(() => DIAGRAM_JSON.read!(JSON.stringify({ format: 'weasel-diagram', version: 1, pages: [page] }))).not.toThrow();
  });

  it('names a field no diagram has', () => {
    const doc = withNode({ ...{ colour: 'red' }, rows: [{ kind: 'label', text: 'A', ...{ hue: 1 } }], outline: rectPath(0, 0, 1, 1) as Outline });
    expect(back(doc).warnings).toEqual(['Diagram JSON fields a diagram does not have were ignored: colour, hue.']);
  });
});
