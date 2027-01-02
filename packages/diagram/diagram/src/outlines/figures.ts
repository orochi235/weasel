/**
 * General figures: a rounded rect, a triangle, an octagon, a cloud, a UML
 * actor, and the double ellipse BPMN's intermediate events wear.
 */
import { PathBuilder, polygonFromPoints } from '@weasel-js/core/math';
import { DEG_TO_RAD, boundsOfPath, ellipsePath, transformPath } from '@weasel-js/geom';
import { KAPPA } from './flowchart';
import { insetByShorter } from './storage';
import type { Bounds, OutlineContext, OutlineDef } from './types';

/** How far a corner of radius r bites into the inscribed rect, per side. */
const BITE = 1 - Math.SQRT1_2;

/** A rounded rect whose corner radius is `maxRadius`, or a sixth of the shorter side when that is
 *  less: `Infinity` always takes the sixth, and a negative or NaN radius throws. The built-in `roundRect`
 *  is `roundRectOutline(10)`; register another under a name of its own. */
export function roundRectOutline(maxRadius: number): OutlineDef {
  if (!(maxRadius >= 0)) throw new RangeError(`roundRectOutline: maxRadius must be 0 or more, not ${maxRadius}`);
  const radiusOf = (w: number, h: number): number => Math.max(0, Math.min(maxRadius, w / 6, h / 6));
  // The radius a box sized to content of shorter side s gets: r = min(maxRadius, (s + 2·BITE·r) / 6).
  const radiusFor = (c: Pick<Bounds, 'width' | 'height'>): number =>
    Math.max(0, Math.min(maxRadius, Math.min(c.width, c.height) / (6 - BITE * 2)));
  return {
    path: ({ x, y, width: w, height: h }) => {
      const r = radiusOf(w, h);
      const k = r * KAPPA;
      return new PathBuilder()
        .moveTo(x + r, y)
        .lineTo(x + w - r, y)
        .curveTo(x + w - r + k, y, x + w, y + r - k, x + w, y + r)
        .lineTo(x + w, y + h - r)
        .curveTo(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h)
        .lineTo(x + r, y + h)
        .curveTo(x + r - k, y + h, x, y + h - r + k, x, y + h - r)
        .lineTo(x, y + r)
        .curveTo(x, y + r - k, x + r - k, y, x + r, y)
        .close()
        .build();
    },
    content: ({ x, y, width: w, height: h }) => {
      const i = radiusOf(w, h) * BITE;
      return { x: x + i, y: y + i, width: w - i * 2, height: h - i * 2 };
    },
    boxForContent: (c) => {
      const i = radiusFor(c) * BITE * 2;
      return { width: c.width + i, height: c.height + i };
    },
  };
}

const roundRect = roundRectOutline(10);

const triangle: OutlineDef = {
  path: ({ x, y, width: w, height: h }) => polygonFromPoints([
    { x: x + w / 2, y }, { x: x + w, y: y + h }, { x, y: y + h },
  ]),
  // The largest rect in a triangle: half its width and half its height, on the base.
  content: ({ x, y, width: w, height: h }) => ({ x: x + w / 4, y: y + h / 2, width: w / 2, height: h / 2 }),
  boxForContent: (c) => ({ width: c.width * 2, height: c.height * 2 }),
};

/** Corner cut, of the shorter side: regular in a square box. */
const CUT = 1 - Math.SQRT1_2;

const octagon: OutlineDef = {
  path: ({ x, y, width: w, height: h }) => {
    const c = Math.min(w, h) * CUT;
    return polygonFromPoints([
      { x: x + c, y }, { x: x + w - c, y }, { x: x + w, y: y + c }, { x: x + w, y: y + h - c },
      { x: x + w - c, y: y + h }, { x: x + c, y: y + h }, { x, y: y + h - c }, { x, y: y + c },
    ]);
  },
  // Its corners sit on the cuts' midpoints.
  content: ({ x, y, width: w, height: h }) => {
    const c = Math.min(w, h) * CUT;
    return { x: x + c / 2, y: y + c / 2, width: w - c, height: h - c };
  },
  boxForContent: (c) => insetByShorter(c, CUT),
};

