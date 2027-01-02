/**
 * Writing and reading a 5,000-item graph in the formats beside DOT, and reading a scene of 1,000 shapes into a document.
 * Draw-style XML is read twice: whole, under jsdom, whose parser is most of the time, and from its cells as plain objects,
 * which leaves the reader's own work alone. Each is also read with no two cells styled alike.
 */
// @ts-expect-error — jsdom ships no types, and only its DOMParser is used.
import { JSDOM } from 'jsdom';
import { createScene, type RectPose } from '@weasel-js/core';
import { diagramScene, withDiagramRegistry, type DataEdge, type DataNode } from '@weasel-js/diagram';
import { DIAGRAM_DRAW_XML, DIAGRAM_JSON, DIAGRAM_MERMAID, documentFromScene, type DiagramDocument } from '@weasel-js/diagram-formats';
import { readPage } from '../../../packages/diagram/diagram-formats/src/drawXml/readPage';
import { group } from './group';

const N = 2500;
const nodesOf = (n: number) => Array.from({ length: n }, (_, i): DataNode => ({
  id: `n${i}`, lines: [`Shape ${i}`], outline: i % 3 === 0 ? 'diamond' : 'rect', at: { x: (i % 50) * 120, y: Math.floor(i / 50) * 80 }, width: 90, height: 40,
  padding: 8, gap: 4, verticalAlign: 'center', ...(i % 4 === 0 ? { colors: { fill: '#336699' } } : {}),
}));
const edgesOf = (n: number) => Array.from({ length: n }, (_, i): DataEdge => ({
  id: `e${i}`, from: `n${i}`, to: `n${(i * 7 + 1) % n}`, router: 'bezier', ...(i % 2 === 0 ? { label: `to ${i}` } : {}), ...(i % 5 === 0 ? { colors: { dash: [6, 4] } } : {}),
}));
const docOf = (notation?: string): DiagramDocument => ({
  pages: [{ kind: 'graph', id: 'p', width: 6000, height: 4000, data: { nodes: nodesOf(N), edges: edgesOf(N) }, ...(notation !== undefined ? { notation } : {}) }], theme: 'paper',
});
const doc = docOf();
const classes = docOf('class');
const mermaid = DIAGRAM_MERMAID.write!(doc).text;
const json = DIAGRAM_JSON.write!(doc).text;
const scene = createScene<unknown, string, RectPose>({
  systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: diagramScene({ nodes: nodesOf(1000), edges: edgesOf(1000) }, { layout: 'none' }) as never,
});


globalThis.DOMParser ??= new JSDOM().window.DOMParser;
// With the keys a draw app writes on every cell beside the ones this package does.
const xml = DIAGRAM_DRAW_XML.write!(doc).text
  .replaceAll('whiteSpace=wrap;', 'whiteSpace=wrap;aspect=fixed;spacing=2;align=center;').replaceAll('html=0;', 'html=0;orthogonalLoop=1;jettySize=auto;');

/** `el` as a plain object with what the reader asks an element for. */
function plain(el: Element): Element {
  const attributes = Array.from(el.attributes, ({ name, value }) => ({ name, value }));
  const values = new Map(attributes.map((a) => [a.name, a.value]));
  return {
    nodeType: 1, tagName: el.tagName, attributes, childNodes: Array.from(el.childNodes).filter((n) => n.nodeType === 1).map((n) => plain(n as Element)),
    getAttribute: (name: string) => values.get(name) ?? null, hasAttribute: (name: string) => values.has(name),
  } as unknown as Element;
}
const modelOf = (text: string): Element => plain(new DOMParser().parseFromString(text, 'application/xml').getElementsByTagName('mxGraphModel')[0]!);
const model = modelOf(xml);
// The same cells, no two styled alike, so that nothing is saved by reading a style once.
let styled = 0;
const distinctXml = xml.replace(/strokeColor=[^;]*;/g, () => `strokeColor=#${(styled++).toString(16).padStart(6, '0')};`);
const distinct = modelOf(distinctXml);
// Callable as well, since the reader before its vocabulary took a function to warn through.
const unheard = Object.assign(() => undefined, { add: () => undefined, list: () => undefined }) as unknown as Parameters<typeof readPage>[3];

const only = process.env.BENCH_ONLY === undefined ? null : new RegExp(process.env.BENCH_ONLY);

group('graph formats, 5,000 items', (register) => {
  const bench = (name: string, fn: () => void | Promise<void>, options = {}): void => { if (only === null || only.test(name)) register(name, options, fn); };
  // jsdom's documents are freed only once the event loop turns, and 2 s of reads with no turn between fill the heap.
  const turned = { afterEach: () => new Promise<void>((done) => { setImmediate(done); }) };
  bench('draw-style XML write', () => { DIAGRAM_DRAW_XML.write!(doc); });
  bench('draw-style XML read, whole', async () => { await DIAGRAM_DRAW_XML.read!(xml); }, turned);
  bench('draw-style XML read, whole, no two cells styled alike', async () => { await DIAGRAM_DRAW_XML.read!(distinctXml); }, turned);
  bench('draw-style XML read, from its cells', () => { readPage(model, { id: 'p' }, new Set(), unheard); });
  bench('draw-style XML read, from cells no two styled alike', () => { readPage(distinct, { id: 'p' }, new Set(), unheard); });
  bench('Mermaid flowchart write', () => { DIAGRAM_MERMAID.write!(doc); });
  bench('Mermaid class diagram write', () => { DIAGRAM_MERMAID.write!(classes); });
  bench('Mermaid flowchart read', () => { void DIAGRAM_MERMAID.read!(mermaid); });
  bench('Diagram JSON write', () => { DIAGRAM_JSON.write!(doc); });
  bench('Diagram JSON read', () => { void DIAGRAM_JSON.read!(json); });
  bench('scene of 2,000 items to document', () => { documentFromScene(scene); });
}, { time: 2000, warmupTime: 500 });
