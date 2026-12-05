/** Files draw saved before its scene vocabulary moved into `@weasel-js/svg`, which carry it under `wd:`. */
import { describe, expect, it } from 'vitest';
import { contentRoots, pagesOf, regenerateShape, shapeGeneratorOf, type ShapeGenerator } from '@weasel-js/core';
import { pathToD, polygonFromPoints, resolveCorners, starPath, withCorner, type PolygonPath } from '@weasel-js/geom';
import { parseSvg, svgNodesToKitDrafts } from '@weasel-js/svg';
import { backgroundOf } from './docBackground';
import type { DrawScene } from './drawDocument';
import { openSvgText } from './openSvg';
import { LEGACY_DRAW_NAMESPACES, LEGACY_DRAW_NS, withLegacyDrawMeta } from './svgLegacy';
import { drawScene } from './testScenes';

/** An old draw file holding `body`, with `attrs` on its root. */
const file = (body: string, attrs = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wd="${LEGACY_DRAW_NS}" viewBox="0 0 816 1056" width="816" height="1056"`
  + ` wd:units="px" ${attrs}>${body}</svg>`;

/** `text` opened into a fresh one-page document. */
function opened(text: string): DrawScene {
  const scene = drawScene([{ id: 'page-1', width: 816, height: 1056 }]);
  openSvgText(scene, text, 'old.svg');
  return scene;
}

const contentOf = (scene: DrawScene) => contentRoots(scene).map((id) => scene.get(id)!);

const RECT = '<rect x="0" y="0" width="10" height="10" fill="#aabbcc" wd:tool="rect" wd:leaf-id="a"/>';

describe('an old file’s groups and ids', () => {
  it('opens nested wd:group-id groups as nested groups around their members', () => {
    const scene = opened(file(`<g wd:group-id="outer"><g wd:group-id="inner">${RECT}</g></g>`));
    const [outer] = contentOf(scene);
    expect(outer!.kind).toBe('group');
    const [inner] = scene.childrenOf(outer!.id);
    expect(scene.get(inner!)!.kind).toBe('group');
    expect(scene.childrenOf(inner!).map((id) => scene.get(id)!.kind)).toEqual(['mark']);
  });

  it('reads wd:group-id and wd:leaf-id as the element ids the kit reads, an element’s own id winning', () => {
    const parsed = withLegacyDrawMeta(parseSvg(
      file(`<g wd:group-id="outer"><g id="own" wd:group-id="inner">${RECT}</g></g>`),
      { namespaces: LEGACY_DRAW_NAMESPACES },
    ));
    let n = 0;
    expect(svgNodesToKitDrafts(parsed, () => `n${n++}`).map((d) => d.source)).toEqual(['outer', 'own', 'a']);
  });
});

describe('an old file’s text', () => {
  it('reads the line height a file written before weasel-svg stated it put in wd:line-height', () => {
    const scene = opened(file('<text x="0" y="0" dominant-baseline="text-before-edge" wd:tool="text" wd:line-height="1.7">Hi</text>'));
    const [text] = contentOf(scene);
    expect((text!.data.style as { lineHeight?: number }).lineHeight).toBe(1.7);
  });
});

describe('an old file’s polygons and stars', () => {
  const STAR: ShapeGenerator = { kind: 'star', points: 6, innerRadiusRatio: 0.4, rotation: 0.25 };
  // As draw wrote a star posed at (20, 30), 100 square, turned half a radian.
  const star = (params: string) => file(
    `<path d="${pathToD(starPath({ x: 70, y: 80 }, 50, 6, 20, 0.25))}" fill="#ff0000" transform="rotate(28.64788975654116 70 80)"`
    + ` wd:tool="star" wd:leaf-id="s" ${params}/>`,
  );
  const PARAMS = 'wd:params-points="6" wd:params-ratio="0.4" wd:params-rotation="0.25"';

  it('opens a star with the parameters wd:tool and wd:params-* name as its generator', () => {
    const [node] = contentOf(opened(star(PARAMS)));
    expect(shapeGeneratorOf(node!.data)).toEqual(STAR);
  });

  it('opens a star that can still be made again from them, keeping its turn', () => {
    const [node] = contentOf(opened(star(PARAMS)));
    expect(node!.pose.rotation).toBeCloseTo(0.5);
    expect(regenerateShape(node as never, { ...STAR, points: 9 })).not.toBeNull();
  });

  it('opens a polygon with its sides as its generator', () => {
    const d = pathToD(polygonFromPoints([{ x: 0, y: -50 }, { x: 43.30127, y: 25 }, { x: -43.30127, y: 25 }]));
    const [node] = contentOf(opened(file(
      `<path d="${d}" wd:tool="polygon" wd:params-sides="3" wd:params-rotation="0"/>`,
    )));
    expect(shapeGeneratorOf(node!.data)).toEqual({ kind: 'polygon', sides: 3, rotation: 0 });
  });

  it('opens as plain geometry from a file that names no rotation', () => {
    const [node] = contentOf(opened(star('wd:params-points="6" wd:params-ratio="0.4"')));
    expect(shapeGeneratorOf(node!.data)).toBeNull();
    expect(node!.data.path).toBeDefined();
  });

  it.each([
    ['a fractional point count', 'wd:params-points="5.5" wd:params-ratio="0.4" wd:params-rotation="0"'],
    ['a ratio below zero', 'wd:params-points="6" wd:params-ratio="-2" wd:params-rotation="0"'],
    ['a ratio over one', 'wd:params-points="6" wd:params-ratio="7" wd:params-rotation="0"'],
  ])('opens as plain geometry from a file with %s, which the next edit would redraw as another shape', (_, params) => {
    const [node] = contentOf(opened(star(params)));
    expect(shapeGeneratorOf(node!.data)).toBeNull();
    expect(node!.data.path).toBeDefined();
  });
});

describe('an old file’s corners', () => {
  it('reopens wd:corners on wd:corner-anchors as editable corners', () => {
    const path = withCorner(withCorner(
      polygonFromPoints([{ x: 10, y: 10 }, { x: 110, y: 10 }, { x: 110, y: 60 }, { x: 10, y: 60 }]),
      1, { shape: 'round', radius: 12 }), 3, { shape: -0.75, radius: 8 });
    const [node] = contentOf(opened(file(
      `<path d="${pathToD(resolveCorners(path))}" fill="#336699" wd:tool="pen" wd:leaf-id="a"`
      + ` wd:corners="1:round:12;3:-0.75:8" wd:corner-anchors="M10 10L110 10L110 60L10 60Z"/>`,
    )));
    expect((node!.data.path as PolygonPath).corners).toEqual(path.corners);
  });
});

describe('an old file’s pages and background', () => {
  const pagesIn = (text: string) => pagesOf(opened(text))?.pages;

  it('opens the pages its wd:page elements list', () => {
    expect(pagesIn(file('<wd:page id="p1" width="100" height="50"/><wd:page id="p2" width="200" height="50"/>')))
      .toEqual([{ id: 'p1', width: 100, height: 50 }, { id: 'p2', width: 200, height: 50 }]);
  });

  it.each([['Infinity', '50'], ['50', 'Infinity']])('reads no pages from a page %s by %s, falling back to its paper size', (width, height) => {
    expect(pagesIn(file(`<wd:page id="p" width="${width}" height="${height}"/>`, 'wd:paperSize="a4"')))
      .toEqual([{ id: 'page-1', width: 794, height: 1123 }]);
  });

  it('reads a wd:role="background" rectangle as the document background, not as a shape', () => {
    const scene = opened(file('<rect x="0" y="0" width="816" height="1056" fill="#ffffcc" wd:role="background"/>' + RECT));
    expect(backgroundOf(scene)).toBe('#ffffcc');
    expect(contentOf(scene)).toHaveLength(1);
  });
});
