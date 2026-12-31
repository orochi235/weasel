/** The checks every stencil group's test runs on each of its stencils. */
import { expect, vi } from 'vitest';
import { RIGID_POSE_COMPOSITION, worldPosesOf } from '@weasel-js/core';
import { boundsOfPath } from '@weasel-js/geom';
import { headerBandBox, type MeasureRowText, type Row } from '../body';
import { containerBounds, containerBuild, type ContainerStencil } from '../containers/containerStencils';
import { titleIdOf } from '../containers/trait';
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
 *  inside its content box and wide enough for its text; every container places at its size with its title, and a
 *  pool with its lanes; all with no warning on the way and a palette glyph. */
export function expectStencilsBuild(group: StencilGroup): void {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    for (const stencil of group.stencils) {
      if ('role' in stencil) expectContainerBuilds(stencil);
      else expectStencilBuilds(stencil);
    }
    expect(warn).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
}

/** A container placed by a click at the origin: at its size (a pool's grown to hold its lanes), titled `title`, else
 *  its label, else `Pool` for a pool, and a pool with one titled lane per `lanes` entry (default two) stacked along
 *  its axis. */
function expectContainerBuilds(stencil: ContainerStencil): void {
  const click = { x: 0, y: 0, width: 0, height: 0 };
  let n = 0;
  const { id, ops } = containerBuild(stencil, click, { layer: 'main', newId: () => `${stencil.id}${++n}` });
  const nodes = ops.map((op) => (op.args as { node: Built & { data: { diagram?: { container?: { role?: string } } } } }).node);
  const world = worldPosesOf(nodes as never, RIGID_POSE_COMPOSITION);
  const region = nodes.find((node) => node.id === id)!;
  const placed = containerBounds(stencil, click);
  expect(world.get(id), stencil.id).toMatchObject({ width: placed.width, height: placed.height });
  // Only a pool grows, and only along its stack.
  const grows = stencil.role === 'pool' ? stencil.axis ?? 'y' : null;
  expect(placed.width, `${stencil.id} places at its width`)[grows === 'x' ? 'toBeGreaterThanOrEqual' : 'toBe'](stencil.size.width);
  expect(placed.height, `${stencil.id} places at its height`)[grows === 'y' ? 'toBeGreaterThanOrEqual' : 'toBe'](stencil.size.height);
  expect(region.data.diagram?.container?.role, stencil.id).toBe(stencil.role);
  const title = stencil.title ?? (stencil.role === 'pool' ? 'Pool' : stencil.label);
  expect(nodes.find((node) => node.id === titleIdOf(id))?.data.text, `${stencil.id}'s title`).toBe(title);
  if (stencil.role === 'pool') {
    const lanes = nodes.filter((node) => node.parent === id && node.data.diagram?.container?.role === 'lane');
    const titles = stencil.lanes ?? ['Lane 1', 'Lane 2'];
    expect(lanes.map((lane) => nodes.find((node) => node.id === titleIdOf(lane.id))?.data.text), `${stencil.id}'s lanes`).toEqual(titles);
    const along = (lane: { id: string }) => {
      const p = world.get(lane.id) as Rect;
      return stencil.axis === 'x' ? p.x : p.y;
    };
    for (let k = 1; k < lanes.length; k++) {
      expect(along(lanes[k]!), `${stencil.id}'s lanes stack along ${stencil.axis ?? 'y'}`).toBeGreaterThan(along(lanes[k - 1]!));
    }
  }
  expect(stencil.icon, `${stencil.id}'s glyph`).toBeDefined();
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
  // A path holds 32-bit coordinates.
  expect(drawn.x + drawn.width / 2, `${stencil.id}'s figure, across`).toBeCloseTo(at.x, 4);
  expect(drawn.y + drawn.height / 2, `${stencil.id}'s figure, down`).toBeCloseTo(at.y, 4);
}
