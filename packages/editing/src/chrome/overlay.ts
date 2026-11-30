/**
 * Selection overlay primitives — render layers for drawing selection
 * outlines and resize handles.
 *
 * **Pose shape:** TPose is generic; callers pass `poseDescriptor` for poses
 * `AUTO_POSE_DESCRIPTOR` can't read. Container ids reduce via `unionAabb`
 * over the projected AABBs.
 */

import type { DrawCommand } from '@weasel-js/renderer';
import { resolveScreenLength } from '@weasel-js/paint';
import type {
  SelectionHandlesLayerOptions, SelectionOutlineLayerOptions, SelectionOverlayLayerOptions,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/core';
import type { RenderLayer } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core/engine';
import { containerAwareBoundsResolver } from './selectionPose';
import { targetCorners, targetTransformOf, type TargetTransform } from '@weasel-js/core';
import { AUTO_POSE_DESCRIPTOR } from '@weasel-js/core/engine';
import type { CommandStroke } from '@weasel-js/paint';
import { DEFAULT_ROTATION_HANDLE_DISTANCE, targetCanRotate } from './rotationHandleGeometry';
import type { Bounds } from '@weasel-js/core';
import type { ChromeState } from '@weasel-js/core';
import { MULTI_RESIZE_TARGET_ID } from '@weasel-js/core';
import type { View } from '@weasel-js/core';
import { viewToTransform } from '@weasel-js/core/engine';
import { worldToScreen } from '@weasel-js/core/engine';
import { PATH_L, PATH_M, PATH_Z } from '@weasel-js/geom';
import { effectivePoseFrom, previewPoseIn, previewSourcesFrom } from '@weasel-js/core';
import { rotationHandleCommands } from './rotationBadge';
import { createShapeOutliner, shapeOutlineCommands, viewScaleOf } from './shapeOutline';
import { createOutlineMasker, hiddenAlphaOf, maskedOutlineCommands, requireMaskScene, viewPaints } from './outlineMask';
import {
  handleCommandsFor, rectPathFor, resolveHandles,
} from './handleCommands';

export { composeSelectionPose, type ComposeSelectionPoseOptions } from './selectionPose';

/** Project world AABB into screen-space AABB using the active view. */
function projectBounds<B extends Bounds>(b: B, view: View): B {
  const t = viewToTransform(view);
  const [sx, sy] = worldToScreen(b.x, b.y, t);
  const [w, h] = [b.width * view.scale.x, b.height * view.scale.y];
  return { ...b, x: Math.min(sx, sx + w), y: Math.min(sy, sy + h), width: Math.abs(w), height: Math.abs(h) };
}

const DEFAULT_OUTLINE: Required<Pick<CommandStroke, 'paint' | 'width'>> & { pad: number } = {
  paint: { kind: 'solid', color: '#f0e0a8' },
  width: 2,
  pad: 1,
};
function resolveOutlineStroke(opts?: CommandStroke & { pad?: number; follow?: unknown; mask?: unknown }): {
  stroke: CommandStroke;
  pad: number;
} {
  // Everything the consumer set on the stroke reaches the renderer; only the
  // paint and width take a default, and the layer's own `pad` / `follow` / `mask` stay out.
  const { pad, follow: _follow, mask: _mask, ...rest } = opts ?? {};
  return {
    stroke: {
      ...rest,
      paint: rest.paint ?? DEFAULT_OUTLINE.paint,
      width: rest.width ?? DEFAULT_OUTLINE.width,
    },
    pad: pad ?? DEFAULT_OUTLINE.pad,
  };
}

/** GL helper: emit an outline command for one bounds entry. */
function outlineCommandsFor(
  ids: readonly string[],
  resolveBounds: (id: string) => Bounds | null,
  stroke: CommandStroke,
  pad: number,
  view: View,
): DrawCommand[] {
  const out: DrawCommand[] = [];
  const align = stroke.align ?? 'center';
  const width = resolveScreenLength(stroke.width ?? 1, 1);
  for (const id of ids) {
    const worldB = resolveBounds(id);
    if (!worldB) continue;
    const b = projectBounds(worldB, view);
    const padded = {
      x: b.x - pad,
      y: b.y - pad,
      width: b.width + pad * 2,
      height: b.height + pad * 2,
    };
    const xf = targetTransformOf(worldB);
    if (xf.identity) {
      // Upright, the renderer aligns the stroke on the rect itself.
      out.push({ kind: 'path', path: rectPathFor(padded.x, padded.y, padded.width, padded.height), stroke });
      continue;
    }
    // Turned or skewed, the target lands on screen as a parallelogram, so the
    // outline is traced through its projected corners, with the alignment's
    // half-width shift folded into the offset.
    const shift = align === 'outer' ? width / 2 : align === 'inner' ? -width / 2 : 0;
    const q = screenCorners(worldB, xf, view, pad + shift);
    out.push({
      kind: 'path',
      path: {
        kind: 'polygon',
        commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
        coords: new Float32Array([q[0].x, q[0].y, q[1].x, q[1].y, q[2].x, q[2].y, q[3].x, q[3].y]),
        fillRule: 'nonzero',
      },
      stroke: { ...stroke, align: 'center' },
    });
  }
  return out;
}

/**
 * A framed target's corners on screen, TL/TR/BR/BL, each pushed `pad` screen
 * pixels out from both edges that meet there.
 */
function screenCorners(
  worldB: Bounds,
  xf: TargetTransform,
  view: View,
  pad: number,
): { x: number; y: number }[] {
  const t = viewToTransform(view);
  const q = targetCorners(worldB, xf).map((w) => {
    const [x, y] = worldToScreen(w.x, w.y, t);
    return { x, y };
  });
  if (pad === 0) return q;
  const [ccx, ccy] = worldToScreen(worldB.x + worldB.width / 2, worldB.y + worldB.height / 2, t);
  const normal = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l; ny /= l;
    const mx = (a.x + b.x) / 2 - ccx, my = (a.y + b.y) / 2 - ccy;
    return nx * mx + ny * my < 0 ? { x: -nx, y: -ny } : { x: nx, y: ny };
  };
  return q.map((c, i) => {
    const n1 = normal(q[(i + 3) % 4], c);
    const n2 = normal(c, q[(i + 1) % 4]);
    // The point `pad` off both edge lines.
    const k = pad / (1 + n1.x * n2.x + n1.y * n2.y);
    return { x: c.x + (n1.x + n2.x) * k, y: c.y + (n1.y + n2.y) * k };
  });
}

