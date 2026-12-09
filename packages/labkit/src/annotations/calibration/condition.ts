import { clamp } from '@weasel-js/geom';
import type { ViewTransform2D } from '../../instrument/types';
import { type Box, CONTENT, EXERCISES, type Guide } from './exercises';

export const SCALES = ['0.5', '1', '2'] as const;
export const ZOOMS = ['1', '1.5', '3'] as const;
export type CalibrationScale = (typeof SCALES)[number];
export type CalibrationZoom = (typeof ZOOMS)[number];

/** What the calibration picture is drawn under: a scale, an optional scrolled pane, and a zoom onto one exercise. */
export interface CalibrationConfig {
  scale: CalibrationScale;
  scrolled: boolean;
  zoom: CalibrationZoom;
  /** The exercise a zoom above 1 centers on. */
  focus: string;
}

export const DEFAULT_CONDITION: CalibrationConfig = {
  scale: '1',
  scrolled: false,
  zoom: '1',
  focus: EXERCISES[0]?.id ?? '',
};

/** How much of the picture's height a scrolled pane shows, at least, and how far down it starts. */
export const SCROLLED_SHOWS = 0.55;
export const SCROLLED_STARTS = 0.3;

/** Content units kept above and below a guide in the scrolled pane, for its endpoint dots and labels. */
const GUIDE_MARGIN = 10;

function guideHeight(g: Guide): number {
  if (g.kind === 'box') return g.box.height;
  if (g.kind === 'segment') return Math.abs(g.a.y - g.b.y);
  const ys = g.points.map((p) => p.y);
  return Math.max(...ys) - Math.min(...ys);
}

/** The tallest guide with its margins, which the scrolled pane must show whole at any zoom. */
const GUIDE_ROOM = Math.max(...EXERCISES.map((e) => guideHeight(e.guide))) + 2 * GUIDE_MARGIN;

/** Screen px per content unit. */
export function pxPerUnit(c: CalibrationConfig): number {
  return Number(c.scale) * Number(c.zoom);
}

/** The picture element's size on screen: the content at its scale. A zoom magnifies inside it. */
export function pictureSize(c: CalibrationConfig): { width: number; height: number } {
  const s = Number(c.scale);
  return { width: CONTENT.width * s, height: CONTENT.height * s };
}

/** The scrolled pane's height on screen: `SCROLLED_SHOWS` of the picture's, or under a zoom, enough to show the
 *  tallest guide whole, so both ends of any guide can be on screen together. */
export function scrolledPaneHeight(c: CalibrationConfig): number {
  const picture = pictureSize(c).height;
  return Math.max(picture * SCROLLED_SHOWS, Math.min(picture, GUIDE_ROOM * pxPerUnit(c)));
}

/** The part of the content a zoom shows: `1 / zoom` of it, centered on the focused exercise and kept inside. */
export function zoomWindow(c: CalibrationConfig): Box {
  const z = Number(c.zoom);
  const w = CONTENT.width / z;
  const h = CONTENT.height / z;
  const area = EXERCISES.find((e) => e.id === c.focus)?.area ?? { x: 0, y: 0, ...CONTENT };
  const cx = area.x + area.width / 2;
  const cy = area.y + area.height / 2;
  return {
    x: clamp(cx - w / 2, 0, CONTENT.width - w),
    y: clamp(cy - h / 2, 0, CONTENT.height - h),
    width: w,
    height: h,
  };
}

/** The target's camera under a zoom, against its element's box; none at zoom 1, where labkit fits the content. */
export function targetView(c: CalibrationConfig): ViewTransform2D | undefined {
  if (c.zoom === '1') return undefined;
  const k = pxPerUnit(c);
  const win = zoomWindow(c);
  return { zoom: k, pan: { x: -win.x * k, y: -win.y * k } };
}
