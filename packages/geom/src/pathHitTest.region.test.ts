import { defaultOpenFill, setDefaultOpenFill } from './openFill';
import { describe, expect, it } from 'vitest';
import type { Rect } from './box';
import type { Path } from './path';
import {
  pathContainsPoint, pathContainsPolygon, pathContainsRect, pathIntersectsPolygon, pathIntersectsRect,
  polygonContainsPath, polygonIntersectsPath,
} from './pathHitTest';
import { pathFromD } from './paths/pathFromD';

const corners = (r: Rect) => [
  { x: r.x, y: r.y }, { x: r.x + r.width, y: r.y }, { x: r.x + r.width, y: r.y + r.height }, { x: r.x, y: r.y + r.height },
];

describe('a rect path and the same square as a polygon', () => {
  const asRect: Path = { kind: 'rect', x: 0, y: 0, width: 100, height: 100 };
  const asPolygon = pathFromD('M0 0 L100 0 L100 100 L0 100 Z');
  const flush: Rect[] = [
    { x: 0, y: 0, width: 50, height: 50 },
    { x: 50, y: 50, width: 50, height: 50 },
    { x: 0, y: 0, width: 100, height: 100 },
  ];

  it('both contain a box flush with their edges, as a snapped marquee or child box is', () => {
    for (const r of flush) {
      for (const path of [asRect, asPolygon]) {
        expect(pathContainsRect(path, r)).toBe(true);
        expect(pathContainsPolygon(path, corners(r))).toBe(true);
      }
    }
  });

  it('both contain a point on their edge', () => {
    expect(pathContainsPoint(asRect, 100, 50)).toBe(true);
    expect(pathContainsPoint(asPolygon, 100, 50)).toBe(true);
  });

  it('neither contains a box sticking out past an edge', () => {
    const out = { x: 50, y: 50, width: 60, height: 10 };
    expect(pathContainsRect(asRect, out)).toBe(false);
    expect(pathContainsRect(asPolygon, out)).toBe(false);
  });
});

describe('an open line', () => {
  const line = pathFromD('M0 0 L100 0');

  it('meets a rect and a polygon straddling it, whichever side asks', () => {
    const across = { x: 40, y: -5, width: 20, height: 10 };
    expect(pathIntersectsRect(line, across)).toBe(true);
    expect(pathIntersectsPolygon(line, corners(across))).toBe(true);
    expect(polygonIntersectsPath(corners(across), line)).toBe(true);
  });

  it('meets no rect clear of it', () => {
    expect(pathIntersectsRect(line, { x: 40, y: 5, width: 20, height: 10 })).toBe(false);
  });
});

describe('a lasso and a stroke lying along its edge', () => {
  const square = corners({ x: 0, y: 0, width: 10, height: 10 });

  it('meet', () => {
    const stroke = pathFromD('M10 2 L10 8');
    expect(polygonIntersectsPath(square, stroke, { filled: false })).toBe(true);
    expect(polygonIntersectsPath(square, stroke)).toBe(true);
  });
});

describe('a lasso hugging an open "C"', () => {
  const c = pathFromD('M100 0 C0 0 0 100 100 100');
  // Around the C, notched in at its mouth without touching it.
  const lasso = [
    { x: -10, y: -10 }, { x: 110, y: -10 }, { x: 110, y: 10 }, { x: 60, y: 10 },
    { x: 60, y: 90 }, { x: 110, y: 90 }, { x: 110, y: 110 }, { x: -10, y: 110 },
  ];

  it('encloses it unfilled, when the edge a fill closes it with runs through the notch', () => {
    expect(polygonContainsPath(lasso, c, { filled: false })).toBe(true);
  });

  it('does not enclose it filled, since the fill reaches the notch', () => {
    expect(polygonContainsPath(lasso, c)).toBe(false);
  });
});

describe('contours that bound no edge of the fill', () => {
  it('a same-direction square nested under nonzero leaves the region around it contained', () => {
    const nested = pathFromD('M0 0 L10 0 L10 10 L0 10 Z M4 4 L6 4 L6 6 L4 6 Z');
    const around = { x: 2, y: 2, width: 6, height: 6 };
    expect(pathContainsRect(nested, around)).toBe(true);
    expect(pathContainsPolygon(nested, corners(around))).toBe(true);
    // Under evenodd the same square is a hole.
    expect(pathContainsRect({ ...nested, fillRule: 'evenodd' }, around)).toBe(false);
  });

  it('two coincident squares under evenodd fill nothing for a region to meet', () => {
    const twin = { ...pathFromD('M0 0 L10 0 L10 10 L0 10 Z M0 0 L10 0 L10 10 L0 10 Z'), fillRule: 'evenodd' as const };
    const around = { x: -5, y: -5, width: 20, height: 20 };
    expect(pathIntersectsRect(twin, around)).toBe(false);
    expect(pathIntersectsPolygon(twin, corners(around))).toBe(false);
    expect(polygonIntersectsPath(corners(around), twin)).toBe(false);
    // Their outline is still drawn.
    expect(polygonIntersectsPath(corners(around), twin, { filled: false })).toBe(true);
  });
});

