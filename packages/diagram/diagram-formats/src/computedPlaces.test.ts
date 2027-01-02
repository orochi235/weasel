import { describe, expect, it } from 'vitest';
import {
  commitLabelToScene, commitLaneResizeToScene, diagramLabelOf, diagramScene, edgeLabelIdOf, layered, layoutDiagram, sceneParticipants, type DiagramData, type DiagramLabel,
} from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage, ImportResult } from './document';
import { writeDot } from './dot/write';
import { documentFromScene } from './fromScene';
import { DIAGRAM_JSON } from './jsonFormat';
import { writeFlowchart } from './mermaid/flowchart/write';
import { MEASURE, THEME, drawnScene, pagedDocScene, type DocScene } from './testing/docScene';
import { documentSpecs } from './toScene';

const PLACE = { DOT: 'DOT places a connector\'s label itself; labels\' own places were dropped.', Mermaid: 'Mermaid places a connector\'s label itself; labels\' own places were dropped.' };
const BOXES = { DOT: 'DOT fits a box to what it holds; containers\' own places, sizes and padding were dropped.', Mermaid: 'Mermaid fits a box to what it holds; containers\' own places, sizes and padding were dropped.' };

/** `a` over `b` over `c`, and a labeled connector past `b`, which `layered` leaves room beside. */
const DATA: DiagramData = {
  nodes: [{ id: 'a', lines: ['A'] }, { id: 'b', lines: ['B'] }, { id: 'c', lines: ['C'] }],
  edges: [{ id: 'ab', from: 'a', to: 'b' }, { id: 'bc', from: 'b', to: 'c' }, { id: 'ac', from: 'a', to: 'c', label: 'past' }],
};
const build = (data: DiagramData): DocScene => pagedDocScene(diagramScene(data, { theme: THEME, measure: MEASURE }));
const labelOf = (scene: DocScene): DiagramLabel => diagramLabelOf(scene.get(edgeLabelIdOf('ac') as never)!)!;
const warningsOf = (doc: DiagramDocument): Record<keyof typeof PLACE, readonly string[]> => ({ DOT: writeDot(doc).warnings, Mermaid: writeFlowchart(doc).warnings });
const reopened = (doc: DiagramDocument) => (DIAGRAM_JSON.read!(DIAGRAM_JSON.write!(doc).text) as ImportResult).document;

/** Whether each format says `sentences` of `doc`. */
const says = (doc: DiagramDocument, sentences: typeof PLACE) => {
  const all = warningsOf(doc);
  return { DOT: all.DOT.includes(sentences.DOT), Mermaid: all.Mermaid.includes(sentences.Mermaid) };
};
const YES = { DOT: true, Mermaid: true };
const NO = { DOT: false, Mermaid: false };

describe('a label\'s place', () => {
  it('goes unreported where layout chose it, built or laid out live, and after a save', () => {
    const scene = build(DATA);
    expect(labelOf(scene).at).toEqual({ near: expect.anything(), laidOut: true });
    const doc = documentFromScene(scene);
    expect(says(doc, PLACE)).toEqual(NO);
    expect(says(reopened(doc), PLACE)).toEqual(NO);
    expect(says(documentFromScene(drawnScene(documentSpecs(reopened(doc)))), PLACE)).toEqual(NO);

    scene.setPose('b' as never, { ...scene.get('b' as never)!.pose, width: 300 });
    layoutDiagram(scene, sceneParticipants(scene), layered, { layout: { order: 'barycenter' } });
    expect(labelOf(scene).at).toEqual({ near: expect.anything(), laidOut: true });
    expect(says(documentFromScene(scene), PLACE)).toEqual(NO);
  });

  it('is reported where somebody dragged the label, and still after a save', () => {
    const scene = build(DATA);
    commitLabelToScene({ labelId: edgeLabelIdOf('ac'), edgeId: 'ac', placement: { at: 0.2, offset: 30, dodge: false } }, { deps: { scene } } as never);
    const doc = documentFromScene(scene);
    expect(says(doc, PLACE)).toEqual(YES);
    expect(says(reopened(doc), PLACE)).toEqual(YES);
  });

  it('is reported where a file gave the point, as one saved before layouts marked theirs does', () => {
    const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data: { ...DATA, edges: [{ ...DATA.edges[2]!, labelPlacement: { at: { near: { x: 5, y: 50 } }, offset: 9 } }] } }] };
    expect(says(doc, PLACE)).toEqual(YES);
  });

  it('keeps an offset of the author\'s own reported where layout chose the point', () => {
    const scene = build({ ...DATA, edges: [DATA.edges[0]!, DATA.edges[1]!, { ...DATA.edges[2]!, labelPlacement: { at: 'mid', offset: 40 } }] });
    expect(says(documentFromScene(scene), PLACE)).toEqual(YES);
  });
});

describe('a container\'s size', () => {
  const POOLS: DiagramData = {
    nodes: [{ id: 'a', lines: ['A'] }], edges: [],
    containers: [{ id: 'p', role: 'pool', lanes: [{ id: 'l', members: ['a'] }, { id: 'm' }] }, { id: 'k', role: 'container' }],
  };
  const resize = (scene: DocScene, id: string) => {
    const { pose } = scene.get(id as never)!;
    scene.setPose(id as never, { ...pose, width: pose.width + 50, height: pose.height + 50 });
  };

  it('goes unreported where its build gave it, and after a save and a move', () => {
    const scene = build(POOLS);
    const doc = documentFromScene(scene);
    expect((doc.pages[0] as GraphPage).data.containers!.every((c) => c.box !== undefined && c.laidOut !== undefined)).toBe(true);
    expect(says(doc, BOXES)).toEqual(NO);
    expect(says(documentFromScene(drawnScene(documentSpecs(reopened(doc)))), BOXES)).toEqual(NO);
    const { pose } = scene.get('k' as never)!;
    scene.setPose('k' as never, { ...pose, x: pose.x + 30 });
    expect(says(documentFromScene(scene), BOXES)).toEqual(NO);
  });

  it('goes unreported where a page was laid out to be opened', () => {
    const doc: DiagramDocument = { pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data: POOLS }] };
    expect(says(documentFromScene(drawnScene(documentSpecs(doc))), BOXES)).toEqual(NO);
  });

  it.each(['p', 'k'])('is reported where somebody resized %s', (id) => {
    const scene = build(POOLS);
    resize(scene, id);
    expect(says(documentFromScene(scene), BOXES)).toEqual(YES);
  });

  it('is reported where somebody resized a lane', () => {
    const scene = build(POOLS);
    commitLaneResizeToScene({ poolId: 'p', laneId: 'm', size: 200 }, { deps: { scene } } as never);
    const pool = (documentFromScene(scene).pages[0] as GraphPage).data.containers!.find((c) => c.id === 'p')!;
    expect(pool.lanes!.map((l) => [l.size, l.laidOut])).toEqual([[120, 120], [200, undefined]]);
    expect(says(documentFromScene(scene), BOXES)).toEqual(YES);
  });

  it('is reported where the data gives it', () => {
    const scene = build({ ...POOLS, containers: [{ id: 'k', role: 'container', members: ['a'], box: { x: 0, y: 0, width: 300, height: 200 } }] });
    expect(says(documentFromScene(scene), BOXES)).toEqual(YES);
  });
});
