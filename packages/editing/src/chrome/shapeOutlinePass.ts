/**
 * The selection layer's shape-following outline pass: grown from the ink when
 * the outline's stroke allows, traced otherwise, and masked by what paints in
 * front when asked.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { boundsOfPath, type Rect } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import type { View } from '@weasel-js/core';
import { inkAreaOf } from './inkReach';
import { createShapeOutliner, shapeOutlineCommands, type ShapeOutlineReads } from './shapeOutline';
import { growsInk, inkOutlineCommands, inkTraces } from './shapeHighlight';
import { outlineReach } from './outlineReach';
import { createOutlineMasker, maskedOutlineCommands, viewPaints, type MaskScene, type OutlineMask } from './outlineMask';

/** How a pass draws: the outline's stroke as configured, which decides how it is traced, its width on screen, and the mask, if any. */
export interface ShapeOutlinePassOptions {
  stroke: CommandStroke;
  widthPx: number;
  mask: { scene: MaskScene; hidden: number } | null;
}

/** One frame of the pass: what it reads, and where it draws. */
export interface ShapeOutlineFrame {
  /** The stroke to draw in: the pass's own, with this frame's paint. */
  stroke: CommandStroke;
  reads: ShapeOutlineReads;
  view: View;
  dpr: number;
  /** The layer's draw envelope, which says which scene layers the view paints. */
  data: unknown;
}

/** A pass that keeps what it builds between frames. `draw` outlines each of
 *  `ids` that has a shape, and answers the ids left for a box. */
export function createShapeOutlinePass({ stroke: configured, widthPx, mask }: ShapeOutlinePassOptions): {
  draw(ids: readonly string[], frame: ShapeOutlineFrame): { cmds: DrawCommand[]; boxed: readonly string[] };
} {
  let outliner: ReturnType<typeof createShapeOutliner> | null = null;
  const masker = mask ? createOutlineMasker() : null;
  return {
    draw(ids, { stroke, reads, view, dpr, data }) {
      const { scale } = view;
      const grows = growsInk(configured, widthPx, dpr);
      const maskOf = (traced: readonly string[], areas: () => readonly Rect[]): OutlineMask | undefined => {
        if (!masker || !mask) return undefined;
        const clips = masker.clips(traced, areas(), { ...reads, scene: mask.scene, ...viewPaints(data, mask.scene) }, scale,
          grows ? { px: widthPx, world: 0 } : outlineReach(configured, widthPx));
        return { clips, hidden: mask.hidden };
      };
      // The width a dilation can reach is in device pixels, so a layer can grow on one display and trace on another.
      if (grows) {
        const { reaches, traced, boxed } = inkTraces(ids, reads, scale);
        const covered = maskOf(traced, () => reaches.map(inkAreaOf));
        return { cmds: inkOutlineCommands(reaches, stroke, widthPx, view, dpr, covered), boxed };
      }
      outliner ??= createShapeOutliner();
      // One only too wide to dilate still turns its corners as the dilation does.
      const ribbon: CommandStroke = growsInk(configured, 0, 1) ? { ...stroke, join: 'round' } : stroke;
      const { paths, traced, boxed } = outliner.outline(ids, reads, scale);
      const cmds = maskedOutlineCommands(paths.length,
        (which, clip) => shapeOutlineCommands(which.map((i) => paths[i]!), ribbon, view, clip),
        maskOf(traced, () => paths.map(boundsOfPath)));
      return { cmds, boxed };
    },
  };
}
