/**
 * BPMN's own figures. Events and gateways are small and carry their label
 * underneath, as BPMN draws them; an end event's heavy ring is filled, so it
 * reads as one in any stroke; a subprocess is a task with a boxed plus
 * at its foot.
 */
import { trimNumber } from '@weasel-js/geom';
import { PathBuilder, type Path } from '@weasel-js/core/math';
import { FIGURE_OUTLINES, figureOver } from './figures';
import { FLOWCHART_OUTLINES, KAPPA } from './flowchart';
import { outlineFromD, ringD } from './fromD';
import type { Bounds, OutlineDef } from './types';

/** The label strip under an event or a gateway, in px at the default size. */
const STRIP = 32;
const EVENT = 40;
const GATEWAY = 50;

/** What an event stencil places on a click: a 40px circle over its label. */
export const EVENT_SIZE = { width: 90, height: EVENT + STRIP };
/** What a gateway stencil places on a click: a 50px diamond over its label. */
export const GATEWAY_SIZE = { width: 100, height: GATEWAY + STRIP };

const event = figureOver(FLOWCHART_OUTLINES.ellipse, 1, EVENT / (EVENT + STRIP));

/** An end event's ring, as a share of its radius: 3px on the 40px circle. */
const END_RING = 0.15;

/** The band between `b`'s ellipse and one `k` of its radius smaller, the inner one wound the other way so it is a hole. */
function annulus({ x, y, width: w, height: h }: Bounds, k: number): Path {
  const cx = x + w / 2, cy = y + h / 2;
  const b = new PathBuilder().autoOrigin();
  for (const [rx, ry, turn] of [[w / 2, h / 2, 1], [(w / 2) * (1 - k), (h / 2) * (1 - k), -1]] as const) {
    const ox = rx * KAPPA, oy = ry * KAPPA * turn, ey = ry * turn;
    b.moveTo(cx + rx, cy)
      .curveTo(cx + rx, cy + oy, cx + ox, cy + ey, cx, cy + ey)
      .curveTo(cx - ox, cy + ey, cx - rx, cy + oy, cx - rx, cy)
      .curveTo(cx - rx, cy - oy, cx - ox, cy - ey, cx, cy - ey)
      .curveTo(cx + ox, cy - ey, cx + rx, cy - oy, cx + rx, cy)
      .close();
  }
  return b.build();
}

const endEvent = figureOver({ ...FLOWCHART_OUTLINES.ellipse, solid: (b) => annulus(b, END_RING) }, 1, EVENT / (EVENT + STRIP));
const intermediateEvent = figureOver(FIGURE_OUTLINES.doubleEllipse, 1, EVENT / (EVENT + STRIP));

const DIAMOND = 'M0.5 0L1 0.5L0.5 1L0 0.5Z';
const gateway = (marker: string): OutlineDef =>
  figureOver(outlineFromD(DIAMOND, { detail: marker }), 1, GATEWAY / (GATEWAY + STRIP));

const ring = (r: number): string => ringD(0.5, 0.5, r);

/** A regular pentagon, point up, around the center. */
const PENTAGON = (() => {
  const r = 0.13;
  const pts = [0, 1, 2, 3, 4].map((k) => {
    const t = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    return `${trimNumber(0.5 + r * Math.cos(t), 4)} ${trimNumber(0.5 + r * Math.sin(t), 4)}`;
  });
  return `M${pts.join('L')}Z`;
})();

const exclusiveGateway = gateway('M0.37 0.37L0.63 0.63M0.63 0.37L0.37 0.63');
const parallelGateway = gateway('M0.5 0.3V0.7M0.3 0.5H0.7');
const inclusiveGateway = gateway(ring(0.2));
const eventGateway = gateway(ring(0.22) + ring(0.18) + PENTAGON);

/** The boxed plus: its side and the gap under it, in px, shrinking together with a small box. */
const MARKER = 14;
const MARKER_GAP = 4;
const markerOf = (w: number, h: number): { side: number; gap: number } => {
  const side = Math.min(MARKER, w / 4, h / 3);
  return { side, gap: (side * MARKER_GAP) / MARKER };
};

const roundRect = FIGURE_OUTLINES.roundRect;
const subprocess: OutlineDef = {
  path: roundRect.path,
  detail: ({ x, y, width: w, height: h }) => {
    const { side: m, gap } = markerOf(w, h);
    const left = x + (w - m) / 2;
    const top = y + h - gap - m;
    const arm = m * 0.25;
    return new PathBuilder().autoOrigin()
      .moveTo(left, top).lineTo(left + m, top).lineTo(left + m, top + m).lineTo(left, top + m).close()
      .moveTo(left + m / 2, top + arm).lineTo(left + m / 2, top + m - arm)
      .moveTo(left + arm, top + m / 2).lineTo(left + m - arm, top + m / 2)
      .build();
  },
  content: (b: Bounds) => {
    const c = roundRect.content!(b);
    const { side, gap } = markerOf(b.width, b.height);
    const foot = b.y + b.height - gap - side;
    return { ...c, height: Math.max(Math.min(c.y + c.height, foot) - c.y, 0) };
  },
  boxForContent: (c) => roundRect.boxForContent!({ width: c.width, height: c.height + MARKER + MARKER_GAP }),
};

export const BPMN_OUTLINES = {
  event, intermediateEvent, endEvent, exclusiveGateway, parallelGateway, inclusiveGateway, eventGateway, subprocess,
};