/** Which passes a selection layer runs. The three exported factories differ
 *  only in this — everything else they do is shared, so a fix to one is a fix
 *  to all three. */
interface SelectionPasses {
  readonly id: string;
  readonly label: string;
  readonly outline: boolean;
  readonly handles: boolean;
}

function buildSelectionLayer<TPose>(
  opts: SelectionOverlayLayerOptions<TPose>,
  passes: SelectionPasses,
): RenderLayer<unknown> {
  const { stroke, pad } = resolveOutlineStroke(opts.outline);
  const handlesEnabled = passes.handles && opts.handles !== false;
  const handles = handlesEnabled ? resolveHandles(opts.handles || undefined) : null;
  const { handlesOf, resizeHandles } = opts;
  const d = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;
  const getPose = opts.getPose;
  const poseBounds = getPose
    ? containerAwareBoundsResolver(getPose, d, opts.getChildren, opts.isContainer, opts.scene)
    : null;
  const shapes = opts.outline?.follow === 'shape' ? opts.shapes ?? opts.scene : undefined;
  const shapeOutliner = shapes ? createShapeOutliner() : null;
  if (opts.outline?.mask && !shapes) throw new Error("weasel: outline.mask needs outline.follow: 'shape'.");
  const maskScene = opts.outline?.mask && shapes ? requireMaskScene(shapes) : null;
  const masker = maskScene ? createOutlineMasker() : null;
  const hidden = hiddenAlphaOf(opts.outline?.mask);
  const reachPx = resolveScreenLength(stroke.width ?? 1, 1);
  const rotationHandleDistance = passes.handles
    ? rotationBadgeOf(opts)?.distancePx ?? null
    : null;

  return {
    id: passes.id,
    label: passes.label,
    space: 'screen',
    draw: (data, view) => {
      // The synthetic multi-resize id resolves to `ChromeState.unionBounds`,
      // the same value the affordance hit-tester reads, so painted chrome
      // and its hit region stay in agreement. With no chromeState on the
      // draw envelope, fall through to the supplied resolver.
      const chromeState = asChromeState(data);
      const allIds = opts.getSelection
        ? opts.getSelection()
        : chromeSelectionIds(chromeState);
      if (allIds.length === 0) return [];
      const suppressed = opts.getSuppressedIds?.();
      const ids = suppressed && suppressed.size > 0
        ? allIds.filter((id) => !suppressed.has(id as unknown as string))
        : allIds;
      if (ids.length === 0) return [];
      // Chrome-caps: gate each pass on its canonical id. When no
      // `getIsVisible` is wired, every pass runs.
      const isVisible = asIsVisible(data);
      const showOutline = passes.outline && (isVisible ? isVisible('selection.outline') : true);
      const showHandles = isVisible ? isVisible('selection.resize-handles') : true;
      const showRotation = isVisible ? isVisible('selection.rotation-handle') : true;

      const resolveBounds = poseBounds
        ? (id: string) => poseBounds(id, view.scale)
        : (id: string) => chromeState?.boundsOf(id) ?? null;
      const resolveTargetBounds = (id: string): Bounds | null => {
        if (id === MULTI_RESIZE_TARGET_ID && chromeState?.unionBounds != null) {
          return chromeState.unionBounds;
        }
        return resolveBounds(id);
      };

      const out: DrawCommand[] = [];
      if (showOutline) {
        const outlineIdsRaw = opts.getOutlineIds
          ? opts.getOutlineIds()
          : (opts.getSelection ? ids : (chromeState?.selection ?? ids));
        const outlineIds = suppressed && suppressed.size > 0
          ? outlineIdsRaw.filter((id) => !suppressed.has(id as unknown as string))
          : outlineIdsRaw;
        let boxed = outlineIds as readonly string[];
        if (shapeOutliner && shapes) {
          const previews = previewSourcesFrom(data);
          const reads = {
            scene: shapes,
            poseOf: (id: string) => effectivePoseFrom(data, id) ?? getPose?.(id as never) ?? shapes.get(id as NodeId)?.pose,
            inFlight: (id: string) => previewPoseIn(previews, id) != null,
          };
          const scale = viewScaleOf(view);
          const traced = shapeOutliner.outline(boxed, reads, scale);
          const cmds = masker && maskScene
            ? maskedOutlineCommands(traced, stroke, view, masker.clips(traced.traced, traced.paths, {
              ...reads, scene: maskScene, ...viewPaints(data, maskScene),
            }, scale, reachPx), hidden)
            : shapeOutlineCommands(traced.paths, stroke, view);
          for (const cmd of cmds) out.push(cmd);
          boxed = traced.boxed;
        }
        for (const cmd of outlineCommandsFor(boxed, resolveTargetBounds, stroke, pad, view)) out.push(cmd);
      }
      if (!handles) return out;
      if (showHandles) {
        for (const cmd of handleCommandsFor(ids, resolveTargetBounds, handles, handlesOf, resizeHandles, view)) out.push(cmd);
      }
      if (showRotation && rotationHandleDistance !== null) {
        for (const id of ids) {
          // Paint the badge only where the rotate affordance offers its grab region.
          if (!targetCanRotate(chromeState, id)) continue;
          const b = resolveTargetBounds(id);
          if (!b) continue;
          for (const cmd of rotationHandleCommands(b, handles, rotationHandleDistance, view)) {
            out.push(cmd);
          }
        }
      }
      return out;
    },
  };
}

