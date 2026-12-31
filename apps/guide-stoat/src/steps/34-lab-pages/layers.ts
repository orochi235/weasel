import { pathToD, pointAlongPath } from '@weasel-js/geom';
import type { CanvasLayer } from '@weasel-js/labkit';
import type { RoutingConfig } from './config';
import { route, type Rect } from './route';

/** The route instrument's state: where its two boxes are. */
export interface RouteState {
  from: Rect;
  to: Rect;
}

// A canvas takes colors, not tokens. The lab is drawn dark, so these are light inks on a dark ground.
export const BOX_FILL = '#2d4a63';
export const BOX_LINE = '#8ab8e0';
export const ROUTE_INK = '#ededed';
export const GUIDE_INK = '#f0b44c';
export const MARKER_INK = '#ff7a59';
/** The ground an export draws the layers on: in a trial they lie over the lab's own. */
export const GROUND_INK = '#161b22';

type Draw = CanvasLayer<RouteState, RoutingConfig>['draw'];
const routeOf = (state: RouteState, config: RoutingConfig) => route(state.from, state.to, config);

const drawBoxes: Draw = (g, { state, zoom }) => {
  g.fillStyle = BOX_FILL;
  g.strokeStyle = BOX_LINE;
  g.lineWidth = 2 / zoom;
  for (const box of [state.from, state.to]) {
    g.fillRect(box.x, box.y, box.width, box.height);
    g.strokeRect(box.x, box.y, box.width, box.height);
  }
};

const drawRoute: Draw = (g, { state, config }) => {
  g.strokeStyle = ROUTE_INK;
  g.lineWidth = 3;
  g.stroke(new Path2D(pathToD(routeOf(state, config).path)));
};

/** The lines the route was built on, dashed, and a dot at each point it turns at or pulls toward. */
const drawConstruction: Draw = (g, { state, config, zoom }) => {
  const { frame, points } = routeOf(state, config);
  g.strokeStyle = GUIDE_INK;
  g.fillStyle = GUIDE_INK;
  g.lineWidth = 1 / zoom;
  g.setLineDash([4 / zoom, 4 / zoom]);
  for (const line of frame) {
    g.beginPath();
    line.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.stroke();
  }
  g.setLineDash([]);
  for (const p of points) {
    g.beginPath();
    g.arc(p.x, p.y, 3 / zoom, 0, Math.PI * 2);
    g.fill();
  }
};

/** A dot that runs along the route once per pass of the clock, from the first box to the second. */
const drawMarker: Draw = (g, { state, config, phase }) => {
  const at = pointAlongPath(routeOf(state, config).path, phase);
  if (!at) return;
  g.fillStyle = MARKER_INK;
  g.beginPath();
  g.arc(at.point.x, at.point.y, 5, 0, Math.PI * 2);
  g.fill();
};

/** In drawing order. The marker is `timed`: only its canvas redraws as the clock runs. */
export const ROUTE_LAYERS: CanvasLayer<RouteState, RoutingConfig>[] = [
  { id: 'boxes', draw: drawBoxes },
  { id: 'route', draw: drawRoute },
  { id: 'construction', draw: drawConstruction },
  { id: 'marker', timed: true, draw: drawMarker },
];

/** The layer list's rows, labeled. */
export const LAYER_ROWS = [
  { id: 'boxes', label: 'Boxes' },
  { id: 'route', label: 'Route' },
  { id: 'construction', label: 'Construction' },
  { id: 'marker', label: 'Marker' },
];