/** Append a circular arc as cubics of at most a quarter turn each. */
function arc(b: PathBuilder, cx: number, cy: number, r: number, from: number, sweep: number): void {
  const n = Math.ceil(Math.abs(sweep) / (Math.PI / 2));
  const step = sweep / n;
  const k = (4 / 3) * Math.tan(step / 4) * r;
  for (let i = 0; i < n; i++) {
    const a0 = from + step * i;
    const a1 = a0 + step;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    b.curveTo(x0 - k * Math.sin(a0), y0 + k * Math.cos(a0), x1 + k * Math.sin(a1), y1 - k * Math.cos(a1), x1, y1);
  }
}

/** Where the cloud's bumps meet, in degrees round an inner ellipse; uneven
 *  spacing gives uneven bumps. */
const CLOUD_JOINS = [178, 222, 268, 318, 2, 46, 92, 136];
const CLOUD_RX = 0.36;
const CLOUD_RY = 0.3;

/** A semicircular bump on each chord between joins, then scaled to fill the
 *  unit square exactly. Built once; each node stretches it. */
const CLOUD = (() => {
  const pts = CLOUD_JOINS.map((deg) => {
    const t = deg * DEG_TO_RAD;
    return { x: 0.5 + CLOUD_RX * Math.cos(t), y: 0.5 + CLOUD_RY * Math.sin(t) };
  });
  const b = new PathBuilder().moveTo(pts[0]!.x, pts[0]!.y);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const r = Math.hypot(q.x - p.x, q.y - p.y) / 2;
    const from = Math.atan2(p.y - my, p.x - mx);
    // Bulge away from the center, whichever way round that is.
    const out = (s: number) => Math.hypot(mx + r * Math.cos(from + s) - 0.5, my + r * Math.sin(from + s) - 0.5);
    arc(b, mx, my, r, from, out(Math.PI / 2) > out(-Math.PI / 2) ? Math.PI : -Math.PI);
  });
  const raw = b.close().build();
  const box = boundsOfPath(raw);
  const fit = (p: { x: number; y: number }) => ({ x: (p.x - box.x) / box.width, y: (p.y - box.y) / box.height });
  // The inner ellipse's inscribed rect, shrunk so the chords between joins cannot cross it.
  const lo = fit({ x: 0.5 - (CLOUD_RX * 0.85) / Math.SQRT2, y: 0.5 - (CLOUD_RY * 0.85) / Math.SQRT2 });
  const hi = fit({ x: 0.5 + (CLOUD_RX * 0.85) / Math.SQRT2, y: 0.5 + (CLOUD_RY * 0.85) / Math.SQRT2 });
  return {
    path: transformPath(raw, [1 / box.width, 0, 0, 1 / box.height, -box.x / box.width, -box.y / box.height]),
    content: { x: lo.x, y: lo.y, width: hi.x - lo.x, height: hi.y - lo.y },
  };
})();

const cloud: OutlineDef = {
  path: ({ x, y, width: w, height: h }) => transformPath(CLOUD.path, [w, 0, 0, h, x, y]),
  content: ({ x, y, width: w, height: h }) => ({
    x: x + CLOUD.content.x * w,
    y: y + CLOUD.content.y * h,
    width: CLOUD.content.width * w,
    height: CLOUD.content.height * h,
  }),
  boxForContent: (c) => ({ width: c.width / CLOUD.content.width, height: c.height / CLOUD.content.height }),
};

/**
 * `def` drawn in a box of its own that keeps its proportions — `aspect` is its
 * width over its height — standing on a strip across the foot of the bounds
 * where the rows lay out. The figure takes `share` of the height, and narrows
 * to fit a box too thin for it.
 */
export function figureOver(def: OutlineDef, aspect: number, share: number): OutlineDef {
  const figureBox = ({ x, y, width: w, height: h }: Bounds): Bounds => {
    const s = Math.min(h * share, w / aspect);
    return { x: x + (w - s * aspect) / 2, y: y + h * share - s, width: s * aspect, height: s };
  };
  const { detail, solid } = def;
  return {
    path: (b, ctx) => def.path(figureBox(b), ctx),
    ...(detail ? { detail: (b: Bounds, ctx?: OutlineContext) => detail(figureBox(b), ctx) } : {}),
    ...(solid ? { solid: (b: Bounds, ctx?: OutlineContext) => solid(figureBox(b), ctx) } : {}),
    content: ({ x, y, width: w, height: h }) => ({ x, y: y + h * share, width: w, height: h * (1 - share) }),
    boxForContent: (c) => ({ width: c.width, height: c.height / (1 - share) }),
  };
}