/** Where the overlay paints its rotate badge and how big it is, in screen
 *  pixels, or `null` when it paints none. The badge's grab region and its
 *  slops halo read this too, so all three agree on it. */
export function rotationBadgeOf(
  opts: Pick<SelectionOverlayLayerOptions<unknown>, 'handles' | 'rotationHandle'>,
): { distancePx: number; sizePx: number } | null {
  const r = opts.rotationHandle;
  if (!r || opts.handles === false) return null;
  return {
    distancePx: r === true ? DEFAULT_ROTATION_HANDLE_DISTANCE : r.distance ?? DEFAULT_ROTATION_HANDLE_DISTANCE,
    sizePx: resolveHandles(opts.handles || undefined).size,
  };
}
/**
 * `RenderLayer` that draws selection outlines only. Stack alongside
 * `createSelectionHandlesLayer` (or use `createSelectionOverlayLayer`, which
 * runs both passes in one layer) when both are wanted.
 */
export function createSelectionOutlineLayer<TPose>(
  opts: SelectionOutlineLayerOptions<TPose>,
): RenderLayer<unknown> {
  return buildSelectionLayer(opts, {
    id: 'selection-outline',
    label: 'Selection outline',
    outline: true,
    handles: false,
  });
}

/**
 * `RenderLayer` that draws selection handles only. Stack on top of
 * `createSelectionOutlineLayer` (handles render on top of the outline).
 */
