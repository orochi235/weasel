import {
  boundsOfPath, ellipsePath, linePath, mat3, rectPath, regularPolygonPath, starPath, polylineFromPoints, transformPath,
  type Affine, type Path,
} from '@weasel-js/geom';
import { getImageBitmap, type DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import type { ResolvedOverlay } from 'interactions/actions/resolveOverlays';

/** Alpha for content previewed inside an in-flight gesture. Matches the
 *  preview-ghost layer, so a dragged node and an uncommitted insert read as
 *  equally provisional. */
const PREVIEW_CONTENT_OPACITY = 0.85;

/** The overlay colors an insert preview is drawn in. */
export interface InsertPreviewStyle {
  fill: string;
  stroke: string;
  lineWidth: number;
  dash: number[];
}

/** An insert preview in screen space: its outline, under each copy it will be
 *  drawn in, and the dot at the press. */
export function insertPreviewCommands(
  ov: Extract<ResolvedOverlay, { kind: 'insertPreview' }>,
  view: View,
  cfg: InsertPreviewStyle,
): DrawCommand[] {
  // World to screen, as `(X − view.x)·scale`: the view's corner taken off before scaling, so an outline far from the
  // origin keeps its fraction of a pixel. Every outline is built in world and carried through it, so a flipped or
  // stretched view draws the preview as it draws the node the drag inserts.
  const fromCorner: Affine = [1, 0, 0, 1, -view.x, -view.y];
  const scaled: Affine = [view.scale.x, 0, 0, view.scale.y, 0, 0];
  const out: DrawCommand[] = [];
  const b = ov.bounds;

  let world: Path | null = null;
  const geom = ov.geometry;
  switch (geom.kind) {
    case 'box':
      world = ov.shape === 'ellipse' ? ellipsePath(b) : rectPath(b.x, b.y, b.width, b.height);
      break;
    case 'line':
      world = linePath(geom.a, geom.b);
      break;
    case 'polygon':
      world = regularPolygonPath(geom.center, geom.radius, geom.sides, geom.rotation);
      break;
    case 'star':
      world = starPath(geom.center, geom.outerRadius, geom.points, geom.innerRadius, geom.rotation);
      break;
    case 'path':
      world = geom.path;
      break;
    case 'pencil':
      // Genuinely open: `polygonFromPoints` closes the path, and the
      // closing edge from the last sample back to the first reads as
      // a marquee rather than as the stroke being drawn.
      world = polylineFromPoints(geom.samples);
      break;
  }
  if (!world) return out;
  const pathCmd = transformPath(transformPath(world, fromCorner), scaled);
  if (geom.kind === 'box' && ov.shape === 'image') {
    const e = (typeof ov.extras === 'object' && ov.extras !== null ? ov.extras : {}) as Partial<{ src: string; preview: string }>;
    // The bitmap when it has decoded, the bare outline until then
    // (or when the tool opted out) — the outline is drawn either
    // way, so the drag always has an edge to read.
    const bmp = e.preview === 'outline' || !e.src ? undefined : getImageBitmap(e.src);
    const r = boundsOfPath(pathCmd);
    if (bmp) {
      out.push({
        kind: 'image',
        image: bmp,
        x: r.x, y: r.y, width: r.width, height: r.height,
        opacity: PREVIEW_CONTENT_OPACITY,
        ...(view.scale.x < 0 ? { flipX: true } : {}),
        ...(view.scale.y < 0 ? { flipY: true } : {}),
      });
    }
  }
  out.push({
    kind: 'path',
    path: pathCmd,
    fill: ov.shape === 'line' || ov.shape === 'pencil' || ov.shape === 'image'
      ? undefined
      : { paint: { color: cfg.fill } },
    stroke: { paint: { color: cfg.stroke }, width: cfg.lineWidth, dash: cfg.dash },
  });
  // Each copy the shape will be drawn in, its image included, carried into screen space.
  if (ov.copies && ov.copies.length > 0) {
    const content = out.slice();
    for (const m of ov.copies) {
      const s = copyToScreen(m, view);
      if (s) out.push({ kind: 'group', transform: mat3.fromAffine(s), children: content });
    }
  }
  // Anchor dot at the drag's click point: for radial shapes no
  // vertex sits at the AABB corner, and in center mode the dot marks
  // the growth axis.
  if (ov.anchorPoint) {
    const anchorScreen = {
      x: (ov.anchorPoint.x - view.x) * view.scale.x,
      y: (ov.anchorPoint.y - view.y) * view.scale.y,
    };
    out.push({
      kind: 'path',
      path: ellipsePath({
        x: anchorScreen.x - 4,
        y: anchorScreen.y - 4,
        width: 8,
        height: 8,
      }),
      fill: { paint: { color: cfg.stroke } },
    });
  }
  return out;
}

/**
 * World copy `m` as a screen-space map: `S·m·S⁻¹` for the view's map `S`. Its translation is taken as
 * `S·(m(v) − v)` around the view's corner `v`, so a copy far from the origin keeps its fraction of a pixel.
 */
function copyToScreen(m: Affine, view: View): Affine | null {
  const sx = view.scale.x, sy = view.scale.y;
  if (sx === 0 || sy === 0) return null;
  const [a, b, c, d, e, f] = m;
  const vx = view.x, vy = view.y;
  const dx = (a - 1) * vx + c * vy + e;
  const dy = b * vx + (d - 1) * vy + f;
  return [a, b * sy / sx, c * sx / sy, d, sx * dx, sy * dy];
}
