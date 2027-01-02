import type { Point } from '@weasel-js/geom';

export type PointMap = (point: Point) => Point;

export function copyFrame({ svg, span }: { svg: SVGSVGElement; span: HTMLElement }, item: HTMLElement, toRoot: (x: number, y: number) => Point) {
  const ctm = svg.getScreenCTM?.();
  if (ctm && ctm.a * ctm.d !== ctm.b * ctm.c) {
    // Chromium answers an SVGMatrix, which has none of DOMMatrix's `is2D` or `transformPoint`.
    const screen = new DOMMatrix([ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f]);
    const origin = toRoot(screen.e, screen.f);
    const x = toRoot(screen.e + screen.a, screen.f + screen.b);
    const y = toRoot(screen.e + screen.c, screen.f + screen.d);
    const matrix = new DOMMatrix([x.x - origin.x, x.y - origin.y, y.x - origin.x, y.y - origin.y, origin.x, origin.y]);
    const inverse = matrix.inverse();
    const fromScreen = screen.inverse();
    return {
      toRun: (p: Point) => matrix.transformPoint(p),
      toCopy: (p: Point) => inverse.transformPoint(p),
      linePoint: (x: number, y: number) => fromScreen.transformPoint({ x, y }),
    };
  }
  const turn = turnOf(item);
  const box = span.getBoundingClientRect();
  const origin = toRoot(box.left, box.top);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const toCopy = (p: Point): Point => {
    const x = p.x - origin.x;
    const y = p.y - origin.y;
    return { x: x * cos + y * sin, y: y * cos - x * sin };
  };
  return {
    toRun: (p: Point): Point => ({ x: origin.x + p.x * cos - p.y * sin, y: origin.y + p.x * sin + p.y * cos }),
    toCopy,
    linePoint: (x: number, y: number) => toCopy(toRoot(x, y)),
  };
}

/** The radians `item` is turned by on screen, read off its transform: its spot's angle and any upright half turn. */
function turnOf(item: HTMLElement): number {
  const t = getComputedStyle(item).transform;
  if (!t || t === 'none') return 0;
  const m = new DOMMatrixReadOnly(t);
  return Math.atan2(m.b, m.a);
}
