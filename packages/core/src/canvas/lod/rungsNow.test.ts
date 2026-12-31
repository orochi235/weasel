import { describe, expect, it } from 'vitest';
import { loadFontOutlines, registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { pointPick } from '../pickIndex/pickIndexFixture';
import { pickWalk, scenePickSource } from '../picking/pickWalk';
import { rungsNow } from './rungsNow';

/** Every glyph half an em wide, so a label's box has a size. */
const FACE: OutlineFace = { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => '' };

const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function sceneOf(label?: string) {
  const scene = createScene<object, 'main' | 'off', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'off' }] });
  const pose = { x: 0, y: 0, width: 100, height: 100 };
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose, data: label ? { label } : {} });
  scene.add({ id: asNodeId('m'), kind: 'mark', layer: 'main', parent: asNodeId('g'), pose, data: { shape: 'rect', fill: { paint: { kind: 'solid', color: 'red' } } } });
  return scene;
}

describe('rungsNow', () => {
  it('takes the rung a size reaches at the density the worker paints at', () => {
    const at = (dpr: number) => rungsNow(sceneOf(), { view, dpr, options: { collapseBelowPx: 150 } });
    expect([at(1).rungOf('g'), at(1).skips('g'), at(1).collapsedAbove([{ id: 'g' }])]).toEqual(['box', true, 'g']);
    expect([at(2).rungOf('g'), at(2).skips('g'), at(2).collapsedAbove([{ id: 'g' }])]).toEqual(['full', false, null]);
  });

  it('chooses none for a node that does not draw itself, whose children are drawn', () => {
    const scene = sceneOf();
    const asked = { view, dpr: 1, options: { collapseBelowPx: 150 } };
    expect(rungsNow(scene, { ...asked, layerIsPainted: () => false }).rungOf('g')).toBeUndefined();
    scene.setLayerVisible('main', false);
    expect(rungsNow(scene, asked).rungOf('g')).toBeUndefined();
  });

  it('ranks a group above its children where its label is, and under them elsewhere', async () => {
    registerFontOutlines('sans-serif', {}, new ArrayBuffer(4), { parser: () => FACE });
    await loadFontOutlines('sans-serif');
    const scene = sceneOf('A label');
    const pick = (x: number, y: number) => pickWalk(
      scenePickSource(scene, { camera: view, lod: rungsNow(scene, { view, dpr: 1 }) }) as never,
      pointPick(AUTO_POSE_DESCRIPTOR, x, y, view.scale, 0),
    );
    expect(pick(10, 19)).toEqual(['m', 'g']);
    expect(pick(80, 80)).toEqual(['g', 'm']);
  });
});
