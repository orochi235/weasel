import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerFont, FIXTURE_FONT } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { textLineBoxes } from '@weasel-js/text';
import { textPoseOf, type TextNodeData } from './textPainter';
import { asNodeId, createScene, drawnBoundsOf, type RectPose } from '@weasel-js/core';
import { withTextPainter } from '../testing/textPainter';

withTextPainter();

const RED = { kind: 'solid', color: '#f00' } as const;
const STYLE = { fontFamily: 'inter', fontSize: 32 };

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetLayoutCacheForTests();
  const encoder = new TextEncoder();
  global.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.endsWith('.json')) return Promise.resolve({ ok: true, json: () => Promise.resolve(FIXTURE_FONT) });
    return Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })) });
  }) as typeof fetch;
  global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
  await registerFont('inter', {}, '/fonts/inter.json', '/fonts/inter.png');
  _resetLayoutCacheForTests();
});

function drawn(data: TextNodeData, pose: RectPose, scale?: number) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: asNodeId('t'), kind: 'mark', layer: 'main', data, pose } as never);
  return drawnBoundsOf(scene, asNodeId('t'), pose, scale === undefined ? {} : { scale });
}

describe('kit:text drawn bounds', () => {
  const pose = { x: 0, y: 0, width: 400, height: 200 };

  it('is the pose box with no stroke', () => {
    expect(drawn({ text: 'AB', style: STYLE }, pose)).toEqual(pose);
  });

  it('reaches past the layout box where a stroked line touches its edge', () => {
    const box = drawn({ text: 'AB', style: STYLE, stroke: { paint: RED, width: 10 } }, pose);
    // The line starts on the left edge and the top, and ends well short of the
    // right and the bottom, which keep the layout box's edges.
    expect(box).toEqual({ x: -5, y: -5, width: 405, height: 205 });
  });

  it("reaches past the layout box by a run's stroke", () => {
    const runs = [{ text: 'A', stroke: { paint: RED, width: 10 } }, { text: 'B' }];
    expect(drawn({ text: 'AB', style: STYLE, runs }, pose)).toEqual({ x: -5, y: -5, width: 405, height: 205 });
  });

  it('grows the right edge by the stroke when the line fills the width', () => {
    const data = { text: 'AB', style: STYLE, stroke: { paint: RED, width: 10 } };
    const [line] = textLineBoxes(textPoseOf(data, pose));
    const tight = { x: 0, y: 0, width: line!.width, height: 200 };
    expect(drawn(data, tight)).toEqual({ x: -5, y: -5, width: line!.width + 10, height: 205 });
  });

  it('resolves a screen-pixel stroke at the view scale', () => {
    const box = drawn({ text: 'AB', style: STYLE, stroke: { paint: RED, width: { px: 8 } } }, pose, 2);
    expect(box).toEqual({ x: -2, y: -2, width: 402, height: 202 });
  });

  it('is the pose box for a clipped node, whatever its stroke, and the shadow it casts past it', () => {
    const data: TextNodeData = { text: 'ABABABAB', style: STYLE, stroke: { paint: RED, width: 10 }, overflow: 'clip' };
    const tight = { x: 0, y: 0, width: 40, height: 20 };
    expect(drawn(data, tight)).toEqual(tight);
    const shadow = { x: 10, y: 20, blur: 8, alpha: 0.5 };
    expect(drawn({ ...data, background: { paint: RED }, shadow }, tight)).toEqual({ x: 0, y: 0, width: 54, height: 44 });
  });

  it('takes in the background\'s shadow', () => {
    const shadow = { x: 10, y: 20, blur: 8, alpha: 0.5 };
    const box = drawn({ text: 'AB', style: STYLE, background: { paint: RED }, shadow }, pose);
    expect(box).toEqual({ x: 0, y: 0, width: 414, height: 224 });
  });
});
