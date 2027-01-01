/**
 * Stencils: the shapes a palette offers, as data, and what one becomes when it
 * is drawn — a `buildBody` body whose rows are ordinary text nodes.
 */
import { RIGID_POSE_COMPOSITION, type InsertExtrasCommon, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { BodySpec, MeasureRowText, Row } from './body';
import { buildBody } from './buildBody';
import { growToFit } from './bodyFit';
import { filledMeasure } from './rowMeasure';
import { bodyLayoutOf } from './bodyRelayout';
import { asideFillOf, headerFillOf, ownNodeStyle, rowTextColor } from './dataColors';
import { DEFAULT_FONT } from './edgeLabel';
import { DEFAULT_NODE_STYLE, type DiagramSceneData, type NodeStyle } from './dataTypes';
import { outlineOf } from './dataTypes';
import { asideFace, ownRowFont, rowTextStyle } from './rowStyle';
import type { IconSpec } from '@weasel-js/icons';
import { outlinePath, type Outline } from './outline';
import { specContextOf } from './outlineContext';
import { boundsOfPath } from '@weasel-js/geom';
import { buildTurned, clickedPose } from './uprightBuild';
import * as coreOps from '@weasel-js/core/ops';

/** One shape a palette offers. `size` is what a click places, grown to fit its rows; `rows` default
 *  to one empty label, so the body has a text node to type into. `icon` is its
 *  tool's glyph in a palette. */
export interface DiagramStencil {
  id: string;
  label: string;
  /** Its tool's presentation `description`: what a palette's tooltip reads. */
  description?: string;
  outline: Outline;
  size: { width: number; height: number };
  rows?: readonly Row[];
  icon?: IconSpec;
  /** Laid over the style the body is drawn in: a BPMN end event's heavier ring. */
  style?: Partial<NodeStyle>;
  /** The theme role the body is drawn in, kept on its trait as an imported shape's is: C4's `muted` for what lies
   *  outside the system. The host resolves its colors (`StencilInsertOptions.theme`). */
  themeRole?: string;
  /** How its body stacks its rows, as `BodySpec`'s fields of the same names. */
  padding?: number;
  gap?: number;
  verticalAlign?: BodySpec['verticalAlign'];
}

export { FLOWCHART_STENCILS } from './stencils/flowchart';

/** The insert kind a stencil's tool passes to the `insert` dep: `stencil:` and the stencil's id. */
export type StencilKind = `stencil:${string}`;

declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    /** A stencil's insert, which carries its kind alone: the stencil is looked up by the id in it. */
    [kind: StencilKind]: { kind: StencilKind } & InsertExtrasCommon;
  }
}

/** The insert kind a stencil's tool passes to the `insert` dep. */
export const stencilKind = (id: string): StencilKind => `stencil:${id}`;

/** The stencil id an insert kind names, or `null` for a kind that is no stencil's. */
export function stencilIdOf(kind: string): string | null {
  return kind.startsWith('stencil:') ? kind.slice('stencil:'.length) : null;
}

const DEFAULT_ROWS: readonly Row[] = [{ kind: 'label', text: '' }];

/** The body `stencil` is built as: its spec, the measure its rows are sized by, and the size a click places it at,
 *  its own grown to fit its rows. `font` is the face its rows fall back on; default 12px sans-serif. */
export function stencilBody(
  stencil: DiagramStencil,
  opts: { font?: { fontFamily: string; fontSize: number }; measure?: MeasureRowText } = {},
): { spec: BodySpec; measure: MeasureRowText; size: { width: number; height: number } } {
  const spec: BodySpec = {
    outline: stencil.outline, rows: stencil.rows ?? DEFAULT_ROWS,
    ...(stencil.padding !== undefined ? { padding: stencil.padding } : {}),
    ...(stencil.gap !== undefined ? { gap: stencil.gap } : {}),
    ...(stencil.verticalAlign !== undefined ? { verticalAlign: stencil.verticalAlign } : {}),
  };
  // Measured in the face each row is stored in, as a relayout of the body measures it.
  const measure = filledMeasure(opts.font ?? DEFAULT_FONT, opts.measure);
  const { width, height } = growToFit({ x: 0, y: 0, ...stencil.size }, spec, measure);
  return { spec, measure, size: { width, height } };
}

