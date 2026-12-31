import { describe, expect, it } from 'vitest';
import { addOnPages, createPageRun, pageIdOf } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { solidFill } from '@weasel-js/paint';
import { contentOf, docScene, id, pagedScene, reopened, saved, type DocSpec } from './documentScene';

const PAGES = [{ id: 'p1', width: 200, height: 100 }, { id: 'p2', width: 200, height: 100 }];

const box = (nodeId: string, x: number): DocSpec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: null,
  pose: { x, y: 20, width: 40, height: 30 },
  data: { path: rectPath(0, 0, 40, 30), fill: solidFill('#ff0000') },
});

describe('the document scene helpers', () => {
  it('reopens into an existing paged scene on the page each root was saved on', async () => {
    const scene = docScene();
    scene.untracked(() => scene.batch('Load', () => {
      createPageRun(scene, PAGES);
      addOnPages(scene, [box('a', 260)], { pageOf: () => 'p1' });
    }));
    expect(pageIdOf(scene, id('a'))).toBe('p1');
    const back = reopened(await saved(scene), pagedScene(PAGES));
    const [node] = contentOf(back);
    expect(pageIdOf(back, node!.id)).toBe('p1');
  });

  it('lists content in tree order after a reorder', () => {
    const scene = docScene();
    scene.add(box('a', 0));
    scene.add(box('b', 50));
    scene.reorder(id('b'), 0);
    expect(contentOf(scene).map((n) => n!.id)).toEqual(['b', 'a']);
  });
});
