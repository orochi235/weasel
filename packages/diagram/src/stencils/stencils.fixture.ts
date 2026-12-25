/** The checks every stencil group's test runs on each of its stencils. */
import { expect, vi } from 'vitest';
import { RIGID_POSE_COMPOSITION, boundsOfPath, worldPosesOf } from '@weasel-js/core';
import { headerBandBox, type MeasureRowText, type Row } from '../body';
import type { ContainerStencil } from '../containers/containerStencils';
import type { StencilGroup } from '../diagramTypes/types';
import { contentBox, outlinePath } from '../outline';
import { resolveOutline } from '../outlines/table';
import { DEFAULT_FONT } from '../edgeLabel';
import { filledMeasure, measureRowText, trackingWidth } from '../rowMeasure';
import { stencilInsertOps, type DiagramStencil } from '../stencil';
import type { Rect } from '@weasel-js/geom';

type Built = {
  id: string; parent?: string | null; pose: Rect;
  data: { diagram?: { outline?: unknown; header?: { height: number } }; text?: string; bodyRow?: number; bodyAside?: true };
};

/** Roughly a 12px sans-serif's advance with its tracking, as `canvasMeasure` adds it, and `canvasMeasure`'s line
 *  height, so a row too narrow for its text shows. */
export const measure: MeasureRowText = (text, s) => {
  const size = s.fontSize ?? 12;
  const advance = Array.from(text).length * size * (s.bold === true ? 0.62 : 0.56);
  return { width: Math.ceil(advance + trackingWidth(text, s)), height: Math.ceil(size * 1.2) };
};

/** A row's text measured as the builder measures it: line by line, in the face its row falls back on. */
const builtMeasure = filledMeasure(DEFAULT_FONT, measure);

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6
  && inner.x + inner.width <= outer.x + outer.width + 1e-6
  && inner.y + inner.height <= outer.y + outer.height + 1e-6;

/** The body and rows `stencil` builds on a click at `at` (default the origin), as inserted nodes, each posed where
 *  it draws. */
export function builtNodes(stencil: DiagramStencil, at: { x: number; y: number } = { x: 0, y: 0 }): Built[] {
  let n = 0;
  const { ops } = stencilInsertOps(stencil, { ...at, width: 0, height: 0 }, { layer: 'main', newId: () => `${stencil.id}${++n}`, measure });
  const nodes = ops.map((op) => (op.args as { node: Built }).node);
  const world = worldPosesOf(nodes as never, RIGID_POSE_COMPOSITION);
  return nodes.map((node) => ({ ...node, pose: world.get(node.id) as Rect }));
}

/** Every shape stencil names a registered outline, places at its own size, and lays one node per text row
 *  inside its content box and wide enough for its text, with no warning on the way and a palette glyph. */
export function expectStencilsBuild(group: StencilGroup): void {
  const shapes = group.stencils.filter((s): s is DiagramStencil => !('role' in (s as ContainerStencil)));
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    for (const stencil of shapes) expectStencilBuilds(stencil);
    expect(warn).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
}

/** One node per row `stencilInsertOps` writes text for: a label, a field, a header, and a header's aside. */
const textNodeCount = (rows: readonly Row[]): number =>
  rows.reduce((n, r) => n + (r.kind === 'label' || r.kind === 'field' ? 1 : r.kind === 'header' ? (r.aside === undefined ? 1 : 2) : 0), 0);

function expectStencilBuilds(stencil: DiagramStencil): void {
  const { outline } = stencil;
  if (typeof outline === 'string' && outline !== 'rect') {
    expect(resolveOutline(outline), `${stencil.id}: '${outline}' is registered`).not.toBe(resolveOutline('rect'));
  }
  const [body, ...rows] = builtNodes(stencil);
  expect(body!.data.diagram?.outline, stencil.id).toBe(outline);
  expect(body!.pose, stencil.id).toMatchObject(stencil.size);
  const declared = stencil.rows ?? [{ kind: 'label', text: '' }];
  expect(rows.length, `${stencil.id} builds one node per text row`).toBe(textNodeCount(declared));
  const bounds = body!.pose;
  const band = declared[0]?.kind === 'header' ? body!.data.diagram?.header : undefined;
  const content = contentBox(outline, bounds);
  for (const row of rows) {
    expect(inside(row.pose, content), `${stencil.id}'s row`).toBe(true);
    if (band !== undefined && row.data.bodyRow === 0) {
      expect(inside(row.pose, headerBandBox(outline, bounds, band)), `${stencil.id}'s header`).toBe(true);
    }
    const source = row.data.bodyRow === undefined ? undefined : declared[row.data.bodyRow];
    const style = source !== undefined && 'style' in source ? source.style ?? {} : {};
    expect(measureRowText(row.data.text ?? '', style, builtMeasure).width, `${stencil.id}'s row text`).toBeLessThanOrEqual(row.pose.width + 1e-6);
  }
  expect(stencil.icon, `${stencil.id}'s glyph`).toBeDefined();
  expectFigureAtClick(stencil, { x: 100, y: 100 });
}

/** The drawing of a figure stencil stands wholly above the strip its label lays out in. */
export function expectLabelUnder(stencil: DiagramStencil): void {
  const [body] = builtNodes(stencil);
  const drawn = boundsOfPath(outlinePath(stencil.outline, body!.pose));
  const content = contentBox(stencil.outline, body!.pose);
  expect(drawn.y + drawn.height, stencil.id).toBeLessThanOrEqual(content.y + 1e-6);
  expect(content.y + content.height, stencil.id).toBeCloseTo(body!.pose.y + body!.pose.height, 6);
}

/** A click at `at` places `stencil` with the figure its outline draws centered on the point, whatever strip it keeps
 *  for a label. */
export function expectFigureAtClick(stencil: DiagramStencil, at: { x: number; y: number }): void {
  const [body] = builtNodes(stencil, at);
  const drawn = boundsOfPath(outlinePath(stencil.outline, body!.pose));
  expect(drawn.x + drawn.width / 2, `${stencil.id}'s figure, across`).toBeCloseTo(at.x, 6);
  expect(drawn.y + drawn.height / 2, `${stencil.id}'s figure, down`).toBeCloseTo(at.y, 6);
}
