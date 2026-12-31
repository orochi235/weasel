import { describe, expect, it } from 'vitest';
import { createScene, loadScene } from '../scene/scene';
import { composeWorldPose } from '../scene/posing/composePose';
import { scenePoseAdapter } from '../scene/store/scenePoseAdapter';
import type { NodeId } from '@weasel-js/routing';
import { createPageRun, isPaged, onePage, pageNodeOf, pageIdOf, pageRunOf, replacePages } from './pageNodes';
import { movePage, pageMembers, pagesOf, placedPagesOf, removePage, renamePage, resizePage, setPages } from './pageEdits';

type Pose = { x: number; y: number; width: number; height: number };

function setup() {
  const scene = createScene<{ n: string }, 'paper' | 'ink', Pose>({ systemLayers: [{ id: 'paper' }, { id: 'ink' }] });
  const run = createPageRun(scene, [{ id: 'a', width: 100, height: 50 }, { id: 'b', width: 100, height: 50 }], {
    direction: 'row', gap: 10,
  });
  const child = scene.add({
    kind: 'mark', layer: 'ink', parent: 'b' as NodeId, pose: { x: 5, y: 5, width: 10, height: 10 }, data: { n: 'child' },
  });
  const worldX = (id: NodeId) => (composeWorldPose(
    scenePoseAdapter(scene as never), id, scene.composition.compose as never,
  ) as Pose).x;
  return { scene, run, child, worldX };
}

