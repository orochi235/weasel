/** Editable corners through `exportDocumentSvg` and back: the drawn geometry in `d`, the corners on top of it. */
import { describe, expect, it } from 'vitest';
import { pathFromD, polygonFromPoints, resolveCorners, transformPath, withCorner, type Affine, type PolygonPath } from '@weasel-js/geom';
import { cornerAttrs, pathWithCorners } from '../meta/sceneMetaCorners';
import { solidFill } from '@weasel-js/paint';
import { contentOf, id, pagedScene, reopened, saved } from '../testing/documentScene';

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

describe('corners beside path data another editor changed', () => {
  // A dart, whose fourth anchor lies inside the box of the others.
  const dart = withCorner(polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 60, y: 20 }]), 3, { shape: 'round', radius: 5 });
  const attrs = cornerAttrs(dart);
  const drawn = resolveCorners(dart);
  const edited = (move: (c: number, i: number) => number): PolygonPath => ({ ...drawn, coords: drawn.coords.map(move) });

  it('are dropped when an anchor inside the path\'s bounds has moved', () => {
    const inside = [...drawn.coords].findIndex((c, i) => i % 2 === 0 && c > 5 && c < 95);
    const path = edited((c, i) => (i === inside ? c - 10 : c));
    expect(pathWithCorners(path, attrs)).toBe(path);
  });

  it('are kept when the whole path was moved and scaled evenly', () => {
    const back = pathWithCorners(edited((c) => c * 2 + 30), attrs) as PolygonPath;
    expect(back.corners?.[3]).toEqual({ shape: 'round', radius: 10 });
    [...resolveCorners(back).coords].forEach((c, i) => expect(c).toBeCloseTo(drawn.coords[i]! * 2 + 30, 3));
  });

  it('are dropped where a stretch bent them out of the shape they name', () => {
    const path = edited((c, i) => (i % 2 === 0 ? c * 3 : c));
    expect(pathWithCorners(path, attrs)).toBe(path);
  });

  it('are kept on a path its own pose box stretched', async () => {
    const svg = await saved(pagedScene(PAGES, [{
      id: id('a'), kind: 'mark', layer: 'main', parent: null,
      pose: { x: 10, y: 10, width: 150, height: 40 }, data: { path: cornered(), fill: solidFill('#336699') },
    }]));
    expect(pathOf(svg).corners?.map((c) => c?.shape)).toEqual([undefined, 'round', undefined, 'scoop']);
  });
});

describe('corners that cut nothing', () => {
  it('reopen on a rectangle, which reads back as a rect, still as editable corners', async () => {
    const square = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }]);
    const path = withCorner(square, 2, { shape: 'round', radius: 0 });
    const back = pathOf(await savedWith(path));
    expect(back.kind).toBe('polygon');
    expect(back.corners).toEqual(path.corners);
  });
});

describe('corner entries that name no anchor', () => {
  const drawn = pathFromD('M0 0L100 0L100 50L0 50Z');
  const read = (corners: string) => pathWithCorners(drawn, { corners, 'corner-anchors': 'M0 0L100 0L100 50L0 50Z' });

  it('leave the path as drawn, rather than filling an index past its anchors', () => {
    expect(read('100000000:round:4')).toBe(drawn);
    expect(read('4:round:4')).toBe(drawn);
  });

  it('leave it as drawn for an entry with no index', () => {
    expect(read(':round:4')).toBe(drawn);
  });

  it('still read an index on the path', () => {
    expect((read('3:round:0') as PolygonPath).corners?.[3]).toEqual({ shape: 'round', radius: 0 });
  });
});

it.each<Affine>([[-1, 0, 0, 1, 200, 0], [1, 0, 0, -1, 0, 200], [0, -1, -1, 0, 230, 10]])(
  'keeps editable corners under a reflected placement (%j)', (...matrix) => {
    const source = cornered();
    const drawn = transformPath(resolveCorners(source), matrix);
    const back = pathWithCorners(drawn, cornerAttrs(source)) as PolygonPath;
    expect(back.corners?.map((c) => c?.shape)).toEqual(source.corners?.map((c) => c?.shape));
  },
);

it('keeps a small control point edit in a large outline', () => {
  const source = transformPath(cornered(), [10, 0, 0, 10, 0, 0]) as PolygonPath;
  const drawn = resolveCorners(source);
  const i = [...drawn.coords].findIndex((x, index) => index % 2 === 0 && x > 200 && x < 990);
  expect(i).toBeGreaterThan(-1);
  drawn.coords[i]! -= 0.5;
  expect(pathWithCorners(drawn, cornerAttrs(source))).toBe(drawn);
});
