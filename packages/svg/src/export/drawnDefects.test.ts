/**
 * Where an SVG export once disagreed with the painter, numbered as in
 * `docs/superpowers/specs/2026-12-15-drawn-walk-design.md`.
 */
import { describe, expect, it } from 'vitest';
import { createScene, IDENTITY_POSE_COMPOSITION, type RectPose } from '@weasel-js/core';
import { translate } from '@weasel-js/geom';
import { regionSvgNodes } from './regionSvgNodes';
import { sceneSvgNodes } from './sceneSvgWalk';

const fill = { paint: { kind: 'solid' as const, color: '#336699' } };
const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const made = () => createScene<object, 'main' | 'off', RectPose>({ systemLayers: [{ id: 'off' }, { id: 'main' }], composition: IDENTITY_POSE_COMPOSITION as never });

describe('what an SVG export writes beside what the painter draws', () => {
  it('5: a visible child of a container on a hidden layer is written', () => {
    const scene = made();
    const g = scene.add({ kind: 'group', layer: 'off', pose: at(0), data: {} });
    scene.add({ kind: 'mark', layer: 'main', parent: g, pose: at(0), data: { shape: 'rect', fill } });
    scene.setLayerVisible('off', false);
    expect(JSON.stringify(sceneSvgNodes(scene as never, { roots: scene.roots }))).toContain('#336699');
  });

  it('6: a region holds a copy drawn by a group inside another', () => {
    const scene = made();
    const outer = scene.add({ kind: 'group', layer: 'main', pose: at(0), data: {} });
    const inner = scene.add({ kind: 'group', layer: 'main', parent: outer, pose: at(0), data: {}, copiesFromPose: () => [translate(500, 0)] });
    scene.add({ kind: 'mark', layer: 'main', parent: inner, pose: at(0), data: { shape: 'rect', fill } });
    expect(JSON.stringify(regionSvgNodes(scene as never, { x: 490, y: 0, width: 50, height: 50 }))).toContain('#336699');
  });
});
