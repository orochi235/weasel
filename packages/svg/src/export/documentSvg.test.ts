/** A whole document through `exportDocumentSvg` and back through `svgNodesToKitDrafts` and `addSvgDrafts`. */
import { describe, expect, it } from 'vitest';
import { createPageRun, pageIdOf } from '@weasel-js/core';
import { rectPath, type Path } from '@weasel-js/geom';
import { solidFill, withAlpha01 } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { svgDocumentBackground, svgDocumentPages } from '../meta/sceneMetaPages';
import { contentOf, docScene, id, pagedScene, reopened, saved, type DocSpec } from '../testing/documentScene';

const PAGES = [{ id: 'p1', name: 'Cover', width: 200, height: 100 }, { id: 'p2', width: 200, height: 100 }];

const box = (nodeId: string, x: number, data: Record<string, unknown> = {}, extra: Partial<DocSpec> = {}): DocSpec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: null,
  pose: { x, y: 20, width: 40, height: 30 },
  data: { path: rectPath(0, 0, 40, 30), fill: solidFill('#ff0000'), ...data },
  ...extra,
});

const dom = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml');

describe('exportDocumentSvg', () => {
  it('spans every page, lists them, and writes each page as a group clipped to it', async () => {
    const svg = await saved(pagedScene(PAGES, [box('a', 20), box('b', 260)]));
    const doc = dom(svg);
    expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 440 100');
    expect(svgDocumentPages(parseSvg(svg))).toEqual(PAGES);
    const pages = [...doc.querySelectorAll('g')].filter((g) => g.getAttributeNS('urn:weasel-js:scene', 'role') === 'page');
    expect(pages.map((g) => g.getAttributeNS('urn:weasel-js:scene', 'page-id'))).toEqual(['p1', 'p2']);
    for (const g of pages) expect(g.getAttribute('clip-path')).toMatch(/^url\(#/);
    expect(doc.getElementById('a')?.closest('g')).toBe(pages[0]);
    expect(doc.getElementById('b')?.closest('g')).toBe(pages[1]);
  });

  it('keeps a page key out of the SVG element ID space', async () => {
    const scene = docScene();
    const page = { id: 'cover', width: 200, height: 100 };
    scene.add(box('cover', 20));
    createPageRun(scene, [page], { pasteboard: true });
    const svg = await saved(scene);
    expect(dom(svg).querySelectorAll('[id="cover"]')).toHaveLength(1);
    expect(dom(svg).getElementById('cover')?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svgDocumentPages(parseSvg(svg))).toEqual([page]);
  });

  it('writes the background under each page, and reads it back as a color, not a shape', async () => {
    const svg = await saved(pagedScene(PAGES, [box('a', 20)]), { background: '#336699' });
    expect(svgDocumentBackground(parseSvg(svg))).toBe('#336699');
    expect(contentOf(reopened(svg))).toHaveLength(1);
  });

  it('reopens each shape on the page it was saved on, where it was', async () => {
    const back = reopened(await saved(pagedScene(PAGES, [box('a', 20), box('b', 260)])));
    const nodes = contentOf(back);
    expect(nodes.map((n) => pageIdOf(back, n!.id))).toEqual(['p1', 'p2']);
    expect(nodes.map((n) => n!.pose.x)).toEqual([20, 20]);
  });

  it('writes a selected node once where its group is selected too', async () => {
    const scene = pagedScene(PAGES, [
      { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 20, y: 20, width: 40, height: 30 }, data: {} },
      box('a', 0, {}, { parent: id('g'), pose: { x: 0, y: 0, width: 40, height: 30 } }), box('b', 100),
    ]);
    const ids = (roots: string[]) => saved(scene, { roots }).then((svg) => [...svg.matchAll(/ id="([abg])"/g)].map((m) => m[1]));
    expect(await ids(['g', 'a'])).toEqual(['g', 'a']);
    expect(await ids(['a', 'b', 'g', 'b'])).toEqual(['b', 'g', 'a']);
  });

  it('reopens a name and a lock', async () => {
    const scene = pagedScene(PAGES, [box('a', 20, { label: 'Hero' })]);
    scene.setLocked(id('a'), true);
    const [node] = contentOf(reopened(await saved(scene)));
    expect(node!.data).toMatchObject({ label: 'Hero' });
    expect(node!.locked).toBe(true);
  });

  it.each([['its prefix for another URI', { wzs: 'urn:mine' }], ['another prefix for its URI', { mine: 'urn:weasel-js:scene' }]])(
    'keeps the scene vocabulary whole when a caller names %s, and says so', async (_name, namespaces) => {
      const scene = pagedScene(PAGES, [box('a', 20)]);
      scene.setLocked(id('a'), true);
      const heard: string[] = [];
      const svg = await saved(scene, { namespaces: { ...namespaces, app: 'urn:app' } as Record<string, string>, onDiagnostic: (d) => heard.push(d.message) });
      expect(contentOf(reopened(svg))[0]!.locked).toBe(true);
      expect(svgDocumentPages(parseSvg(svg))).toEqual(PAGES);
      expect(svg).toContain('xmlns:app="urn:app"');
      expect(heard).toEqual([expect.stringMatching(/^namespaces: /)]);
    });

  it('reopens a star still made from its generator', async () => {
    const generator = { kind: 'star', points: 6, innerRadiusRatio: 0.4, rotation: 0.5 };
    const [node] = contentOf(reopened(await saved(pagedScene(PAGES, [box('s', 20, { generator })]))));
    expect(node!.data.generator).toEqual(generator);
  });

  it('reopens editable corners', async () => {
    const path: Path = {
      kind: 'polygon', commands: new Uint8Array([0, 1, 1, 1, 4]), coords: new Float32Array([0, 0, 40, 0, 40, 30, 0, 30]),
      fillRule: 'nonzero', corners: [{ shape: 'round', radius: 6 }, null, { shape: 1.5, radius: 4 }, null],
    };
    const [node] = contentOf(reopened(await saved(pagedScene(PAGES, [box('c', 20, { path })]))));
    const corners = (node!.data.path as { corners: ({ shape: unknown; radius: number } | null)[] }).corners;
    expect(corners.map((c) => c?.shape ?? null)).toEqual(['round', null, 1.5]);
    expect(corners[0]!.radius).toBeCloseTo(6, 4);
    expect(corners[2]!.radius).toBeCloseTo(4, 4);
  });

  it("reopens a text frame's edge, shadow, and minimum size", async () => {
    const note = box('n', 20, {
      path: undefined, text: 'hi', background: solidFill('#ffee88'), padding: 4,
      edge: { width: 2, shade: 0.3 }, shadow: { x: 1, y: 2, blur: 3, alpha: 0.4 }, minSize: { width: 30, height: 20 },
    });
    const [node] = contentOf(reopened(await saved(pagedScene(PAGES, [note]))));
    expect(node!.data).toMatchObject({
      text: 'hi', padding: 4, edge: { width: 2, shade: 0.3 }, shadow: { x: 1, y: 2, blur: 3, alpha: 0.4 }, minSize: { width: 30, height: 20 },
    });
  });

  it('reopens a group with its name, holding its members', async () => {
    const scene = pagedScene(PAGES, [
      { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 20, y: 20, width: 100, height: 30 }, data: { label: 'Pair' } },
      box('a', 20, {}, { parent: id('g') }), box('b', 80, {}, { parent: id('g') }),
    ]);
    const back = reopened(await saved(scene));
    const group = contentOf(back).find((n) => n!.kind === 'group')!;
    expect(group.data).toMatchObject({ label: 'Pair' });
    expect(back.childrenOf(group.id)).toHaveLength(2);
  });

  it('reopens a mark with children as that mark', async () => {
    const scene = pagedScene(PAGES, [box('m', 20), box('k', 30, { fill: solidFill('#00ff00') }, { parent: id('m') })]);
    const back = reopened(await saved(scene));
    const mark = contentOf(back).find((n) => back.childrenOf(n!.id).length > 0)!;
    expect(mark.kind).toBe('mark');
    expect(back.childrenOf(mark.id)).toHaveLength(1);
  });

  it('writes a hidden node hidden and reopens it so, and leaves an annotation out', async () => {
    const scene = pagedScene(PAGES, [box('h', 20, {}, { hidden: true }), box('n', 80, {}, { layer: 'notes' })]);
    const svg = await saved(scene);
    expect(dom(svg).getElementById('h')?.getAttribute('display')).toBe('none');
    expect(dom(svg).getElementById('n')).toBeNull();
    const nodes = contentOf(reopened(svg));
    expect(nodes).toHaveLength(1);
    expect(nodes[0]!.hidden).toBe(true);
  });

  it('reads the background\'s own opacity into its color, beside its fill\'s', async () => {
    const svg = (await saved(pagedScene(PAGES, [box('a', 20)]), { background: '#ff0000' })).replace(/(<[^>]*role="background"[^>]*?)(\/?>)/, '$1 opacity="0.25"$2');
    expect(svgDocumentBackground(parseSvg(svg))).toBe(withAlpha01('#ff0000', 0.25));
  });

  it('writes a selection fitted to its ink, with no pages or background', async () => {
    const scene = pagedScene(PAGES, [box('a', 20, { stroke: { paint: { kind: 'solid', color: '#000000' }, width: 4 } }), box('b', 260)]);
    const svg = await saved(scene, { roots: ['a'], background: '#336699' });
    const doc = dom(svg);
    expect(doc.documentElement.getAttribute('viewBox')).toBe('18 18 44 34');
    expect(doc.getElementById('b')).toBeNull();
    expect(svgDocumentPages(parseSvg(svg))).toBeUndefined();
    expect(svgDocumentBackground(parseSvg(svg))).toBeUndefined();
  });
});
