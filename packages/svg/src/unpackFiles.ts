/**
 * The ingest side of `svgNodesToKitDrafts`: parse dropped or pasted SVG files
 * and insert their node trees into a scene.
 */
import { parseSvg } from './parse';
import { scaleRuns, scaleStroke, scaleTextStyle } from './metricScale';
import { svgNodesToKitDrafts } from './unpack';
import {
  arrivalBounds, dwarn, unionAabb, type IngestCtx, type Op, type PoseComposition, type Stroke,
} from '@weasel-js/core';
import { type StyledRun, type TextStyle } from '@weasel-js/text';
import type { SvgDraftPose } from './draftPose';
import { lockedSpecIds, svgDraftSpecs } from './draftSpecs';
import * as coreOps from '@weasel-js/core/ops';

const VIEWPORT_FIT = 0.9;

/** `File.text()` via FileReader: jsdom ships `FileReader` but not `Blob.text`. */
function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/**
 * Apply the fit-clamp scale to the lengths a draft holds in data rather than
 * in its pose, which `place` does not reach: stroke width and dashes on any
 * draft (a group's, which the leaves inheriting it draw with, included), a
 * group's border, and a text leaf's font size, letter spacing, and padding.
 */
function scaleDraftData(
  data: Record<string, unknown>,
  scale: number,
): Record<string, unknown> {
  if (scale === 1) return data;
  const out = { ...data };
  if (typeof out.stroke === 'object' && out.stroke) out.stroke = scaleStroke(out.stroke as Stroke, scale);
  if (typeof out.border === 'object' && out.border) out.border = scaleStroke(out.border as Stroke, scale);
  if (typeof out.text === 'string') {
    out.style = scaleTextStyle(out.style as TextStyle | undefined, scale);
    if (out.runs) out.runs = scaleRuns(out.runs as StyledRun[], scale);
    if (typeof out.padding === 'number') out.padding = out.padding * scale;
  }
  return out;
}

/**
 * Parse each file and insert its node tree, one undo step per file. Pass it
 * as `<SceneCanvas ingestion={{ svg: { unpack: unpackSvgFiles } }}>`.
 *
 * Each file is fit-clamped to 90% of the visible viewport and centered on the
 * drop point (or the viewport center), with later files cascading by a fixed
 * offset. A multi-root file is wrapped in one container so it arrives as a
 * single selectable unit. Content the file hides arrives hidden
 * (`SceneNode.hidden`) rather than being left out, and a node it wrote locked
 * arrives locked. A file that fails to parse, parses to nothing, or cannot be
 * inserted is skipped with a `console.warn` saying which.
 */
export async function unpackSvgFiles(files: File[], ctx: IngestCtx): Promise<void> {
  const layer = ((ctx.scene.layers[0]?.id as string | undefined) ?? 'default');
  let index = 0;
  for (const file of files) {
    try {
      const text = await readFileText(file);
      const parsed = parseSvg(text, { keepHidden: true });
      if (parsed.error !== undefined) {
        console.warn(`weasel ingest: svg "${file.name}" failed to parse: ${parsed.error}`);
        continue;
      }
      for (const w of parsed.warnings) dwarn('ingest', `svg "${file.name}":`, w);
      let drafts = svgNodesToKitDrafts(parsed, () => ctx.scene.mintId());
      if (drafts.length === 0) {
        console.warn(`weasel ingest: svg "${file.name}" parsed to no drawable nodes`);
        continue;
      }

      const roots = drafts.filter((d) => d.parentId === null);
      if (roots.length > 1) {
        const wrapperId = ctx.scene.mintId();
        const union = unionAabb(roots.map((d) => d.pose))!;
        drafts = [
          { kind: 'group' as const, id: wrapperId, parentId: null, pose: union, data: {} },
          ...drafts.map((d) => (d.parentId === null ? { ...d, parentId: wrapperId } : d)),
        ];
      }

      // Fit-clamp and center. Pose-only: the painter rebases stored geometry
      // into the pose box.

      const union = unionAabb(drafts.filter((d) => d.parentId === null).map((d) => d.pose))!;
      const view = ctx.viewportWorldRect();
      const scale = Math.min(
        1,
        union.width > 0 ? (view.width * VIEWPORT_FIT) / union.width : 1,
        union.height > 0 ? (view.height * VIEWPORT_FIT) / union.height : 1,
      );
      const box = arrivalBounds(ctx, { width: union.width * scale, height: union.height * scale }, index);
      const place = (p: SvgDraftPose): SvgDraftPose => ({
        ...p,
        x: box.x + (p.x - union.x) * scale,
        y: box.y + (p.y - union.y) * scale,
        width: p.width * scale,
        height: p.height * scale,
      });

      const placed = drafts.map((d) => ({
        ...d, pose: place(d.pose), data: scaleDraftData(d.data as Record<string, unknown>, scale),
      }) as typeof d);
      const specs = svgDraftSpecs(placed, { layer, composition: ctx.scene.composition as PoseComposition<SvgDraftPose> });
      const ops: Op[] = specs.map((node) => coreOps.insert({ node: node as unknown as { id: string }, label: 'Insert SVG' }));
      for (const id of lockedSpecIds(placed, specs)) ops.push(coreOps.setLocked({ id, from: false, to: true, label: 'Insert SVG' }));
      ctx.applyOps(ops, 'Insert SVG');
      index++;
    } catch (err) {
      console.warn(`weasel ingest: svg "${file.name}" was not inserted`, err);
    }
  }
}
