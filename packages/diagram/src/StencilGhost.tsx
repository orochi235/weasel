import { pathToD } from '@weasel-js/geom';
import type { ReactElement } from 'react';
import { containerBounds, type ContainerStencil } from './containers/containerStencils';
import { outlineOf, type NodeStyle } from './dataTypes';
import { outlineDetail, outlinePath, outlineSolid } from './outline';
import { specContextOf } from './outlineContext';
import type { MeasureRowText } from './body';
import { stencilBody, type DiagramStencil } from './stencil';

/** Props for {@link StencilGhost}. */
export interface StencilGhostProps {
  stencil: DiagramStencil | ContainerStencil;
  /** What it is drawn in: the style its body is inserted with, `stencilStyleOf` of the insert's options. A stencil's own `style` is laid over it. */
  style: NodeStyle;
  /** Screen pixels per world unit, so it is drawn at the size it lands at under the view's zoom. Default 1. */
  scale?: number;
  /** The face its text rows fall back on: the one its body is inserted with. Default 12px sans-serif. */
  font?: { fontFamily: string; fontSize: number };
  /** Sizes its rows: the measure its body is inserted with. Default an estimate from each row's face. */
  measure?: MeasureRowText;
}

/** The size a shape stencil's body is placed at, and what its outline is drawn with. */
function ghostOf(stencil: DiagramStencil, opts: Parameters<typeof stencilBody>[1]) {
  const { size, spec } = stencilBody(stencil, opts);
  return { size, ctx: specContextOf(spec) };
}

/**
 * `stencil`'s outline as an SVG, the size a click would place it at, in `style`: what a drag from a palette shows
 * on its way to the canvas. A shape its rows outgrow is drawn grown to fit them, and a pool grown to hold its lanes. A container draws its frame. Holds
 * no text.
 */
export function StencilGhost({ stencil, style, scale = 1, font, measure }: StencilGhostProps): ReactElement {
  const own = 'outline' in stencil ? { ...style, ...stencil.style } : style;
  const { width, dash } = outlineOf(own, 'outline' in stencil ? 'body' : 'region');
  const { size, ctx } = 'outline' in stencil
    ? ghostOf(stencil, { ...(font ? { font } : {}), ...(measure ? { measure } : {}) })
    : { size: containerBounds(stencil, { x: 0, y: 0, width: 0, height: 0 }), ctx: undefined };
  const bounds = { x: width / 2, y: width / 2, width: size.width, height: size.height };
  const outline = 'outline' in stencil ? stencil.outline : 'rect';
  const detail = outlineDetail(outline, bounds, ctx);
  const solid = outlineSolid(outline, bounds, ctx);
  const box = { width: size.width + width, height: size.height + width };
  const stroke = { stroke: own.stroke, strokeWidth: width, strokeDasharray: dash?.join(' ') };
  return (
    <svg
      width={box.width * scale} height={box.height * scale} viewBox={`0 0 ${box.width} ${box.height}`}
      aria-hidden="true" overflow="visible" data-stencil={stencil.id}
    >
      <path d={pathToD(outlinePath(outline, bounds, ctx))} fill={own.fill} {...stroke} />
      {solid && <path d={pathToD(solid)} fill={own.stroke} />}
      {detail && <path d={pathToD(detail)} fill="none" {...stroke} />}
    </svg>
  );
}
