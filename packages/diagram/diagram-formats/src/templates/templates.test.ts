import { describe, expect, it } from 'vitest';
import { createScene, isPageStructure, pageIdOf, pagesOf, placedPagesOf, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, DIAGRAM_THEME_KEY, DIAGRAM_TYPES, diagramScene, withDiagramRegistry, DIAGRAM_TYPE_DOC_KEY, type DiagramTheme, type DiagramTypeDoc } from '@weasel-js/diagram';
import type { PlotKind } from '@weasel-js/plot';
import type { DiagramDocument, GraphPage } from '../document';
import { documentFromScene } from '../fromScene';
import { DIAGRAM_MERMAID } from '../mermaid/format';
import { scenePageKinds } from '../pageKinds';
import { MEASURE, THEME, drawnScene } from '../testing/docScene';
import { PAGE_TEMPLATES, type PageTemplate } from './catalog';
import { PLOT_STARTERS, SEQUENCE_STARTER } from './starters';
import { addTemplatePage, templateSpecs } from './templateScene';

const sceneOf = (template: PageTemplate) => {
  return drawnScene(templateSpecs(template, { theme: THEME, measure: MEASURE }));
};

describe('page templates', () => {
  it('miss on an id that names an Object.prototype member', () => {
    expect(PAGE_TEMPLATES.toString).toBeUndefined();
    expect(PAGE_TEMPLATES.constructor).toBeUndefined();
  });

  it('cover every diagram type, the sequence diagram, and every chart kind', () => {
    const groups = Object.values(PAGE_TEMPLATES).map((t) => t.group);
    expect(groups.filter((g) => g === 'diagram')).toHaveLength(Object.keys(DIAGRAM_TYPES).length);
    expect(groups.filter((g) => g === 'sequence')).toHaveLength(1);
    expect(groups.filter((g) => g === 'chart')).toHaveLength(Object.keys(PLOT_STARTERS).length);
  });

  it.each([['sequence', SEQUENCE_STARTER], ...Object.entries(PLOT_STARTERS).map(([k, s]) => [k, s.source])])(
    'reads the %s starter with no warning',
    (_kind, source) => {
      expect((DIAGRAM_MERMAID.read!(source) as { warnings: readonly string[] }).warnings).toEqual([]);
    },
  );

  it.each(Object.keys(PLOT_STARTERS) as PlotKind[])('draws a %s chart and reads it back as one', (kind) => {
    const page = documentFromScene(sceneOf(PAGE_TEMPLATES[`plot:${kind}`]!)).pages[0]!;
    expect(page.kind === 'plot' && page.data.kind).toBe(kind);
  });

  it('tells a chart\'s page kinds apart without reading it, a plot page among them', () => {
    const scene = sceneOf(PAGE_TEMPLATES['plot:pie']!);
    expect([...scenePageKinds(scene)]).toEqual(['plot']);
    addTemplatePage(scene, PAGE_TEMPLATES.flowchart!, { theme: THEME });
    expect([...scenePageKinds(scene)].sort()).toEqual(['graph', 'plot']);
  });

  it('draws a sequence diagram and reads it back as one', () => {
    const page = documentFromScene(sceneOf(PAGE_TEMPLATES.sequence!)).pages[0]!;
    expect(page.kind).toBe('sequence');
  });

  it.each(Object.keys(DIAGRAM_TYPES))('opens a %s chart as its type, its page in its notation', (id) => {
    const scene = sceneOf(PAGE_TEMPLATES[id]!);
    expect((scene.doc.get(DIAGRAM_TYPE_DOC_KEY) as DiagramTypeDoc).type).toBe(id);
    const page = documentFromScene(scene).pages[0] as GraphPage;
    const notation = DIAGRAM_TYPES[id]!.notations?.[0];
    // A template keeps its page's notation as its own, a flowchart's included, so the page says it.
    expect(page.notation).toBe(notation ?? 'flowchart');
    expect(page.type).toBe(notation === undefined ? id : undefined);
  });

  it('adds a page of another kind to a chart, with what it draws, as one undo entry', () => {
    const scene = sceneOf(PAGE_TEMPLATES.umlClass!);
    const pie = addTemplatePage(scene, PAGE_TEMPLATES['plot:pie']!, { theme: THEME, measure: MEASURE });
    const flow = addTemplatePage(scene, PAGE_TEMPLATES.flowchart!, { theme: THEME, index: 0, size: { width: 500, height: 400 } });
    const doc: DiagramDocument = documentFromScene(scene);
    expect(doc.pages.map((p) => [p.id, p.kind])).toEqual([[flow, 'graph'], ['page-1', 'graph'], [pie, 'plot']]);
    // The flowchart page keeps its own notation among the class chart's pages, so it reopens as a flowchart.
    expect((doc.pages[0] as GraphPage).notation).toBe('flowchart');
    expect((doc.pages[1] as GraphPage).notation).toBe('class');
    expect(placedPagesOf(scene)[0]).toMatchObject({ width: 500, height: 400 });
    scene.undo();
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-1', pie]);
    scene.undo();
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-1']);
    expect(documentFromScene(scene).pages).toHaveLength(1);
  });

  it('gives a scene\'s pageless content a page of its own before the template\'s', () => {
    const scene = createScene<unknown, string, RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    for (const spec of diagramScene({ nodes: [{ id: 'a', at: { x: 500, y: 40 }, width: 60, height: 30 }], edges: [] }, { layout: 'none' })) scene.add(spec as never);
    const pie = addTemplatePage(scene, PAGE_TEMPLATES['plot:pie']!, { theme: THEME, measure: MEASURE });
    const doc = documentFromScene(scene);
    expect(doc.pages.map((p) => [p.id, p.kind])).toEqual([['page-1', 'graph'], [pie, 'plot']]);
    expect((doc.pages[0] as GraphPage).data.nodes.map((n) => n.id)).toEqual(['a']);
    // Content far from the origin still sits inside its own page.
    expect((doc.pages[0] as GraphPage).data.nodes[0]!.at?.x).toBe(0);
  });

  it('draws an added page in the theme the scene names, when given none', () => {
    const paper = DIAGRAM_THEMES.paper!;
    const added = (opts: { theme?: DiagramTheme }) => {
      const scene = drawnScene(templateSpecs(PAGE_TEMPLATES.flowchart!, { theme: paper, measure: MEASURE }));
      scene.doc.set(DIAGRAM_THEME_KEY, 'paper');
      const id = addTemplatePage(scene, PAGE_TEMPLATES['plot:pie']!, { measure: MEASURE, ...opts });
      return scene.renderOrderNodes().filter((n) => pageIdOf(scene, n.id) === id && !isPageStructure(n)).map((n) => n.data);
    };
    expect(added({})).toEqual(added({ theme: paper }));
    expect(added({})).not.toEqual(added({ theme: DIAGRAM_THEMES.night! }));
  });
});
