/**
 * The ingest side of `svgNodesToKitDrafts`: parse dropped or pasted SVG files
 * and insert their node trees into a scene.
 */
import { parseSvg } from '../read/parse';
import { scalePathEffect, scaleRuns, scaleStroke, scaleTextStyle } from '../geometry/metricScale';
import { svgNodesToKitDrafts } from './unpack';
import {
  arrivalBounds, arrivalFileIndex, insertLayerOf, registeredPathEffects, type IngestCtx, type MinSize,
  type PoseComposition, type RectPose,
} from '@weasel-js/core';
import { dwarn } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { Stroke } from '@weasel-js/paint';
import { type StyledRun, type TextStyle } from '@weasel-js/text';
import type { Scale2 } from '@weasel-js/geom';
import { draftBounds } from './draftBounds';
import { fitScale } from './draftFit';
import { settleDrafts } from './draftSettle';
import type { SvgDraftPose } from './draftPose';
import { lockedSpecIds, specsOfSettled, type SvgDraftSpecsOptions } from './draftSpecs';
import * as coreOps from '@weasel-js/core/ops';
import { readFileText } from './fileText';
import type { SceneFrameFields } from '../meta/sceneMetaNode';
import type { SvgDraftEffect, SvgSceneDraft } from './unpack';

const VIEWPORT_FIT = 0.9;

/**
 * Apply the fit-clamp scale to the lengths a draft holds in data rather than
 * in its pose, which `place` does not reach: stroke width and dashes on any
 * draft (a group's, which the leaves inheriting it draw with, included), a
 * group's border, the smallest size a resize leaves it, and a text leaf's font size, letter spacing, padding, and frame.
 */
function scaleDraftData(
  data: Record<string, unknown>,
  scale: number,
): Record<string, unknown> {
  if (scale === 1) return data;
  const out = { ...data };
  if (typeof out.stroke === 'object' && out.stroke) out.stroke = scaleStroke(out.stroke as Stroke, scale);
  if (typeof out.border === 'object' && out.border) out.border = scaleStroke(out.border as Stroke, scale);
  const { minSize } = out as { minSize?: MinSize };
  if (minSize) out.minSize = { width: minSize.width * scale, height: minSize.height * scale };
  if (typeof out.text === 'string') {
    out.style = scaleTextStyle(out.style as TextStyle | undefined, scale);
    if (out.runs) out.runs = scaleRuns(out.runs as StyledRun[], scale);
    if (typeof out.padding === 'number') out.padding = out.padding * scale;
    Object.assign(out, scaledFrame(out as SceneFrameFields, scale));
  }
  return out;
}

/** A text frame's edge width, and its shadow's offset and blur, scaled. */
function scaledFrame({ edge, shadow }: SceneFrameFields, scale: number): SceneFrameFields {
  return {
    ...(edge ? { edge: { ...edge, width: edge.width * scale } } : {}),
    ...(shadow ? { shadow: { ...shadow, x: shadow.x * scale, y: shadow.y * scale, blur: shadow.blur * scale } } : {}),
  };
}

/** How many CSS px a world unit spans along each axis, whichever way the axis runs. */
function viewScaleOf(ctx: IngestCtx): Scale2 {
  const { x, y } = ctx.worldPerPx?.() ?? { x: 1, y: 1 };
  return { x: Math.abs(1 / x), y: Math.abs(1 / y) };
}

/** `drafts` under one group at `pose`, where they have more than one root. */
function wrapRoots(drafts: readonly SvgSceneDraft[], pose: RectPose, mintId: () => string): readonly SvgSceneDraft[] {
  if (drafts.filter((d) => d.parentId === null).length < 2) return drafts;
  const id = mintId();
  return [
    { kind: 'group', id, parentId: null, pose, data: {} },
    ...drafts.map((d) => (d.parentId === null ? { ...d, parentId: id } : d)),
  ];
}

