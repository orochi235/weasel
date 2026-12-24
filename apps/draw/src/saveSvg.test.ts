/** A document saved with `documentSvgOf` and opened again with `openSvgText`. */
import { describe, expect, it } from 'vitest';
import { addOnPages, contentRoots, createPageRun, createScene, type AddNodeSpec } from '@weasel-js/core';
import { measureNode } from '@weasel-js/measure';
import { solid, solidStroke } from '@weasel-js/paint';
import { backgroundOf } from './docBackground';
import {
  ANNOTATION_LAYER, DRAW_LAYERS, DRAW_REGISTRY,
  type DrawScene, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose,
} from './drawDocument';
import { openSvgText } from './openSvg';
import { documentSvgOf, fileStem } from './saveSvg';
import { drawScene } from './testScenes';

type Spec = AddNodeSpec<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>;

const PAGES = [{ id: 'page-1', width: 100, height: 100 }];

const rect = (data: WeaselDrawData): Spec => ({
  kind: 'mark', layer: 'default', pose: { x: 10, y: 20, width: 30, height: 40 },
  data: { path: { kind: 'rect', x: 0, y: 0, width: 30, height: 40 }, ...data },
});

/** A draw document of one page holding `specs`, on draw's own layers. */
function documentOf(...specs: Spec[]): DrawScene {
  const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [...DRAW_LAYERS], registry: DRAW_REGISTRY });
  scene.batch('Load', () => {
    createPageRun(scene, PAGES);
    addOnPages(scene, specs);
  });
  return scene;
}

/** `scene` saved on `backgroundColor` and opened into a fresh document. */
async function reopened(scene: DrawScene, backgroundColor = '#ffffff'): Promise<DrawScene> {
  const into = drawScene(PAGES);
  openSvgText(into, await documentSvgOf(scene, { filename: 'f.svg', backgroundColor }), 'f.svg');
  return into;
}

const contentOf = (scene: DrawScene) => contentRoots(scene).map((id) => scene.get(id)!);

describe('Save then Open', () => {
  it('keeps a rectangle with fill None unfilled, and its stroke', async () => {
    const [node] = contentOf(await reopened(documentOf(rect({ fill: null, stroke: solidStroke('#00ff00', 2) }))));
    expect(node!.data.fill ?? null).toBeNull();
    expect(node!.data.stroke).toMatchObject({ paint: { color: '#00ff00' }, width: 2 });
  });

  it('writes the content and none of the measurements', async () => {
    const scene = documentOf(rect({ fill: { paint: solid('#ff0000') } }));
    scene.add(measureNode(scene.mintId(), ANNOTATION_LAYER, { x: 0, y: 0 }, { x: 50, y: 50 }) as never);
    expect(contentOf(await reopened(scene))).toHaveLength(1);
  });
});

describe('Save then Open: the page background', () => {
  it('comes back as the document background, not as a shape', async () => {
    const back = await reopened(documentOf(rect({ fill: { paint: solid('#ff0000') } })), '#ffffcc');
    expect(backgroundOf(back)).toBe('#ffffcc');
    expect(contentOf(back)).toHaveLength(1);
  });

  it.each(['#ff000080', '#ffffff00'])('reads a translucent background %s back with its alpha', async (color) => {
    expect(backgroundOf(await reopened(documentOf(), color))).toBe(color);
  });

  it('leaves an ordinary page-sized rectangle in a foreign SVG as a shape', () => {
    const scene = drawScene(PAGES);
    openSvgText(scene, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
      + '<rect x="0" y="0" width="100" height="100" fill="#ffffcc"/></svg>', 'foreign.svg');
    expect(contentOf(scene)).toHaveLength(1);
    expect(backgroundOf(scene)).toBe('#ffffff');
  });
});

describe('the saved file name', () => {
  it('takes untitled for a name that is only the extension, and keeps a stem around it', () => {
    expect(['.svg', ' .SVG ', '', 'map.svg', ' map .svg'].map((filename) => fileStem({ filename }))).toEqual(['untitled', 'untitled', 'untitled', 'map', 'map']);
  });
});
