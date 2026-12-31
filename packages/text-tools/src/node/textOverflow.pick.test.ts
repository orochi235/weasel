import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerFont, FIXTURE_FONT } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { solid } from '@weasel-js/paint';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { hitTestRect } from 'canvas/deps/hitTestArea';
import { pickWalk, scenePickSource } from 'canvas/picking/pickWalk';
import { scenePointQuery } from 'canvas/SceneCanvas/scenePointQuery';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { pickIndexBuildCount } from 'canvas/pickIndex/scenePickIndex';
import { adapterPointQuery } from '../../../editing/src/tools/select/adapterPointQuery';
import { withTextPainter } from '../testing/textPainter';
import type { TextNodeData } from './textPainter';

withTextPainter();

const STYLE = { fontFamily: 'inter', fontSize: 16, lineHeight: 1.25 };
// Four 20-unit lines in a box 40 tall: the last two hang to y 100. The fixture face draws `A` and `B` alone.
const TALL: TextNodeData = { text: 'A\nB\nA\nB', style: STYLE };
const POSE = { x: 10, y: 20, width: 100, height: 40 };
const BELOW = [12, 85] as const;

const stubFont = (): void => {
  global.fetch = vi.fn().mockImplementation((url: string) => Promise.resolve(url.endsWith('.json')
    ? { ok: true, json: () => Promise.resolve(FIXTURE_FONT) }
    : { ok: true, blob: () => Promise.resolve(new Blob([new Uint8Array(3)], { type: 'image/png' })) },
  )) as typeof fetch;
  global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
};
const loadFont = () => registerFont('inter', {}, '/fonts/inter.json', '/fonts/inter.png');

beforeEach(async () => {
  _resetFontRegistryForTests();
  stubFont();
  await loadFont();
  _resetLayoutCacheForTests();
});

/** A scene holding the text node and, far off, enough others that its index is worth asking. */
function sceneWith(data: TextNodeData, pose: object = POSE) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: asNodeId('t'), kind: 'mark', layer: 'main', data, pose } as never);
  for (let i = 0; i < 20; i++) {
    scene.add({ kind: 'mark', layer: 'main', data: { shape: 'rect', fill: { paint: solid('#000') } }, pose: { x: 5000 + i * 20, y: 0, width: 10, height: 10 } } as never);
  }
  return scene;
}

type Built = ReturnType<typeof sceneWith>;

/** A click at (x, y), as the canvas's default pick asks it, by the index and by the full walk: both must agree. */
function click(scene: Built, x: number, y: number, scale = 1): readonly string[] {
  const s = { x: scale, y: scale };
  const query = scenePointQuery<RectPose>(AUTO_POSE_DESCRIPTOR, true, 4)(x, y, s);
  const walked = pickWalk(scenePickSource(scene), query);
  const indexed = scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } });
  // The index builds on the second ask of a still scene.
  pickWalk(indexed, query);
  expect(pickWalk(indexed, query)).toEqual(walked);
  return walked;
}

describe('picking text that overflows its box', () => {
  it('is clicked on the glyphs below its box, and not beside them', () => {
    const scene = sceneWith(TALL);
    const builds = pickIndexBuildCount();
    expect(click(scene, ...BELOW)).toEqual(['t']);
    expect(pickIndexBuildCount()).toBe(builds + 1);
    expect(click(scene, 12, 140)).toEqual([]);
    expect(click(scene, 100, 85)).toEqual([]);
  });

  it('is not clicked on lines it clips away', () => {
    expect(click(sceneWith({ ...TALL, overflow: 'clip' }), ...BELOW)).toEqual([]);
  });

  it('is clicked on the glyphs below its background, and anywhere on it', () => {
    const scene = sceneWith({ ...TALL, background: { paint: solid('#ffe97a') } });
    expect(click(scene, ...BELOW)).toEqual(['t']);
    expect(click(scene, 100, 30)).toEqual(['t']);
    expect(click(scene, 100, 85)).toEqual([]);
  });

  it('is clicked where a turned box puts the glyphs', () => {
    // Turned a half turn about its center, (60, 40): the lines hang above it.
    const scene = sceneWith(TALL, { ...POSE, rotation: Math.PI });
    expect(click(scene, 120 - BELOW[0], 80 - BELOW[1])).toEqual(['t']);
    expect(click(scene, ...BELOW)).toEqual([]);
  });

  it('is clicked by a stroke that reaches past the overflowing glyphs, in a stretched box too', () => {
    const stroke = { paint: solid('#000'), width: 12 };
    const at = (pose: object, x: number, y: number) => click(sceneWith({ ...TALL, stroke }, pose), x, y);
    // The last line ends at y 100; its stroke reaches 6 past, then 4 px of slop.
    expect(at(POSE, 12, 108)).toEqual(['t']);
    expect(at(POSE, 12, 112)).toEqual([]);
    // Three times as tall about the box's center, y 40: the lines end at 220.
    const tall = { ...POSE, transform: [1, 0, 0, 3] };
    expect(at(tall, 14, 228)).toEqual(['t']);
    expect(at(tall, 14, 246)).toEqual([]);
  });

  it('is clicked on overflowing text sized on screen, at each scale', () => {
    const scene = sceneWith({ text: 'A\nB\nA\nB', style: { ...STYLE, fontSize: { px: 16 } } });
    expect(click(scene, 12, 85, 1)).toEqual(['t']);
    // Half the scale, twice the world size.
    expect(click(scene, 14, 160, 0.5)).toEqual(['t']);
    expect(click(scene, 12, 85, 4)).toEqual([]);
  });

  it('is clicked once its face lands, through an index built before it did', async () => {
    _resetFontRegistryForTests();
    const scene = sceneWith({ text: 'A\nB\nA\nB', style: STYLE });
    click(scene, 12, 25);
    await loadFont();
    expect(click(scene, ...BELOW)).toEqual(['t']);
  });

  it('is taken by a marquee over the overflowing glyphs alone', () => {
    const scene = sceneWith(TALL) as never;
    const over = { x: 11, y: 75, width: 6, height: 10 };
    for (let i = 0; i < 2; i++) expect(hitTestRect(scene, over) as NodeId[]).toEqual(['t']);
    expect(hitTestRect(scene, { x: 80, y: 75, width: 6, height: 10 })).toEqual([]);
  });

  it("is clicked through a bare adapter's pick too", () => {
    const pick = (x: number, y: number) => pickWalk(scenePickSource(sceneWith(TALL)), adapterPointQuery<RectPose>(AUTO_POSE_DESCRIPTOR as never, true)(x, y, 1));
    expect(pick(...BELOW)).toEqual(['t']);
    expect(pick(12, 140)).toEqual([]);
  });
});