it('backwards rectangles use normalized bounds', () => {
  const box = { x: 12, y: 2, width: -4, height: 4 };
  for (const path of [{ kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const, pathFromD('M0 0H10V10H0Z')]) {
    expect(pathIntersectsRect(path, box)).toBe(true);
    expect(pathContainsRect(path, box)).toBe(false);
  }
});

it('collinear line and point marquees hit an open path', () => {
  const path = pathFromD('M0 0H10');
  expect(pathIntersectsRect(path, { x: 3, y: 0, width: 4, height: 0 })).toBe(true);
  expect(pathIntersectsRect(path, { x: 3, y: 0, width: 0, height: 0 })).toBe(true);
  expect(pathIntersectsPolygon(path, [{ x: 3, y: 0 }, { x: 7, y: 0 }])).toBe(true);
  expect(pathIntersectsRect(pathFromD('M0 0V10'), { x: 0, y: 3, width: 0, height: 4 })).toBe(true);
});

it('resolves a cached path using the current default open fill', () => {
  const path = pathFromD('M0 0H20V20H0Z M3 3H5V5H3Z M12 12V14H14V12');
  const rect = { x: 2, y: 2, width: 16, height: 16 };
  const prior = defaultOpenFill();
  try {
    setDefaultOpenFill('none');
    expect(pathContainsRect(path, rect)).toBe(true);
    setDefaultOpenFill('close');
    expect(pathContainsRect(path, rect)).toBe(false);
    setDefaultOpenFill('none');
    expect(pathContainsRect(path, rect)).toBe(true);
  } finally {
    setDefaultOpenFill(prior);
  }
});

it('a region crossing the flattened quadratic bulge meets the fill', () => {
  const path = pathFromD('M0 0Q5 0.625 10 0V-5H0Z');
  expect(pathIntersectsRect(path, { x: -1, y: 0.2, width: 12, height: 0.2 })).toBe(true);
});

it('a canceled contour contributes no closed fill', () => {
  const path = { ...pathFromD('M0 0H10V10H0Z M0 0H10V10H0Z'), fillRule: 'evenodd' as const };
  expect(pathContainsPoint(path, 0, 5)).toBe(false);
  expect(pathContainsPoint(path, 0, 0)).toBe(false);
  expect(pathIntersectsRect(path, { x: -2, y: 4, width: 2, height: 2 })).toBe(false);
});

it('checks the entire length of a segment for fill containment', () => {
  const path = { ...pathFromD('M0 0H20V20H0Z M8 8H12V12H8Z'), fillRule: 'evenodd' as const };
  for (const rect of [{ x: 4, y: 10, width: 12, height: 0 }, { x: 10, y: 4, width: 0, height: 12 }]) {
    expect(pathContainsRect(path, rect)).toBe(false);
    expect(pathContainsPolygon(path, corners(rect).filter((_, i) => i === 0 || i === 2))).toBe(false);
  }
  expect(pathContainsRect(path, { x: 4, y: 6, width: 12, height: 0 })).toBe(true);
});

it('checks filled shape interiors against a lasso with a hole', () => {
  const lasso = [[0, 0], [20, 0], [20, 20], [0, 20], [0, 0], [8, 8],
    [12, 8], [12, 12], [8, 12], [8, 8], [0, 0]].map(([x, y]) => ({ x, y }));
  const rect = { kind: 'rect', x: 4, y: 4, width: 12, height: 12 } as const;
  for (const path of [rect, pathFromD('M4 4H16V16H4Z')]) {
    expect(polygonContainsPath(lasso, path)).toBe(false);
    expect(polygonContainsPath(lasso, path, { filled: false })).toBe(true);
  }
  expect(polygonContainsPath(lasso, pathFromD('M2 2H6V6H2Z'))).toBe(true);
});

it('contains a long straight trace only when the entire trace is covered', () => {
  const path = pathFromD('M0 0 H400 V400 H0 Z');
  const trace = Array.from({ length: 350 }, (_, i) => ({ x: i, y: i }));
  expect(pathContainsPolygon(path, trace)).toBe(true);
  expect(pathContainsPolygon(path, trace.map(({ x, y }) => ({ x: x + 100, y })))).toBe(false);
});