/**
 * Parse each file and insert its node tree, one undo step per file. Pass it
 * as `<SceneCanvas ingestion={{ svg: { unpack: unpackSvgFiles } }}>`.
 *
 * Each file is fit-clamped to 90% of the visible viewport and centered on the
 * drop point (or the viewport center), with later files cascading by a fixed
 * offset. What it draws is what is fitted: strokes count, a live path effect counts as the scene derives it, and what it hides, clips away,
 * or paints in nothing that shows does not, unless that is everything. A length in screen pixels
 * is counted at the size it has once placed. A multi-root file is wrapped in one container so it arrives as a
 * single selectable unit. Content the file hides arrives hidden
 * (`SceneNode.hidden`) rather than being left out, a page of a weasel document arrives as a group clipped to it, and a node it wrote locked
 * arrives locked. A file that fails to parse, parses to nothing, or cannot be
 * inserted is skipped with a `console.warn` saying which.
 */
export async function unpackSvgFiles(files: File[], ctx: IngestCtx): Promise<void> {
  const layer = insertLayerOf(ctx.scene) ?? 'default';
  let index = 0;
  for (const file of files) {
    try {
      const text = await readFileText(file);
      const parsed = parseSvg(text, { keepHidden: true });
      if (parsed.error !== undefined) {
        console.warn(`weasel ingest: svg "${file.name}" failed to parse: ${parsed.error}`);
        continue;
      }
      const onWarn = (w: string): void => dwarn('ingest', `svg "${file.name}":`, w);
      parsed.warnings.forEach(onWarn);
      const pathEffects = registeredPathEffects(ctx.scene.registry);
      const { drafts: kept, live } = settleDrafts(svgNodesToKitDrafts(parsed, () => ctx.scene.mintId(), { pageGroups: true, onWarn }), pathEffects);
      if (kept.length === 0) {
        console.warn(`weasel ingest: svg "${file.name}" parsed to no drawable nodes`);
        continue;
      }

      // Fit-clamp and center on all a file draws. Pose-only: the painter rebases stored geometry into the pose box.
      const bounds = draftBounds({ drafts: kept, live }, ctx.scene, pathEffects);
      const drafts = wrapRoots(kept, bounds.poses, () => ctx.scene.mintId());

      const view = ctx.viewportWorldRect();
      const zoom = viewScaleOf(ctx);
      const drawnAt = (s: number): RectPose => bounds.drawnAt({ x: zoom.x * s, y: zoom.y * s });
      const scale = fitScale(drawnAt, { width: view.width * VIEWPORT_FIT, height: view.height * VIEWPORT_FIT });
      const union = drawnAt(scale);
      const box = arrivalBounds(ctx, { width: union.width * scale, height: union.height * scale }, arrivalFileIndex(ctx.items, file, index));
      const place = (p: SvgDraftPose): SvgDraftPose => ({
        ...p,
        x: box.x + (p.x - union.x) * scale,
        y: box.y + (p.y - union.y) * scale,
        width: p.width * scale,
        height: p.height * scale,
      });

      const placed = drafts.map((d) => {
        // A layout's own gaps and tracks are its registered object's, so it would space what it holds at full size.
        const { layout, effect, ...rest } = d as typeof d & { effect?: SvgDraftEffect };
        if (layout !== undefined && scale !== 1) onWarn(`the layout "${layout}" is left off a container shrunk to fit`);
        return {
          ...rest, ...(layout !== undefined && scale === 1 ? { layout } : {}),
          ...(effect ? { effect: { ...effect, effect: scalePathEffect(effect.effect, scale) } } : {}),
          pose: place(d.pose), data: scaleDraftData(d.data as Record<string, unknown>, scale),
        } as typeof d;
      });
      const specs = specsOfSettled({ drafts: placed, live }, {
        layer, composition: ctx.scene.composition as PoseComposition<SvgDraftPose>, pathEffects, registry: ctx.scene.registry as SvgDraftSpecsOptions<string>['registry'], onWarn,
      });
      const ops: Op[] = specs.map((node) => coreOps.insert({ node: node as unknown as { id: string }, label: 'Insert SVG' }));
      for (const id of lockedSpecIds(placed, specs)) ops.push(coreOps.setLocked({ id, from: false, to: true, label: 'Insert SVG' }));
      ctx.applyOps(ops, 'Insert SVG');
      index++;
    } catch (err) {
      console.warn(`weasel ingest: svg "${file.name}" was not inserted`, err);
    }
  }
}
