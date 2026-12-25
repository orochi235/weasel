import { describe, expect, it } from 'vitest';
import { pathFromD, pathToAnchors, type AnchorSet, type PathConstraint, type PolygonPath } from '@weasel-js/geom';
import {
  createScene, IDENTITY_POSE_COMPOSITION, type CanvasExtensionApi, type ChromeColorRole, type ContributionDepReader,
  type PathEditExtension, type PathEditMarksCtx, type RenderLayer,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { laidOver } from './chromeColors';
import { createCombExtension } from './comb/comb';
import { createPoiseExtension } from './poise/poiseMarks';
import { createDirectionExtension } from './pathStructure/directionMarks';
import { createFilletWidgetsExtension } from './fillet/filletWidgets';
import { createConstraintsExtension } from './constraints/constraintsExtension';
import { createConstraintLinkMarks } from './constraints/constraintLinkMarks';
import { constraintLinkNode } from './constraints/constraintLinks';

/** A theme whose every color differs from the role's fallback. */
const themed = (role: ChromeColorRole) => `theme(${role.token})`;

/** Every color `cmds` paint in. */
function colorsOf(cmds: readonly DrawCommand[]): string[] {
  const out: string[] = [];
  const visit = (c: DrawCommand) => {
    const cmd = c as { fill?: { paint?: { color?: string } }; stroke?: { paint?: { color?: string } }; children?: DrawCommand[] };
    if (cmd.fill?.paint?.color) out.push(cmd.fill.paint.color);
    if (cmd.stroke?.paint?.color) out.push(cmd.stroke.paint.color);
    cmd.children?.forEach(visit);
  };
  cmds.forEach(visit);
  return out;
}

function marksOf(ext: PathEditExtension, path: PolygonPath, data: object = {}): DrawCommand[] {
  return ext.marks!({
    id: 'p', node: { pose: path, data }, path, anchors: pathToAnchors(path) as AnchorSet,
    view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, toScreen: (p) => p, color: themed, isVisible: () => true, selected: null,
  } as PathEditMarksCtx) as DrawCommand[];
}

const CURVE = pathFromD('M0 0 C20 20 60 40 100 0 L200 0') as PolygonPath;
const CORNERED = { ...(pathFromD('M0 0 L100 0 L100 100') as PolygonPath), corners: [null, { shape: 'round' as const, radius: 20 }] };

describe('laidOver', () => {
  it('keeps the base value under an entry set to undefined, and takes every other', () => {
    expect(laidOver({ a: 1, b: 2 }, { a: undefined, b: 3 })).toEqual({ a: 1, b: 3 });
    expect(laidOver({ a: 1 }, undefined)).toEqual({ a: 1 });
  });
});

describe('a style set to undefined keeps the theme color', () => {
  it.each<[string, PathEditExtension, PolygonPath, object?]>([
    ['the comb', createCombExtension(() => ({ color: undefined, scale: undefined })), CURVE],
    ['poise', createPoiseExtension({ color: undefined, gripFill: undefined, gripRadiusPx: undefined }), CURVE],
    ['direction', createDirectionExtension({ color: undefined, arrowPx: undefined, ringPx: undefined }), CURVE],
    ['fillet widgets', createFilletWidgetsExtension({ fill: undefined, stroke: undefined }), CORNERED],
    ['constraints', createConstraintsExtension({ stroke: undefined, conflictStroke: undefined }), CURVE,
      { constraints: [{ kind: 'horizontal', segment: [1, 2] }] satisfies PathConstraint[] }],
  ])('%s', (_name, ext, path, data) => {
    const colors = colorsOf(marksOf(ext, path, data));
    expect(colors.length).toBeGreaterThan(0);
    for (const color of colors) expect(color).toMatch(/^theme\(/);
  });

  it('broken constraint links', () => {
    const scene = createScene<Record<string, unknown>, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const square = scene.add({ kind: 'mark', layer: 'main', pose: pathFromD('M0 0 L100 0 L100 100 L0 100 Z') as PolygonPath, data: {} });
    const triangle = scene.add({ kind: 'mark', layer: 'main', pose: pathFromD('M40 -20 L40 -50 L10 -50 Z') as PolygonPath, data: {} });
    scene.add(constraintLinkNode<unknown>({
      layer: 'main', nodes: [triangle, square], constraint: { kind: 'onPath', anchor: 0, segment: [3, 4] },
    }) as never);
    const layers: RenderLayer<unknown>[] = [];
    const api = { registerLayer: (l: RenderLayer<unknown>) => { layers.push(l); return () => {}; }, requestRedraw: () => {} } as unknown as CanvasExtensionApi;
    const entry = createConstraintLinkMarks({ conflictStroke: undefined });
    entry.attach!(api, { get: (name: string) => (name === 'scene' ? scene : undefined) } as unknown as ContributionDepReader);
    const envelope = { chromeColor: themed };
    const colors = colorsOf(layers[0].draw(envelope, { x: 0, y: 0, scale: { x: 1, y: 1 } }, undefined as never));
    expect(colors.length).toBeGreaterThan(0);
    for (const color of colors) expect(color).toMatch(/^theme\(/);
  });
});