/** A filled head and open strokes for the body: the strokes enclose no area,
 *  so the fill lands only on the head and the node picks by its strokes.
 *  Drawn in a box 0.6 as wide as it is tall. */
export const ACTOR_FIGURE: OutlineDef = {
  path: ({ x, y, height: s }) => {
    const at = (u: number, v: number): [number, number] => [x + u * s, y + v * s];
    const r = 0.13 * s;
    const b = new PathBuilder().moveTo(x + 0.3 * s + r, y + r);
    arc(b, x + 0.3 * s, y + r, r, 0, Math.PI * 2);
    b.close();
    for (const [from, to] of [
      [at(0.3, 0.26), at(0.3, 0.62)],
      [at(0.02, 0.38), at(0.58, 0.38)],
      [at(0.3, 0.62), at(0.04, 1)],
      [at(0.3, 0.62), at(0.56, 1)],
    ] as const) b.moveTo(...from).lineTo(...to);
    return b.build();
  },
};
const actor = figureOver(ACTOR_FIGURE, 0.6, 0.75);

const RING = 3;
const ringOf = (w: number, h: number): number => Math.min(RING, w / 4, h / 4);

const doubleEllipse: OutlineDef = {
  path: ellipsePath,
  detail: ({ x, y, width: w, height: h }) => {
    const g = ringOf(w, h);
    return ellipsePath({ x: x + g, y: y + g, width: w - g * 2, height: h - g * 2 });
  },
  content: ({ x, y, width: w, height: h }) => {
    const g = ringOf(w, h);
    const cw = (w - g * 2) / Math.SQRT2;
    const ch = (h - g * 2) / Math.SQRT2;
    return { x: x + (w - cw) / 2, y: y + (h - ch) / 2, width: cw, height: ch };
  },
  boxForContent: (c) => ({ width: c.width * Math.SQRT2 + RING * 2, height: c.height * Math.SQRT2 + RING * 2 }),
};

/** A person's head, across, as a share of the height; and the gap under it. */
const HEAD = 0.24;
const NECK = 0.04;
/** The shoulders' radius at most, and the body's foot corners'. */
const SHOULDER = 18;
const FOOT = 6;

/** Where a person's head and body sit in `b`: a head as wide as its share of the height, narrowed for a thin box. */
function personParts({ y, width: w, height: h }: Bounds) {
  const d = Math.min(HEAD * h, 0.4 * w);
  const top = y + d + NECK * h;
  const body = y + h - top;
  return { d, top, body, shoulder: Math.min(SHOULDER, w / 4, body / 2), foot: Math.min(FOOT, w / 6, body / 4) };
}

/** A head over a body whose rounded shoulders are wider than its foot's corners; the rows sit in the body. */
const person: OutlineDef = {
  path: (b) => {
    const { x, y, width: w, height: h } = b;
    const { d, top, shoulder: r, foot: f } = personParts(b);
    const k = r * KAPPA;
    const q = f * KAPPA;
    const p = new PathBuilder()
      .moveTo(x + r, top).lineTo(x + w - r, top)
      .curveTo(x + w - r + k, top, x + w, top + r - k, x + w, top + r)
      .lineTo(x + w, y + h - f)
      .curveTo(x + w, y + h - f + q, x + w - f + q, y + h, x + w - f, y + h)
      .lineTo(x + f, y + h)
      .curveTo(x + f - q, y + h, x, y + h - f + q, x, y + h - f)
      .lineTo(x, top + r)
      .curveTo(x, top + r - k, x + r - k, top, x + r, top)
      .close()
      .moveTo(x + w / 2 + d / 2, y + d / 2);
    arc(p, x + w / 2, y + d / 2, d / 2, 0, Math.PI * 2);
    return p.close().build();
  },
  content: (b) => {
    const { top, body, shoulder } = personParts(b);
    const i = shoulder * BITE;
    return { x: b.x + i, y: top + i, width: b.width - i * 2, height: body - i * 2 };
  },
  boxForContent: (c) => ({ width: c.width + SHOULDER * BITE * 2, height: (c.height + SHOULDER * BITE * 2) / (1 - HEAD - NECK) }),
};

export const FIGURE_OUTLINES = { roundRect, triangle, octagon, cloud, actor, doubleEllipse, person };
