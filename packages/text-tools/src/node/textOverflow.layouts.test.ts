/** Picking over a document of text lays out the texts a query reaches and no others, with an index and without. */
import { beforeEach, expect, it, vi } from 'vitest';
import { registerFont, FIXTURE_FONT } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { createScene, type RectPose } from '@weasel-js/core';
import { hitTestRect } from 'canvas/deps/hitTestArea';
import { pickWalk, scenePickSource } from 'canvas/picking/pickWalk';
import { scenePointQuery } from 'canvas/SceneCanvas/scenePointQuery';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { pickIndexBuildCount } from 'canvas/pickIndex/scenePickIndex';
import { withTextPainter } from '../testing/textPainter';

const laid: string[] = [];
vi.mock('@weasel-js/text', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@weasel-js/text')>();
  return {
    ...actual,
    textLineBoxes: (...args: Parameters<typeof actual.textLineBoxes>) => {
      laid.push(args[0].text);
      return actual.textLineBoxes(...args);
    },
  };
});

withTextPainter();

beforeEach(async () => {
  _resetFontRegistryForTests();
  global.fetch = vi.fn().mockImplementation((url: string) => Promise.resolve(url.endsWith('.json')
    ? { ok: true, json: () => Promise.resolve(FIXTURE_FONT) }
    : { ok: true, blob: () => Promise.resolve(new Blob([new Uint8Array(3)], { type: 'image/png' })) },
  )) as typeof fetch;
  global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
  await registerFont('inter', {}, '/fonts/inter.json', '/fonts/inter.png');
  laid.length = 0;
});

it('lays out only the texts a click or a marquee reaches', () => {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  // Each overflows its box downward by three lines of 20; they stand 200 apart.
  for (let i = 0; i < 60; i++) {
    scene.add({
      id: `t${i}`, kind: 'mark', layer: 'main', pose: { x: (i % 10) * 200, y: Math.floor(i / 10) * 200, width: 40, height: 20 },
      data: { text: 'A\nB\nA\nB', style: { fontFamily: 'inter', fontSize: 16, lineHeight: 1.25, ...(i % 2 ? { wrap: true } : {}) } },
    } as never);
  }
  const click = (x: number, y: number) =>
    pickWalk(scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } }), scenePointQuery<RectPose>(AUTO_POSE_DESCRIPTOR, true, 4)(x, y, { x: 1, y: 1 }));
  const builds = pickIndexBuildCount();
  expect(click(120, 120)).toEqual([]);
  expect(click(120, 120)).toEqual([]);
  expect(pickIndexBuildCount()).toBe(builds + 1);
  expect(laid).toHaveLength(0);
  expect(click(202, 65)).toEqual(['t1']);
  expect(laid).toHaveLength(1);
  expect(hitTestRect(scene as never, { x: 401, y: 50, width: 5, height: 20 })).toEqual(['t2']);
  expect(laid).toHaveLength(2);
});
