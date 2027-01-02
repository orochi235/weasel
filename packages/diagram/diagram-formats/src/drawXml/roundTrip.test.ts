import { beforeAll, describe, expect, it } from 'vitest';
import { pagesOf } from '@weasel-js/core';
import type { DiagramSceneData } from '@weasel-js/diagram';
import type { DiagramDocument } from '../document';
import { documentFromScene } from '../fromScene';
import { documentSpecs } from '../toScene';
import { MEASURE, THEME, contentNodes, docScene, drawnScene, type DocScene } from '../testing/docScene';
import { DIAGRAM_DRAW_XML } from './format';
import { asGraph } from '../testing/asGraph';

/** The scene `scene` comes back as through draw-style XML, and the warnings both ways. */
async function throughXml(scene: DocScene): Promise<{ back: DocScene; doc: DiagramDocument; warnings: string[] }> {
  const written = DIAGRAM_DRAW_XML.write!(documentFromScene(scene));
  const { document: doc, warnings } = await DIAGRAM_DRAW_XML.read!(written.text);
  const back = drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME }));
  return { back, doc, warnings: [...written.warnings, ...warnings] };
}

const poses = (scene: DocScene) => Object.fromEntries(
  contentNodes(scene).filter((n) => n.dependsOn === undefined).map((n) => [n.id, n.pose]),
);
const colors = (scene: DocScene) => Object.fromEntries(contentNodes(scene).map((n) => {
  const d = n.data as DiagramSceneData;
  return [n.id, [(d.fill?.paint as { color?: string } | undefined)?.color, (d.stroke?.paint as { color?: string } | undefined)?.color]];
}));
const edgeTrait = (scene: DocScene, id: string) => (scene.get(id as never)!.data as { diagram: Record<string, unknown> }).diagram;

describe('a chart through draw-style XML and back', () => {
  const scene = docScene();
  let result: Awaited<ReturnType<typeof throughXml>>;
  beforeAll(async () => {
    result = await throughXml(scene);
  });

  it('keeps the pages, their names, and their sizes', () => {
    expect(pagesOf(result.back)).toEqual(pagesOf(scene));
  });

  it('gives every shape, container, pool, lane, and title the same box', () => {
    const before = poses(scene);
    delete before.ac;
    expect(poses(result.back)).toEqual(before);
  });

  it('draws everything in the same colors', () => {
    const before = colors(scene);
    const after = colors(result.back);
    for (const id of Object.keys(before).filter((k) => !k.startsWith('ac'))) expect([id, after[id]]).toEqual([id, before[id]]);
  });

  it('keeps the pool, its lanes, and their members', () => {
    const pool = result.doc.pages.map(asGraph)[1]!.data.containers!.find((c) => c.id === 'p')!;
    expect(pool).toMatchObject({ role: 'pool', axis: 'y', lanes: [{ id: 'l1', label: 'One', members: ['d'] }, { id: 'l2', label: 'Two' }] });
    expect(result.doc.pages.map(asGraph)[0]!.data.containers!.find((c) => c.id === 'k')).toMatchObject({ role: 'container', label: 'Box', members: ['m'] });
  });

  it('keeps edges\' ends, routers, waypoints, and labels', () => {
    expect(edgeTrait(result.back, 'ab')).toMatchObject({ router: 'orthogonal', waypoints: [{ x: 200, y: 160 }] });
    expect(edgeTrait(result.back, 'bm')).toMatchObject({ router: 'straight' });
    expect(result.back.get('ab' as never)?.dependsOn).toEqual(['a', 'b']);
    expect((result.back.get('ab/label' as never)!.data as { text: string }).text).toBe('yes');
  });

  it('reads back the very document it read, once written again', async () => {
    const again = await DIAGRAM_DRAW_XML.read!(DIAGRAM_DRAW_XML.write!(result.doc).text);
    expect(again.document).toEqual(result.doc);
  });

  it('warns that the connector between pages was left out', () => {
    expect(result.back.get('ac' as never)).toBeUndefined();
    expect(result.warnings.some((w) => /between pages/.test(w))).toBe(true);
  });
});

describe('page names through draw-style XML', () => {
  const page = (id: string, name?: string) => ({ kind: 'graph' as const, id, ...(name !== undefined ? { name } : {}), width: 200, height: 200, data: { nodes: [], edges: [] } });
  const names = async (doc: DiagramDocument) => (await DIAGRAM_DRAW_XML.read!(DIAGRAM_DRAW_XML.write!(doc).text)).document.pages.map((p) => p.name);

  it('keeps a page named "Page 1" named, and an unnamed one unnamed, in either order', async () => {
    expect(await names({ pages: [page('a', 'Page 1'), page('b')] })).toEqual(['Page 1', undefined]);
    expect(await names({ pages: [page('b'), page('a', 'Page 1')] })).toEqual([undefined, 'Page 1']);
  });

  it('keeps the name a page was renamed to in a draw app, and reads an unmarked "Page N" as a name', async () => {
    const text = DIAGRAM_DRAW_XML.write!({ pages: [page('a')] }).text;
    expect(text).toContain('name="Page 1" weaselUnnamed="Page 1"');
    const renamed = await DIAGRAM_DRAW_XML.read!(text.replace('name="Page 1"', 'name="Intro"'));
    expect(renamed.document.pages[0]!.name).toBe('Intro');
    const older = await DIAGRAM_DRAW_XML.read!(text.replace(' weaselUnnamed="Page 1"', ''));
    expect(older.document.pages[0]!.name).toBe('Page 1');
  });
});
