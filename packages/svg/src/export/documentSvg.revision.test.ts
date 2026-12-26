/** Which revision `exportDocumentSvg` writes when the document changes while a paint kind it needs loads. */
import { afterEach, describe, expect, it } from 'vitest';
import { registerPaintKindLoader } from '@weasel-js/paint-kinds';
import { rectPath, type Paint } from '@weasel-js/core';
import { solidFill } from '@weasel-js/paint';
import { id, pagedScene, saved, type DocSpec } from '../testing/documentScene';

const drops: (() => void)[] = [];
afterEach(() => drops.splice(0).forEach((d) => d()));

/** A paint kind whose load waits for `release()`. */
function heldKind(kind: string) {
  let release = () => {};
  const loaded = new Promise<void>((r) => { release = r; });
  drops.push(registerPaintKindLoader(kind, async () => {
    await loaded;
    return { id: kind, label: kind, seed: () => ({ kind }) as unknown as Paint, colorOf: () => undefined };
  }));
  return { release };
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

const box = (nodeId: string, x: number, fill: unknown): DocSpec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: null,
  pose: { x, y: 10, width: 20, height: 20 }, data: { path: rectPath(0, 0, 20, 20), fill },
});

const sceneHolding = (kind: string) => pagedScene([{ id: 'p1', width: 200, height: 100 }], [
  box('h', 10, { paint: { kind } }), box('r', 50, solidFill('#ff0000')),
]);

describe('exportDocumentSvg across an edit', () => {
  it('writes a document as the revision the edit made', async () => {
    const kind = heldKind('test:held-doc');
    const scene = sceneHolding('test:held-doc');
    const svg = saved(scene);
    await tick();
    scene.update(id('r'), { data: { ...scene.get(id('r'))!.data, fill: solidFill('#00ff00') } });
    kind.release();
    const text = await svg;
    expect(text).toContain('#00ff00');
    expect(text).not.toContain('#ff0000');
  });

  it('writes a selection as it was when the export was asked for, though a Cut deletes it at once', async () => {
    const kind = heldKind('test:held-copy');
    const scene = sceneHolding('test:held-copy');
    const svg = saved(scene, { roots: ['h', 'r'] });
    scene.remove(id('h'));
    scene.remove(id('r'));
    kind.release();
    const doc = new DOMParser().parseFromString(await svg, 'image/svg+xml');
    expect(doc.getElementById('h')).not.toBeNull();
    expect(doc.getElementById('r')?.getAttribute('fill')).toBe('#ff0000');
  });
});