export function createSelectionHandlesLayer<TPose>(
  opts: SelectionHandlesLayerOptions<TPose>,
): RenderLayer<unknown> {
  return buildSelectionLayer(opts, {
    id: 'selection-handles',
    label: 'Selection handles',
    outline: false,
    handles: true,
  });
}

/**
 * Draws outlines then handles in a single layer. Exactly equivalent to
 * stacking `createSelectionOutlineLayer` and `createSelectionHandlesLayer` —
 * all three run the same body. Pass `handles: false` to render outlines only.
 */
export function createSelectionOverlayLayer<TPose>(
  opts: SelectionOverlayLayerOptions<TPose>,
): RenderLayer<unknown> {
  return buildSelectionLayer(opts, {
    id: 'selection-overlay',
    label: 'Selection',
    outline: true,
    handles: true,
  });
}

/** Pull a chrome-caps visibility predicate off the draw `data` envelope.
 *  Returns `null` when the caller passed bare data (no `getIsVisible`
 *  thunk) — the layer then renders unconditionally. */
function asIsVisible(data: unknown): ((id: string) => boolean) | null {
  const maybe = data as { getIsVisible?: () => (id: string) => boolean };
  if (typeof maybe?.getIsVisible === 'function') return maybe.getIsVisible();
  return null;
}

/** The ids the handle pass works against when the layer takes its selection
 *  from the envelope: the synthetic union id for a multi-selection, the
 *  selection itself otherwise. */
function chromeSelectionIds(state: ChromeState | null): readonly NodeId[] {
  if (!state) return [];
  if (state.multiActive) return [MULTI_RESIZE_TARGET_ID as NodeId];
  return state.selection;
}

/** Pull live `ChromeState` off the draw `data` envelope. Returns `null` for
 *  callers that pass plain data with no `getChromeState` thunk — the layer
 *  then resolves the multi-union via the supplied `getPose` resolver. */
function asChromeState(data: unknown): ChromeState | null {
  const maybe = data as { getChromeState?: () => ChromeState };
  if (typeof maybe?.getChromeState === 'function') return maybe.getChromeState();
  return null;
}
