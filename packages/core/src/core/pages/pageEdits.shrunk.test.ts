/** Counterexamples the page-edit property test shrank to, kept as plain examples. */
import { describe, expect, it } from 'vitest';
import { createScene } from '../scene/scene';
import { addPage, pagesOf, setPages } from './pageEdits';
import { createPageRun, pageNodeOf } from './pageNodes';
import type { RectPose } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';

describe('page edits, shrunk counterexamples', () => {
  it('addPage holds a negative index to the front, as movePage does', () => {
    const scene = createScene<unknown, 'l', { x: number; y: number; width: number; height: number }>({ systemLayers: [{ id: 'l' }] });
    createPageRun(scene, [{ id: 'page-1', width: 1, height: 1 }, { id: 'page-2', width: 1, height: 1 }]);
    addPage(scene, { id: 'page-3', width: 1, height: 1 }, { index: -1 });
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-3', 'page-1', 'page-2']);
  });

  it('gives a page run an id none of its pages has, and each page its own', () => {
    const counter = () => { let n = 0; return () => `page-${++n}` as NodeId; };
    const pages = [{ id: 'page-1', width: 1, height: 1 }, { id: 'page-2', width: 1, height: 1 }];
    const added = createScene<unknown, 'l', RectPose>({ systemLayers: [{ id: 'l' }], generateId: counter() });
    expect(createPageRun(added, pages)).toBe('page-3');
    const made = createScene<unknown, 'l', RectPose>({ systemLayers: [{ id: 'l' }], generateId: counter(), pages: { pages } });
    for (const scene of [added, made]) {
      expect(pagesOf(scene)!.pages).toEqual(pages);
      for (const { id } of pages) expect(pageNodeOf(scene, id)).toBe(id);
    }
  });

  it.each(['create', 'edit'] as const)('reserves requested page IDs before minting substitutes during %s', (mode) => {
    const ids = ['run', 'b', 'c'];
    const scene = createScene<unknown, 'l', RectPose>({ systemLayers: [{ id: 'l' }], generateId: () => ids.shift() as NodeId });
    scene.add({ id: 'a' as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    const pages = [{ id: 'a', width: 1, height: 1 }, { id: 'b', width: 1, height: 1 }];
    if (mode === 'create') createPageRun(scene, pages);
    else {
      createPageRun(scene, []);
      setPages(scene, { pages });
    }
    expect([pageNodeOf(scene, 'a'), pageNodeOf(scene, 'b')]).toEqual(['c', 'b']);
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['a', 'b']);
  });
});
