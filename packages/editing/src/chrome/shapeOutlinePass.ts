/**
 * The selection layer's shape-following outline pass: grown from the ink when
 * the outline's stroke allows, traced otherwise, and masked by what paints in
 * front when asked.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { boundsOfPath, type Path, type Rect } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import type { View } from '@weasel-js/core';
import { createShapeOutliner, shapeOutlineCommands, viewScaleOf, type ShapeOutlineReads } from './shapeOutline';
import { growsInk, inkAreaOf, inkOutlineCommands, inkTraces } from './shapeHighlight';
import { createOutlineMasker, maskedOutlineCommands, viewPaints, type MaskScene } from './outlineMask';

/** How a pass draws: the outline's stroke as configured, which decides how it is traced, how far it reaches on screen, and the mask, if any. */
export interface ShapeOutlinePassOptions {
  stroke: CommandStroke;
  reachPx: number;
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
export function createShapeOutlinePass({ stroke: configured, reachPx, mask }: ShapeOutlinePassOptions): {
  draw(ids: readonly string[], frame: ShapeOutlineFrame): { cmds: DrawCommand[]; boxed: readonly string[] };
} {
  const inkGrows = growsInk(configured);
  const outliner = inkGrows ? null : createShapeOutliner();
  const masker = mask ? createOutlineMasker() : null;
  return {
    draw(ids, { stroke, reads, view, dpr, data }) {
      const scale = viewScaleOf(view);
      const masked = (traced: readonly string[], areas: readonly Rect[], count: number,
        draw: (which: readonly number[], clip?: Path) => DrawCommand[]): DrawCommand[] => {
        if (!masker || !mask) return draw(Array.from({ length: count }, (_, i) => i));
        const clips = masker.clips(traced, areas, { ...reads, scene: mask.scene, ...viewPaints(data, mask.scene) }, scale, reachPx);
        return maskedOutlineCommands(count, draw, clips, mask.hidden);
      };
      if (!outliner) {
        const { reaches, traced, boxed } = inkTraces(ids, reads, scale);
        const cmds = masked(traced, masker ? reaches.map(inkAreaOf) : [], reaches.length,
          (which, clip) => inkOutlineCommands(which.map((i) => reaches[i]!), stroke, reachPx, view, dpr, clip));
        return { cmds, boxed };
      }
      const { paths, traced, boxed } = outliner.outline(ids, reads, scale);
      const cmds = masked(traced, masker ? paths.map(boundsOfPath) : [], paths.length,
        (which, clip) => shapeOutlineCommands(which.map((i) => paths[i]!), stroke, view, clip));
      return { cmds, boxed };
    },
  };
}
