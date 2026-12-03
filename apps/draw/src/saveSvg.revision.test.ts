/** A save reads one revision of the document: an edit made while a paint kind the save needs is loading is
 *  written whole, as every kit export writes it. */
import { afterEach, describe, expect, it } from 'vitest';
import { addOnPages, createPageRun, createScene, type Paint } from '@weasel-js/core';
import { registerPaintKindLoader } from '@weasel-js/paint-kinds';
import { solid } from '@weasel-js/paint';
import { DRAW_LAYERS, DRAW_REGISTRY, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from './drawDocument';
import { documentSvgOf } from './saveSvg';

const drops: (() => void)[] = [];
afterEach(() => drops.splice(0).forEach((d) => d()));

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe('Save across an edit', () => {
  it('writes the revision the edit made, with what the edit introduced', async () => {
    let release = () => {};
    const loaded = new Promise<void>((r) => { release = r; });
    drops.push(registerPaintKindLoader('test:held-save', async () => {
      await loaded;
      return { id: 'test:held-save', label: 'held', seed: () => ({ kind: 'test:held-save' }) as unknown as Paint, colorOf: () => undefined };
    }));
    const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [...DRAW_LAYERS], registry: DRAW_REGISTRY });
    scene.batch('Load', () => {
      createPageRun(scene, [{ id: 'page-1', width: 200, height: 100 }]);
      addOnPages(scene, [
        { kind: 'mark', layer: 'default', pose: { x: 10, y: 10, width: 20, height: 20 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 20, height: 20 }, fill: { paint: { kind: 'test:held-save' } as unknown as Paint } } },
        { kind: 'mark', id: 'r' as never, layer: 'default', pose: { x: 50, y: 10, width: 20, height: 20 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 20, height: 20 }, fill: { paint: solid('#ff0000') } } },
      ]);
    });
    const svg = documentSvgOf(scene, { filename: 'f', backgroundColor: '#ffffff' });
    await tick();
    scene.update('r' as never, { data: { ...scene.get('r' as never)!.data, fill: { paint: solid('#00ff00') } } });
    release();
    const text = await svg;
    expect(text).toContain('#00ff00');
    expect(text).not.toContain('#ff0000');
  });
});
