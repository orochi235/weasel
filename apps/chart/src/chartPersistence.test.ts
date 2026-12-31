import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useSessionPersistence } from '@weasel-js/editor';
import {
  PAGES_DOC_KEY, commitOps, createScene, encodeSceneDocument, isPageStructure, pageRunOf, pagesOf, setPages,
  stringifySnapshot,
} from '@weasel-js/core';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import {
  DIAGRAM_THEME_KEY, DIAGRAM_THEMES, DIAGRAM_TYPE_DOC_KEY, EDGE_DERIVE_PATH, FLOWCHART_STENCILS, applyDiagramTheme, diagramThemeOf, diagramTypeDocOf,
  stencilInsertOps,
} from '@weasel-js/diagram';
import { CHART_LAYERS, CHART_PAGE, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose } from './chartDocument';
import {
  CHART_HISTORY_KEY, CHART_SCENE_KEY, CHART_SESSION, chartFromJson, chartToJson, emptyChart, loadChartSession,
  loadLatestChart, replaceChart, replaceChartWithDocument, type ChartFile,
} from './chartPersistence';

const newScene = () => createScene<ChartData, ChartLayer, ChartPose>({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
const sceneOf = (file: ChartFile) => createScene<ChartData, ChartLayer, ChartPose>({
  systemLayers: CHART_LAYERS, registry: CHART_REGISTRY, initial: file.specs, doc: file.doc,
});
/** `scene` saved and opened again. */
const reopened = (scene: ReturnType<typeof newScene>) => sceneOf(chartFromJson(chartToJson(scene)));

function twoBodiesAndAnEdge() {
  const scene = newScene();
  const [process, decision] = FLOWCHART_STENCILS;
  const ids = [
    { stencil: process!, at: { x: 100, y: 100, width: 0, height: 0 } },
    { stencil: decision!, at: { x: 400, y: 100, width: 0, height: 0 } },
  ].map(({ stencil, at }) => {
    const built = stencilInsertOps(stencil, at, { layer: 'shapes', newId: () => scene.mintId() });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    return built.id as NodeId;
  });
  const edge = scene.add({
    kind: 'mark',
    layer: 'shapes',
    pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { diagram: { from: {}, to: {}, router: 'orthogonal' }, stroke: { paint: { color: '#7ba7c7' }, width: 2 } },
    dependsOn: ids as never,
    derivePath: EDGE_DERIVE_PATH as never,
  });
  return { scene, ids, edge };
}

const shape = (scene: ReturnType<typeof newScene>) =>
  scene.toJSON().nodes.map(({ id, kind, parent, data, dependsOn, derivePathKey }) => ({
    id, kind, parent, data, dependsOn, derivePathKey,
  }));

describe('chart persistence', () => {
  it('loads a saved chart back to the same nodes, dependencies and edge ends', () => {
    const { scene: unpaged, ids, edge } = twoBodiesAndAnEdge();
    const scene = reopened(unpaged);
    const loaded = reopened(scene);
    expect(shape(loaded)).toEqual(shape(scene));
    const back = loaded.get(edge);
    expect(back?.dependsOn).toEqual(ids);
    expect(back?.data.diagram).toMatchObject({ from: {}, to: {} });
  });

  it('opens a chart saved before pages as one page of the chart page size, its content on it', () => {
    const { scene, ids } = twoBodiesAndAnEdge();
    const old = JSON.parse(chartToJson(scene)) as Record<string, unknown>;
    delete old.doc;
    const loaded = sceneOf(chartFromJson(JSON.stringify(old)));
    expect(pagesOf(loaded)?.pages).toEqual([{ id: 'page-1', width: CHART_PAGE.width, height: CHART_PAGE.height }]);
    expect(ids.map((id) => loaded.get(id)?.parent)).toEqual(['page-1', 'page-1']);
  });

  it('opens a chart that kept its pages as a document value with page nodes, its content in their frames', () => {
    const { scene, ids, edge } = twoBodiesAndAnEdge();
    const pages = { pages: [{ id: 'p', name: 'Cover', width: 300, height: 300 }, { id: 'q', width: 300, height: 300 }] };
    scene.doc.set(PAGES_DOC_KEY, pages);
    const file = chartFromJson(chartToJson(scene));
    expect(PAGES_DOC_KEY in file.doc).toBe(false);
    const loaded = sceneOf(file);
    expect(pagesOf(loaded)?.pages).toEqual(pages.pages);
    const [onP, onQ] = ids.map((id) => loaded.get(id)!);
    expect([onP!.parent, onQ!.parent]).toEqual(['p', 'q']);
    // q sits at x 340 (300 wide, a 40 gap), so the body drawn at world x 400 is at 60 in q's frame.
    expect(onQ!.pose.x).toBeCloseTo(scene.get(ids[1]!)!.pose.x - 340);
    expect(onP!.pose.x).toBeCloseTo(scene.get(ids[0]!)!.pose.x);
    expect(loaded.get(edge)?.parent).toBe(pageRunOf(loaded));
  });

  it('loads a converted chart again unchanged', () => {
    const { scene } = twoBodiesAndAnEdge();
    scene.doc.set(PAGES_DOC_KEY, { pages: [{ id: 'p', width: 300, height: 300 }, { id: 'q', width: 300, height: 300 }] });
    const once = reopened(scene);
    expect(reopened(once).toJSON()).toEqual(once.toJSON());
  });

  it('saves and loads the page list', () => {
    const scene = reopened(twoBodiesAndAnEdge().scene);
    const pages = [{ id: 'page-1', name: 'Cover', width: 816, height: 1056 }, { id: 'q', width: 100, height: 100 }];
    setPages(scene, { pages }, { label: 'Pages' });
    expect(pagesOf(reopened(scene))?.pages).toEqual(pages);
  });

  it('saves and loads the theme, and the colors it wrote', () => {
    const { scene, ids } = twoBodiesAndAnEdge();
    applyDiagramTheme(scene, DIAGRAM_THEMES.night!);
    const loaded = chartFromJson(chartToJson(scene));
    expect(loaded.doc[DIAGRAM_THEME_KEY]).toEqual(scene.doc.get(DIAGRAM_THEME_KEY));
    const fill = loaded.specs.find((s) => s.id === ids[0])?.data.fill?.paint.color;
    expect(fill).toBe(DIAGRAM_THEMES.night!.roles.default!.fill);
  });

  it('replaces the nodes, the pages and the document values as one undo entry', () => {
    const scene = reopened(twoBodiesAndAnEdge().scene);
    scene.doc.set('stale', 1);
    const other = newScene();
    other.doc.set(PAGES_DOC_KEY, { pages: [{ id: 'p', width: 10, height: 10 }] });
    other.doc.set('kept', 2);
    const before = scene.historyIndex();
    replaceChart(scene, chartFromJson(chartToJson(other)), 'Open chart');
    expect([...scene.nodes.values()].every((n) => isPageStructure(n))).toBe(true);
    expect(pagesOf(scene)?.pages).toEqual([{ id: 'p', width: 10, height: 10 }]);
    expect([...scene.doc.keys()].sort()).toEqual([DIAGRAM_THEME_KEY, 'kept']);
    expect(scene.historyIndex()).toBe(before + 1);
    scene.undo();
    expect(scene.doc.get('stale')).toBe(1);
    expect(pagesOf(scene)?.pages.map((p) => p.id)).toEqual(['page-1']);
    expect(scene.nodes.size).toBeGreaterThan(2);
  });

  describe('a file still being read', () => {
    /** A chart with New just run and a load pending on it, and what ends the read. */
    function pending() {
      const scene = sceneOf(emptyChart());
      replaceChart(scene, emptyChart('sequence'), 'New chart');
      let finish = (_: string): void => {};
      const load = loadLatestChart(scene, () => new Promise<string>((done) => { finish = done; }), (loaded) => loaded);
      return { scene, load, finish: () => finish('loaded') };
    }

    it('is dropped once an undo or a redo brings back another chart', async () => {
      const undone = pending();
      undone.scene.undo();
      undone.finish();
      expect(await undone.load).toBeUndefined();
      const { scene } = undone;
      let finish = (_: string): void => {};
      const load = loadLatestChart(scene, () => new Promise<string>((done) => { finish = done; }), (loaded) => loaded);
      scene.redo();
      finish('loaded');
      expect(await load).toBeUndefined();
    });

    it('still applies after an ordinary edit and its undo', async () => {
      const { scene, load, finish } = pending();
      scene.batch('Insert', () => {
        scene.add({ kind: 'mark', layer: 'shapes', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} as ChartData });
      });
      scene.undo();
      finish();
      expect(await load).toBe('loaded');
    });
  });

  it('opens a saved chart with children inside a locked group', () => {
    const saved = sceneOf(emptyChart());
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const page = pagesOf(saved)!.pages[0]!.id as NodeId;
    const group = saved.add({ kind: 'group', layer: 'shapes', parent: page, pose, data: {} });
    const child = saved.add({ kind: 'mark', layer: 'shapes', parent: group, pose, data: {} });
    saved.setLocked(group, true);

    const target = sceneOf(emptyChart());
    replaceChart(target, chartFromJson(chartToJson(saved)), 'Open chart');

    expect(target.get(group)?.locked).toBe(true);
    expect(target.get(child)?.parent).toBe(group);
  });

  it('restores the undo stack only onto the chart it was saved beside', () => {
    const { scene: unpaged } = twoBodiesAndAnEdge();
    /** Whether a session booting `boot` restores the stack saved beside `saved`. */
    const restores = (saved: ReturnType<typeof newScene>, boot: () => ReturnType<typeof newScene>): boolean => {
      const doc = encodeSceneDocument(saved);
      localStorage.setItem(CHART_SCENE_KEY, JSON.stringify(doc.scene));
      localStorage.setItem(CHART_HISTORY_KEY, JSON.stringify(doc.history));
      const target = boot();
      const restore = vi.spyOn(target, 'restoreHistory').mockImplementation(() => ({ restored: true, unresolved: [] }));
      renderHook(() => useSessionPersistence(target, CHART_SESSION)).unmount();
      return restore.mock.calls.length > 0;
    };
    // A chart saved before its pages were nodes loads with them made, so its stack no longer fits.
    expect(restores(unpaged, () => sceneOf(loadChartSession()))).toBe(false);
    const paged = reopened(unpaged);
    expect(restores(paged, () => sceneOf(loadChartSession()))).toBe(true);
    expect(restores(paged, newScene)).toBe(false);
    localStorage.clear();
  });

  it('replaces the chart with a document as one undo entry, clearing what it lacks, on one page where it has none', () => {
    const scene = reopened(twoBodiesAndAnEdge().scene);
    setPages(scene, { pages: [{ id: 'old', width: 10, height: 10 }] }, { label: 'Pages' });
    scene.doc.set('stale', 1);
    const before = scene.historyIndex();
    replaceChartWithDocument(scene, { specs: [], pages: [], doc: { kept: 2 } }, 'Import');
    expect(scene.historyIndex()).toBe(before + 1);
    expect(scene.doc.keys()).toEqual(['kept']);
    expect(pagesOf(scene)?.pages).toEqual([{ id: 'page-1', width: CHART_PAGE.width, height: CHART_PAGE.height }]);
    expect([...scene.nodes.values()].every((n) => isPageStructure(n))).toBe(true);
    scene.undo();
    expect(scene.doc.get('stale')).toBe(1);
  });

  it('names the chart theme in a chart that names none, so the kit draws it in paper as the app does', () => {
    expect(diagramThemeOf(sceneOf(emptyChart()))).toBe(DIAGRAM_THEMES.paper);
    const { scene } = twoBodiesAndAnEdge();
    expect(diagramThemeOf(reopened(scene))).toBe(DIAGRAM_THEMES.paper);
  });

  it('rejects text that is not a saved chart', () => {
    expect(() => chartFromJson('{"hello":1}')).toThrow();
  });

  it('refuses a saved chart this build cannot hold, so the session starts an empty one instead of failing', () => {
    const scene = sceneOf(emptyChart());
    scene.add({ kind: 'mark', layer: 'shapes', parent: pagesOf(scene)!.pages[0]!.id as NodeId, pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const json = scene.toJSON();
    const later = { ...json, nodes: json.nodes.map((n) => (n.layer === 'shapes' ? { ...n, layer: 'later' } : n)) };
    expect(() => chartFromJson(stringifySnapshot(later))).toThrow(/layer/);
  });

  it('reads a chart saved without a diagram type as a flowchart with its groups', () => {
    const { scene } = twoBodiesAndAnEdge();
    const file = chartFromJson(chartToJson(scene));
    expect(DIAGRAM_TYPE_DOC_KEY in file.doc).toBe(false);
    const loaded = newScene();
    replaceChart(loaded, file, 'Open chart');
    expect(diagramTypeDocOf(loaded)).toEqual({ type: 'flowchart', groups: ['flowchart', 'containers'] });
  });

  it('starts a new chart carrying its type on one page, and saves it', () => {
    const scene = newScene();
    replaceChart(scene, emptyChart('flowchart'), 'New chart');
    expect(pagesOf(scene)?.pages).toEqual([{ id: 'page-1', width: CHART_PAGE.width, height: CHART_PAGE.height }]);
    expect(scene.doc.get(DIAGRAM_TYPE_DOC_KEY)).toEqual({ type: 'flowchart', groups: ['flowchart', 'containers'] });
    expect(chartFromJson(chartToJson(scene)).doc[DIAGRAM_TYPE_DOC_KEY]).toEqual({ type: 'flowchart', groups: ['flowchart', 'containers'] });
  });
});
