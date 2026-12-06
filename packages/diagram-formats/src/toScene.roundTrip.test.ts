import { describe, expect, it } from 'vitest';
import { DIAGRAM_TYPE_DOC_KEY, type DiagramTypeDoc } from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage, ImportResult } from './document';
import { documentFromScene } from './fromScene';
import { DIAGRAM_JSON } from './jsonFormat';
import { documentSpecs } from './toScene';
import { authoredScene } from './testing/authoredScene';
import { MEASURE, drawnScene } from './testing/docScene';

/** `doc` written as Diagram JSON and read back. */
const throughJson = (doc: DiagramDocument): DiagramDocument =>
  (DIAGRAM_JSON.read!(DIAGRAM_JSON.write!(doc).text) as ImportResult).document;

const typeOf = (doc: DiagramDocument) =>
  (documentSpecs(doc, { measure: MEASURE }).doc[DIAGRAM_TYPE_DOC_KEY] as DiagramTypeDoc | undefined)?.type;

describe('a diagram type its notation cannot tell, through Diagram JSON', () => {
  it.each(['network', 'bpmn', 'orgChart'])('reopens a %s diagram as its type', (type) => {
    const { scene } = authoredScene(type);
    const back = throughJson(documentFromScene(scene));
    expect((back.pages[0] as GraphPage).type).toBe(type);
    expect(typeOf(back)).toBe(type);
    expect((documentFromScene(drawnScene(documentSpecs(back, { measure: MEASURE }))).pages[0] as GraphPage).type).toBe(type);
  });

  it('records no type a notation tells', () => {
    expect((documentFromScene(authoredScene('flowchart').scene).pages[0] as GraphPage).type).toBeUndefined();
    expect((documentFromScene(authoredScene('umlClass').scene).pages[0] as GraphPage).type).toBeUndefined();
  });

  it('keeps each page\'s type when the pages disagree', () => {
    const network = documentFromScene(authoredScene('network').scene).pages[0]!;
    const cls = documentFromScene(authoredScene('umlClass').scene).pages[0]!;
    const doc: DiagramDocument = { pages: [{ ...network, id: 'n' }, { ...cls, id: 'c' }] };
    expect(typeOf(doc)).toBeUndefined();
    const back = documentFromScene(drawnScene(documentSpecs(throughJson(doc), { measure: MEASURE }))).pages as GraphPage[];
    expect(back.map((p) => [p.id, p.type, p.notation])).toEqual([['n', 'network', undefined], ['c', undefined, 'class']]);
  });
});
