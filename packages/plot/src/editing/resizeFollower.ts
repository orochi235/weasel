/**
 * A resized plot is laid out again: a whole-node transform that changes a plot
 * root's size compiles its marks at the new size, previewed while it runs and
 * committed in the transform's own batch.
 */
import { writtenBy, type AnyScene, type TransformFollower, type TransformPreviewNode } from '@weasel-js/core';
import type { NodeId, ProposedNode } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { PlotMeasure } from '../measure';
import { compilePlot } from '../plotData';
import { plotMarkOps, plotMeasureOf, plotRootOf, plotSizeOf, redrawSpecs, type PlotRootTrait } from '../plotScene';
import { redrawnMarks } from './redrawn';

/** Root `id`'s trait and the size `pose` gives it, when it is a plot root whose size `pose` changes; else null. The
 *  trait is the one `data` holds when given, which an earlier writer may have changed. */
function resized(scene: AnyScene, id: string, pose: unknown, data: unknown): { trait: PlotRootTrait; size: { width: number; height: number } } | null {
  const node = scene.get(id as NodeId);
  if (node === undefined || plotRootOf(node) === null) return null;
  const trait = plotRootOf({ data });
  if (trait === null) return null;
  const was = plotSizeOf(node);
  const size = plotSizeOf({ pose });
  return size.width === was.width && size.height === was.height ? null : { trait, size };
}

/**
 * The transform follower that compiles a resized plot's marks at its new size,
 * for the `transformFollowers` dep; `createPlotEditingContribution` installs
 * it. Its preview adds each mark only the new size draws, such as another tick
 * label. Each plot lays out with `measure` where given, else the one its root was compiled with.
 */
export function plotResizeFollower(scene: AnyScene, measure?: PlotMeasure): TransformFollower {
  const marksAt = (trait: PlotRootTrait, size: { width: number; height: number }) =>
    compilePlot(trait.data, size, trait.theme, plotMeasureOf(trait, measure));
  return {
    preview(frame, data) {
      const out: (TransformPreviewNode | ProposedNode)[] = [];
      for (const [id, pose] of frame) {
        const finalData = data.has(id) ? data.get(id) : scene.get(id as NodeId)?.data;
        const r = resized(scene, id, pose, finalData);
        if (r === null) continue;
        const { shown, dropped, added } = redrawnMarks(scene, id, redrawSpecs(scene, id, marksAt(r.trait, r.size)));
        for (const [mark, spec] of shown) out.push({ id: mark, pose: spec.pose, data: spec.data });
        for (const [mark, nothing] of dropped) out.push({ id: mark, data: nothing });
        for (const mark of added) out.push(mark);
      }
      return out;
    },
    finish(ops, label) {
      const out: Op[] = [...ops];
      const written = writtenBy(scene, ops);
      if (written === null) return out;
      for (const [id, w] of written) {
        const r = resized(scene, id, w.pose, w.data);
        if (r !== null) for (const op of plotMarkOps(scene, id, marksAt(r.trait, r.size), label)) out.push(op);
      }
      return out;
    },
  };
}
