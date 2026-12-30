import type { RenderLayer } from 'core/layers/render';
import type { DrawCommand } from '@weasel-js/renderer';
import type { ChromeState } from 'core/selection/chromeState';
import type { View } from 'core/viewport/view';
import { viewToTransform } from 'core/viewport/view';
import { worldToScreen } from 'core/viewport/viewTransform';
import { isRigid, pxExtentIn, targetCorners } from 'core/geometry/targetFrame';
import type { DebugSink } from '../debug/types';
import { boundsOfPath, polygonFromPoints, transformPath, type Path, type Rect } from '@weasel-js/geom';
import { annulusCommands } from './annulusPaint';
import {
  angleOf,
  annulusSemiAxes,
  hitAffordanceRegions,
  localToWorld,
  pointRegionAnchor,
  pointRegionFrame,
  pointRegionLive,
  pointRegionScreenArea,
  regionShown,
  transformOf,
  type TargetTransform,
} from './hitAffordanceRegions';
import type {
  Affordance,
  AffordanceRegion,
  CustomPaintContext,
  LayerHit,
} from './types';

/**
 * Bundle a list of Affordances into a single RenderLayer.
 *
 * Paint order matches array order (first → last = bottom → top). Hit-test walks affordances in
 * reverse and stops at the first that claims the point; within it the nearest region wins.
 *
 * `decorate(state, view)` runs *after* a given affordance's regions, for paint only.
 *
 * The layer takes whatever data the canvas hands its layers and reads the chrome state off it,
 * so it registers with `registerLayer` or a `layers` slot as it is.
 */
export function composeAffordanceLayer(
  id: string,
  label: string,
  affordances: readonly Affordance[],
): RenderLayer<unknown> & {
  hitTest(
    wx: number,
    wy: number,
    state: unknown,
    view: View,
    dims: { width: number; height: number },
    isVisible?: (id: string) => boolean,
  ): LayerHit | null;
} {
  return {
    id,
    label,
    space: 'screen',
    draw: (data, view, _dims): DrawCommand[] => {
      const state = asChromeState(data);
      const debug = asDebugSink(data);
      const isVisible = asIsVisible(data);
      const out: DrawCommand[] = [];
      const t = viewToTransform(view);
      for (const a of affordances) {
        if (isVisible && !isVisible(a.id)) continue;
        for (const region of a.regions(state, view)) {
          if (!regionShown(region, isVisible)) continue;
          const xf = transformOf(state, region.targetId);
          if (region.shape.kind === 'point' && !pointRegionLive(region.shape, xf, view)) continue;
          if (region.paint) paintRegion(region, xf, view, state, t, out);
          if (debug) recordRegionHitbox(debug, a.id, region, xf, view);
        }
        if (a.decorate) {
          for (const cmd of a.decorate(state, view)) out.push(cmd);
        }
      }
      return out;
    },
    // The walk lives in `hitAffordanceRegions` so this layer and `buildAffordanceAt` share one
    // implementation. This wrapper lifts the region's declared kind, cursor, and claim onto the binding.
    hitTest: (wx, wy, data, view, _dims, isVisible): LayerHit | null => {
      const state = asChromeState(data);
      if (!state) return null;
      const hit = hitAffordanceRegions(
        affordances, wx, wy, state, view, isVisible ?? asIsVisible(data) ?? undefined,
      );
      if (!hit) return null;
      const { cursor } = hit;
      const { hitKind, strength, claimedKinds } = hit.region;
      return {
        ...hit.binding,
        ...(hitKind !== undefined ? { kind: hitKind } : {}),
        ...(cursor !== undefined ? { cursor } : {}),
        ...(strength === 'exclusive'
          ? { strength, ...(claimedKinds === undefined ? {} : { claimedKinds }) }
          : strength === undefined ? {} : { strength }),
      };
    },
  };
}

