import { ActionDisabledReason, defineAction, type OngoingHandle, resolveParams } from '@weasel-js/routing';
import { brushRing } from '@weasel-js/cursor';
import { pref, PX_UNIT } from '@weasel-js/prefs-schema';
import {
  anchorsUnderBrush,
  editAnchorSetTracked,
  pathToAnchors,
  simplifyAnchorsAt,
  type AnchorSet,
  type PointOrigin,
  type PolygonPath,
  type Point,
} from '@weasel-js/geom';
import { editingLayer, inPlane, pathOperationTags } from '@weasel-js/core';
import { DEFAULT_SIMPLIFY_TOLERANCE, SIMPLIFY_PATH_PARAMS } from '../pathCommands/simplifyOffset';
import { openPathEditOf } from '../pathEdit/anchorEditing';
import { createPathEditPreview, pressedPathHolds } from '../pathEdit/editAnchors/preview';
import type {} from '../actionParamSchema';

/** The brush's radius on screen when no param names one. */
export const SAND_RADIUS_PX = 12;

const LABEL = 'Sand';

/** The brush's size and tolerance as a form: the last-operation panel's after a stroke, and the tool's options
 *  (`SAND_TOOL_OPTIONS`), which are one setting. */
export const SAND_PARAMS = pref.group(LABEL, {
  radiusPx: pref.number('Size', SAND_RADIUS_PX, {
    description: 'The brush radius, in screen pixels.', min: 2, max: 400, step: 1, control: 'slider', unit: PX_UNIT,
  }),
  tolerance: { ...SIMPLIFY_PATH_PARAMS.children.tolerance, description: 'How far the refit outline may stray from the anchors it replaces.' },
}, { description: 'The size of the Sand brush and how far its refit may stray.' });

/** Params the brush reads on every move, so a thunk can change them mid-stroke. */
export interface SandParams {
  /** Brush radius in screen pixels. */
  radiusPx?: number;
  /** How far the refit may stray from the original, in world units, as for
   *  the Simplify command. */
  tolerance?: number;
}

/** A point the brush passed, with the brush radius and view scale at that point. */
interface Sample {
  at: Point;
  radiusPx: number;
  scale: { x: number; y: number } | undefined;
}

/** Add to `gathered` every anchor of `set` the brush covers sweeping from `from` to `to`. */
function gatherSpan(set: AnchorSet, gathered: Set<number>, from: Point, to: Sample, radiusPx = to.radiusPx): void {
  for (const i of anchorsUnderBrush(set, from, to.at, { radiusPx, scale: to.scale })) gathered.add(i);
}

function radiusOf(params: SandParams | undefined): number {
  const r = params?.radiusPx;
  return typeof r === 'number' && r > 0 ? r : SAND_RADIUS_PX;
}

function toleranceOf(params: SandParams | undefined): number {
  const t = params?.tolerance;
  return typeof t === 'number' && t >= 0 ? t : DEFAULT_SIMPLIFY_TOLERANCE;
}

/**
 * The Simplify command, brushed on. A drag in path edit gathers every anchor a
 * round brush passes over, and each unbroken stretch of them along a subpath
 * is refitted as one span by Simplify's own fitter (`simplifyAnchorsAt`) at
 * `tolerance`.
 * Only anchors the shape does not need go, so brushing again goes further.
 * The path previews the result while the brush is down and commits as one
 * undo step on release, which the last-operation panel replays from the
 * brush's samples with another Size or Tolerance. It has no binding of its own: `useSandTool`
 * binds it.
 */
export const sandAction = inPlane(defineAction({
  id: 'sand',
  label: LABEL,
  tags: pathOperationTags('brush'),
  cursor: (params) => brushRing(radiusOf(params)),
  eligible: { capability: 'anchors.edit' },
  requires: ['editAnchors', 'view'],
  params: SAND_PARAMS,
  invoker: {
    timing: 'ongoing',
    replays: true,
    start(ctx, opts): OngoingHandle<SandParams> {
      const dep = openPathEditOf(ctx.deps);
      if (!dep) return {};
      const id = dep.editingId;
      const origin = dep.getEditablePath(id) as PolygonPath | undefined;
      if (!origin || origin.kind !== 'polygon') return {};
      const originSet = pathToAnchors(origin) as AnchorSet;

      const params = () => resolveParams(opts?.params);
      const radiusPx = (): number => radiusOf(params());
      const trail: Sample[] = [];
      const gathered = new Set<number>();
      let current: { path: PolygonPath; origins?: readonly (PointOrigin | null)[] } | null = null;
      let builtAt: number | null = null;

      const sweepTo = (p: Point): void => {
        const sample = { at: { x: p.x, y: p.y }, scale: ctx.deps.view?.get().scale, radiusPx: radiusPx() };
        const from = trail.at(-1)?.at ?? sample.at;
        trail.push(sample);
        const before = gathered.size;
        gatherSpan(originSet, gathered, from, sample);
        const tolerance = toleranceOf(params());
        if (gathered.size === before && tolerance === builtAt) return;
        builtAt = tolerance;
        current = editAnchorSetTracked(origin, (set) => simplifyAnchorsAt(set, gathered, tolerance));
      };
      const commit = (anchors: ReadonlySet<number>, tolerance: number): void => {
        const done = anchors.size > 0 ? editAnchorSetTracked(origin, (set) => simplifyAnchorsAt(set, anchors, tolerance)) : null;
        if (!done) return;
        // Thinning renumbers every anchor after the first one removed.
        dep.applyEdit(id, done.path, LABEL, done.origins, undefined, []);
      };

      const preview = createPathEditPreview(dep, id, () => current);
      if (!preview) return {};
      // A path something else changed mid-drag is no longer the one sanded: nothing previews and nothing commits.
      const holds = pressedPathHolds(dep, id);
      sweepTo(ctx.world);

      return {
        kind: 'sand',
        cursor: () => brushRing(radiusPx()),
        onMove(moveCtx): void {
          if (holds()) sweepTo(moveCtx.world);
          else current = null;
        },
        onEnd(endCtx, reason): void {
          if (reason === 'commit' && holds()) {
            sweepTo(endCtx.world);
            commit(gathered, toleranceOf(params()));
          }
          current = null;
        },
        replay(p): void {
          const radius = radiusOf(p);
          if (p.radiusPx === undefined || radius === trail.at(-1)?.radiusPx) {
            commit(gathered, toleranceOf(p));
            return;
          }
          const again = new Set<number>();
          trail.forEach((sample, i) => gatherSpan(originSet, again, (trail[i - 1] ?? sample).at, sample, radius));
          commit(again, toleranceOf(p));
        },
        overlay: () => ({
          kind: 'brush',
          points: trail.map(({ at, radiusPx, scale }) => ({ ...at, footprint: { radiusPx, scale: scale ?? { x: 1, y: 1 } } })),
          radiusPx: radiusPx(),
        }),
        previewIds: preview.previewIds,
        previewPose: preview.previewPose,
        previewData: preview.previewData,
        previewRemoves: preview.previewRemoves,
      };
    },
  },
  enabled: (deps) => (openPathEditOf(deps) ? true : ActionDisabledReason.NotApplicable),
}), editingLayer);
