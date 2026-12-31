import { HOME_VIEW, fitViewToBounds } from '@weasel-js/core';
import { contentBoxOf } from '@weasel-js/routing';
import { viewWorldToScreen } from '@weasel-js/geom';
import { CHART_PAGE } from '../chartDocument';
import { PAGE_FIT } from '../pages/useChartPages';
import { canvasGl } from '@weasel-js/core/testing/canvasPixels';

/** Client point of a world point: the page is fitted to the workspace as the app fits it, at a zoom the fit
 *  rounds to a step. */
export function at(host: HTMLElement, x: number, y: number): { x: number; y: number } {
  const box = host.getBoundingClientRect();
  const view = fitViewToBounds({ x: 0, y: 0, ...CHART_PAGE }, box, HOME_VIEW, PAGE_FIT) ?? HOME_VIEW;
  const p = viewWorldToScreen(view, { x, y });
  return { x: box.left + p.x, y: box.top + p.y };
}

/** The RGBA bytes the canvas drew inside a client rect, bottom row first. */
export function readClientPixels(canvas: HTMLCanvasElement, a: { x: number; y: number }, b: { x: number; y: number }): Uint8Array {
  const gl = canvasGl(canvas);
  // The buffer is stretched across the content box, in client px here.
  const box = contentBoxOf(canvas);
  // Buffer px per client px, per axis: a transform can scale the two apart.
  const sx = canvas.width / (box.width * box.scale.x);
  const sy = canvas.height / (box.height * box.scale.y);
  const x0 = Math.round((a.x - box.left) * sx);
  const x1 = Math.round((b.x - box.left) * sx);
  const y0 = Math.round((a.y - box.top) * sy);
  const y1 = Math.round((b.y - box.top) * sy);
  const px = new Uint8Array((x1 - x0) * (y1 - y0) * 4);
  gl.readPixels(x0, canvas.height - y1, x1 - x0, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
}

/** The color the canvas drew at one client point, as `#rrggbb`. */
export function colorAt(canvas: HTMLCanvasElement, p: { x: number; y: number }): string {
  const px = readClientPixels(canvas, p, { x: p.x + 1, y: p.y + 1 });
  return `#${[...px.slice(0, 3)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