// `draw` is called by Canvas with `CanvasHelpers` and by tests with a bare `ChromeState`.
function asChromeState(data: unknown): ChromeState {
  const maybe = data as { getChromeState?: () => ChromeState };
  if (typeof maybe?.getChromeState === 'function') return maybe.getChromeState();
  return data as ChromeState;
}

function asDebugSink(data: unknown): DebugSink | null {
  const maybe = data as { getDebug?: () => DebugSink | null };
  if (typeof maybe?.getDebug === 'function') return maybe.getDebug();
  return null;
}

/** The chrome-caps visibility predicate off the data envelope. When absent (tests passing
 *  bare state), every affordance renders. */
function asIsVisible(data: unknown): ((id: string) => boolean) | null {
  const maybe = data as { getIsVisible?: () => (id: string) => boolean };
  if (typeof maybe?.getIsVisible === 'function') return maybe.getIsVisible();
  return null;
}

function recordRegionHitbox(
  debug: DebugSink,
  affordanceId: string,
  region: AffordanceRegion,
  xf: TargetTransform,
  view: View,
): void {
  if (region.shape.kind === 'point') {
    // The hit area is measured on *screen*, so in world it is its image back through the view.
    const f = pointRegionFrame(region.shape, xf, view);
    const area = pointRegionScreenArea(region.shape, xf, view, (x, y) => [x, y]);
    debug.recordHitbox(affordanceId, 'handle', {
      kind: 'polygon',
      points: area.map((q) => ({
        x: f.x + (q.x - f.x) / view.scale.x,
        y: f.y + (q.y - f.y) / view.scale.y,
      })),
    });
    return;
  }
  if (region.shape.kind === 'annulus') {
    // Approximated as the outer ellipse's AABB: the DebugSink's hitbox primitives don't
    // model ring shapes.
    const s = region.shape;
    const { rx, ry } = annulusSemiAxes(s, view, xf);
    recordLocalRect(debug, affordanceId, xf, { x: s.cx - rx, y: s.cy - ry, width: 2 * rx, height: 2 * ry });
    return;
  }
  const shape = region.shape;
  if (shape.kind === 'outline') {
    const box = boundsOfPath(shape.path);
    const { x, y } = pxExtentIn(shape.hitRadiusPx, view.scale, xf);
    recordLocalRect(debug, affordanceId, xf, {
      x: box.x - x, y: box.y - y, width: box.width + 2 * x, height: box.height + 2 * y,
    });
    return;
  }
  recordLocalRect(debug, affordanceId, xf, shape);
}

/** A rect of the target's own frame as a debug hitbox: the unturned box plus
 *  the rotation while the frame only turns it, and the quad it lands on once
 *  the frame skews or stretches it. */
function recordLocalRect(
  debug: DebugSink,
  affordanceId: string,
  xf: TargetTransform,
  r: Rect,
): void {
  if (!isRigid(xf)) {
    debug.recordHitbox(affordanceId, 'handle', { kind: 'polygon', points: targetCorners(r, xf) });
    return;
  }
  const w = localToWorld(xf, r.x + r.width / 2, r.y + r.height / 2);
  debug.recordHitbox(affordanceId, 'handle', {
    kind: 'rect',
    x: w.x - r.width / 2,
    y: w.y - r.height / 2,
    width: r.width,
    height: r.height,
    ...(xf.identity ? {} : { rotation: angleOf(xf) }),
  });
}

/** A convex area as a path to paint: a rect while it is one square to the screen. */
function areaPath(area: readonly { x: number; y: number }[]): Path {
  const xs = area.map((p) => p.x), ys = area.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [right, bottom] = [Math.max(...xs), Math.max(...ys)];
  if (area.length === 4 && area.every((p) => (p.x === x || p.x === right) && (p.y === y || p.y === bottom))) {
    return { kind: 'rect', x, y, width: right - x, height: bottom - y };
  }
  return polygonFromPoints(area);
}