/** A zero-size box — a click rather than a drag — becomes `size` with the figure `spec`'s outline draws centered on where it
 *  landed: a start dot over its label strip lands on the point, not the box around both. Only the box changes: a turn
 *  the pose carries, as under a turned container, is kept, as a drag keeps it. */
function placedBounds(spec: BodySpec, size: { width: number; height: number }, b: RectPose): RectPose {
  if (b.width > 0 && b.height > 0) return b;
  const box = { x: -size.width / 2, y: -size.height / 2, ...size };
  const drawn = boundsOfPath(outlinePath(spec.outline, box, specContextOf(spec)));
  const offset = drawn.width > 0 || drawn.height > 0 ? { x: drawn.x + drawn.width / 2, y: drawn.y + drawn.height / 2 } : { x: 0, y: 0 };
  return clickedPose(b, size, offset);
}

/**
 * The ops that insert `stencil` at `bounds`: its container first, then one
 * text node per text row. Applied as one batch, they are one undo entry.
 * `style` colors the body and its text; default `diagramScene`'s node style.
 * `font` is the face its text rows fall back on; default 12px sans-serif.
 * `themeFontSize` is the font size of the theme the scene is in, which a theme change moves the text from;
 * default the default font's, or with a `font` given, the scene's theme's.
 * `parent` is the container the body goes in; default the top level.
 * `composition` is how the scene stores a row under its body: pass the
 * scene's; default `RIGID_POSE_COMPOSITION`, `diagramScene`'s default.
 */
export function stencilInsertOps<TLayer extends string>(
  stencil: DiagramStencil,
  bounds: RectPose,
  opts: {
    layer: TLayer; newId: () => string; measure?: MeasureRowText; style?: NodeStyle;
    font?: { fontFamily: string; fontSize: number }; themeFontSize?: number; parent?: string | null; composition?: PoseComposition<RectPose>;
  },
): { id: string; ops: Op[] } {
  const id = opts.newId();
  const style = { ...(opts.style ?? DEFAULT_NODE_STYLE), ...stencil.style };
  const { spec, measure, size } = stencilBody(stencil, opts);
  const at = placedBounds(spec, size, bounds);
  const font = opts.font ?? DEFAULT_FONT;
  const themeFontSize = opts.themeFontSize ?? (opts.font === undefined ? DEFAULT_FONT.fontSize : undefined);
  const sized = themeFontSize !== undefined ? { themeFontSize } : {};
  const build = (pose: RectPose) => buildBody<DiagramSceneData, TLayer, RectPose>(
    spec,
    pose,
    {
      id,
      layer: opts.layer,
      measure,
      body: (trait) => ({
        diagram: {
          ...trait, ...bodyLayoutOf(spec, trait, measure), ...(stencil.themeRole !== undefined ? { style: stencil.themeRole } : {}),
          // What the stencil sets is its own, so a theme change keeps a Vacancy's dash or an end event's heavier ring.
          ...ownNodeStyle(stencil.style),
        },
        fill: { paint: { color: style.fill } },
        stroke: { paint: { color: style.stroke }, ...outlineOf(style, 'body') },
        ...headerFillOf(trait, style),
      }),
      row: (text, box) => box.row.kind === 'label' || box.row.kind === 'field' || box.row.kind === 'header'
        ? {
            text,
            style: rowTextStyle(box.row, font),
            ...ownRowFont(box.row.style),
            ...sized,
            fill: { paint: { color: rowTextColor(box.row, style) } },
            bodyRow: box.index,
            ...(box.row.kind === 'field' ? { bodyField: box.row.label } : {}),
          }
        : null,
      aside: (text, box) => ({
        text, style: asideFace(rowTextStyle(box.row, font)), ...ownRowFont('style' in box.row ? box.row.style : undefined), ...sized, fill: asideFillOf(style), bodyRow: box.index, bodyAside: true,
      }),
    },
  ).specs.map((spec, k) => ({ ...spec, id: spec.id ?? `${id}/${k}` }));
  // Built in one frame, upright where the scene composes frames; each row is stored in the body's, which turns them.
  const specs = buildTurned(at, id, opts.composition ?? RIGID_POSE_COMPOSITION, build);
  const ops = specs.map((spec) => coreOps.insert({
    node: { ...spec, parent: spec.parent ?? opts.parent ?? null },
    label: `Insert ${stencil.label}`,
  }));
  return { id, ops };
}