describe('page nodes', () => {
  it('refuses to make a second page run in a scene that has one', () => {
    const { scene, run } = setup();
    expect(() => createPageRun(scene, [{ id: 'c', width: 10, height: 10 }])).toThrow(/already has a page run/);
    expect(scene.roots.filter((id) => scene.get(id)?.pageRun !== undefined)).toEqual([run]);
    expect(scene.get('c' as NodeId)).toBeUndefined();
  });

  it('puts the run on the lowest layer that takes an insert when the lowest is locked', () => {
    const scene = createScene<{ n: string }, 'paper' | 'ink', Pose>({ systemLayers: [{ id: 'paper', locked: true }, { id: 'ink' }] });
    const run = createPageRun(scene, [{ id: 'a', width: 100, height: 50 }]);
    expect(scene.get(run)!.layer).toBe('ink');
  });

  it('lays the pages out in a run, on the lowest layer', () => {
    const { scene, run } = setup();
    expect(placedPagesOf(scene).map(({ id, x, y }) => ({ id, x, y }))).toEqual([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 110, y: 0 }]);
    expect(pageRunOf(scene)).toBe(run);
    expect(isPaged(scene)).toBe(true);
    expect(scene.get(run)!.layer).toBe('paper');
    expect(scene.get('a' as NodeId)!.layer).toBe('paper');
    expect(scene.get('a' as NodeId)!.parent).toBe(run);
  });

  it('answers no run on a scene without pages', () => {
    const scene = createScene({ systemLayers: [{ id: 'l' }] });
    expect(pageRunOf(scene)).toBeNull();
    expect(isPaged(scene)).toBe(false);
    expect(placedPagesOf(scene)).toEqual([]);
  });

  it('frames a page\'s children in the page', () => {
    const { child, worldX } = setup();
    expect(worldX(child)).toBe(115);
  });

  it('moves a page\'s children with it, leaving their stored poses, as one undo entry', () => {
    const { scene, child, worldX } = setup();
    movePage(scene, 'b', 0);
    expect(worldX(child)).toBe(5);
    expect(scene.get(child)!.pose.x).toBe(5);
    expect(placedPagesOf(scene).map((p) => p.id)).toEqual(['b', 'a']);
    scene.history.undo();
    expect(worldX(child)).toBe(115);
    expect(placedPagesOf(scene).map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('shifts the pages after one that grows', () => {
    const { scene } = setup();
    resizePage(scene, 'a', { width: 200, height: 50 });
    expect(placedPagesOf(scene).map((p) => [p.id, p.x, p.width])).toEqual([['a', 0, 200], ['b', 210, 100]]);
  });

  it('removes a page with its subtree and what follows it', () => {
    const { scene, child } = setup();
    const onA = scene.add({
      kind: 'mark', layer: 'ink', parent: 'a' as NodeId, pose: { x: 1, y: 1, width: 1, height: 1 }, data: { n: 'onA' },
    });
    const link = scene.add({
      kind: 'mark', layer: 'ink', parent: pageRunOf(scene)!, pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { n: 'link' }, dependsOn: [onA, child],
    });
    removePage(scene, 'b');
    for (const id of ['b' as NodeId, child, link]) expect(scene.get(id)).toBeUndefined();
    expect(scene.get(onA)).toBeDefined();
    expect(placedPagesOf(scene).map((p) => p.id)).toEqual(['a']);
  });

  it('saves and loads as page nodes, laid out by the same run', () => {
    const { scene, child } = setup();
    const loaded = loadScene(JSON.parse(JSON.stringify(scene.toJSON())) as ReturnType<typeof scene.toJSON>);
    expect(loaded.get(pageRunOf(scene)!)!.pageRun).toEqual({ direction: 'row', gap: 10 });
    expect(loaded.get('b' as NodeId)!.page).toEqual({});
    resizePage(loaded, 'a', { width: 200, height: 50 });
    expect(placedPagesOf(loaded).map((p) => p.x)).toEqual([0, 210]);
    expect(loaded.get(child)!.parent).toBe('b');
  });

  it('finds the page a node is on, however deep', () => {
    const { scene, child } = setup();
    const grandchild = scene.add({
      kind: 'mark', layer: 'ink', parent: child, pose: { x: 0, y: 0, width: 1, height: 1 }, data: { n: 'g' },
    });
    expect(pageIdOf(scene, grandchild)).toBe('b');
    expect(pageIdOf(scene, 'a' as NodeId)).toBe('a');
    expect(pageIdOf(scene, pageRunOf(scene)!)).toBeNull();
  });
});

describe('a page whose id a node already holds', () => {
  function collided() {
    const scene = createScene<{ n: string }, 'paper' | 'ink', Pose>({ systemLayers: [{ id: 'paper' }, { id: 'ink' }] });
    scene.add({ id: 'b' as NodeId, kind: 'mark', layer: 'ink', pose: { x: 0, y: 0, width: 5, height: 5 }, data: { n: 'b' } });
    createPageRun(scene, [{ id: 'a', width: 100, height: 50 }, { id: 'b', width: 100, height: 50 }], { direction: 'row', gap: 10 });
    return { scene, page: pageNodeOf(scene, 'b')! };
  }

  it('gets a fresh node id and keeps its page id', () => {
    const { scene, page } = collided();
    expect(page).not.toBe('b');
    expect(scene.get(page)!.page).toEqual({ id: 'b' });
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['a', 'b']);
    expect(placedPagesOf(scene).map((p) => p.id)).toEqual(['a', 'b']);
    expect(pageNodeOf(scene, 'a')).toBe('a');
    expect(pageNodeOf(scene, 'nope')).toBeNull();
  });

  it('answers the page edits and the page reads by its page id', () => {
    const { scene, page } = collided();
    const on = scene.add({ kind: 'mark', layer: 'ink', parent: page, pose: { x: 1, y: 1, width: 5, height: 5 }, data: { n: 'on' } });
    expect(pageIdOf(scene, on)).toBe('b');
    expect(pageMembers(scene).get('b')).toEqual([on]);
    renamePage(scene, 'b', 'Back');
    resizePage(scene, 'b', { width: 200, height: 50 });
    movePage(scene, 'b', 0);
    expect(pagesOf(scene)!.pages.map((p) => [p.id, p.name, p.width])).toEqual([['b', 'Back', 200], ['a', undefined, 100]]);
    expect(scene.get(page)!.page).toEqual({ id: 'b', name: 'Back' });
    removePage(scene, 'b');
    expect(scene.get(page)).toBeUndefined();
    expect(scene.get(on)).toBeUndefined();
    expect(scene.get('b' as NodeId)!.data.n).toBe('b');
  });
});

describe('the page run\'s default layer', () => {
  it('goes on a locked bottom layer that holds content, so setPages can put that content on the pages', () => {
    const scene = createScene<{ n: string }, 'art' | 'ink', Pose>({ systemLayers: [{ id: 'art' }, { id: 'ink' }] });
    const art = scene.add({ kind: 'mark', layer: 'art', pose: { x: 5, y: 5, width: 10, height: 10 }, data: { n: 'art' } });
    scene.setLayerLocked('art', true);
    setPages(scene, { pages: [{ id: 'a', width: 100, height: 50 }] });
    expect(scene.get(pageRunOf(scene)!)!.layer).toBe('art');
    expect(scene.get(art)!).toMatchObject({ parent: 'a', layer: 'art' });
  });

  it('skips a locked bottom layer that holds nothing', () => {
    const scene = createScene<{ n: string }, 'art' | 'ink', Pose>({ systemLayers: [{ id: 'art', locked: true }, { id: 'ink' }] });
    expect(scene.get(createPageRun(scene, [{ id: 'a', width: 100, height: 50 }]))!.layer).toBe('ink');
  });
});

describe('replacePages', () => {
  it('empties the scene, locked content included, and lays out a new run of the pages, in one undo entry', () => {
    const { scene, run, child } = setup();
    scene.setLocked(child, true);
    const next = scene.batch('New', () => replacePages(scene, { pages: onePage({ width: 30, height: 40 }).pages, layout: { gap: 5 } }));
    expect(scene.get(run)).toBeUndefined();
    expect(scene.get(child)).toBeUndefined();
    expect(scene.roots).toEqual([next]);
    expect(pagesOf(scene)!.pages).toEqual([{ id: 'page-1', width: 30, height: 40 }]);
    expect(pagesOf(scene)!.layout?.gap).toBe(5);
    scene.undo();
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['a', 'b']);
    expect(scene.get(child)).toBeDefined();
  });

  it('refuses a duplicate page id or a bad gap, leaving the scene and its history as they were', () => {
    for (const bad of [
      { pages: [{ id: 'x', width: 10, height: 10 }, { id: 'x', width: 10, height: 10 }] },
      { pages: [{ id: 'x', width: 10, height: 10 }], layout: { gap: Number.NaN } },
    ]) {
      const { scene, run, child } = setup();
      const depth = scene.historyEntries().length;
      expect(() => replacePages(scene, bad)).toThrow(/replacePages/);
      expect(scene.get(run)).toBeDefined();
      expect(scene.get(child)).toBeDefined();
      expect(scene.historyEntries().length).toBe(depth);
    }
  });

  it('undoes a standalone replacement in one step', () => {
    const { scene, child } = setup();
    replacePages(scene, onePage({ width: 30, height: 40 }));
    expect(scene.get(child)).toBeUndefined();
    scene.undo();
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['a', 'b']);
    expect(scene.get(child)).toBeDefined();
  });

  it('makes a scene without pages paged', () => {
    const scene = createScene<{ n: string }, 'paper', Pose>({ systemLayers: [{ id: 'paper' }] });
    replacePages(scene, onePage({ width: 10, height: 20 }, 'only'), { pasteboard: true });
    expect(isPaged(scene)).toBe(true);
    expect(pagesOf(scene)!.pages).toEqual([{ id: 'only', width: 10, height: 20 }]);
  });
});