function paintRegion(
  region: AffordanceRegion,
  xf: TargetTransform,
  view: View,
  state: ChromeState,
  viewT: ReturnType<typeof viewToTransform>,
  out: DrawCommand[],
): void {
  const paint = region.paint!;
  if (paint.kind === 'square') {
    if (region.shape.kind !== 'point') {
      // 'square' only makes sense over a point shape.
      return;
    }
    // Same area the hit-test reads, at the paint's own size.
    const { x, y, area } = pointRegionFrame(region.shape, xf, view, paint.sizePx / 2);
    if (area.length < 3) return;
    const [sx, sy] = worldToScreen(x, y, viewT);
    out.push({
      kind: 'path',
      path: areaPath(area.map((p) => ({ x: sx + p.x, y: sy + p.y }))),
      ...(paint.fill ? { fill: paint.fill } : {}),
      ...(paint.stroke ? { stroke: paint.stroke } : {}),
    });
    return;
  }
  if (paint.kind === 'annulus') {
    if (region.shape.kind !== 'annulus' || xf.toLocal === null) return;
    const s = region.shape;
    // The screen-px inset in target-local units, so it visually matches at any zoom.
    const insetLocal = pxExtentIn(paint.insetPx ?? 0, view.scale, xf);
    // Same `minBandPx` clamp the hit-test applies, so the ring you can see is
    // the ring you can grab.
    const toScreen = (x: number, y: number) => {
      const w = localToWorld(xf, x, y);
      return worldToScreen(w.x, w.y, viewT);
    };
    for (const cmd of annulusCommands(s, annulusSemiAxes(s, view, xf), insetLocal, toScreen, paint.fill, paint.stroke)) {
      out.push(cmd);
    }
    return;
  }
  if (paint.kind === 'custom') {
    const ctx: CustomPaintContext = {
      world: worldOf(region, xf, view),
      local: region.shape,
      view,
      state,
    };
    for (const cmd of paint.draw(ctx)) out.push(cmd);
    return;
  }
}

function worldOf(region: AffordanceRegion, xf: TargetTransform, view: View): CustomPaintContext['world'] {
  if (region.shape.kind === 'point') {
    const w = pointRegionAnchor(region.shape, xf, view);
    return { x: w.x, y: w.y };
  }
  if (region.shape.kind === 'annulus') {
    // The outer ellipse's bounding box in world coords: each half-extent is
    // the length of that row of the frame applied to the semi-axes.
    const s = region.shape;
    const { rx, ry } = annulusSemiAxes(s, view, xf);
    const c = localToWorld(xf, s.cx, s.cy);
    const [ma, mb, mc, md] = xf.toWorld;
    const hw = Math.hypot(rx * ma, ry * mc);
    const hh = Math.hypot(rx * mb, ry * md);
    return { x: c.x - hw, y: c.y - hh, width: 2 * hw, height: 2 * hh };
  }
  // Rect: under rotation, width/height describe the AABB of the rotated rect. Affordances
  // needing exact rotated geometry can read `local` and reapply the rotation themselves.
  if (region.shape.kind === 'outline') {
    const { path } = region.shape;
    return boundsOfPath(xf.identity ? path : transformPath(path, xf.toWorld));
  }
  const r = region.shape;
  const a = localToWorld(xf, r.x, r.y);
  const b = localToWorld(xf, r.x + r.width, r.y);
  const c = localToWorld(xf, r.x, r.y + r.height);
  const d = localToWorld(xf, r.x + r.width, r.y + r.height);
  const minX = Math.min(a.x, b.x, c.x, d.x);
  const minY = Math.min(a.y, b.y, c.y, d.y);
  const maxX = Math.max(a.x, b.x, c.x, d.x);
  const maxY = Math.max(a.y, b.y, c.y, d.y);
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

// Hit-testing lives in `hitAffordanceRegions.ts` — see `hitRegion` there.
