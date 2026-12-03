/** Editable corners through `exportDocumentSvg` and back: the drawn geometry in `d`, the corners on top of it. */
import { describe, expect, it } from 'vitest';
import { polygonFromPoints, resolveCorners, withCorner, type PolygonPath } from '@weasel-js/geom';
import { solidFill } from '@weasel-js/paint';
import { contentOf, id, pagedScene, reopened, saved } from './testing/documentScene';

const PAGES = [{ id: 'p1', width: 200, height: 100 }];

const cornered = (): PolygonPath => withCorner(withCorner(
  polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }]),
  1, { shape: 'round', radius: 12 }), 3, { shape: 'scoop', radius: 8 });

const savedWith = (path: PolygonPath): Promise<string> => saved(pagedScene(PAGES, [{
  id: id('a'), kind: 'mark', layer: 'main', parent: null,
  pose: { x: 10, y: 10, width: 100, height: 50 }, data: { path, fill: solidFill('#336699') },
}]));

const pathOf = (svg: string): PolygonPath => contentOf(reopened(svg))[0]!.data.path as PolygonPath;

describe('corner shapes in a saved document', () => {
  it('write the expanded geometry as the path data, and the corners beside it', async () => {
    const svg = await savedWith(cornered());
    expect(/<path id="a"[^>]* d="([^"]+)"/.exec(svg)![1]).toMatch(/C/);
    expect(svg).toMatch(/wzs:corners="1:round:12;3:scoop:8"/);
  });

  it('reopen as the same anchors with the same corners', async () => {
    const path = cornered();
    const back = pathOf(await savedWith(path));
    expect(back.corners).toEqual(path.corners);
    expect([...back.commands]).toEqual([...path.commands]);
    // The pose sits at (10, 10) on both axes; the reopened path is stored where it is drawn.
    const drawn = [...resolveCorners(path).coords].map((c) => c + 10);
    expect(resolveCorners(back).coords).toHaveLength(drawn.length);
    [...resolveCorners(back).coords].forEach((c, i) => expect(c).toBeCloseTo(drawn[i]!, 3));
  });

  it('reopen a numeric superellipse parameter as that number', async () => {
    const svg = await savedWith(withCorner(cornered(), 2, { shape: -0.75, radius: 10 }));
    expect(svg).toMatch(/2:-0\.75:10/);
    expect(pathOf(svg).corners?.[2]).toEqual({ shape: -0.75, radius: 10 });
  });

  it('are dropped when the path data no longer matches them', async () => {
    const svg = (await savedWith(cornered())).replace(/(<path id="a"[^>]*?) d="[^"]+"/, '$1 d="M0 0L300 0L300 300Z"');
    expect(svg).toContain('d="M0 0L300 0L300 300Z"');
    expect(pathOf(svg).corners).toBeUndefined();
  });
});
